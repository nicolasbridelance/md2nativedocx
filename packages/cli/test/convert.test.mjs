import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AdmZip from 'adm-zip';
import { ConversionError, convert } from '@md2nativedocx/cli';
import { pandocFailureMessage } from '../src/convert.mjs';
import { readConvertOptionsFromEnv } from '../src/envOptions.mjs';
import { idOf, readSourcePart } from '../src/word/diagram-source.mjs';

const CHAIN = '# Title\n\n```mermaid\ngraph LR\n  A --> B --> C\n```\n';

function entries(document) {
  return new AdmZip(document).getEntries().map((e) => e.entryName);
}

function documentXml(document) {
  return new AdmZip(document).readAsText('word/document.xml');
}

test('convert(): Markdown text in, .docx bytes out, diagram as SmartArt by default', async () => {
  const { document, warnings } = await convert(CHAIN);
  assert.ok(Buffer.isBuffer(document));
  assert.equal(document.subarray(0, 2).toString('latin1'), 'PK');
  assert.ok(entries(document).includes('word/diagrams/data1.xml'));
  assert.deepEqual(warnings, []);
});

test('convert(): options turn SmartArt off, and the diagram becomes shapes', async () => {
  const { document } = await convert(CHAIN, { smartArt: false });
  assert.ok(!entries(document).some((name) => name.startsWith('word/diagrams/')));
  assert.match(documentXml(document), /<wps:wsp>/);
});

test('convert(): each diagram keeps its source in the .docx, tied to its drawing; diagramSource: false keeps none', async () => {
  const flow = 'flowchart LR\n  A["a & <b>"] --> B';
  const markdown = `\`\`\`mermaid\n${flow}\n\`\`\`\n\nText.\n\n\`\`\`plantuml\nAlice -> Bob : 'hi'\n\`\`\`\n`;
  const { document } = await convert(markdown);
  const zip = new AdmZip(document);
  const items = zip.getEntries().map((e) => e.entryName).filter((name) => /^customXml\/item\d+\.xml$/.test(name)).sort();
  const kept = items.map((name) => readSourcePart(zip.readAsText(name)));
  assert.deepEqual(kept.map((part) => part?.source), [flow, "@startuml\nAlice -> Bob : 'hi'\n@enduml"]);
  const xml = documentXml(document);
  assert.doesNotMatch(xml, /md2n-source/);
  const tags = [...xml.matchAll(/<w:tag w:val="([^"]*)"/g)].map((m) => idOf(m[1]));
  assert.deepEqual(tags, kept.map((part) => part?.id));
  assert.match(zip.readAsText('word/_rels/document.xml.rels'), /Target="\.\.\/customXml\/item1\.xml"/);

  const without = await convert(markdown, { diagramSource: false });
  assert.ok(!entries(without.document).some((name) => name.startsWith('customXml/')));
  assert.doesNotMatch(documentXml(without.document), /md2n-source|<w:sdt\b/);
  const odt = await convert(markdown, { format: 'odt' });
  assert.ok(!entries(odt.document).some((name) => name.startsWith('customXml/')));
});

test('convert(): MD2NATIVEDOCX_* variables of the host process do not change the result', async () => {
  const saved = { ...process.env };
  Object.assign(process.env, { MD2NATIVEDOCX_ENABLE_SMARTART: '0', MD2NATIVEDOCX_SMARTART_DIR: '/nonexistent', MD2NATIVEDOCX_PAGE_SIZE: 'A3' });
  try {
    const { document } = await convert(CHAIN);
    assert.ok(entries(document).includes('word/diagrams/data1.xml'));
  } finally {
    for (const name of Object.keys(process.env)) if (!(name in saved)) delete process.env[name];
    Object.assign(process.env, saved);
  }
});

test('convert(): diagram warnings come back without the stderr prefix, placed at their diagram', async () => {
  const { warnings, diagnostics, pandocStderr } = await convert('```mermaid\ngraph TD\n  A --> B\n  this is not mermaid\n```\n');
  assert.deepEqual(warnings, ['warning: diagram 1, line 1: Unsupported line ignored: this is not mermaid']);
  assert.deepEqual(diagnostics, [{ message: 'Unsupported line ignored: this is not mermaid', diagram: 1, language: 'mermaid', line: 1 }]);
  assert.match(pandocStderr, /md2nativedocx: warning: Unsupported line ignored/);
});

test('convert(): each warning names its own diagram and fence line, in a document with several', async () => {
  const md = [
    '# Report', '', '```js', 'const a = 1;', '```', '',
    '```mermaid', 'graph TD', '  A --> B', '```', '',
    'Text.', '',
    '```mermaid', 'graph TD', '  C --> D', '  not mermaid at all', '```', '',
  ].join('\n');
  const { diagnostics } = await convert(md, { smartArt: false });
  assert.deepEqual(diagnostics, [{ message: 'Unsupported line ignored: not mermaid at all', diagram: 2, language: 'mermaid', line: 14 }]);
});

test('convert(): a correct flowchart SmartArt cannot take is a placed note, not a warning', async () => {
  const md = '# Loop\n\n```mermaid\ngraph TD\n  A --> B\n  B --> C\n  C --> A\n  C --> D\n```\n';
  const { warnings, diagnostics, notes } = await convert(md);
  assert.deepEqual(warnings, []);
  assert.deepEqual(diagnostics, []);
  assert.deepEqual(notes, [
    { message: 'Native shapes used (diagram shape not recognized by SmartArt export).', diagram: 1, language: 'mermaid', line: 3 },
  ]);
});

test('convert(): an unclosed fence is closed, with a diagnostic at its line and no diagram number', async () => {
  const { document, diagnostics, warnings } = await convert('# T\n\n```mermaid\ngraph TD\n  A --> B\n\nUn texte qui suit le schéma.\n', { smartArt: false });
  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0]?.line, 3);
  assert.equal(diagnostics[0]?.diagram, undefined);
  assert.match(warnings[0] ?? '', /^warning: line 3: the ```mermaid block is never closed/);
  const xml = documentXml(document);
  assert.match(xml, /<a:stCxn/, 'the diagram is drawn');
  assert.match(xml, /Un texte qui suit/);
});

test('convert(): labels with XML metacharacters reach document.xml escaped', async () => {
  // An unknown tag is kept as written (`<b>` is now read as bold, as Mermaid does), so it must be escaped.
  const { document } = await convert('```mermaid\ngraph TD\n  A["<x>&\'y\'"] --> B\n```\n', { smartArt: false });
  const xml = documentXml(document);
  assert.ok(!xml.includes('<x>&'), 'raw label leaked into the XML');
  assert.match(xml, /&lt;x&gt;&amp;/);
});

test('convert(): a missing Pandoc is a ConversionError at the pandoc stage', async () => {
  await assert.rejects(convert(CHAIN, { pandocBin: '/nonexistent/pandoc' }), (err) => {
    assert.ok(err instanceof ConversionError);
    assert.equal(err.stage, 'pandoc');
    assert.match(err.message, /^Pandoc failed \(exit ENOENT\): \/nonexistent\/pandoc was not found; install Pandoc/);
    return true;
  });
});

test('convert(): a reference document that does not exist is a setup error, before Pandoc runs', async () => {
  await assert.rejects(convert(CHAIN, { referenceDoc: join(tmpdir(), 'md2nativedocx-missing-reference.docx') }), (err) => {
    assert.ok(err instanceof ConversionError);
    assert.equal(err.stage, 'setup');
    return true;
  });
});

test('convert(): leaves nothing behind in the temporary directory, on success and on failure', async () => {
  // A private TMPDIR: other test files convert concurrently in the shared one.
  const privateTmp = mkdtempSync(join(tmpdir(), 'md2nativedocx-tmpdir-'));
  const savedTmpdir = process.env.TMPDIR;
  process.env.TMPDIR = privateTmp;
  try {
    await convert(CHAIN, { layout: { pageSize: 'A3' } });
    await assert.rejects(convert(CHAIN, { pandocBin: '/nonexistent/pandoc' }), ConversionError);
    assert.deepEqual(readdirSync(privateTmp), []);
  } finally {
    if (savedTmpdir === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = savedTmpdir;
    rmSync(privateTmp, { recursive: true, force: true });
  }
});

test('readConvertOptionsFromEnv(): defaults are the CLI defaults', () => {
  const options = readConvertOptionsFromEnv({});
  assert.equal(options.smartArt, true);
  assert.equal(options.nativeCharts, true);
  assert.equal(options.emojiFont, true);
  assert.equal(options.diagramSource, true);
  assert.equal(options.toc, false);
  assert.equal(options.referenceDoc, undefined);
  assert.ok(Object.values(options.layout).every((v) => v === undefined));
});

test('readConvertOptionsFromEnv(): each variable lands in its option', () => {
  const options = readConvertOptionsFromEnv({
    MD2NATIVEDOCX_ENABLE_SMARTART: '0',
    MD2NATIVEDOCX_NATIVE_CHARTS: 'pie, radar',
    MD2NATIVEDOCX_TOC: '1',
    MD2NATIVEDOCX_TOC_DEPTH: '4',
    MD2NATIVEDOCX_PAGE_SIZE: ' A3 ',
    MD2NATIVEDOCX_MARGINS_CUSTOM_LEFT: '2.5',
    MD2NATIVEDOCX_MAX_DRAWING_CX: '3000000',
    MD2NATIVEDOCX_MAX_DRAWING_CY: 'abc',
    MD2NATIVEDOCX_PANDOC_BIN: '/opt/pandoc',
    MD2NATIVEDOCX_REFERENCE_DOC: '/nonexistent/template.docx',
  });
  assert.equal(options.smartArt, false);
  assert.deepEqual(options.nativeCharts, ['pie', 'radar']);
  assert.equal(options.toc, true);
  assert.equal(options.tocDepth, 4);
  assert.equal(options.layout.pageSize, 'A3');
  assert.deepEqual(options.layout.marginsCustomCm, { top: undefined, right: undefined, bottom: undefined, left: 2.5 });
  assert.equal(options.maxDrawingCx, 3000000);
  assert.equal(options.maxDrawingCy, undefined);
  assert.equal(options.pandocBin, '/opt/pandoc');
  // A template that does not exist is ignored, as the CLI always did.
  assert.equal(options.referenceDoc, undefined);
  assert.equal(readConvertOptionsFromEnv({ MD2NATIVEDOCX_NATIVE_CHARTS: '0' }).nativeCharts, false);
  assert.equal(readConvertOptionsFromEnv({ MD2NATIVEDOCX_DIAGRAM_SOURCE: '0' }).diagramSource, false);
});

// R3.4: a Pandoc run that never ends must not hang the caller.
// POSIX only: Windows `execFile` cannot launch a script stub, and a real `.exe` stub would need a build step.
test('convert(): timeoutMs kills a Pandoc that does not finish and rejects with a ConversionError', { skip: process.platform === 'win32' }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-timeout-'));
  try {
    // A stand-in "pandoc" that sleeps far past the limit.
    const stub = join(dir, process.platform === 'win32' ? 'slow-pandoc.cmd' : 'slow-pandoc.sh');
    writeFileSync(stub, process.platform === 'win32' ? '@echo off\r\nping -n 30 127.0.0.1 >nul\r\n' : '#!/bin/sh\nsleep 30\n', { mode: 0o755 });
    const start = Date.now();
    await assert.rejects(
      convert(CHAIN, { pandocBin: stub, timeoutMs: 500 }),
      (err) => err instanceof ConversionError && err.stage === 'pandoc' && /timed out after 500 ms/.test(err.message),
    );
    assert.ok(Date.now() - start < 15000, 'must return soon after the limit, not when the stub ends');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('MD2NATIVEDOCX_TIMEOUT_MS: 10 minutes by default for the CLI, overridable, 0 removes the limit', () => {
  assert.equal(readConvertOptionsFromEnv({}).timeoutMs, 600000);
  assert.equal(readConvertOptionsFromEnv({ MD2NATIVEDOCX_TIMEOUT_MS: '1500' }).timeoutMs, 1500);
  assert.equal(readConvertOptionsFromEnv({ MD2NATIVEDOCX_TIMEOUT_MS: '0' }).timeoutMs, 0);
  assert.equal(readConvertOptionsFromEnv({ MD2NATIVEDOCX_TIMEOUT_MS: 'abc' }).timeoutMs, 600000);
});

// --- sandbox (TODO R3.5): Pandoc reads no image, file, URL or network share named in the Markdown. ---

/** A 1x1 PNG, enough for Pandoc to embed. */
const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const WITH_IMAGE = `${CHAIN}\n![local](pic.png)\n`;

function mediaOf(document) {
  return entries(document).filter((name) => name.startsWith('word/media/'));
}

test('without sandbox, a local image is embedded (unchanged behaviour)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-sbx-'));
  try {
    writeFileSync(join(dir, 'pic.png'), PNG_1X1);
    const { document, warnings } = await convert(WITH_IMAGE, { cwd: dir });
    assert.equal(mediaOf(document).length, 1);
    assert.ok(!warnings.some((w) => w.includes('sandbox')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('sandbox leaves a local image out, says so, and still draws the diagram', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-sbx-'));
  try {
    writeFileSync(join(dir, 'pic.png'), PNG_1X1);
    const { document, warnings } = await convert(WITH_IMAGE, { cwd: dir, sandbox: true, smartArt: false });
    assert.deepEqual(mediaOf(document), []);
    assert.ok(warnings.some((w) => w.includes('image not embedded (sandbox') && w.endsWith('pic.png')), warnings.join('\n'));
    assert.ok(documentXml(document).includes('<wps:wsp'), 'the diagram is still drawn as shapes');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a Pandoc that cannot read its own data files under the sandbox is named as the cause', () => {
  assert.match(pandocFailureMessage('pandoc', ['--sandbox'], 97), /^Pandoc failed \(exit 97\): this Pandoc cannot write a document in sandbox mode/);
  assert.equal(pandocFailureMessage('pandoc', [], 97), 'Pandoc failed (exit 97)');
  assert.equal(pandocFailureMessage('pandoc', ['--sandbox'], 1), 'Pandoc failed (exit 1)');
});

test('sandbox applies to .odt too', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-sbx-'));
  try {
    writeFileSync(join(dir, 'pic.png'), PNG_1X1);
    const { document, warnings } = await convert(WITH_IMAGE, { cwd: dir, sandbox: true, format: 'odt' });
    assert.deepEqual(entries(document).filter((n) => n.startsWith('Pictures/')), []);
    assert.ok(warnings.some((w) => w.includes('image not embedded (sandbox')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('MD2NATIVEDOCX_SANDBOX=1 turns sandbox on; anything else leaves it off', () => {
  assert.equal(readConvertOptionsFromEnv({ MD2NATIVEDOCX_SANDBOX: '1' }).sandbox, true);
  assert.equal(readConvertOptionsFromEnv({}).sandbox, undefined);
  assert.equal(readConvertOptionsFromEnv({ MD2NATIVEDOCX_SANDBOX: '0' }).sandbox, undefined);
});

// --- citations: Pandoc 3.1.3's --sandbox does not stop citeproc, so the filter keeps the document's own files out. ---

const KNUTH_BIB = '@book{knuth, author={Donald Knuth}, title={The Art of Computer Programming}, year={1968}}\n';

/** The body text of a converted document, tags dropped. */
function bodyText(document) {
  return documentXml(document).replace(/<[^>]+>/g, '');
}

test('citations: the bibliography the document names is read without sandbox, and not under it (with a warning)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2n-cite-'));
  try {
    writeFileSync(join(dir, 'refs.bib'), KNUTH_BIB);
    const markdown = '---\nbibliography: refs.bib\n---\n\nSee [@knuth] and [@nobody].\n';
    const open = await convert(markdown, { cwd: dir });
    assert.match(bodyText(open.document), /See \(Knuth 1968\) and/);
    assert.deepEqual(open.warnings, ['warning: citation not found in the bibliography: nobody']);
    const sandboxed = await convert(markdown, { cwd: dir, sandbox: true });
    // Nothing left to cite from: citeproc does not run, the citations stay as written.
    assert.match(bodyText(sandboxed.document), /See \[@knuth\] and \[@nobody\]\./);
    assert.ok(sandboxed.warnings.some((w) => w.includes('sandbox mode reads no bibliography') && w.includes('refs.bib')), sandboxed.warnings.join('\n'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("citations: the caller's bibliography, relative to cwd, is used under the sandbox, in .docx and .odt", async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2n-cite-'));
  try {
    writeFileSync(join(dir, 'refs.bib'), KNUTH_BIB);
    const markdown = 'See [@knuth].\n';
    const docx = await convert(markdown, { cwd: dir, sandbox: true, bibliography: 'refs.bib' });
    assert.match(bodyText(docx.document), /See \(Knuth 1968\)\./);
    assert.deepEqual(docx.warnings, []);
    const odt = await convert(markdown, { cwd: dir, sandbox: true, bibliography: ['refs.bib'], format: 'odt' });
    assert.match(new AdmZip(odt.document).readAsText('content.xml'), /\(Knuth 1968\)/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('citations: a bibliography or style that does not exist is a setup error, before Pandoc runs', async () => {
  for (const options of [{ bibliography: 'missing.bib' }, { csl: 'missing.csl' }]) {
    await assert.rejects(convert('[@x]\n', { ...options, pandocBin: 'no-such-pandoc' }), (err) => err instanceof ConversionError && err.stage === 'setup');
  }
});

// --- document language: the language Word checks spelling in, when the Markdown sets none. ---

/**
 * An attribute of the `w:lang` in the document's default run properties (word/styles.xml), where Pandoc writes
 * `lang`: `val`, or `eastAsia` for Chinese, Japanese and Korean.
 */
function defaultLanguage(document, attribute = 'val') {
  const styles = new AdmZip(document).readAsText('word/styles.xml');
  const lang = /<w:rPrDefault>[\s\S]*?(<w:lang [^>]*>)/.exec(styles)?.[1] ?? '';
  return new RegExp(`\\sw:${attribute}="([^"]+)"`).exec(lang)?.[1];
}

test('lang: the bundled en-US by default, so every machine gives the same document', async () => {
  const { document } = await convert('Hello.\n');
  assert.equal(defaultLanguage(document), 'en-US');
});

test('lang: becomes the document language, a tag without a region gets its likely one', async () => {
  assert.equal(defaultLanguage((await convert('Bonjour.\n', { lang: 'fr-FR' })).document), 'fr-FR');
  assert.equal(defaultLanguage((await convert('你好。\n', { lang: 'zh' })).document, 'eastAsia'), 'zh-CN');
});

test("lang: the Markdown's own lang wins", async () => {
  const { document } = await convert('---\nlang: de-DE\n---\n\nHallo.\n', { lang: 'fr-FR' });
  assert.equal(defaultLanguage(document), 'de-DE');
});

test('lang: applies to .odt too', async () => {
  const { document } = await convert('Bonjour.\n', { lang: 'fr-FR', format: 'odt' });
  const styles = new AdmZip(document).readAsText('styles.xml');
  assert.match(styles, /fo:language="fr"/);
  assert.match(styles, /fo:country="FR"/);
});

test('lang: a value that is not a language tag is a setup error, before Pandoc runs', async () => {
  for (const lang of ['', 'fr_FR', 'fr"\n- x', '../etc']) {
    await assert.rejects(convert('x\n', { lang, pandocBin: 'no-such-pandoc' }), (err) => err instanceof ConversionError && err.stage === 'setup', lang);
  }
});

test('MD2NATIVEDOCX_LANG sets lang; unset or blank leaves the default', () => {
  assert.equal(readConvertOptionsFromEnv({ MD2NATIVEDOCX_LANG: ' fr-FR ' }).lang, 'fr-FR');
  assert.equal(readConvertOptionsFromEnv({}).lang, undefined);
  assert.equal(readConvertOptionsFromEnv({ MD2NATIVEDOCX_LANG: ' ' }).lang, undefined);
});

const HEADED = '---\ntitle: Rapport\nlang: fr\nheadertext: ["Rapport", "Confidentiel"]\npage-numbering: "1 / 1"\ntitlepage: true\n---\n\n# Un\n\nTexte.\n';

test('convert(): headertext, page-numbering and titlepage in the front matter make the header, the footer and the title page (ADR 0021)', async () => {
  const { document, warnings } = await convert(HEADED, { toc: true });
  assert.deepEqual(warnings, []);
  const zip = new AdmZip(document);
  const header = zip.readAsText('word/header1.xml');
  assert.ok(header.includes('>Rapport<') && header.includes('>Confidentiel<'));
  const footer = zip.readAsText('word/footer1.xml');
  assert.ok(footer.includes('>Page <') && footer.includes(' NUMPAGES ') && footer.includes('> sur <'));
  const xml = documentXml(document);
  assert.match(xml, /<w:titlePg ?\/>\s*<\/w:sectPr>\s*<\/w:body>/);
  // Title block, then the break, then the table of contents on page 2.
  assert.ok(xml.indexOf('pageBreakBefore') < xml.indexOf('Table of Contents'), 'the table of contents follows the break');
});

test('convert(): a .docx without those keys gets no header and runs no second Pandoc pass', async () => {
  const { document } = await convert('---\ntitle: x\n---\n\nText.\n');
  assert.ok(!entries(document).includes('word/header1.xml'));
});

test('convert(): with a reference document given, or in a .odt, the keys are reported as not applied, never silently', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-ref-'));
  try {
    const reference = join(dir, 'ref.docx');
    writeFileSync(reference, (await convert('Text.\n')).document);
    const given = await convert(HEADED, { referenceDoc: reference });
    assert.match(given.warnings[0] ?? '', /headertext, footertext, page-numbering and titlepage are ignored: the reference document given keeps its own/);
    assert.ok(!entries(given.document).includes('word/header1.xml'));
    const odt = await convert(HEADED, { format: 'odt' });
    assert.match(odt.warnings[0] ?? '', /not written in a \.odt yet/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
