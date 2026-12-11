import * as vscode from 'vscode';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isExportablePath } from './mermaidBlocks';
import { ProcessPandoc } from './previewPandoc';

/**
 * The live Word preview (UX_SPEC.md, Phase 2.5): the document the export writes, drawn beside the editor and
 * kept up to date as the person types, at the same place as the editor both ways. The site's preview, reused
 * as is: its engine (`packages/web/src/preview-engine.mjs`, dist/preview/engine.cjs) with the Pandoc program
 * instead of `pandoc.wasm` (previewPandoc.ts), and its page (`preview-page.mjs`, `preview.css`) in a webview.
 *
 * - While typing, only the sections whose text changed are drawn again; a document with footnotes, citations
 *   or cross-references is drawn once more as a whole when the person pauses, which numbers them as the
 *   `.docx` does.
 * - One preview, which follows the Markdown editor the person is in, as VS Code's own Markdown preview does.
 * - Open again when VS Code starts again (WordPreview.serializer): the webview keeps the document's URI in its
 *   state, and the panel is restored on it if the document can still be opened.
 *
 * **Read-only, strictly** (UX_SPEC.md: "la limite à ne pas franchir"): nothing in the preview edits the
 * Markdown or the drawing. A click there only moves the editor's caret to the place clicked.
 *
 * The HTML comes from the person's Markdown: the engine drops raw HTML and images, Pandoc runs sandboxed
 * (previewPandoc.ts), and the webview's policy allows no script but the extension's own (by nonce), no
 * request but its style sheet, and images only as `data:`.
 */

/** What the panel needs from the extension. */
export interface PreviewHost {
  /** The Pandoc program, provisioned as for an export (its one-time download reported in `progress`);
   * `undefined` for `pandoc` on `PATH`. */
  pandocBin(progress: vscode.Progress<{ message?: string }>): Promise<string | undefined>;
  /** The engine's options from the settings (SmartArt, its look, the document language). */
  options(): PreviewOptions;
  log(line: string): void;
}

export interface PreviewOptions {
  smartArt: boolean;
  smartArtStyle?: string;
  lang?: string;
}

interface PreviewSection {
  key: string;
  line: number;
  html?: string;
}

interface Previewer {
  sections(markdown: string, options: PreviewOptions, known: ReadonlySet<string>): Promise<PreviewSection[]>;
  whole(markdown: string, options: PreviewOptions): Promise<string>;
}

interface PreviewEngine {
  createPreviewer(pandoc: ProcessPandoc, assets: Record<string, string>): Previewer;
  needsWholeDocument(markdown: string): boolean;
}

/** Typing pauses this long (ms) before the changed sections are drawn again. */
const TYPING_DELAY = 120;
/** And this long before a document numbered across sections is drawn again as a whole. */
const WHOLE_DELAY = 900;
/** A scroll made by the preview is not echoed back for this long (ms). */
const ECHO_GUARD = 180;

/** Also in package.json's `onWebviewPanel:` activation event, which restores the panel at startup. */
export const VIEW_TYPE = 'md2nativedocx.preview';

/**
 * What the export takes (isExportablePath in mermaidBlocks.ts): Markdown, Quarto, and a Mermaid file, which the
 * engine reads as one diagram (a diagram without its fence is fenced again, diagram-input.mjs).
 */
export function isPreviewable(document: vscode.TextDocument): boolean {
  return ['markdown', 'quarto', 'mermaid'].includes(document.languageId) || isExportablePath(document.fileName);
}

let engine: PreviewEngine | undefined;
/** Loaded on first use: ~1.4 MB of core, clipboard and engine. */
function loadEngine(): PreviewEngine {
  // Built by scripts/bundle-preview.mjs.
  // eslint-disable-next-line @typescript-eslint/no-require-imports, security/detect-non-literal-require -- CommonJS bundle loaded at runtime; the path is join(__dirname, constants), never user input
  engine ??= require(join(__dirname, 'preview', 'engine.cjs')) as PreviewEngine;
  return engine;
}

export class WordPreview implements vscode.Disposable {
  private static current: WordPreview | undefined;

  /** Shows the preview of `document` beside its editor, creating it if needed. */
  static show(context: vscode.ExtensionContext, host: PreviewHost, document: vscode.TextDocument): void {
    if (WordPreview.current) {
      WordPreview.current.panel.reveal(vscode.ViewColumn.Beside, true);
      WordPreview.current.follow(document);
      return;
    }
    const root = previewRoot(context);
    const panel = vscode.window.createWebviewPanel(
      VIEW_TYPE,
      title(document),
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      { enableFindWidget: true, ...webviewOptions(root) },
    );
    WordPreview.current = new WordPreview(panel, root, host, document);
  }

  /**
   * Restores the preview VS Code kept open from the last session, on the document the webview's state names.
   * A document that cannot be opened any more (deleted, an untitled one) closes the panel instead.
   */
  static serializer(context: vscode.ExtensionContext, host: PreviewHost): vscode.WebviewPanelSerializer {
    return {
      async deserializeWebviewPanel(panel: vscode.WebviewPanel, state: unknown): Promise<void> {
        const uri = (state as { uri?: unknown } | undefined)?.uri;
        let document: vscode.TextDocument | undefined;
        if (typeof uri === 'string') {
          try {
            document = await vscode.workspace.openTextDocument(vscode.Uri.parse(uri, true));
          } catch (err) {
            // The file is gone or cannot be read: nothing to preview, the panel closes below.
            host.log(`Preview not restored: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
        if (!document || !isPreviewable(document) || WordPreview.current) {
          panel.dispose();
          return;
        }
        const root = previewRoot(context);
        panel.webview.options = webviewOptions(root);
        panel.title = title(document);
        WordPreview.current = new WordPreview(panel, root, host, document);
      },
    };
  }

  private readonly disposables: vscode.Disposable[] = [];
  private pandoc: ProcessPandoc | undefined;
  private previewer: Previewer | undefined;
  private typingTimer: NodeJS.Timeout | undefined;
  private wholeTimer: NodeJS.Timeout | undefined;
  /** The drawing asked for last and not yet started: only the latest text is worth drawing. */
  private pending: 'sections' | 'whole' | undefined;
  private running = false;
  /** The keys of the sections the webview shows, as last sent. */
  private shown = new Set<string>();
  /** The text last drawn, to skip drawing the same again. */
  private drawnText: string | undefined;
  private movedByPreview = 0;
  private lastCaretLine = -1;

  private constructor(
    private readonly panel: vscode.WebviewPanel,
    root: vscode.Uri,
    private readonly host: PreviewHost,
    private document: vscode.TextDocument,
  ) {
    panel.iconPath = vscode.Uri.joinPath(root, '..', '..', 'icon.png');
    panel.webview.html = pageHtml(panel.webview, root);
    this.disposables.push(
      panel.onDidDispose(() => this.dispose()),
      panel.webview.onDidReceiveMessage((message: unknown) => this.receive(message)),
      vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document === this.document) this.typed();
      }),
      vscode.window.onDidChangeActiveTextEditor((editor) => {
        if (editor && isPreviewable(editor.document)) this.follow(editor.document);
      }),
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration('md2nativedocx')) this.redraw();
      }),
      vscode.window.onDidChangeTextEditorVisibleRanges((event) => {
        if (event.textEditor.document !== this.document || Date.now() - this.movedByPreview < ECHO_GUARD) return;
        const top = event.visibleRanges[0]?.start.line;
        if (top !== undefined) this.post({ type: 'scroll', line: top, mark: false });
      }),
      vscode.window.onDidChangeTextEditorSelection((event) => {
        if (event.textEditor.document !== this.document || event.kind === vscode.TextEditorSelectionChangeKind.Command) return;
        const line = event.selections[0]?.active.line;
        if (line === undefined || line === this.lastCaretLine) return;
        this.lastCaretLine = line;
        this.post({ type: 'scroll', line, mark: true });
      }),
    );
  }

  /** Shows `document` from now on. */
  private follow(document: vscode.TextDocument): void {
    if (document === this.document) return;
    this.document = document;
    this.panel.title = title(document);
    this.post({ type: 'document', uri: document.uri.toString() });
    this.redraw();
  }

  /** Everything drawn again: another document, other settings, or a webview that started over. */
  private redraw(): void {
    clearTimeout(this.typingTimer);
    clearTimeout(this.wholeTimer);
    this.drawnText = undefined;
    this.lastCaretLine = -1;
    this.request('whole');
  }

  private typed(): void {
    clearTimeout(this.typingTimer);
    clearTimeout(this.wholeTimer);
    this.typingTimer = setTimeout(() => {
      this.request('sections');
      if (engine?.needsWholeDocument(this.document.getText())) this.wholeTimer = setTimeout(() => this.request('whole'), WHOLE_DELAY);
    }, TYPING_DELAY);
  }

  private request(mode: 'sections' | 'whole'): void {
    // A whole drawing asked for while sections wait serves both.
    this.pending = this.pending === 'whole' ? 'whole' : mode;
    if (!this.running) void this.run();
  }

  private async run(): Promise<void> {
    this.running = true;
    try {
      while (this.pending) {
        const mode = this.pending;
        this.pending = undefined;
        await this.draw(mode);
      }
    } finally {
      this.running = false;
    }
  }

  private async draw(mode: 'sections' | 'whole'): Promise<void> {
    const markdown = this.document.getText();
    const lines = this.document.lineCount;
    if (!markdown.trim()) {
      this.drawnText = markdown;
      this.shown = new Set();
      this.post({ type: 'placeholder', text: vscode.l10n.t('Nothing to preview yet: the document is empty.'), lines });
      return;
    }
    if (mode === 'sections' && markdown === this.drawnText) return;
    try {
      const previewer = await this.ensurePreviewer();
      const options = this.host.options();
      const started = Date.now();
      if (mode === 'whole') {
        const html = await previewer.whole(markdown, options);
        this.shown = new Set([...html.matchAll(/data-key="([0-9a-z]+)"/g)].map((m) => m[1] as string));
        this.post({ type: 'whole', html, lines });
      } else {
        const sections = await previewer.sections(markdown, options, this.shown);
        this.shown = new Set(sections.map((s) => s.key));
        this.post({ type: 'sections', sections, lines });
      }
      this.drawnText = markdown;
      this.host.log(`Preview (${mode}) of ${this.document.fileName} in ${Date.now() - started} ms`);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      this.host.log(`Preview failed: ${detail}`);
      this.drawnText = undefined;
      // A drawing already shown stays: an error while typing (an unfinished construct) is usually brief.
      if (this.shown.size === 0) this.post({ type: 'placeholder', text: failure(err), error: true, lines });
    }
  }

  private async ensurePreviewer(): Promise<Previewer> {
    if (this.previewer) return this.previewer;
    const bin =
      (await vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title: vscode.l10n.t('Word preview') }, (progress) => this.host.pandocBin(progress))) ??
      'pandoc';
    const { createPreviewer } = loadEngine();
    const root = join(__dirname, 'preview');
    const filter = (name: string): string => readFileSync(join(root, name), 'utf8');
    this.pandoc = new ProcessPandoc(bin);
    this.previewer = createPreviewer(this.pandoc, {
      calloutsFilter: filter('callouts.lua'),
      crossrefsFilter: filter('crossrefs.lua'),
      criticFilter: filter('criticmarkup.lua'),
      citationsFilter: filter('citations.lua'),
    });
    return this.previewer;
  }

  private receive(message: unknown): void {
    const m = message as { type?: string; line?: unknown; href?: unknown };
    if (m.type === 'ready') {
      // A new page (the panel was created, or hidden and shown again): it shows nothing yet.
      this.shown = new Set();
      this.post({ type: 'document', uri: this.document.uri.toString() });
      this.redraw();
    } else if (m.type === 'need-whole') {
      this.redraw();
    } else if (m.type === 'top' && typeof m.line === 'number') {
      const editor = this.editor();
      if (!editor) return;
      this.movedByPreview = Date.now();
      const line = Math.min(Math.max(Math.round(m.line), 0), this.document.lineCount - 1);
      editor.revealRange(new vscode.Range(line, 0, line, 0), vscode.TextEditorRevealType.AtTop);
    } else if (m.type === 'reveal' && typeof m.line === 'number') {
      const line = Math.min(Math.max(Math.round(m.line), 0), this.document.lineCount - 1);
      const at = new vscode.Position(line, 0);
      this.lastCaretLine = line;
      void vscode.window.showTextDocument(this.document, {
        viewColumn: this.editor()?.viewColumn,
        selection: new vscode.Selection(at, at),
      });
    } else if (m.type === 'open' && typeof m.href === 'string' && /^https?:\/\//i.test(m.href)) {
      // Through VS Code, which asks the person before opening a site they have not trusted.
      void vscode.env.openExternal(vscode.Uri.parse(m.href, true));
    }
  }

  /** The visible editor of the document previewed. */
  private editor(): vscode.TextEditor | undefined {
    return vscode.window.visibleTextEditors.find((e) => e.document === this.document);
  }

  private post(message: Record<string, unknown>): void {
    void this.panel.webview.postMessage(message);
  }

  dispose(): void {
    if (WordPreview.current === this) WordPreview.current = undefined;
    clearTimeout(this.typingTimer);
    clearTimeout(this.wholeTimer);
    this.pending = undefined;
    this.pandoc?.dispose();
    for (const d of this.disposables.splice(0)) d.dispose();
    this.panel.dispose();
  }
}

function previewRoot(context: vscode.ExtensionContext): vscode.Uri {
  return vscode.Uri.joinPath(context.extensionUri, 'dist', 'preview');
}

function webviewOptions(root: vscode.Uri): vscode.WebviewOptions {
  return { enableScripts: true, localResourceRoots: [root] };
}

function title(document: vscode.TextDocument): string {
  const name = document.uri.path.split('/').pop() ?? document.fileName;
  return vscode.l10n.t('Word preview: {0}', name);
}

function failure(err: unknown): string {
  const code = (err as NodeJS.ErrnoException | undefined)?.code;
  if (code === 'ENOENT') return vscode.l10n.t('The preview needs Pandoc, which is not installed and could not be set up. Export once to see why.');
  return vscode.l10n.t('The preview could not be drawn: {0}', err instanceof Error ? err.message : String(err));
}

/** The webview's page: preview.html of the site, with the extension's script by nonce. */
function pageHtml(webview: vscode.Webview, root: vscode.Uri): string {
  const nonce = randomBytes(16).toString('base64');
  const css = webview.asWebviewUri(vscode.Uri.joinPath(root, 'preview.css'));
  const script = webview.asWebviewUri(vscode.Uri.joinPath(root, 'webview.js'));
  const lang = vscode.env.language.replace(/[^A-Za-z0-9-]/g, '');
  // Inline styles are allowed: the preview's HTML carries them (diagram text boxes, callouts).
  const policy = `default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; img-src data:; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'`;
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="${policy}">
  <meta name="referrer" content="no-referrer">
  <link rel="stylesheet" href="${css.toString()}">
</head>
<body>
  <article class="page" id="page"><p class="placeholder">${escapeHtml(vscode.l10n.t('Drawing the preview…'))}</p></article>
  <script nonce="${nonce}" src="${script.toString()}"></script>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
