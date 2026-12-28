import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const filter = join(here, '..', 'md2nativedocx.lua');
const coreBin = join(here, '..', 'bin', 'md2nativedocx-core.mjs');

function runPandoc(markdown, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, markdown);
  try {
    execFileSync('pandoc', [md, '-o', docx, '--lua-filter', filter], {
      env: { ...process.env, PANDOC_FILTER_CORE: coreBin, ...env },
    });
    // Extract document.xml via unzip (Pandoc's job; we only read for testing).
    const xml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], {
      encoding: 'utf8',
    });
    return xml;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('pandoc filter converts a mermaid block into native shapes', () => {
  const xml = runPandoc('```mermaid\ngraph TD\n  A[Start] --> B[End]\n```\n');
  assert.ok(xml.includes('<wpc:wpc'));
  assert.ok(xml.includes('<wps:wsp>'));
  assert.ok(xml.includes('<wps:cNvCnPr>'));
});

test('pandoc filter emits the schema-required w:p/w:drawing wrapper', () => {
  const xml = runPandoc('```mermaid\ngraph TD\n  A[Start] --> B[End]\n```\n');
  // The fragment must be a complete w:p paragraph wrapping the drawing in the
  // schema-required hierarchy, so Word accepts the .docx (spec §5.3).
  assert.ok(xml.includes('<w:p '));
  assert.ok(xml.includes('<w:drawing>'));
  // Inline, not anchored: the diagram flows with the text (spec §5.3).
  assert.ok(xml.includes('<wp:inline '));
  assert.ok(!xml.includes('<wp:anchor '));
  assert.ok(xml.includes('<a:graphic '));
  assert.ok(xml.includes('<a:graphicData '));
  assert.ok(xml.includes('<wpc:wpc '));
  assert.ok(xml.includes('</w:p>'));
  // The shapes must be nested inside the wpc:wpc canvas, not a bare child of body.
  const wsp = xml.indexOf('<wps:wsp>');
  const wpc = xml.indexOf('<wpc:wpc ');
  assert.ok(wsp > wpc, 'wps:wsp must be nested inside wpc:wpc');
});

test('pandoc filter escapes hostile labels (rule #2)', () => {
  const xml = runPandoc('```mermaid\ngraph TD\n  A["a & b < c"] --> B\n```\n');
  assert.ok(xml.includes('&amp;'));
  assert.ok(xml.includes('&lt;'));
  assert.ok(!/a & b/.test(xml));
});

test('pandoc filter emits no external relationship (rule #3)', () => {
  const xml = runPandoc('```mermaid\ngraph TD\n  A --> B\n```\n');
  assert.ok(!xml.includes('TargetMode="External"'));
  assert.ok(!xml.includes('r:link'));
});

test('pandoc filter leaves non-mermaid blocks untouched', () => {
  const xml = runPandoc('```js\nconst x = 1;\n```\n');
  assert.ok(!xml.includes('wpg:wgp'));
});

// --- Landscape table sections (spec §1.9/§2.3, "Lot 5") ---
//
// The block-detection/sectPr-placement half of ADR 0005's spike, now wired
// into the real filter. The blank-page cleanup (adjacent/trailing matches)
// is a separate concern, tested in packages/cli/test/postprocess.test.mjs
// (`collapseAdjacentSectionBreaks`/`collapseTrailingLandscapeSection`) —
// this file only tests what the Lua filter itself emits.

const LANDSCAPE_ENV = {
  ...process.env,
  PANDOC_FILTER_CORE: coreBin,
  MD2NATIVEDOCX_LANDSCAPE_TABLES: '1',
  MD2NATIVEDOCX_PAGE_W_TWIPS: '11906',
  MD2NATIVEDOCX_PAGE_H_TWIPS: '16838',
  MD2NATIVEDOCX_MARGIN_TOP_TWIPS: '1417',
  MD2NATIVEDOCX_MARGIN_RIGHT_TWIPS: '1417',
  MD2NATIVEDOCX_MARGIN_BOTTOM_TWIPS: '1417',
  MD2NATIVEDOCX_MARGIN_LEFT_TWIPS: '1417',
};

function runPandocWithEnv(markdown, env) {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  writeFileSync(md, markdown);
  try {
    execFileSync('pandoc', [md, '-o', docx, '--lua-filter', filter], { env });
    return execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// The filter's section breaks are `<w:sectPr>`-only paragraphs. Since Pandoc 3.14 the body's own final
// `<w:sectPr>` is not self-closed either (it carries `w:footnotePr`), so a bare `<w:sectPr>` proves nothing.
const SECTION_BREAK = '<w:pPr><w:sectPr>';

const HEADER_TABLE_MD = '# Intro\n\nParagraphe avant.\n\n## Section title before table\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n# After\n\nParagraphe apres.\n';

test('landscape tables: off by default — no sectPr paragraph is inserted around a Header+Table', () => {
  const xml = runPandocWithEnv(HEADER_TABLE_MD, { ...process.env, PANDOC_FILTER_CORE: coreBin });
  assert.ok(!xml.includes(SECTION_BREAK), 'MD2NATIVEDOCX_LANDSCAPE_TABLES unset must leave document.xml unchanged');
});

test('landscape tables: wraps a Header immediately followed by a Table with a portrait-closing paragraph before and a landscape-closing one after', () => {
  const xml = runPandocWithEnv(HEADER_TABLE_MD, LANDSCAPE_ENV);
  const beforeIdx = xml.indexOf(SECTION_BREAK);
  const afterIdx = xml.indexOf(SECTION_BREAK, beforeIdx + 1);
  assert.ok(beforeIdx >= 0 && afterIdx > beforeIdx, 'expected two sectPr-only paragraphs');

  // ADR 0005: the paragraph before the Header closes the CURRENT (portrait)
  // section, the one after the Table closes the just-opened (landscape) one
  // — the reverse of a naive "toggle before the Header" reading.
  const headerIdx = xml.indexOf('Section title before table');
  const tableIdx = xml.indexOf('<w:tbl>');
  assert.ok(beforeIdx < headerIdx, 'the portrait-closing paragraph must come before the Header');
  assert.ok(headerIdx < tableIdx, 'sanity: the Header must precede the Table in the source');
  assert.ok(afterIdx > tableIdx, 'the landscape-closing paragraph must come after the Table');

  const beforeBlock = xml.slice(beforeIdx, xml.indexOf('</w:sectPr>', beforeIdx));
  const afterBlock = xml.slice(afterIdx, xml.indexOf('</w:sectPr>', afterIdx));
  assert.ok(!beforeBlock.includes('w:orient="landscape"'), 'the closing-current-section paragraph must stay portrait');
  assert.ok(afterBlock.includes('w:orient="landscape"'), 'the closing-new-section paragraph must be landscape');
});

test('landscape tables: a Table not immediately preceded by a Header is left untouched', () => {
  const md = '# Intro\n\nUn paragraphe separe le titre du tableau.\n\n| a | b |\n|---|---|\n| 1 | 2 |\n';
  const xml = runPandocWithEnv(md, LANDSCAPE_ENV);
  assert.ok(!xml.includes(SECTION_BREAK), 'a paragraph between the Header and the Table must prevent the match');
});

test('landscape tables: mermaid code blocks still convert normally when the feature is on (the two filter passes do not interfere)', () => {
  const md = '```mermaid\ngraph TD\n  A --> B\n```\n\n## Section title before table\n\n| a | b |\n|---|---|\n| 1 | 2 |\n';
  const xml = runPandocWithEnv(md, LANDSCAPE_ENV);
  assert.ok(xml.includes('<wpc:wpc'), 'mermaid conversion (filter 1) must still run');
  assert.ok(xml.includes(SECTION_BREAK), 'landscape table detection (filter 2) must still run');
});

test('pandoc filter converts a ```plantuml sequence block, with or without @startuml', () => {
  for (const body of ['@startuml\nAlice -> Bob : Hello\n@enduml', 'Alice -> Bob : Hello']) {
    const xml = runPandoc('```plantuml\n' + body + '\n```\n');
    assert.ok(xml.includes('<wps:wsp>'), body);
    assert.ok(xml.includes('Hello'), body);
    assert.ok(!xml.includes('Alice -&gt; Bob'), 'the source is not left as a code block');
  }
});

// --- A diagram in a table cell (Pandoc 3.14 gives a table with widths a fixed layout) ---

// Short lines, so it fits a grid table's 15-character cell; far wider than that cell once drawn.
const WIDE_FLOWCHART = ['```mermaid', 'flowchart LR', '  A --> B', '  B --> C', '  C --> D', '  D --> E', '```'];

/** A grid table whose first column takes 18/72 = 0.25 of the text width, the diagram in its first cell. */
test('table columns: equal dashes give each column the room its text needs, uneven dashes are kept', () => {
  const grid = (markdown) => {
    const xml = runPandocWithEnv(markdown, process.env);
    const widths = [...xml.matchAll(/<w:gridCol w:w="(\d+)"/g)].map((m) => Number(m[1]));
    const total = widths.reduce((sum, width) => sum + width, 0);
    return widths.map((width) => width / total);
  };
  const long = 'a sentence that goes on and on, well past the width of one line of the page, to be wrapped';
  const [number, action, comment] = grid(`| N | Action | Comment |\n|---|---|---|\n| 1 | Backup | ${long} |\n`);
  assert.ok(number < 0.06 && action < 0.15 && comment > 0.75, `${number} ${action} ${comment}`);
  const [first] = grid(`| N | Comment |\n|----|------|\n| 1 | ${long} |\n`);
  assert.ok(Math.abs(first - 0.4) < 0.01, String(first));
});

function gridTableWith(firstCell) {
  const pad = (text, n) => text.padEnd(n, ' ');
  const rows = firstCell.map((line, i) => `| ${pad(line, 15)} | ${pad(i === 0 ? 'Notes' : '', 51)} |`);
  const rule = `+${'-'.repeat(17)}+${'-'.repeat(53)}+`;
  return [rule, ...rows, rule, ''].join('\n');
}

/** The `cx` of the first inline drawing's extent, in EMU. */
function firstExtentCx(xml) {
  const match = /<wp:extent cx="(\d+)"/.exec(xml);
  assert.ok(match, 'a drawing extent');
  return Number(match[1]);
}

const TEXT_WIDTH = 5943600;
const CELL_ENV = { ...process.env, PANDOC_FILTER_CORE: coreBin, MD2NATIVEDOCX_MAX_DRAWING_CX: String(TEXT_WIDTH) };

test('a diagram in a table cell with a width is fitted to its column, less the cell margins', () => {
  const xml = runPandocWithEnv(gridTableWith(WIDE_FLOWCHART), CELL_ENV);
  const expected = Math.round(TEXT_WIDTH * 0.25 - 2 * 108 * 635);
  const cx = firstExtentCx(xml);
  assert.ok(cx <= expected, `${cx} fits in ${expected}`);
  assert.ok(cx > expected * 0.95, `${cx} uses the column, not a smaller share`);
});

/** Each table's indent (twips) and width (fiftieths of a percent), in order. */
function tableWidths(markdown, env) {
  const xml = runPandocWithEnv(markdown, { ...process.env, PANDOC_FILTER_CORE: coreBin, ...env });
  return [...xml.matchAll(/<w:tblPr>[\s\S]*?<\/w:tblPr>/g)].map(([properties]) => [
    Number(/<w:tblInd\b[^>]*\sw:w="(\d+)"/.exec(properties)?.[1] ?? 0),
    Number(/<w:tblW\b[^>]*\sw:w="(\d+)"/.exec(properties)?.[1]),
  ]);
}

test('a table in a list item ends at the margin: its width gives up what its indent takes', () => {
  const rule = `+${'-'.repeat(40)}+${'-'.repeat(40)}+`;
  const grid = [rule, `| ${'a'.padEnd(38)} | ${'b'.padEnd(38)} |`, rule];
  const indented = (n) => grid.map((line) => ' '.repeat(n) + line).join('\n');
  const markdown = `${indented(0)}\n\n- one\n\n${indented(2)}\n\n  - two\n\n${indented(4)}\n`;
  const twips = 9026; // A4, margins of an inch
  const measured = tableWidths(markdown, { MD2NATIVEDOCX_TEXT_WIDTH_CX: String(twips * 635) });
  assert.deepEqual(measured.map(([indent]) => indent), [0, 720, 1440]);
  for (const [indent, width] of measured) {
    const end = indent + (width / 5000) * twips;
    assert.ok(end <= twips + 2 && end > twips - 10, `ends at ${end}, margin at ${twips}`);
  }
});

test('a diagram in a table of a list item is fitted to the narrower column', () => {
  const inItem = `- one\n\n${gridTableWith(WIDE_FLOWCHART).replace(/^(?=.)/gm, '  ')}`;
  const cx = firstExtentCx(runPandocWithEnv(inItem, CELL_ENV));
  const column = (TEXT_WIDTH - 720 * 635) * 0.25 - 2 * 108 * 635;
  assert.ok(cx <= column + 635 && cx > column * 0.95, `${cx} fits in ${column}`);
});

test('a share the document writes itself outside a table is ignored', () => {
  const md = WIDE_FLOWCHART.join('\n').replace('```mermaid', '```{.mermaid md2n-cell-width="0.1000"}') + '\n';
  const cx = firstExtentCx(runPandocWithEnv(md, CELL_ENV));
  assert.ok(cx > TEXT_WIDTH * 0.5, `${cx}: the page width, not a tenth of it`);
});

test('a document declaring a right-to-left language gets dir: rtl (Word paragraphs right to left)', () => {
  assert.match(runPandoc('---\nlang: ar-SA\n---\n\nمرحبا.\n'), /<w:bidi/);
  assert.match(runPandoc('---\nlang: az-Arab\n---\n\nSalam.\n'), /<w:bidi/);
  assert.doesNotMatch(runPandoc('---\nlang: ar\ndir: ltr\n---\n\nمرحبا.\n'), /<w:bidi/);
  assert.doesNotMatch(runPandoc('---\nlang: ar-Latn\n---\n\nMarhaba.\n'), /<w:bidi/);
  assert.doesNotMatch(runPandoc('---\nlang: fr-FR\n---\n\nBonjour.\n'), /<w:bidi/);
});

test('the default language (MD2NATIVEDOCX_LANG) never turns a document right to left', () => {
  assert.doesNotMatch(runPandoc('Hello.\n', { MD2NATIVEDOCX_LANG: 'ar-SA' }), /<w:bidi/);
});

test('titlepage: a page break opens the body after the title block; the header and footer keys never become document properties', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-'));
  const md = join(dir, 'doc.md');
  const docx = join(dir, 'doc.docx');
  const odt = join(dir, 'doc.odt');
  writeFileSync(md, '---\ntitle: Rapport\ntitlepage: true\nheadertext: [a, b]\nfootertext: c\npage-numbering: "1 / 1"\n---\n\n# Un\n\nTexte.\n');
  try {
    execFileSync('pandoc', [md, '-o', docx, '--lua-filter', filter], { env: { ...process.env, PANDOC_FILTER_CORE: coreBin } });
    const xml = execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' });
    assert.match(xml, /<w:pStyle w:val="Title" \/>[\s\S]*?<\/w:p>\s*<w:p><w:pPr><w:pageBreakBefore\/><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"\/><\/w:pPr><\/w:p>/);
    const custom = execFileSync('unzip', ['-p', docx, 'docProps/custom.xml'], { encoding: 'utf8' });
    assert.ok(!/headertext|footertext|page-numbering|titlepage/.test(custom), custom);
    execFileSync('pandoc', [md, '-o', odt, '--lua-filter', filter], { env: { ...process.env, PANDOC_FILTER_CORE: coreBin } });
    const meta = execFileSync('unzip', ['-p', odt, 'meta.xml'], { encoding: 'utf8' });
    assert.ok(!/headertext|footertext|page-numbering|titlepage/.test(meta), meta);
    // Without a title there is no title block to set apart.
    writeFileSync(md, '---\ntitlepage: true\n---\n\n# Un\n');
    execFileSync('pandoc', [md, '-o', docx, '--lua-filter', filter], { env: { ...process.env, PANDOC_FILTER_CORE: coreBin } });
    assert.ok(!execFileSync('unzip', ['-p', docx, 'word/document.xml'], { encoding: 'utf8' }).includes('pageBreakBefore'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the bridge runs without its executable bit, from a folder whose name holds a space and a quote', () => {
  // claude.ai unpacks the plugin without the executable bit (seen 2026-12-25).
  const dir = mkdtempSync(join(tmpdir(), "md2nativedocx l'essai "));
  const bridge = join(dir, 'bridge.mjs');
  writeFileSync(bridge, "process.stdout.write('<w:p><w:r><w:t>drawn by the bridge</w:t></w:r></w:p>');\n", { mode: 0o644 });
  try {
    const xml = runPandoc('```mermaid\ngraph TD\n  A --> B\n```\n', { PANDOC_FILTER_CORE: bridge });
    assert.ok(xml.includes('drawn by the bridge'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
