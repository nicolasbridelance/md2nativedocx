import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { BrowserMissingError, checkWordDocument, originalMarkdownFor, resolveOutputPath, resolveBlockForCursor, exportDiagramFile, exportDocument, exportBlock } from '../../src/exportService';

test('resolveOutputPath defaults to the source file\'s own directory (zero-config)', () => {
  const out = resolveOutputPath('/home/user/reports/rapport.md', 'rapport', '');
  assert.equal(out, join('/home/user/reports', 'rapport.docx'));
});

test('resolveOutputPath honours an explicit outputDirectory setting', () => {
  const out = resolveOutputPath('/home/user/reports/rapport.md', 'rapport', '/home/user/out');
  assert.equal(out, join('/home/user/out', 'rapport.docx'));
});

test('resolveBlockForCursor picks the block under the cursor', () => {
  const md = [
    '```mermaid', // line 0
    'graph TD', // 1
    '  A --> B', // 2
    '```', // 3
    'texte', // 4
    '```mermaid', // 5
    'graph TD', // 6
    '  C --> D', // 7
    '```', // 8
  ].join('\n');
  const block = resolveBlockForCursor(md, 6);
  assert.equal(block?.index, 1);
});

test('resolveBlockForCursor falls back to the sole block when the cursor is elsewhere', () => {
  const md = '```mermaid\ngraph TD\n  A --> B\n```\n';
  const block = resolveBlockForCursor(md, 0);
  assert.equal(block?.index, 0);
});

test('exportDiagramFile wraps a raw .mmd file and produces a .docx named after it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-mmd-export-test-'));
  try {
    const mmdPath = join(dir, 'flow.mmd');
    writeFileSync(mmdPath, 'graph TD\n  A --> B\n');
    const result = await exportDiagramFile(mmdPath, '');
    assert.equal(result.outputPath, join(dir, 'flow.docx'));
    assert.ok(existsSync(result.outputPath));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportDiagramFile reports 0 warnings and a .log path alongside the .docx on a clean export', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-mmd-export-test-'));
  try {
    const mmdPath = join(dir, 'flow.mmd');
    writeFileSync(mmdPath, 'graph TD\n  A --> B\n');
    const result = await exportDiagramFile(mmdPath, '');
    assert.equal(result.warningCount, 0);
    assert.equal(result.logPath, join(dir, 'flow.log'));
    assert.ok(existsSync(result.logPath));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportDiagramFile surfaces parser warnings via warningCount (spec §10)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-mmd-export-test-'));
  try {
    const mmdPath = join(dir, 'flow.mmd');
    writeFileSync(mmdPath, 'graph TD\n  A --> B\n  click A "https://example.com"\n');
    const result = await exportDiagramFile(mmdPath, '');
    assert.equal(result.warningCount, 1);
    assert.ok(existsSync(result.logPath));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportDocument strips a .qmd source extension correctly instead of leaving it in the .docx name', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-qmd-export-test-'));
  try {
    const qmdPath = join(dir, 'report.qmd');
    writeFileSync(qmdPath, '# Titre\n\n```mermaid\ngraph TD\n  A --> B\n```\n');
    const result = await exportDocument(qmdPath, '');
    assert.equal(result.outputPath, join(dir, 'report.docx'));
    assert.ok(existsSync(result.outputPath));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('resolveBlockForCursor returns null when ambiguous (cursor outside any block, several present)', () => {
  const md = [
    '```mermaid',
    'graph TD',
    '  A --> B',
    '```',
    'texte au curseur',
    '```mermaid',
    'graph TD',
    '  C --> D',
    '```',
  ].join('\n');
  const block = resolveBlockForCursor(md, 4);
  assert.equal(block, null);
});

test('resolveOutputPath uses the .pptx extension for a PowerPoint export', () => {
  assert.equal(resolveOutputPath('/r/rapport.md', 'rapport', '', 'pptx'), join('/r', 'rapport.pptx'));
});

test('with a timestamp, the name gets the date and time, and a second export in the same minute a free name', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-stamp-test-'));
  try {
    const at = new Date(2026, 11, 10, 9, 5); // local time, as the stamp is
    const first = resolveOutputPath(join(dir, 'notes.md'), 'notes', '', 'docx', at);
    assert.equal(first, join(dir, 'notes 2026-12-10 09-05.docx'));
    writeFileSync(first, '');
    assert.equal(resolveOutputPath(join(dir, 'notes.md'), 'notes', '', 'docx', at), join(dir, 'notes 2026-12-10 09-05 (2).docx'));
    writeFileSync(join(dir, 'notes 2026-12-10 09-05 (2).docx'), '');
    assert.equal(resolveOutputPath(join(dir, 'notes.md'), 'notes', '', 'docx', at), join(dir, 'notes 2026-12-10 09-05 (3).docx'));
    assert.equal(resolveOutputPath(join(dir, 'notes.md'), 'notes', '', 'odt', at), join(dir, 'notes 2026-12-10 09-05.odt'), 'another format is another name');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportDocument with a timestamp writes beside the source under the stamped name, never over the last export', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-stamp-export-test-'));
  try {
    const mdPath = join(dir, 'deck.md');
    writeFileSync(mdPath, '# One\n\n```mermaid\ngraph TD\n  A --> B\n```\n');
    const at = new Date(2026, 0, 2, 3, 4);
    const first = await exportDocument(mdPath, '', { format: 'pptx', timestamp: at });
    const second = await exportDocument(mdPath, '', { format: 'pptx', timestamp: at });
    assert.equal(first.outputPath, join(dir, 'deck 2026-01-02 03-04.pptx'));
    assert.equal(second.outputPath, join(dir, 'deck 2026-01-02 03-04 (2).pptx'));
    assert.ok(existsSync(first.outputPath) && existsSync(second.outputPath));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportDocument in pptx format writes a deck and its .log, without Pandoc', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-pptx-export-test-'));
  try {
    const mdPath = join(dir, 'deck.md');
    writeFileSync(mdPath, '# One\n\n```mermaid\ngraph TD\n  A --> B\n```\n\n# Two\n\n```mermaid\ngraph LR\n  C --> D\n```\n');
    const result = await exportDocument(mdPath, '', { format: 'pptx' });
    assert.equal(result.outputPath, join(dir, 'deck.pptx'));
    assert.ok(existsSync(result.outputPath));
    assert.equal(result.logPath, join(dir, 'deck.log'));
    assert.match(readFileSync(result.logPath, 'utf8'), /^Slides: 2$/m);
    assert.equal(result.warningCount, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportDocument in pptx format keeps the text of an ordinary document (ADR 0019)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-pptx-text-test-'));
  try {
    const mdPath = join(dir, 'deck.md');
    writeFileSync(mdPath, '# Deck\n\n## One\n\nSome words.\n\n## Two\n\n```mermaid\ngraph LR\n  C --> D\n```\n');
    const result = await exportDocument(mdPath, '', { format: 'pptx', sandbox: true, lang: 'fr' });
    assert.match(readFileSync(result.logPath, 'utf8'), /^Slides: 3$/m);
    assert.match(execFileSync('unzip', ['-p', result.outputPath, 'ppt/slides/slide2.xml'], { encoding: 'utf8' }), /Some words/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportDocument in odt format writes a LibreOffice document with native shapes, and its .log', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-odt-export-test-'));
  try {
    const mdPath = join(dir, 'rapport.md');
    writeFileSync(mdPath, '# Title\n\n```mermaid\ngraph TD\n  A -->|yes| B\n```\n\n```mermaid\npie\n  "a" : 1\n```\n');
    const result = await exportDocument(mdPath, '', { format: 'odt' });
    assert.equal(result.outputPath, join(dir, 'rapport.odt'));
    assert.equal(result.logPath, join(dir, 'rapport.log'));
    const content = execFileSync('unzip', ['-p', result.outputPath, 'content.xml'], { encoding: 'utf8' });
    assert.match(content, /<draw:connector /);
    assert.equal(result.warningCount, 1, 'the pie chart becomes a note and a warning');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportDocument in pdf format writes a PDF on the page asked for, and its .log', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-pdf-export-test-'));
  try {
    const mdPath = join(dir, 'rapport.md');
    writeFileSync(mdPath, '# Title\n\n```mermaid\ngraph TD\n  A -->|yes| B\n```\n');
    const result = await exportDocument(mdPath, '', { format: 'pdf', layout: { pageSize: 'Letter' } });
    assert.equal(result.outputPath, join(dir, 'rapport.pdf'));
    assert.equal(result.logPath, join(dir, 'rapport.log'));
    assert.equal(result.warningCount, 0);
    const pdf = readFileSync(result.outputPath, 'latin1');
    assert.match(pdf, /^%PDF-/);
    assert.match(pdf, /\/MediaBox\s*\[0 0 612 792\]/, 'US Letter');
  } catch (err) {
    if (!(err instanceof BrowserMissingError)) throw err;
    t.skip('no Chrome, Edge or Chromium here');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportDocument in pdf format without a browser: an error of its own, so the person is told what to install', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-pdf-nobrowser-test-'));
  const before = process.env.MD2NATIVEDOCX_BROWSER;
  process.env.MD2NATIVEDOCX_BROWSER = join(dir, 'no-such-browser');
  try {
    const mdPath = join(dir, 'rapport.md');
    writeFileSync(mdPath, 'Text.\n');
    await assert.rejects(exportDocument(mdPath, '', { format: 'pdf' }), BrowserMissingError);
    assert.ok(!existsSync(join(dir, 'rapport.pdf')));
  } finally {
    if (before === undefined) delete process.env.MD2NATIVEDOCX_BROWSER;
    else process.env.MD2NATIVEDOCX_BROWSER = before;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('sandbox: the image the Markdown names is embedded by default and left out, with a warning, when sandbox is on', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-sandbox-export-test-'));
  try {
    // A 1x1 transparent PNG next to the document.
    writeFileSync(join(dir, 'pixel.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'));
    const mdPath = join(dir, 'rapport.md');
    writeFileSync(mdPath, '# Title\n\n![a pixel](pixel.png)\n');
    const media = (docx: string) => execFileSync('unzip', ['-l', docx], { encoding: 'utf8' }).includes('word/media/');

    const open = await exportDocument(mdPath, '', { outputPath: join(dir, 'open.docx') });
    assert.ok(media(open.outputPath), 'without sandbox Pandoc embeds the image');
    assert.equal(open.warningCount, 0);

    const sandboxed = await exportDocument(mdPath, '', { outputPath: join(dir, 'sandboxed.docx'), sandbox: true });
    assert.ok(!media(sandboxed.outputPath), 'with sandbox no image is read');
    assert.equal(sandboxed.warningCount, 1);
    assert.match(readFileSync(sandboxed.logPath, 'utf8'), /image not embedded \(sandbox mode[^)]*\): pixel\.png/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('lang: becomes MD2NATIVEDOCX_LANG, the document language when the Markdown sets none', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-lang-export-test-'));
  try {
    const mdPath = join(dir, 'rapport.md');
    writeFileSync(mdPath, 'Bonjour.\n');
    // VS Code gives a tag without a region (`fr`); the CLI completes it.
    const result = await exportDocument(mdPath, '', { outputPath: join(dir, 'fr.docx'), lang: 'fr' });
    const styles = execFileSync('unzip', ['-p', result.outputPath, 'word/styles.xml'], { encoding: 'utf8' });
    assert.match(styles, /<w:lang\b[^>]*\sw:val="fr-FR"/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportDocument and exportBlock in drawio format write a page per diagram and a .log, without Pandoc', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-drawio-export-test-'));
  try {
    const mdPath = join(dir, 'rapport.md');
    const text = '# Un\n\n```mermaid\nflowchart LR\n  A --> B\n```\n\n## Deux\n\n```mermaid\npie\n  "a": 1\n```\n';
    writeFileSync(mdPath, text);
    const names = (path: string) => [...readFileSync(path, 'utf8').matchAll(/<diagram id="[^"]+" name="([^"]+)">/g)].map((m) => m[1]);
    const whole = await exportDocument(mdPath, '', { format: 'drawio', pandocBin: join(dir, 'no-pandoc') });
    assert.equal(whole.outputPath, join(dir, 'rapport.drawio'));
    assert.equal(whole.logPath, join(dir, 'rapport.log'));
    assert.equal(whole.warningCount, 1, 'the pie is a note');
    assert.deepEqual(names(whole.outputPath), ['Un', 'Deux']);
    const one = await exportBlock(mdPath, text, 0, '', { format: 'drawio' });
    assert.equal(one.outputPath, join(dir, 'rapport-diagram-1.drawio'));
    assert.deepEqual(names(one.outputPath), ['Un']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportDocument turns a .drawio file into a .docx and a .odt named after it, with the warnings counted', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-drawio-source-test-'));
  try {
    const source = join(dir, 'Schéma.drawio');
    copyFileSync(join(__dirname, '../../../../../test-corpus/drawio-import/shapes.drawio'), source);
    for (const format of ['docx', 'odt'] as const) {
      const result = await exportDocument(source, '', { format });
      assert.equal(result.outputPath, join(dir, `Schéma.${format}`));
      assert.ok(existsSync(result.outputPath));
      assert.equal(result.warningCount, 1, 'the logic gate drawn as a rectangle');
    }
    await assert.rejects(exportDocument(source, '', { format: 'pdf' }), /needs a \.docx or \.odt output/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportBlock in pptx format makes a one-slide deck named after the diagram; showSource is passed through', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-pptx-block-test-'));
  try {
    const mdPath = join(dir, 'rapport.md');
    const text = '# A\n\n```mermaid\ngraph TD\n  A --> B\n```\n\n# B\n\n```mermaid\ngraph TD\n  SourceMarker --> D\n```\n';
    writeFileSync(mdPath, text);
    const result = await exportBlock(mdPath, text, 1, '', { format: 'pptx', pptxShowSource: true });
    assert.equal(result.outputPath, join(dir, 'rapport-diagram-2.pptx'));
    assert.match(readFileSync(result.logPath, 'utf8'), /^Slides: 1$/m);
    // The source panel carries the Mermaid text itself: `graph TD` only appears on the slide when it is shown.
    const slide = execFileSync('unzip', ['-p', result.outputPath, 'ppt/slides/slide1.xml'], { encoding: 'utf8' });
    assert.match(slide, /graph TD/);
    mkdirSync(join(dir, 'plain'));
    const plain = await exportBlock(mdPath, text, 1, join(dir, 'plain'), { format: 'pptx' });
    assert.doesNotMatch(execFileSync('unzip', ['-p', plain.outputPath, 'ppt/slides/slide1.xml'], { encoding: 'utf8' }), /graph TD/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('originalMarkdownFor: the Markdown of the same name, or the start of a timestamped one', () => {
  const files = ['notes.md', 'notes de mars.md', 'other.md', 'notes.docx', 'plan.qmd'];
  assert.equal(originalMarkdownFor('/d/Notes.docx', files), 'notes.md');
  assert.equal(originalMarkdownFor('/d/notes 2026-12-12 21-19.docx', files), 'notes.md');
  assert.equal(originalMarkdownFor('/d/notes de mars 2026-12-12 21-19.docx', files), 'notes de mars.md');
  assert.equal(originalMarkdownFor('/d/plan.docx', files), 'plan.qmd');
  assert.equal(originalMarkdownFor('/d/notebook.docx', files), undefined);
});

test('checkWordDocument: nothing for a document Markdown keeps whole, a line a thing otherwise, an error for no document', async () => {
  const fixtures = join(process.cwd(), '..', 'cli', 'test', 'fixtures');
  assert.deepEqual(await checkWordDocument(join(fixtures, 'word-plain.docx')), []);
  const found = await checkWordDocument(join(fixtures, 'word-beyond.docx'));
  assert.equal(found.length, 5);
  assert.ok(found.includes('1 form control (check box, list or date), written as the text it shows now: “Safety shoes worn: ☐”'), found.join('\n'));
  await assert.rejects(checkWordDocument(join(fixtures, 'word-clipboard.html')));
});
