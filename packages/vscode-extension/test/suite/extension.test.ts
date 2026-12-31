import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';

const EXTENSION_ID = 'md2nativedocx.md2nativedocx';
const FIXTURES_DIR = path.join(__dirname, '..', '..', '..', 'test', 'fixtures');
const FIXTURE = path.join(FIXTURES_DIR, 'sample.md');
const PLAIN_FIXTURE = path.join(FIXTURES_DIR, 'plain.md');
const MMD_FIXTURE = path.join(FIXTURES_DIR, 'diagram.mmd');
const QMD_FIXTURE = path.join(FIXTURES_DIR, 'sample.qmd');

async function codeLensesFor(uri: vscode.Uri): Promise<vscode.CodeLens[]> {
  const doc = await vscode.workspace.openTextDocument(uri);
  await vscode.window.showTextDocument(doc);
  for (let i = 0; i < 20; i++) {
    const lenses = (await vscode.commands.executeCommand<vscode.CodeLens[]>(
      'vscode.executeCodeLensProvider',
      doc.uri,
    )) ?? [];
    if (lenses.length > 0) return lenses;
    await new Promise((r) => setTimeout(r, 250));
  }
  return [];
}

/** Windows may hold a file a moment after its process ends: retried, so that it never hides a test's own result. */
function removeFolder(dir: string): void {
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}

/** The export writes its `.log` after the `.docx`: what it leaves in `dir` is complete once the log is there. */
async function exportFinished(dir: string): Promise<void> {
  for (let i = 0; i < 100 && !fs.readdirSync(dir).some((name) => name.endsWith('.log')); i++) await new Promise((r) => setTimeout(r, 250));
}

suite('md2nativedocx extension host', () => {
  // The export tests look for the file by its plain name (`report.docx`): exports are named with the date and
  // time by default since 0.19.0 (outputFileName.ts, unit-tested there), so the suite turns that off.
  suiteSetup(async () => {
    await vscode.workspace.getConfiguration('md2nativedocx').update('timestampExports', false, vscode.ConfigurationTarget.Global);
  });
  suiteTeardown(async () => {
    await vscode.workspace.getConfiguration('md2nativedocx').update('timestampExports', undefined, vscode.ConfigurationTarget.Global);
  });

  test('opens the Word preview beside a Markdown file, once', async () => {
    const doc = await vscode.workspace.openTextDocument(FIXTURE);
    await vscode.window.showTextDocument(doc);
    const previews = (): vscode.Tab[] =>
      vscode.window.tabGroups.all
        .flatMap((group) => group.tabs)
        .filter((tab) => tab.input instanceof vscode.TabInputWebview && tab.input.viewType.endsWith('md2nativedocx.preview'));
    await vscode.commands.executeCommand('md2nativedocx.showPreview');
    assert.equal(previews().length, 1, 'no preview tab');
    await vscode.commands.executeCommand('md2nativedocx.showPreview', vscode.Uri.file(PLAIN_FIXTURE));
    assert.equal(previews().length, 1, 'a second preview was opened instead of the first following the file');
    await vscode.window.tabGroups.close(previews());
  });

  test('activates and registers its commands', async () => {
    const ext = vscode.extensions.getExtension(EXTENSION_ID);
    assert.ok(ext, `extension ${EXTENSION_ID} not found — check publisher/name in package.json`);
    await ext.activate();
    assert.equal(ext.isActive, true);

    const commands = await vscode.commands.getCommands(true);
    assert.ok(commands.includes('md2nativedocx.exportDocument'), 'exportDocument command missing');
    for (const id of ['exportBlock', 'exportDocumentPdf', 'exportDocumentPptx', 'exportBlockDocx', 'exportBlockPdf', 'exportBlockPptx', 'exportDocumentDrawio', 'exportBlockDrawio', 'openSettings', 'showPreview']) {
      assert.ok(commands.includes(`md2nativedocx.${id}`), `${id} command missing`);
    }
  });

  test('document line at the top (Word, PDF, PowerPoint, Settings) plus "Export this diagram…" above the block', async () => {
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(FIXTURE));
    await vscode.window.showTextDocument(doc);

    // CodeLens resolution is async and provider-driven by VS Code itself —
    // retry briefly rather than assume the first query already has results.
    let lenses: vscode.CodeLens[] = [];
    for (let i = 0; i < 20; i++) {
      lenses = (await vscode.commands.executeCommand<vscode.CodeLens[]>(
        'vscode.executeCodeLensProvider',
        doc.uri,
      )) ?? [];
      if (lenses.length > 0) break;
      await new Promise((r) => setTimeout(r, 250));
    }

    const top = lenses.filter((l) => l.range.start.line === 0).map((l) => l.command?.command).sort();
    assert.deepEqual(top, ['md2nativedocx.exportDocument', 'md2nativedocx.exportDocumentPdf', 'md2nativedocx.exportDocumentPptx', 'md2nativedocx.openSettings']);
    const onBlock = lenses.filter((l) => l.range.start.line > 0);
    assert.equal(onBlock.length, 3, 'what the diagram becomes + Export this diagram… + Copy for Word');
    assert.ok(onBlock.some((l) => l.command?.command === 'md2nativedocx.exportBlock'));
    assert.ok(onBlock.some((l) => l.command?.command === 'md2nativedocx.copyBlockForWord'));
    // Default settings (SmartArt on since the UX review, D1) on `A --> B`: a SmartArt process, plain text.
    const plan = onBlock.find((l) => l.command?.command === '');
    assert.match(plan?.command?.title ?? '', /SmartArt/);
    assert.equal(plan?.command?.command, '');
  });

  test('hovering the ```mermaid line explains what the diagram becomes in Word', async () => {
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(FIXTURE));
    await vscode.window.showTextDocument(doc);
    const fence = doc.getText().split('\n').findIndex((l) => l.startsWith('```mermaid'));
    const hovers = (await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', doc.uri, new vscode.Position(fence, 3))) ?? [];
    const text = hovers.flatMap((h) => h.contents.map((c) => (typeof c === 'string' ? c : c.value))).join('\n');
    assert.match(text, /Flowchart/);
    assert.match(text, /SmartArt/);
  });

  test('a Markdown document with no mermaid block: Word, PDF, PowerPoint and Settings', async () => {
    const lenses = await codeLensesFor(vscode.Uri.file(PLAIN_FIXTURE));
    assert.deepEqual(lenses.map((l) => l.command?.command).sort(), ['md2nativedocx.exportDocument', 'md2nativedocx.exportDocumentPdf', 'md2nativedocx.exportDocumentPptx', 'md2nativedocx.openSettings']);
  });

  test('a .mmd file opens as the mermaid language, so it activates the extension on its own', async () => {
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(MMD_FIXTURE));
    assert.equal(doc.languageId, 'mermaid');
  });

  test('a raw .mmd file: Word, PDF, PowerPoint and Settings at the top', async () => {
    const lenses = await codeLensesFor(vscode.Uri.file(MMD_FIXTURE));
    assert.deepEqual(
      lenses.map((l) => l.command?.command).sort(),
      ['', 'md2nativedocx.exportDocument', 'md2nativedocx.exportDocumentPdf', 'md2nativedocx.exportDocumentPptx', 'md2nativedocx.openSettings'],
      'the .mmd diagram\'s own "what it becomes" lens sits on line 0 too',
    );
  });

  test('a Quarto (.qmd) document gets the same lenses, YAML front matter included', async () => {
    const lenses = await codeLensesFor(vscode.Uri.file(QMD_FIXTURE));
    const top = lenses.filter((l) => l.range.start.line === 0).map((l) => l.command?.command).sort();
    assert.deepEqual(top, ['md2nativedocx.exportDocument', 'md2nativedocx.exportDocumentPdf', 'md2nativedocx.exportDocumentPptx', 'md2nativedocx.openSettings']);
    assert.ok(lenses.some((l) => l.command?.command === 'md2nativedocx.exportBlock' && l.range.start.line > 0));
  });

  test('settings come in six titled sections, SmartArt and native charts on by default', async () => {
    const ext = vscode.extensions.getExtension(EXTENSION_ID);
    assert.ok(ext);
    const sections = ext.packageJSON.contributes.configuration as Array<{ id: string; properties: Record<string, { default?: unknown }> }>;
    assert.deepEqual(
      sections.map((sec) => sec.id),
      ['md2nativedocx.output', 'md2nativedocx.diagrams', 'md2nativedocx.layout', 'md2nativedocx.typography', 'md2nativedocx.structure', 'md2nativedocx.advanced'],
    );
    const config = vscode.workspace.getConfiguration('md2nativedocx');
    assert.equal(config.get('smartArt.enabled'), true);
    assert.equal(config.get('nativeCharts.enabled'), true);
  });

  test('right-click (Explorer, editor, tab bar) opens an md2nativedocx submenu for every file it converts', async () => {
    const ext = vscode.extensions.getExtension(EXTENSION_ID);
    assert.ok(ext);
    const contributes = ext.packageJSON.contributes as {
      menus?: Record<string, Array<{ command?: string; submenu?: string; when?: string }>>;
    };
    for (const place of ['explorer/context', 'editor/context', 'editor/title/context']) {
      const entry = contributes.menus?.[place]?.find((e) => e.submenu === 'md2nativedocx.submenu');
      assert.ok(entry, `expected the submenu in ${place}`);
      const pattern = /^resourceExtname =~ \/(.+)\/i$/.exec(entry?.when ?? '')?.[1];
      assert.ok(pattern, `${place}: "when" should test the file extension with a regular expression`);
      const covers = new RegExp(pattern, 'i');
      for (const extName of ['.md', '.markdown', '.mdown', '.mkd', '.mkdn', '.qmd', '.Rmd', '.mmd', '.mermaid', '.puml', '.plantuml']) {
        assert.ok(covers.test(extName), `${place}: "when" should cover ${extName}`);
      }
      assert.ok(!covers.test('.txt') && !covers.test('.docx'), `${place}: "when" should leave other files alone`);
    }
    const items = (contributes.menus?.['md2nativedocx.submenu'] ?? []).map((e) => e.command);
    assert.deepEqual(items, [
      'md2nativedocx.showPreview',
      'md2nativedocx.exportDocument',
      'md2nativedocx.exportDocumentPdf',
      'md2nativedocx.exportDocumentPptx',
      'md2nativedocx.exportDocumentOdt',
      'md2nativedocx.exportDocumentDrawio',
      'md2nativedocx.exportBlockDocx',
      'md2nativedocx.exportBlockPdf',
      'md2nativedocx.exportBlockPptx',
      'md2nativedocx.exportBlockOdt',
      'md2nativedocx.exportBlockDrawio',
      'md2nativedocx.copyBlockForWord',
      'md2nativedocx.pasteWordAsMarkdown',
      'md2nativedocx.openSettings',
    ]);
    // The preview's tab and page: what the whole document can become.
    const onTab = contributes.menus?.['editor/title/context']?.find((e) => e.submenu === 'md2nativedocx.previewSubmenu');
    assert.equal(onTab?.when, "resourceScheme == 'webview-panel' && activeWebviewPanelId == 'md2nativedocx.preview'");
    const onPage = contributes.menus?.['webview/context']?.find((e) => e.submenu === 'md2nativedocx.previewSubmenu');
    assert.equal(onPage?.when, "webviewId == 'md2nativedocx.preview'");
    assert.deepEqual((contributes.menus?.['md2nativedocx.previewSubmenu'] ?? []).map((e) => e.command), [
      'md2nativedocx.exportDocument',
      'md2nativedocx.copyDocumentForWord',
      'md2nativedocx.exportDocumentPdf',
      'md2nativedocx.exportDocumentPptx',
      'md2nativedocx.exportDocumentOdt',
      'md2nativedocx.exportDocumentDrawio',
      'md2nativedocx.openSettings',
    ]);
    // A .drawio becomes a Word or a LibreOffice document only (ADR 0017), from the file or its tab.
    for (const place of ['explorer/context', 'editor/context', 'editor/title/context']) {
      const entry = contributes.menus?.[place]?.find((e) => e.submenu === 'md2nativedocx.drawioSubmenu');
      assert.equal(entry?.when, 'resourceExtname =~ /^\\.drawio$/i', place);
    }
    assert.deepEqual((contributes.menus?.['md2nativedocx.drawioSubmenu'] ?? []).map((e) => e.command), [
      'md2nativedocx.exportDocument',
      'md2nativedocx.exportDocumentOdt',
      'md2nativedocx.openSettings',
    ]);
    // A .docx gets its own entry, the way back to Markdown, not the export submenu.
    const back = contributes.menus?.['explorer/context']?.find((e) => e.command === 'md2nativedocx.wordToMarkdown');
    assert.equal(back?.when, 'resourceExtname == .docx');
    const merge = contributes.menus?.['explorer/context']?.find((e) => e.command === 'md2nativedocx.mergeWordEdits');
    assert.equal(merge?.when, 'resourceExtname == .docx');
    const check = contributes.menus?.['explorer/context']?.find((e) => e.command === 'md2nativedocx.checkWordDocument');
    assert.equal(check?.when, 'resourceExtname == .docx');
  });

  test('exportDocumentPptx command writes a real deck for a Markdown file with a diagram', async () => {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md2nativedocx-pptx-suite-'));
    const mdCopy = path.join(outDir, 'deck.md');
    fs.copyFileSync(FIXTURE, mdCopy);
    try {
      // Not awaited: the command only resolves once its success toast is dismissed.
      void vscode.commands.executeCommand('md2nativedocx.exportDocumentPptx', vscode.Uri.file(mdCopy));
      const out = path.join(outDir, 'deck.pptx');
      for (let i = 0; i < 100 && !fs.existsSync(out); i++) await new Promise((r) => setTimeout(r, 250));
      assert.ok(fs.existsSync(out), 'expected deck.pptx next to the source');
    } finally {
      removeFolder(outDir);
    }
  });

  test('exportDocumentOdt command writes a real .odt with native LibreOffice shapes', async () => {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md2nativedocx-odt-suite-'));
    const mdCopy = path.join(outDir, 'report.md');
    fs.copyFileSync(FIXTURE, mdCopy);
    try {
      // Not awaited: the command only resolves once its success toast is dismissed.
      void vscode.commands.executeCommand('md2nativedocx.exportDocumentOdt', vscode.Uri.file(mdCopy));
      const out = path.join(outDir, 'report.odt');
      for (let i = 0; i < 100 && !fs.existsSync(out); i++) await new Promise((r) => setTimeout(r, 250));
      assert.ok(fs.existsSync(out), 'expected report.odt next to the source');
    } finally {
      removeFolder(outDir);
    }
  });

  test('exportDocumentPdf command writes a real PDF', async () => {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md2nativedocx-pdf-suite-'));
    const mdCopy = path.join(outDir, 'report.md');
    fs.copyFileSync(FIXTURE, mdCopy);
    try {
      // Not awaited: the command only resolves once its success toast is dismissed.
      void vscode.commands.executeCommand('md2nativedocx.exportDocumentPdf', vscode.Uri.file(mdCopy));
      const out = path.join(outDir, 'report.pdf');
      for (let i = 0; i < 100 && !fs.existsSync(out); i++) await new Promise((r) => setTimeout(r, 250));
      assert.ok(fs.existsSync(out), 'expected report.pdf next to the source');
      assert.equal(fs.readFileSync(out).subarray(0, 5).toString('latin1'), '%PDF-');
    } finally {
      removeFolder(outDir);
    }
  });

  test('wordToMarkdown opens a .docx as Markdown in a new, unsaved editor, and writes only its pictures', async function () {
    this.timeout(120_000); // an export to .docx, then the way back: two Pandoc runs
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md2nativedocx-back-suite-'));
    const mdCopy = path.join(outDir, 'report.md');
    fs.writeFileSync(mdCopy, `${fs.readFileSync(FIXTURE, 'utf8').trimEnd()}\n\nA ![photo](photo.png) here.\n`);
    const photo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    fs.writeFileSync(path.join(outDir, 'photo.png'), photo);
    try {
      void vscode.commands.executeCommand('md2nativedocx.exportDocument', vscode.Uri.file(mdCopy));
      const docx = path.join(outDir, 'report.docx');
      for (let i = 0; i < 100 && !fs.existsSync(docx); i++) await new Promise((r) => setTimeout(r, 250));
      assert.ok(fs.existsSync(docx), 'expected report.docx to be exported first');
      await exportFinished(outDir);
      const before = fs.readdirSync(outDir).sort();

      void vscode.commands.executeCommand('md2nativedocx.wordToMarkdown', vscode.Uri.file(docx));
      let editor: vscode.TextEditor | undefined;
      for (let i = 0; i < 100; i++) {
        editor = vscode.window.activeTextEditor;
        if (editor?.document.isUntitled && editor.document.languageId === 'markdown') break;
        await new Promise((r) => setTimeout(r, 250));
      }
      assert.ok(editor?.document.isUntitled, 'expected a new, unsaved editor');
      assert.equal(editor.document.languageId, 'markdown');
      assert.match(editor.document.getText(), /```mermaid/);
      assert.match(editor.document.getText(), /A !\[photo\]\(report-images\/image-1\.png\) here\./);
      assert.deepEqual(fs.readdirSync(outDir).sort(), [...before, 'report-images'].sort(), 'only the pictures written next to the .docx');
      assert.deepEqual(fs.readFileSync(path.join(outDir, 'report-images', 'image-1.png')), photo);
      await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
    } finally {
      removeFolder(outDir);
    }
  });

  test('mergeWordEdits compares the original with its merge, in an unsaved editor, and writes no file', async function () {
    this.timeout(180_000); // an export, then three conversions and readings
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md2nativedocx-merge-suite-'));
    const original = path.join(outDir, 'report.md');
    const text = fs.readFileSync(FIXTURE, 'utf8');
    // The document is made from a text with one paragraph more: what a person would have added in Word.
    const longer = path.join(outDir, 'longer.md');
    fs.writeFileSync(longer, `${text.trimEnd()}\n\nA paragraph typed in Word.\n`);
    try {
      void vscode.commands.executeCommand('md2nativedocx.exportDocument', vscode.Uri.file(longer));
      const exported = path.join(outDir, 'longer.docx');
      for (let i = 0; i < 200 && !fs.existsSync(exported); i++) await new Promise((r) => setTimeout(r, 250));
      assert.ok(fs.existsSync(exported), 'expected longer.docx to be exported first');
      const docx = path.join(outDir, 'report 2026-12-12 21-19.docx');
      fs.copyFileSync(exported, docx);
      fs.writeFileSync(original, text);
      await exportFinished(outDir);
      const before = fs.readdirSync(outDir).sort();

      void vscode.commands.executeCommand('md2nativedocx.mergeWordEdits', vscode.Uri.file(docx));
      const inDiff = () => {
        const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
        return input instanceof vscode.TabInputTextDiff ? input : undefined;
      };
      for (let i = 0; i < 400 && !inDiff(); i++) await new Promise((r) => setTimeout(r, 250));
      const diff = inDiff();
      assert.ok(diff, 'expected a comparison');
      assert.equal(path.basename(diff.original.fsPath), 'report.md');
      assert.equal(diff.modified.scheme, 'untitled');
      const merged = await vscode.workspace.openTextDocument(diff.modified);
      assert.match(merged.getText(), /A paragraph typed in Word\./);
      assert.equal(fs.readFileSync(original, 'utf8'), text);
      assert.deepEqual(fs.readdirSync(outDir).sort(), before, 'nothing written next to the .docx');
      await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
    } finally {
      removeFolder(outDir);
    }
  });

  test('exportDocument command exports a real .docx for a .qmd file, named after it (not "*.qmd.docx")', async () => {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md2nativedocx-qmd-suite-'));
    const qmdCopy = path.join(outDir, 'report.qmd');
    fs.copyFileSync(QMD_FIXTURE, qmdCopy);
    try {
      // Same invocation shape as a right-click "Export to Word" in the
      // Explorer/editor/tab-bar context menu.
      void vscode.commands.executeCommand('md2nativedocx.exportDocument', vscode.Uri.file(qmdCopy));
      const expected = path.join(outDir, 'report.docx');
      let found = false;
      for (let i = 0; i < 100; i++) { // up to 25 s: the first Word export of a run is slow on a busy machine
        if (fs.existsSync(expected)) {
          found = true;
          break;
        }
        await new Promise((r) => setTimeout(r, 250));
      }
      assert.ok(found, `expected ${expected} to be created`);
    } finally {
      removeFolder(outDir);
    }
  });

  test('exportDocument command exports a real .docx for a raw .mmd file (Explorer/editor context menu path)', async () => {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md2nativedocx-mmd-suite-'));
    const mmdCopy = path.join(outDir, 'diagram.mmd');
    fs.copyFileSync(MMD_FIXTURE, mmdCopy);
    try {
      // Same invocation shape as a right-click "Export to Word" in the
      // Explorer/editor context menu: the command is called with the file's
      // Uri directly, no active editor/CodeLens argument involved.
      //
      // Deliberately not awaited: the command's own promise only resolves
      // after its end-of-export `showInformationMessage` (Open in Word /
      // Reveal in Explorer) is answered, which never happens with no user
      // present — awaiting it here would hang the test. The .docx is already
      // written well before that message appears, so poll for it instead.
      void vscode.commands.executeCommand('md2nativedocx.exportDocument', vscode.Uri.file(mmdCopy));
      const expected = path.join(outDir, 'diagram.docx');
      let found = false;
      for (let i = 0; i < 100; i++) { // up to 25 s: the first Word export of a run is slow on a busy machine
        if (fs.existsSync(expected)) {
          found = true;
          break;
        }
        await new Promise((r) => setTimeout(r, 250));
      }
      assert.ok(found, `expected ${expected} to be created`);
    } finally {
      removeFolder(outDir);
    }
  });

  test('Lot 4: declares the Activity Bar container and the config webview view', async () => {
    const ext = vscode.extensions.getExtension(EXTENSION_ID);
    assert.ok(ext);
    await ext.activate();
    const contributes = ext.packageJSON.contributes as {
      viewsContainers?: { activitybar?: Array<{ id: string }> };
      views?: Record<string, Array<{ id: string; type: string }>>;
    };
    assert.ok(
      contributes.viewsContainers?.activitybar?.some((c) => c.id === 'md2nativedocx'),
      'expected an activitybar viewsContainer with id "md2nativedocx"',
    );
    const views = contributes.views?.['md2nativedocx'] ?? [];
    const configView = views.find((v) => v.id === 'md2nativedocx.configView');
    assert.ok(configView, 'expected a view with id "md2nativedocx.configView"');
    assert.equal(configView?.type, 'webview');
  });

  test('Lot 4: the config webview resolves without throwing when revealed', async () => {
    // Real end-to-end signal beyond the pure configPanelHtml unit tests:
    // if ConfigPanelProvider.resolveWebviewView (or buildConfigPanelHtml)
    // threw, focusing the view would fail here. The rendered HTML itself
    // lives inside the webview's own iframe and isn't inspectable through
    // the extension API, so this is the practical ceiling for an
    // Extension-Development-Host-level check.
    await vscode.commands.executeCommand('workbench.view.extension.md2nativedocx');
    await vscode.commands.executeCommand('md2nativedocx.configView.focus');
  });
});
