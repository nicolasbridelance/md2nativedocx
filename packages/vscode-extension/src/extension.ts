import * as vscode from 'vscode';
import { existsSync } from 'node:fs';
import { basename, extname, isAbsolute, join } from 'node:path';
import { MermaidCodeLensProvider } from './codeLensProvider';
import { planFor, planHover } from './diagramPlan';
import { documentLanguageSetting, nativeChartTypesSetting, sandboxEnabledSetting } from './settings';
import { registerStatusBar } from './statusBar';
import { parseMermaidBlocks, isExportablePath, isDiagramFilePath, isDrawioPath, diagramFileSource, MARKDOWN_EXTENSIONS, EXPORTABLE_GLOB } from './mermaidBlocks';
import {
  exportDocument,
  exportBlock,
  exportDiagramFile,
  resolveBlockForCursor,
  resolveOxmlValidatorDll,
  PandocMissingError,
  PandocBlockedByPolicyError,
  BrowserMissingError,
  OutputLockedError,
  BlockNotFoundError,
  ExportFailedError,
  WordFileTooLargeError,
  checkWordDocument,
  mergeWordEdits,
  originalMarkdownFor,
  imageFolderFor,
  pictureFileCount,
  wordToMarkdown,
  type WordMergeResult,
  type WordToMarkdownResult,
  type ExportFormat,
  type ExportResult,
  type LayoutOptions,
  type RunCliOptions,
  SMARTART_STYLE_NAMES,
  type SmartArtStyleName,
} from './exportService';
import { registerWordPaste } from './wordPaste';
import { registerUnclosedFenceDiagnostics } from './unclosedFenceDiagnostics';
import { ensurePandoc } from './pandocProvisioner';
import { ensureDotnet } from './dotnetProvisioner';
import { ConfigPanelProvider, CONFIG_VIEW_ID } from './configPanel';
import { canWriteHtmlClipboard, writeHtmlClipboard } from './clipboardWriter';
import { VIEW_TYPE as PREVIEW_VIEW_TYPE, WordPreview, isPreviewable, type PreviewHost } from './previewPanel';

/** "Draw.io Integration", the draw.io editor for VS Code: used when the person has it, never required. */
const DRAWIO_EDITOR_ID = 'hediet.vscode-drawio';

let outputChannel: vscode.OutputChannel;
let extensionContext: vscode.ExtensionContext;

export function activate(context: vscode.ExtensionContext): void {
  extensionContext = context;
  outputChannel = vscode.window.createOutputChannel('md2nativedocx');
  context.subscriptions.push(outputChannel);

  registerUnclosedFenceDiagnostics(context);
  const codeLenses = new MermaidCodeLensProvider();
  context.subscriptions.push(
    vscode.languages.registerCodeLensProvider({ pattern: EXPORTABLE_GLOB }, codeLenses),
    vscode.languages.registerHoverProvider({ pattern: EXPORTABLE_GLOB }, { provideHover: provideDiagramHover }),
    // The "what it will become" lenses depend on the SmartArt / chart settings.
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('md2nativedocx')) codeLenses.refresh();
    }),
    vscode.commands.registerCommand('md2nativedocx.enableSetting', (key: string) => handleEnableSetting(key)),
    vscode.commands.registerCommand('md2nativedocx.exportDocument', (uri?: vscode.Uri, selection?: vscode.Uri[]) =>
      handleExportDocument(uri, selection, 'docx'),
    ),
    vscode.commands.registerCommand('md2nativedocx.exportDocumentPptx', (uri?: vscode.Uri, selection?: vscode.Uri[]) =>
      handleExportDocument(uri, selection, 'pptx'),
    ),
    vscode.commands.registerCommand('md2nativedocx.exportDocumentOdt', (uri?: vscode.Uri, selection?: vscode.Uri[]) =>
      handleExportDocument(uri, selection, 'odt'),
    ),
    vscode.commands.registerCommand('md2nativedocx.exportDocumentDrawio', (uri?: vscode.Uri, selection?: vscode.Uri[]) =>
      handleExportDocument(uri, selection, 'drawio'),
    ),
    vscode.commands.registerCommand('md2nativedocx.exportDocumentPdf', (uri?: vscode.Uri, selection?: vscode.Uri[]) =>
      handleExportDocument(uri, selection, 'pdf'),
    ),
    vscode.commands.registerCommand('md2nativedocx.exportBlock', (uri?: vscode.Uri, blockIndex?: number) =>
      handleExportBlock(uri, blockIndex),
    ),
    vscode.commands.registerCommand('md2nativedocx.exportBlockDocx', (uri?: vscode.Uri) => handleExportBlock(uri, undefined, 'docx')),
    vscode.commands.registerCommand('md2nativedocx.exportBlockPptx', (uri?: vscode.Uri) => handleExportBlock(uri, undefined, 'pptx')),
    vscode.commands.registerCommand('md2nativedocx.exportBlockOdt', (uri?: vscode.Uri) => handleExportBlock(uri, undefined, 'odt')),
    vscode.commands.registerCommand('md2nativedocx.exportBlockDrawio', (uri?: vscode.Uri) => handleExportBlock(uri, undefined, 'drawio')),
    vscode.commands.registerCommand('md2nativedocx.exportBlockPdf', (uri?: vscode.Uri) => handleExportBlock(uri, undefined, 'pdf')),
    vscode.commands.registerCommand('md2nativedocx.copyBlockForWord', (uri?: vscode.Uri, blockIndex?: number) =>
      handleCopyBlock(uri, blockIndex),
    ),
    vscode.commands.registerCommand('md2nativedocx.copyDocumentForWord', () => WordPreview.copyDocument()),
    vscode.commands.registerCommand('md2nativedocx.wordToMarkdown', (uri?: vscode.Uri) => handleWordToMarkdown(uri)),
    vscode.commands.registerCommand('md2nativedocx.checkWordDocument', (uri?: vscode.Uri) => handleCheckWordDocument(uri)),
    vscode.commands.registerCommand('md2nativedocx.mergeWordEdits', (uri?: vscode.Uri) => handleMergeWordEdits(uri)),
    vscode.commands.registerCommand('md2nativedocx.showPreview', (uri?: vscode.Uri) => handleShowPreview(uri)),
    vscode.commands.registerCommand('md2nativedocx.openSettings', () =>
      vscode.commands.executeCommand(`${CONFIG_VIEW_ID}.focus`),
    ),
    vscode.window.registerWebviewViewProvider(CONFIG_VIEW_ID, new ConfigPanelProvider(context)),
    vscode.window.registerWebviewPanelSerializer(PREVIEW_VIEW_TYPE, WordPreview.serializer(context, previewHost)),
    ...registerWordPaste({
      pandocBin: (progress) => resolvePandocBin(progress),
      changed: (count) => void reportChangedContent(count),
      log: (line) => outputChannel.appendLine(line),
    }),
  );

  registerStatusBar(context);
  trackCursorInBlock(context);
}

/** The live Word preview's link to the rest of the extension: Pandoc and the settings, as an export uses them. */
const previewHost: PreviewHost = {
  pandocBin: (progress) => resolvePandocBin(progress),
  options: () => ({ smartArt: smartArtEnabledSetting(), smartArtStyle: smartArtStyleSetting(), lang: documentLanguageSetting() }),
  createDocument: (uri) =>
    new Promise((resolve) => {
      // Settled as soon as the file is there, not when the person has answered the notification; by `finally`
      // when the export stops before writing anything.
      void handleExportDocument(uri, undefined, 'docx', undefined, resolve).finally(resolve);
    }),
  copyNotes: (warnings) => void reportCopy(vscode.l10n.t('Document copied. Paste it into Word.'), warnings),
  log: (line) => outputChannel.appendLine(line),
};

/** Opens the live Word preview beside the editor of `uri`, or of the active editor (previewPanel.ts). */
async function handleShowPreview(uri?: vscode.Uri): Promise<void> {
  const document = uri ? await vscode.workspace.openTextDocument(uri) : vscode.window.activeTextEditor?.document;
  if (!document || !isPreviewable(document)) {
    void vscode.window.showInformationMessage(vscode.l10n.t('Open a Markdown file to preview it as a Word document.'));
    return;
  }
  WordPreview.show(extensionContext, previewHost, document);
}

export function deactivate(): void {
  // Nothing to tear down beyond what `context.subscriptions` already disposes.
}

function outputDirectorySetting(): string {
  return vscode.workspace.getConfiguration('md2nativedocx').get<string>('outputDirectory', '');
}

/** `md2nativedocx.timestampExports`: the date and time in each export's name, so none replaces another. */
function timestampExportsSetting(): boolean {
  return vscode.workspace.getConfiguration('md2nativedocx').get<boolean>('timestampExports', true);
}

/** `md2nativedocx.referenceDocument` — mirrors Pandoc's own `--reference-doc`
 * (spec follow-up: "how does a user load their company's Word template").
 * Validated against the filesystem here (not in `exportService.ts`, which
 * stays free of any UI concern): an unreadable/misconfigured path must fall
 * back to the CLI's bundled default, not fail the export outright — same
 * "never leave the user worse off" rule `resolvePandocBin` already follows
 * for Pandoc provisioning. */
function referenceDocumentSetting(): string | undefined {
  const raw = vscode.workspace.getConfiguration('md2nativedocx').get<string>('referenceDocument', '').trim();
  if (!raw) return undefined;
  const resolved = resolveAgainstWorkspace(raw);
  if (!existsSync(resolved)) {
    outputChannel.appendLine(`md2nativedocx.referenceDocument is set to "${raw}" but that file could not be found — using the default template instead.`);
    return undefined;
  }
  return resolved;
}

/** `md2nativedocx.smartArt.style` — look profile of the SmartArt diagrams (default `subtle`). */
function smartArtStyleSetting(): SmartArtStyleName {
  const value = vscode.workspace.getConfiguration('md2nativedocx').get<string>('smartArt.style', 'subtle');
  return (SMARTART_STYLE_NAMES as readonly string[]).includes(value) ? (value as SmartArtStyleName) : 'subtle';
}


/** `md2nativedocx.smartArt.enabled` — `true` by default since the 2026-10 UX review (D1: every SmartArt
 * layout confirmed in real Word). Before that it was `false` (flipped 2026-09-03:
 * a real-Word test of `cycle.ts`'s output failed to open at all on the
 * simplest possible input, see `docs/markdown-mermaid-compliance-table.md` §2 point
 * 5) uses the OOXML canvas fallback for everything. `true` opts into an
 * eligible diagram (chain/tree/cycle shape) becoming a native SmartArt
 * graphic instead — until chain/tree/cycle are confirmed to open reliably in
 * real Word, treat this as experimental. */
function smartArtEnabledSetting(): boolean {
  return vscode.workspace.getConfiguration('md2nativedocx').get<boolean>('smartArt.enabled', true);
}

/** `md2nativedocx.toc.enabled`/`md2nativedocx.toc.depth` (spec §1.10/§2.2,
 * "Lot 3"). Plain `.get()` (not `.inspect()`, unlike {@link layoutOptionsSetting})
 * is safe here: the schema default is `false`, so forwarding it changes
 * nothing for an untouched install — unlike a layout/typography default
 * (e.g. `A4`), which would silently activate page patching for everyone. */
function tocEnabledSetting(): boolean {
  return vscode.workspace.getConfiguration('md2nativedocx').get<boolean>('toc.enabled', false);
}

function tocDepthSetting(): number {
  return vscode.workspace.getConfiguration('md2nativedocx').get<number>('toc.depth', 3);
}

/** `md2nativedocx.emoji.forceColorFont` (spec §1.15/§2.5, "Lot 2") — default
 * `true`, same safe-to-`.get()` reasoning as {@link tocEnabledSetting}: the
 * schema default matches the CLI's own default, so forwarding it changes
 * nothing for an untouched install. */
function emojiFontEnabledSetting(): boolean {
  return vscode.workspace.getConfiguration('md2nativedocx').get<boolean>('emoji.forceColorFont', true);
}

/** `md2nativedocx.diagramSource.enabled` (ADR 0018, default on): each diagram's Mermaid or PlantUML text kept in
 * the `.docx`, unseen in Word, for the add-in's editor, Word → Markdown and the merge. */
function diagramSourceEnabledSetting(): boolean {
  return vscode.workspace.getConfiguration('md2nativedocx').get<boolean>('diagramSource.enabled', true);
}

/** `md2nativedocx.wordCompatibilityCheck.enabled` (ADR 0007 part D) — on by
 * default, costs one extra `dotnet` subprocess per export (auto-provisioned
 * on first use, same as Pandoc) in exchange for a schema-conformance report
 * in the `.log`; opt-out for anyone who'd rather skip that cost. */
function wordCompatibilityCheckEnabledSetting(): boolean {
  return vscode.workspace.getConfiguration('md2nativedocx').get<boolean>('wordCompatibilityCheck.enabled', true);
}

/** Value the user actually configured for `md2nativedocx.<key>` at some
 * scope (workspace folder / workspace / user), or `undefined` if they never
 * touched it — as opposed to `.get()`, which always returns the
 * `package.json` schema default when nothing was set. The distinction
 * matters here: forwarding every Lot 1 layout/typography setting's *default*
 * value unconditionally would make every export rebuild `reference.docx`
 * with an explicit page format even for users who never opened these
 * settings, silently changing today's page-size behaviour (Word/Pandoc's
 * own default) for everyone. Only an explicit choice should trigger that. */
function explicitSetting<T>(config: vscode.WorkspaceConfiguration, key: string): T | undefined {
  const info = config.inspect<T>(key);
  if (!info) return undefined;
  return info.workspaceFolderValue ?? info.workspaceValue ?? info.globalValue;
}

/** `md2nativedocx.layout.*`/`md2nativedocx.typography.*` — Lot 1 page/
 * typography customization (`export_customization_SPEC.md` §1.1-1.8/1.14).
 * `undefined` when the user hasn't explicitly set any of them (see
 * {@link explicitSetting}), so a plain, untouched install behaves exactly as
 * before this feature existed. */
function layoutOptionsSetting(): LayoutOptions | undefined {
  const config = vscode.workspace.getConfiguration('md2nativedocx');
  const trimmedOrUndefined = (v: string | undefined) => (v && v.trim() !== '' ? v.trim() : undefined);
  const options: LayoutOptions = {
    pageSize: explicitSetting<string>(config, 'layout.pageSize'),
    orientation: explicitSetting<string>(config, 'layout.orientation'),
    margins: explicitSetting<string>(config, 'layout.margins'),
    marginsCustomTop: explicitSetting<number>(config, 'layout.marginsCustomTop'),
    marginsCustomRight: explicitSetting<number>(config, 'layout.marginsCustomRight'),
    marginsCustomBottom: explicitSetting<number>(config, 'layout.marginsCustomBottom'),
    marginsCustomLeft: explicitSetting<number>(config, 'layout.marginsCustomLeft'),
    headingFont: trimmedOrUndefined(explicitSetting<string>(config, 'typography.headingFont')),
    bodyFont: trimmedOrUndefined(explicitSetting<string>(config, 'typography.bodyFont')),
    fontSize: explicitSetting<number>(config, 'typography.fontSize'),
    lineSpacing: explicitSetting<string>(config, 'typography.lineSpacing'),
    justify: explicitSetting<string>(config, 'typography.justify'),
    accentColor: trimmedOrUndefined(explicitSetting<string>(config, 'typography.accentColor')),
    tableHeaderColor: trimmedOrUndefined(explicitSetting<string>(config, 'typography.tableHeaderColor')),
    footerPageNumber: explicitSetting<boolean>(config, 'layout.footerPageNumber'),
    landscapeTables: explicitSetting<boolean>(config, 'layout.landscapeTables'),
    landscapeDiagrams: explicitSetting<boolean>(config, 'layout.landscapeDiagrams'),
  };
  return Object.values(options).some((v) => v !== undefined) ? options : undefined;
}

/** Spec §2.1/§5, option (a): a custom `referenceDocument` wins outright over
 * Lot 1 layout/typography settings — its own page setup is unknown to us, so
 * patching it would be guesswork. The CLI already enforces this silently;
 * this only makes the precedence visible to a VS Code user who set both,
 * since the CLI's own info note (stderr) is never surfaced on a *successful*
 * export (`runCli` only reads stderr back on failure). */
function warnIfLayoutOptionsIgnored(referenceDoc: string | undefined, layout: LayoutOptions | undefined): void {
  if (referenceDoc && layout) {
    outputChannel.appendLine(
      'md2nativedocx.layout.*/typography.* settings are ignored for this export because md2nativedocx.referenceDocument is set — the custom template\'s own page setup is used instead.',
    );
  }
}

function resolveAgainstWorkspace(rawPath: string): string {
  if (isAbsolute(rawPath)) return rawPath;
  const folder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  return folder ? join(folder, rawPath) : rawPath;
}

/**
 * The file a command works on: the one it was called on, the Markdown of the Word preview when it was called on the
 * preview (its tab gives a `webview-panel:` URI, its page an object that is no URI) or from it, else the active editor's. With `drawio`, a draw.io file too, which the Draw.io Integration extension shows in an editor of its own.
 */
async function resolveExportableUri(target: unknown, { drawio = false } = {}): Promise<vscode.Uri | null> {
  const onFile = target instanceof vscode.Uri && target.scheme !== 'webview-panel';
  const uri = onFile ? target : WordPreview.documentUri(target !== undefined);
  if (uri?.scheme === 'untitled') {
    void vscode.window.showInformationMessage(vscode.l10n.t('Save this file first: the Word document is created from it.'));
    return null;
  }
  if (uri) return uri;
  const active = vscode.window.activeTextEditor;
  if (active && isExportablePath(active.document.uri.fsPath)) return active.document.uri;
  if (drawio) {
    const tab = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
    if ((tab instanceof vscode.TabInputCustom || tab instanceof vscode.TabInputText) && isDrawioPath(tab.uri.fsPath)) return tab.uri;
  }
  void vscode.window.showErrorMessage(vscode.l10n.t('Open a Markdown (.md, .qmd, .Rmd), Mermaid (.mmd) or PlantUML (.puml) file first.'));
  return null;
}

/** `md2nativedocx.pptx.showSource` — a deck of the diagrams only, each with its Mermaid source beside it. */
function pptxShowSourceSetting(): boolean {
  return vscode.workspace.getConfiguration('md2nativedocx').get<boolean>('pptx.showSource', false);
}

/**
 * The options of an export: its format's (below), and the date and time for its name unless the setting is off.
 * `oneDiagram`: the export of a diagram block or file, not of a document.
 */
async function exportOptions(progress: vscode.Progress<{ message?: string }>, format: ExportFormat, oneDiagram: boolean): Promise<RunCliOptions> {
  const options = await formatOptions(progress, format, oneDiagram);
  return timestampExportsSetting() ? { ...options, timestamp: new Date() } : options;
}

/** Everything the CLI needs for one export in `format`, and nothing it does not use. */
async function formatOptions(progress: vscode.Progress<{ message?: string }>, format: ExportFormat, oneDiagram: boolean): Promise<RunCliOptions> {
  // A document's slides go through Pandoc (ADR 0019); a deck of diagrams only does not (ADR 0010).
  if (format === 'pptx') {
    if (pptxShowSourceSetting()) return { format, pptxShowSource: true };
    if (oneDiagram) return { format };
    return { format, pandocBin: await resolvePandocBin(progress), sandbox: sandboxEnabledSetting(), lang: documentLanguageSetting() };
  }
  if (format === 'drawio') return { format };
  // LibreOffice: Pandoc and the bundled reference.odt; the template, page layout, SmartArt, charts and the
  // Word compatibility check are Word features (ADR 0013).
  if (format === 'odt') {
    return { format, pandocBin: await resolvePandocBin(progress), toc: tocEnabledSetting(), tocDepth: tocDepthSetting(), sandbox: sandboxEnabledSetting(), lang: documentLanguageSetting() };
  }
  // PDF: the live preview's page, printed by the installed browser (ADR 0022). The template, fonts, charts and the
  // Word compatibility check do not apply.
  if (format === 'pdf') {
    return {
      format,
      pandocBin: await resolvePandocBin(progress),
      smartArtEnabled: smartArtEnabledSetting(),
      smartArtStyle: smartArtStyleSetting(),
      layout: pageOptions(layoutOptionsSetting()),
      toc: tocEnabledSetting(),
      tocDepth: tocDepthSetting(),
      sandbox: sandboxEnabledSetting(),
      lang: documentLanguageSetting(),
    };
  }
  const pandocBin = await resolvePandocBin(progress);
  const referenceDoc = referenceDocumentSetting();
  const layout = layoutOptionsSetting();
  warnIfLayoutOptionsIgnored(referenceDoc, layout);
  const wordCompatibilityCheck = await resolveWordCompatibilityCheck(progress);
  return {
    format,
    pandocBin,
    referenceDoc,
    smartArtEnabled: smartArtEnabledSetting(),
    nativeChartTypes: nativeChartTypesSetting(),
    diagramSource: diagramSourceEnabledSetting(),
    smartArtStyle: smartArtStyleSetting(),
    layout,
    toc: tocEnabledSetting(),
    tocDepth: tocDepthSetting(),
    emojiFont: emojiFontEnabledSetting(),
    sandbox: sandboxEnabledSetting(),
    lang: documentLanguageSetting(),
    ...wordCompatibilityCheck,
  };
}

/** The page itself, the only part of the layout settings a PDF takes: its styles are the bundled template's. */
function pageOptions(layout: LayoutOptions | undefined): LayoutOptions | undefined {
  if (!layout) return undefined;
  const { pageSize, orientation, margins, marginsCustomTop, marginsCustomRight, marginsCustomBottom, marginsCustomLeft } = layout;
  return { pageSize, orientation, margins, marginsCustomTop, marginsCustomRight, marginsCustomBottom, marginsCustomLeft };
}

/** Save the open editors for `uris` that have unsaved changes, so an export reads what the author sees. */
async function saveIfDirty(uris: readonly vscode.Uri[]): Promise<void> {
  const wanted = new Set(uris.map((u) => u.toString()));
  for (const doc of vscode.workspace.textDocuments) {
    if (doc.isDirty && wanted.has(doc.uri.toString())) await doc.save();
  }
}

/** What a draw.io file can become (ADR 0017). */
const isDrawioTarget = (format: ExportFormat): boolean => format === 'docx' || format === 'odt';

/** Export one document (Markdown, a diagram file such as `.mmd` or `.puml`, or a draw.io file) in `format`. */
function exportOne(uri: vscode.Uri, options: RunCliOptions): Promise<ExportResult> {
  return isDiagramFilePath(uri.fsPath)
    ? exportDiagramFile(uri.fsPath, outputDirectorySetting(), options)
    : exportDocument(uri.fsPath, outputDirectorySetting(), options);
}

/**
 * "Exporter en Word" / "Exporter en PowerPoint" for a whole document. From the Explorer with several files
 * selected, VS Code passes the clicked file then the whole selection: each exportable file is exported.
 */
async function handleExportDocument(
  uriArg?: vscode.Uri,
  /** The files selected in the Explorer; an editor's tab passes its position here instead. */
  selection?: unknown,
  format: ExportFormat = 'docx',
  outputPath?: string,
  /** Called once the export itself has ended, written or failed, before its notification is answered. */
  onEnded?: () => void,
): Promise<void> {
  const many = (Array.isArray(selection) ? (selection as vscode.Uri[]) : []).filter((u) => isExportablePath(u.fsPath) || (isDrawioTarget(format) && isDrawioPath(u.fsPath)));
  if (many.length > 1) {
    await handleExportMany(many, format);
    return;
  }
  const uri = await resolveExportableUri(uriArg, { drawio: true });
  if (!uri) return;
  if (isDrawioPath(uri.fsPath) && !isDrawioTarget(format)) {
    void vscode.window.showInformationMessage(vscode.l10n.t('A draw.io file can be exported to Word or LibreOffice only.'));
    return;
  }
  // Pandoc reads the file from disk (images, relative paths): unsaved edits would be silently left out.
  await saveIfDirty([uri]);
  await runExportFlow(
    async (progress) => {
      try {
        return await exportOne(uri, { ...(await exportOptions(progress, format, isDiagramFilePath(uri.fsPath))), outputPath });
      } finally {
        onEnded?.();
      }
    },
    format,
    // "Réessayer" on a Pandoc-missing toast must restart this exact command
    // with the same target URI (missing_pandoc_bugfix.md §4). "Export as…" after a locked output
    // restarts it with the chosen file name.
    (newOutputPath) => handleExportDocument(uri, undefined, format, newOutputPath ?? outputPath),
  );
}

/** Several files selected in the Explorer: one progress notification, one summary at the end. */
async function handleExportMany(uris: vscode.Uri[], format: ExportFormat): Promise<void> {
  await saveIfDirty(uris);
  const failures: string[] = [];
  let lastOutput: string | undefined;
  await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('Export in progress'), cancellable: false },
    async (progress) => {
      for (const [i, uri] of uris.entries()) {
        progress.report({ message: `${i + 1}/${uris.length} — ${basename(uri.fsPath)}` });
        try {
          lastOutput = (await exportOne(uri, await exportOptions(progress, format, isDiagramFilePath(uri.fsPath)))).outputPath;
        } catch (err) {
          const detail = err instanceof ExportFailedError ? err.details || err.message : err instanceof Error ? err.message : String(err);
          outputChannel.appendLine(`${uri.fsPath}: ${detail}`);
          failures.push(basename(uri.fsPath));
        }
      }
    },
  );
  const done = uris.length - failures.length;
  const revealInExplorer = vscode.l10n.t('Reveal in Explorer');
  const viewLogs = vscode.l10n.t('View logs');
  if (failures.length === 0) {
    const choice = await vscode.window.showInformationMessage(vscode.l10n.t('Exported {0} files', done), revealInExplorer);
    if (choice === revealInExplorer && lastOutput) await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(lastOutput));
    return;
  }
  const choice = await vscode.window.showWarningMessage(
    vscode.l10n.t('Exported {0} of {1} files; failed: {2}', done, uris.length, failures.join(', ')),
    viewLogs,
  );
  if (choice === viewLogs) outputChannel.show();
}

/** Ask Word, PDF, PowerPoint, LibreOffice or draw.io (used by "Exporter ce diagramme…"). `undefined` if dismissed. */
async function pickFormat(): Promise<ExportFormat | undefined> {
  const pick = await vscode.window.showQuickPick(
    [
      { label: `$(file) ${vscode.l10n.t('Word (.docx)')}`, format: 'docx' as const },
      { label: `$(file-pdf) ${vscode.l10n.t('PDF (.pdf)')}`, format: 'pdf' as const },
      { label: `$(preview) ${vscode.l10n.t('PowerPoint (.pptx), one slide')}`, format: 'pptx' as const },
      { label: `$(file-text) ${vscode.l10n.t('LibreOffice (.odt)')}`, format: 'odt' as const },
      { label: `$(type-hierarchy) ${vscode.l10n.t('draw.io (.drawio)')}`, format: 'drawio' as const },
    ],
    { placeHolder: vscode.l10n.t('Export this diagram to…') },
  );
  return pick?.format;
}

/**
 * "Exporter ce diagramme…": one diagram, into its own `.docx`, one-slide `.pptx`, one-page `.drawio`… `format` comes from a
 * direct menu entry; without it (CodeLens, palette) the user picks.
 */
async function handleExportBlock(
  uriArg?: vscode.Uri,
  blockIndexArg?: number,
  formatArg?: ExportFormat,
  outputPath?: string,
): Promise<void> {
  const uri = await resolveExportableUri(uriArg);
  if (!uri) return;

  const doc = await vscode.workspace.openTextDocument(uri);
  const text = doc.getText();
  const blockIndex = await chooseBlockIndex(uri, text, blockIndexArg, vscode.l10n.t('Which diagram to export?'));
  if (blockIndex === undefined) return;

  const format = formatArg ?? (await pickFormat());
  if (!format) return;
  await runExportFlow(
    async (progress) => exportBlock(uri.fsPath, text, blockIndex as number, outputDirectorySetting(), { ...(await exportOptions(progress, format, true)), outputPath }),
    format,
    // "Réessayer" on a Pandoc-missing toast must restart this exact command
    // with the same target URI + block index (missing_pandoc_bugfix.md §4).
    (newOutputPath) => handleExportBlock(uri, blockIndex, format, newOutputPath ?? outputPath),
  );
}

/**
 * Which diagram a block command acts on: the CodeLens's own, else the block under the cursor, the sole
 * block if unambiguous, or a picker. `undefined` when there is none or the picker was dismissed.
 */
async function chooseBlockIndex(uri: vscode.Uri, text: string, blockIndexArg: number | undefined, placeHolder: string): Promise<number | undefined> {
  if (blockIndexArg !== undefined) return blockIndexArg;
  const active = vscode.window.activeTextEditor;
  const cursorLine = active && active.document.uri.toString() === uri.toString() ? active.selection.active.line : 0;
  const resolved = resolveBlockForCursor(text, cursorLine);
  if (resolved) return resolved.index;
  const blocks = parseMermaidBlocks(text);
  if (blocks.length === 0) {
    void vscode.window.showErrorMessage(vscode.l10n.t('No mermaid diagram found in this document.'));
    return undefined;
  }
  const pick = await vscode.window.showQuickPick(
    blocks.map((b) => ({
      label: b.precedingHeading ?? vscode.l10n.t('Diagram {0}', b.index + 1),
      description: vscode.l10n.t('line {0}', b.fenceLine + 1),
      block: b,
    })),
    { placeHolder },
  );
  return pick?.block.index;
}

/** What dist/clipboard.cjs exports (kept local, as for analysis.cjs: the extension depends on no workspace package). */
interface ClipboardBundle {
  diagramToClipboard(source: string): { html: string; text: string; warnings: string[] };
}

/**
 * "Copy for Word": one diagram on the clipboard as HTML with VML (`@md2nativedocx/clipboard`, bundled in
 * dist/clipboard.cjs), which Word pastes as native shapes in a canvas, arrows attached. SmartArt and
 * charts cannot travel that way: those diagrams come as shapes. A diagram file (`.mmd`, `.puml`…) is one diagram.
 */
async function handleCopyBlock(uriArg?: vscode.Uri, blockIndexArg?: number): Promise<void> {
  const uri = await resolveExportableUri(uriArg);
  if (!uri) return;
  if (!canWriteHtmlClipboard()) {
    void vscode.window.showErrorMessage(vscode.l10n.t('Copy for Word needs Windows or macOS. Export to Word instead.'));
    return;
  }
  const text = (await vscode.workspace.openTextDocument(uri)).getText();
  let source = diagramFileSource(text, uri.fsPath);
  if (!isDiagramFilePath(uri.fsPath)) {
    const index = await chooseBlockIndex(uri, text, blockIndexArg, vscode.l10n.t('Which diagram to copy?'));
    if (index === undefined) return;
    const block = parseMermaidBlocks(text).find((b) => b.index === index);
    if (!block) return;
    source = block.source;
  }
  try {
    // Built next to extension.js by scripts/bundle-clipboard.mjs, loaded on first use.
    // eslint-disable-next-line @typescript-eslint/no-require-imports, security/detect-non-literal-require -- CommonJS bundle loaded at runtime; the path is join(__dirname, a constant), never user input
    const { diagramToClipboard } = require(join(__dirname, 'clipboard.cjs')) as ClipboardBundle;
    const copy = diagramToClipboard(source);
    await writeHtmlClipboard(copy.html, copy.text);
    await reportCopy(vscode.l10n.t('Diagram copied. Paste it into Word (Ctrl+V): its shapes stay editable.'), copy.warnings);
  } catch (err) {
    void vscode.window.showErrorMessage(vscode.l10n.t('Could not copy the diagram: {0}', err instanceof Error ? err.message : String(err)));
  }
}

/** Says a copy for Word is `done`, with a way to the notes on what it left out, if any. */
async function reportCopy(done: string, warnings: readonly string[]): Promise<void> {
  for (const warning of warnings) outputChannel.appendLine(`Copy for Word: ${warning}`);
  if (warnings.length === 0) {
    void vscode.window.showInformationMessage(done);
    return;
  }
  const show = vscode.l10n.t('Show notes');
  if ((await vscode.window.showInformationMessage(`${done} ${vscode.l10n.t('{0} note(s) in the log.', warnings.length)}`, show)) === show) outputChannel.show(true);
}

/** Hover on a diagram fence (or line 0 of a diagram file): what the diagram becomes in Word, and why. */
function provideDiagramHover(document: vscode.TextDocument, position: vscode.Position): vscode.Hover | undefined {
  if (isDiagramFilePath(document.uri.fsPath)) {
    if (position.line !== 0) return undefined;
    const plan = planFor(diagramFileSource(document.getText(), document.uri.fsPath));
    return plan ? new vscode.Hover(planHover(plan)) : undefined;
  }
  const block = parseMermaidBlocks(document.getText()).find((b) => b.fenceLine === position.line);
  if (!block) return undefined;
  const plan = planFor(block.source);
  return plan ? new vscode.Hover(planHover(plan), document.lineAt(position.line).range) : undefined;
}

/** The two settings a diagram's lens or hover may offer to turn on (nothing else can be set this way). */
const ENABLEABLE_SETTINGS = new Set(['smartArt.enabled', 'nativeCharts.enabled']);

async function handleEnableSetting(key: string): Promise<void> {
  if (!ENABLEABLE_SETTINGS.has(key)) return;
  await vscode.workspace.getConfiguration('md2nativedocx').update(key, true, vscode.ConfigurationTarget.Global);
  const what = key === 'smartArt.enabled' ? vscode.l10n.t('SmartArt') : vscode.l10n.t('Word charts');
  void vscode.window.showInformationMessage(vscode.l10n.t('{0} enabled for your exports.', what));
}

/** Keeps `md2nativedocx.cursorInMermaidBlock` up to date, for the editor right-click "this diagram" entries. */
function trackCursorInBlock(context: vscode.ExtensionContext): void {
  const update = (editor: vscode.TextEditor | undefined) => {
    const inBlock =
      editor !== undefined &&
      isExportablePath(editor.document.uri.fsPath) &&
      !isDiagramFilePath(editor.document.uri.fsPath) &&
      parseMermaidBlocks(editor.document.getText()).some(
        (b) => editor.selection.active.line >= b.fenceLine && editor.selection.active.line <= b.closingFenceLine,
      );
    void vscode.commands.executeCommand('setContext', 'md2nativedocx.cursorInMermaidBlock', inBlock);
  };
  update(vscode.window.activeTextEditor);
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(update),
    vscode.window.onDidChangeTextEditorSelection((e) => update(e.textEditor)),
  );
}

/** Resolve `md2nativedocx.pandoc.downloadUrl`/`.sha256` into the mirror
 * override passed to {@link ensurePandoc} (missing_pandoc_bugfix.md §7 — lets
 * an IT department mirror Pandoc internally for a firewalled network). Both
 * fields must be set together; `pandocProvisioner.ts` rejects `downloadUrl`
 * that isn't `https://` and still mandates the hash — this only relocates
 * *where* the archive is fetched from, never removes the integrity check. */
function pandocDownloadOverrideSetting(): { downloadUrl: string; sha256: string } | undefined {
  const config = vscode.workspace.getConfiguration('md2nativedocx');
  const url = config.get<string>('pandoc.downloadUrl', '').trim();
  const sha256 = config.get<string>('pandoc.sha256', '').trim();
  if (!url && !sha256) return undefined;
  if (!url || !sha256) {
    outputChannel.appendLine(
      'md2nativedocx.pandoc.downloadUrl and md2nativedocx.pandoc.sha256 must both be set to use an internal mirror — ignoring the half-configured override.',
    );
    return undefined;
  }
  return { downloadUrl: url, sha256 };
}

/** Resolve `mdOrDotnet.downloadUrl`/`.sha512` into the override for
 * {@link ensureDotnet} — same purpose and same mandatory-hash rule as
 * {@link pandocDownloadOverrideSetting} (missing_pandoc_bugfix.md §7). */
function dotnetDownloadOverrideSetting(): { downloadUrl: string; sha512: string } | undefined {
  const config = vscode.workspace.getConfiguration('md2nativedocx');
  const url = config.get<string>('dotnet.downloadUrl', '').trim();
  const sha512 = config.get<string>('dotnet.sha512', '').trim();
  if (!url && !sha512) return undefined;
  if (!url || !sha512) {
    outputChannel.appendLine(
      'md2nativedocx.dotnet.downloadUrl and md2nativedocx.dotnet.sha512 must both be set to use an internal mirror — ignoring the half-configured override.',
    );
    return undefined;
  }
  return { downloadUrl: url, sha512 };
}

/** Resolve a Pandoc binary via {@link ensurePandoc} (the official release for
 * this platform, downloaded and cached once, else `PATH` — see
 * pandocProvisioner.ts), reporting progress into the export's own progress
 * toast. On any failure, log the reason and return `undefined` so the caller
 * falls back to today's behaviour (bare `pandoc` on `PATH`, surfacing the
 * existing `PandocMissingError` UX if that's also unavailable) — automatic
 * setup failing must never leave the user worse off than before it existed. */
async function resolvePandocBin(progress: vscode.Progress<{ message?: string }>): Promise<string | undefined> {
  try {
    const pandocBin = await ensurePandoc(extensionContext.globalStorageUri.fsPath, (event) => {
      if (event.phase === 'downloading') {
        progress.report({
          message: vscode.l10n.t('Setting up Pandoc (one-time download): {0}%', Math.round(event.fraction * 100)),
        });
      } else {
        progress.report({ message: vscode.l10n.t('Setting up Pandoc (one-time download)…') });
      }
    }, pandocDownloadOverrideSetting(), (reason) => {
      outputChannel.appendLine(`Automatic Pandoc setup failed, using the pandoc on PATH until VS Code restarts: ${reason}`);
    });
    progress.report({ message: '' }); // the download is over: back to the bare "Export in progress"
    return pandocBin;
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    outputChannel.appendLine(`Automatic Pandoc setup failed, falling back to PATH: ${detail}`);
    return undefined;
  }
}

/** Resolve `{ dotnetBin, oxmlValidatorDll }` for the Word-compatibility
 * check (ADR 0007 part D), or `undefined` when the setting is off, the
 * vendored DLL isn't present (e.g. a monorepo dev build that never ran
 * `npm run bundle`), or provisioning `dotnet` fails — same
 * "never leave the user worse off than before it existed" rule as
 * {@link resolvePandocBin}: any failure here just means the `.log`'s
 * compatibility section says "not checked", never a failed export. */
async function resolveWordCompatibilityCheck(
  progress: vscode.Progress<{ message?: string }>,
): Promise<{ dotnetBin: string; oxmlValidatorDll: string } | undefined> {
  if (!wordCompatibilityCheckEnabledSetting()) return undefined;
  const oxmlValidatorDll = resolveOxmlValidatorDll();
  if (!oxmlValidatorDll) return undefined;
  try {
    const dotnetBin = await ensureDotnet(extensionContext.globalStorageUri.fsPath, (event) => {
      if (event.phase === 'downloading') {
        progress.report({
          message: vscode.l10n.t('Setting up .NET for the Word compatibility check (one-time download): {0}%', Math.round(event.fraction * 100)),
        });
      } else {
        progress.report({ message: vscode.l10n.t('Setting up .NET for the Word compatibility check (one-time download)…') });
      }
    }, dotnetDownloadOverrideSetting());
    progress.report({ message: '' });
    return { dotnetBin, oxmlValidatorDll };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    outputChannel.appendLine(`Word compatibility check unavailable this export: ${detail}`);
    return undefined;
  }
}

type ExportOutcome =
  | { ok: true; outputPath: string; warningCount: number; logPath: string }
  | { ok: false; error: unknown };

/** The 4-state export UX from docs/specs/UX_SPEC.md Partie 1: repos (nothing shown
 * until triggered) -> en cours (progress toast, never a silent freeze) ->
 * succès (actions that close the loop in one click) | erreur (explicit
 * message + a repair action, never a raw stack trace in the toast).
 *
 * The progress toast only wraps `run()` — resolving (and disappearing) the
 * moment the export itself settles, success or failure. Found while
 * recording the demo GIF: `showInformationMessage` used to be awaited
 * *inside* the withProgress callback, so the spinner stayed on screen until
 * the user clicked an action on the success toast, well after the export had
 * actually finished (visible as two stacked notifications in the recording). */
async function runExportFlow(
  run: (progress: vscode.Progress<{ message?: string }>) => Promise<ExportResult>,
  format: ExportFormat,
  retry?: (outputPath?: string) => Promise<void>,
): Promise<void> {
  const outcome = await vscode.window.withProgress<ExportOutcome>(
    { location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('Export in progress'), cancellable: false },
    async (progress) => {
      try {
        const { outputPath, warningCount, logPath } = await run(progress);
        return { ok: true, outputPath, warningCount, logPath };
      } catch (error) {
        return { ok: false, error };
      }
    },
  );

  if (!outcome.ok) {
    await handleExportError(outcome.error, retry);
    return;
  }

  const openFile = {
    docx: vscode.l10n.t('Open in Word'),
    pptx: vscode.l10n.t('Open in PowerPoint'),
    odt: vscode.l10n.t('Open in LibreOffice'),
    pdf: vscode.l10n.t('Open the PDF'),
    drawio: vscode.l10n.t('Open in draw.io'),
  }[format];
  const revealInExplorer = vscode.l10n.t('Reveal in Explorer');
  const hasWarnings = outcome.warningCount > 0;
  const viewWarnings = vscode.l10n.t('View warnings');
  const message = hasWarnings
    ? vscode.l10n.t('Exported: {0} (with {1} warning(s))', basename(outcome.outputPath), outcome.warningCount)
    : vscode.l10n.t('Exported: {0}', basename(outcome.outputPath));
  const actions = hasWarnings ? [openFile, revealInExplorer, viewWarnings] : [openFile, revealInExplorer];
  const choice = hasWarnings
    ? await vscode.window.showWarningMessage(message, ...actions)
    : await vscode.window.showInformationMessage(message, ...actions);
  if (choice === openFile) {
    const file = vscode.Uri.file(outcome.outputPath);
    // With the draw.io editor installed in VS Code, the diagram opens beside its Markdown; else in the application.
    if (format === 'drawio' && vscode.extensions.getExtension(DRAWIO_EDITOR_ID)) await vscode.commands.executeCommand('vscode.open', file);
    else await vscode.env.openExternal(file);
  } else if (choice === revealInExplorer) {
    await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(outcome.outputPath));
  } else if (choice === viewWarnings) {
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(outcome.logPath));
    await vscode.window.showTextDocument(doc);
  }
}

/**
 * "Open Word Document as Markdown" (ADR 0014 §B): the `.docx` goes through the CLI's way back and the Markdown
 * opens in a new, unsaved editor, so no file next to the document (its original `.md`, often) is ever
 * overwritten. Its pictures, if any, are written in `<document>-images` beside it, where the Markdown names them,
 * and the person is told (§C). Above 50 MB decompressed the person is asked first; above 200 MB the CLI refuses.
 */
async function handleWordToMarkdown(uriArg?: vscode.Uri, allowLarge = false): Promise<void> {
  const target = uriArg ?? (await pickWordDocument());
  if (!target) return;
  const outcome = await vscode.window.withProgress<{ ok: true; result: WordToMarkdownResult } | { ok: false; error: unknown }>(
    { location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('Converting to Markdown…'), cancellable: false },
    async (progress) => {
      try {
        const pandocBin = await resolvePandocBin(progress);
        return { ok: true, result: await wordToMarkdown(target.fsPath, { pandocBin, allowLarge }) };
      } catch (error) {
        return { ok: false, error };
      }
    },
  );
  if (!outcome.ok) {
    await handleWordError(outcome.error, target, (large) => handleWordToMarkdown(target, large || allowLarge));
    return;
  }
  const { markdown, warnings, notes } = outcome.result;
  const doc = await vscode.workspace.openTextDocument({ language: 'markdown', content: markdown });
  await vscode.window.showTextDocument(doc);
  for (const line of [...warnings, ...notes]) outputChannel.appendLine(`${basename(target.fsPath)}: ${line}`);
  const pictures = pictureFileCount(notes);
  if (pictures > 0) {
    void vscode.window.showInformationMessage(
      vscode.l10n.t('{0} picture(s) in the folder {1}. Save the Markdown beside that folder for them to show.', pictures, basename(imageFolderFor(target.fsPath))),
    );
  }
  if (warnings.length > 0) await reportChangedContent(warnings.length);
}

/** Says that a way back from Word changed something; the lines themselves are already in the log. */
async function reportChangedContent(count: number): Promise<void> {
  const viewDetails = vscode.l10n.t('View details');
  const choice = await vscode.window.showWarningMessage(
    vscode.l10n.t('Converted to Markdown, with {0} warning(s): some content could not be kept as it was.', count),
    viewDetails,
  );
  if (choice === viewDetails) outputChannel.show();
}

/**
 * "Check What Markdown Keeps of a Word Document" (ADR 0023 §C): the CLI's `--check`. The answer is a message, its lines
 * in the log; nothing is written.
 */
async function handleCheckWordDocument(uriArg?: vscode.Uri, allowLarge = false): Promise<void> {
  const target = uriArg ?? (await pickWordDocument());
  if (!target) return;
  const name = basename(target.fsPath);
  const outcome = await vscode.window.withProgress<{ ok: true; found: string[] } | { ok: false; error: unknown }>(
    { location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('Checking {0}…', name), cancellable: false },
    async (progress) => {
      try {
        const pandocBin = await resolvePandocBin(progress);
        return { ok: true, found: await checkWordDocument(target.fsPath, { pandocBin, allowLarge }) };
      } catch (error) {
        return { ok: false, error };
      }
    },
  );
  if (!outcome.ok) {
    await handleWordError(outcome.error, target, (large) => handleCheckWordDocument(target, large || allowLarge));
    return;
  }
  const { found } = outcome;
  if (found.length === 0) {
    void vscode.window.showInformationMessage(vscode.l10n.t('Markdown keeps all the content and structure of {0}.', name));
    return;
  }
  for (const line of found) outputChannel.appendLine(`${name}: ${line}`);
  const viewDetails = vscode.l10n.t('View details');
  const choice = await vscode.window.showWarningMessage(vscode.l10n.t('Markdown does not keep all of {0}: {1} point(s).', name, found.length), viewDetails);
  if (choice === viewDetails) outputChannel.show();
}

async function pickWordDocument(): Promise<vscode.Uri | undefined> {
  const picked = await vscode.window.showOpenDialog({ canSelectMany: false, filters: { [vscode.l10n.t('Word document')]: ['docx'] } });
  return picked?.[0];
}

/** A `.docx` that could not be read: above 50 MB the person is asked, then `retry(true)`. */
async function handleWordError(error: unknown, target: vscode.Uri, retry: (allowLarge: boolean) => Promise<void>): Promise<void> {
  if (!(error instanceof WordFileTooLargeError)) {
    await handleExportError(error, () => retry(false));
    return;
  }
  outputChannel.appendLine(error.details || error.message);
  const readAnyway = vscode.l10n.t('Read anyway');
  const choice = await vscode.window.showWarningMessage(
    vscode.l10n.t('{0} is more than 50 MB once decompressed, mostly pictures as a rule. Reading it can take a while. Read it anyway?', basename(target.fsPath)),
    { modal: true },
    readAnyway,
  );
  if (choice === readAnyway) await retry(true);
}

/**
 * "Merge Word Edits into the Original Markdown" (ADR 0015): the edits made in a `.docx` carried into the Markdown it
 * was made from, shown as a comparison, the original on the left and the merged text in a new, unsaved editor on the
 * right. The original is never written to: saving is the person's choice, under the name they want.
 */
async function handleMergeWordEdits(uriArg?: vscode.Uri, originalArg?: vscode.Uri, allowLarge = false): Promise<void> {
  const target = uriArg ?? (await pickWordDocument());
  if (!target) return;
  let source = originalArg;
  if (!source) {
    const folder = vscode.Uri.joinPath(target, '..');
    const found = originalMarkdownFor(target.fsPath, (await vscode.workspace.fs.readDirectory(folder)).map(([name]) => name));
    source = found
      ? vscode.Uri.joinPath(folder, found)
      : (
          await vscode.window.showOpenDialog({
            canSelectMany: false,
            defaultUri: folder,
            title: vscode.l10n.t('Markdown the document was made from'),
            openLabel: vscode.l10n.t('Merge into this file'),
            filters: { Markdown: MARKDOWN_EXTENSIONS.map((ext) => ext.slice(1)) },
          })
        )?.[0];
  }
  if (!source) return;
  const original = source;
  const text = (await vscode.workspace.openTextDocument(original)).getText();
  const outcome = await vscode.window.withProgress<{ ok: true; result: WordMergeResult } | { ok: false; error: unknown }>(
    { location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('Merging Word\'s edits…'), cancellable: false },
    async (progress) => {
      try {
        const options = { pandocBin: await resolvePandocBin(progress), sandbox: sandboxEnabledSetting(), lang: documentLanguageSetting(), allowLarge, footerPageNumber: vscode.workspace.getConfiguration('md2nativedocx').get<boolean>('layout.footerPageNumber') };
        return { ok: true, result: await mergeWordEdits(target.fsPath, { path: original.fsPath, text }, options) };
      } catch (error) {
        return { ok: false, error };
      }
    },
  );
  if (!outcome.ok) {
    await handleWordError(outcome.error, target, (large) => handleMergeWordEdits(target, original, large || allowLarge));
    return;
  }
  const { markdown, applied, warnings, notes } = outcome.result;
  for (const line of [...warnings, ...notes]) outputChannel.appendLine(`${basename(target.fsPath)}: ${line}`);
  const name = basename(original.fsPath);
  if (applied > 0) {
    const merged = await vscode.workspace.openTextDocument({ language: 'markdown', content: markdown });
    await vscode.commands.executeCommand('vscode.diff', original, merged.uri, vscode.l10n.t('{0}: with Word\'s edits', name));
  } else if (warnings.length === 0) {
    void vscode.window.showInformationMessage(vscode.l10n.t('No edit made in Word was found in {0}.', basename(target.fsPath)));
    return;
  }
  if (warnings.length === 0) {
    void vscode.window.showInformationMessage(vscode.l10n.t('{0} change(s) from Word merged. Compare, then save the right-hand side under the name you want.', applied));
    return;
  }
  const viewDetails = vscode.l10n.t('View details');
  const choice = await vscode.window.showWarningMessage(
    vscode.l10n.t('{0} change(s) from Word merged, {1} not carried over or to check. Compare, then save the right-hand side under the name you want.', applied, warnings.length),
    viewDetails,
  );
  if (choice === viewDetails) outputChannel.show();
}

async function handleExportError(err: unknown, retry?: (outputPath?: string) => Promise<void>): Promise<void> {
  if (err instanceof OutputLockedError) {
    outputChannel.appendLine(err.details || err.message);
    const exportAs = vscode.l10n.t('Export as…');
    const choice = await vscode.window.showErrorMessage(
      vscode.l10n.t('{0} is open in Word (or locked): close it, or export under another name.', basename(err.outputPath)),
      exportAs,
    );
    if (choice === exportAs && retry) {
      const target = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(err.outputPath),
        filters: { [extname(err.outputPath).slice(1).toUpperCase()]: [extname(err.outputPath).slice(1)] },
      });
      if (target) await retry(target.fsPath);
    }
    return;
  }
  if (err instanceof PandocMissingError) {
    // Always log the real reason before the toast — otherwise the output
    // channel stays empty and the cause becomes a diagnostic black hole
    // (missing_pandoc_bugfix.md §3).
    outputChannel.appendLine(err.details || err.message);
    const retryAction = vscode.l10n.t('Retry (automatic install)');
    const installManually = vscode.l10n.t('Install manually (requires admin rights)');
    const choice = await vscode.window.showErrorMessage(
      vscode.l10n.t('Pandoc could not be found on this machine.'),
      retryAction,
      installManually,
    );
    if (choice === retryAction && retry) {
      // Re-runs the exact export command (document or block) that failed,
      // which re-invokes resolvePandocBin() -> ensurePandoc() from scratch —
      // the no-elevation auto-provisioning path, unlike the manual install
      // link below (missing_pandoc_bugfix.md §4).
      await retry();
    } else if (choice === installManually) {
      await vscode.env.openExternal(vscode.Uri.parse('https://pandoc.org/installing.html'));
    }
    return;
  }
  if (err instanceof PandocBlockedByPolicyError) {
    // Cause and fix differ fundamentally from a missing binary: retrying
    // won't help until IT changes the policy, so no "retry" action — only
    // "copy the technical details" to paste into a support ticket
    // (missing_pandoc_bugfix.md §6).
    outputChannel.appendLine(err.details || err.message);
    const copyDetails = vscode.l10n.t('Copy technical details');
    const choice = await vscode.window.showErrorMessage(
      vscode.l10n.t(
        "Pandoc execution was blocked by your machine's security policy (AppLocker/SmartScreen). Contact your IT support to request an exception.",
      ),
      copyDetails,
    );
    if (choice === copyDetails) {
      await vscode.env.clipboard.writeText(`${err.details || err.message}\n\n${err.stack || ''}`);
    }
    return;
  }
  if (err instanceof BrowserMissingError) {
    outputChannel.appendLine(err.details || err.message);
    void vscode.window.showErrorMessage(
      vscode.l10n.t('A PDF is printed by Edge, Chrome or Chromium, and none was found on this machine. Install one, or export to Word and save as PDF from Word.'),
    );
    return;
  }
  if (err instanceof BlockNotFoundError) {
    void vscode.window.showErrorMessage(
      vscode.l10n.t('This mermaid block could not be found — the document may have changed.'),
    );
    return;
  }
  if (err instanceof ExportFailedError) {
    outputChannel.appendLine(err.details || err.message);
    const viewLogs = vscode.l10n.t('View logs');
    const choice = await vscode.window.showErrorMessage(vscode.l10n.t('Export failed: {0}', err.message), viewLogs);
    if (choice === viewLogs) outputChannel.show();
    return;
  }
  const message = err instanceof Error ? err.message : String(err);
  outputChannel.appendLine(message);
  const viewLogs = vscode.l10n.t('View logs');
  const choice = await vscode.window.showErrorMessage(vscode.l10n.t('Export failed: {0}', message), viewLogs);
  if (choice === viewLogs) outputChannel.show();
}
