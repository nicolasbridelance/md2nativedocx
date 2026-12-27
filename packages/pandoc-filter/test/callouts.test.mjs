import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// callouts.lua alone, as the browser converter runs it; md2nativedocx.lua loads the same file.
const here = dirname(fileURLToPath(import.meta.url));
const filter = join(here, '..', 'callouts.lua');

const odtTemplate = join(here, '..', '..', 'cli', 'assets', 'md2nativedocx.opendocument');

function convert(markdown, format = 'docx') {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-callouts-'));
  const md = join(dir, 'doc.md');
  const out = join(dir, `doc.${format}`);
  writeFileSync(md, markdown);
  try {
    // A .odt needs the CLI's derived template, which writes the automatic styles the filter adds.
    const template = format === 'odt' ? ['--template', odtTemplate] : [];
    execFileSync('pandoc', [md, '-o', out, '--lua-filter', filter, ...template]);
    return execFileSync('unzip', ['-p', out, format === 'docx' ? 'word/document.xml' : 'content.xml'], { encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('a GitHub alert becomes a callout table: style, header row, default title in the document language', () => {
  const xml = convert('---\nlang: fr-FR\n---\n\n> [!NOTE]\n> Corps.\n');
  assert.ok(xml.includes('<w:tblStyle w:val="CalloutNote"/>'));
  assert.ok(xml.includes('<w:tblHeader/>'), 'the title row is a table header');
  assert.ok(xml.includes('<w:pStyle w:val="CalloutTitle" />'));
  assert.ok(xml.includes('>Remarque<'));
  assert.ok(xml.includes('>Corps.<'));
  assert.ok(!xml.includes('[!NOTE]'));
});

test('English without lang; Obsidian keywords map to the five families, a custom title is kept', () => {
  assert.ok(convert('> [!TIP]\n> x\n').includes('>Tip<'));
  const xml = convert('> [!bug]- My *own* title\n> x\n');
  assert.ok(xml.includes('CalloutCaution'));
  assert.ok(xml.includes('>My<') && xml.includes('>own<'));
  assert.ok(convert('> [!info]\n> x\n').includes('>Info<'), 'other keywords are titled with the keyword');
});

test('Quarto and fenced-div callouts: title= attribute, leading heading as title, plain ::: warning', () => {
  const quarto = convert('::: {.callout-tip title="Quarto title"}\nx\n:::\n');
  assert.ok(quarto.includes('CalloutTip') && quarto.includes('Quarto title'));
  const heading = convert('::: {.callout-important}\n## Heading title\nx\n:::\n');
  assert.ok(heading.includes('CalloutImportant') && heading.includes('Heading title'));
  assert.ok(!heading.includes('Heading1'), 'the heading became the title, not a heading');
  assert.ok(convert('::: warning\nx\n:::\n').includes('CalloutWarning'));
});

test('an unknown keyword or a plain quote stays a quotation', () => {
  const xml = convert('> [!unknown]\n> x\n\n> plain\n');
  assert.ok(!xml.includes('Callout'));
  assert.ok(xml.includes('[!unknown]'));
});

test('hostile text in a title or a body is escaped by Pandoc (rule 2)', () => {
  // Pandoc's Markdown reads a bare tag as raw HTML, which a .docx drops: escaped here with backslashes.
  const xml = convert('> [!note] \\<w:p\\> & "x"\n> \\</w:tc\\>\\</w:tbl\\> body\n');
  assert.ok(xml.includes('&lt;w:p&gt; &amp;'));
  assert.ok(xml.includes('&lt;/w:tc&gt;&lt;/w:tbl&gt;'));
  assert.equal(xml.split('<w:tbl>').length, 2, 'one table only');
});

test('a cell never ends without a paragraph, and adjacent callouts are kept apart', () => {
  const xml = convert('> [!NOTE]\n>\n> | a |\n> |---|\n> | 1 |\n\n> [!TIP]\n> x\n');
  // Pandoc 3.14 indents raw blocks; 3.1.3 did not.
  assert.match(xml, /<\/w:tbl>\s*<w:p\/>\s*<\/w:tc><\/w:tr><\/w:tbl>/, 'empty paragraph after the inner table');
  assert.match(xml, /<\/w:tc><\/w:tr><\/w:tbl>\s*<w:p\/>\s*<w:tbl>/, 'empty paragraph between two callouts');
});

test('in a .odt the callout is a table with automatic cell styles and a coloured title', () => {
  const xml = convert('> [!WARNING]\n> x\n', 'odt');
  assert.ok(xml.includes('table:style-name="md2nCalloutTable"'));
  assert.ok(xml.includes('style:name="md2nCalloutWarningHead"'));
  assert.ok(xml.includes('<table:table-header-rows>'));
  assert.ok(xml.includes('text:style-name="md2nCalloutWarningTitle">Warning'));
});

test('HTML ("Copy for Word"): a coloured one-column table, the title in bold, consecutive callouts kept apart', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-callouts-'));
  const md = join(dir, 'doc.md');
  writeFileSync(md, '---\nlang: fr-FR\n---\n\n> [!CAUTION]\n> Corps <b>x</b>.\n\n> [!TIP] Mon titre\n> Deux.\n');
  try {
    const html = execFileSync('pandoc', [md, '-t', 'html', '--lua-filter', filter], { encoding: 'utf8' });
    assert.match(html, /<table style="border-collapse:collapse;width:100%"><tr><td style="border:none;border-left:3pt solid #B3261E;background:#F8DEDC;padding:3pt 6pt">\s*<p><strong>Attention<\/strong><\/p>/);
    assert.match(html, /background:#FCF1F0;padding:3pt 6pt">\s*<p>Corps/);
    assert.match(html, /<\/table>\s*<p class=MsoNormal>&nbsp;<\/p>\s*<table/, 'an empty paragraph between two callouts');
    assert.match(html, /<strong>Mon titre<\/strong>/);
    assert.doesNotMatch(html, /\[!CAUTION\]|\[!TIP\]/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a callout in a list item is a table of the item: indented with it, its text indented once, in a cell that ends with a paragraph', (t) => {
  const version = /(\d+)\.(\d+)/.exec(execFileSync('pandoc', ['--version'], { encoding: 'utf8' })) ?? [];
  if (Number(version[1]) === 3 && Number(version[2]) < 14) return t.skip('Pandoc before 3.14 has no style for a table');
  const xml = convert('- item\n\n    > [!TIP] Title & \\<b\\>\n    > In it.\n    >\n    > > [!NOTE]\n    > > Inside.\n\n> [!NOTE]\n> At the margin.\n').replace(/>\s+</g, '><');
  const table = xml.slice(xml.indexOf('<w:tbl>'), xml.indexOf('At the margin'));
  assert.match(table, /<w:tblStyle w:val="Callout ?Tip" \/>/);
  assert.match(table, /<w:tblInd w:w="720"/);
  assert.ok(!/<w:ind /.test(table), 'no paragraph of the cell takes the indent of the item');
  assert.ok(table.includes('Title') && table.includes('&amp;') && table.includes('&lt;b&gt;'));
  assert.match(table, /<\/w:tbl><w:p ?\/><\/w:tc>/);
  assert.ok(xml.includes('<w:tblStyle w:val="CalloutNote"/>'), 'one outside a list is unchanged');
});
