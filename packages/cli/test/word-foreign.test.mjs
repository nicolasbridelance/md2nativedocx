// What Word documents this project did not write showed (2026-12-29, 440 public ones through `--check`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import AdmZip from 'adm-zip';
import { convert, docxToMarkdown } from '@md2nativedocx/cli';
import { checkDocx } from '../src/checkDocx.mjs';
import { pandocRunner } from '../src/docxToMarkdown.mjs';
import { treeReader } from '../src/markdownTree.mjs';
import { differencesOf } from '../src/sameDocument.mjs';
import { withAnchors } from '../src/word/word-anchors.mjs';
import { withDollarMath } from '../src/word/word-math.mjs';
import { withSingleLineCells } from '../src/word/word-table-cells.mjs';

const pandocBin = process.env.MD2NATIVEDOCX_PANDOC_PATH || 'pandoc';
const str = (c) => ({ t: 'Str', c });
const raw = (c) => ({ t: 'RawInline', c: ['gfm', c] });

/** Markdown → Word → Markdown. */
const roundTrip = async (markdown) => (await docxToMarkdown(new Uint8Array((await convert(markdown)).document))).markdown.trim();

test('a backslash typed in Word is text, not a TeX command', async () => {
  for (const text of ['The \\\\log command, in K:\\\\work\\\\MB', '[a \\\\b c](https://example.org)']) assert.equal(await roundTrip(text), text);
});

test('a paragraph that opens with a colon is not a definition', async () => {
  const text = 'Term\n\n\\: not its definition';
  assert.equal(await roundTrip(text), text);
});

test('a subscript without Unicode characters stays one, inside italics too', async () => {
  for (const text of ['x~max~ and H₂O', '*R~ij~ here*', 'm~`2`~']) assert.equal(await roundTrip(text), text);
});

test('a link to a bookmark keeps its target and its name, cycle after cycle', async () => {
  const text = '[]{#Foo}Here. [Go](#Foo).';
  assert.equal(await roundTrip(text), text);
  assert.equal(await roundTrip(await roundTrip(text)), text);
});

test('anchors: only those a link leads to; two a `_` apart stay two', () => {
  const anchor = (id) => ({ t: 'Span', c: [[id, ['anchor'], []], []] });
  const link = (to) => ({ t: 'Link', c: [['', [], []], [str('x')], [`#${to}`, '']] });
  assert.deepEqual(withAnchors([anchor('_a'), link('_a'), anchor('b')]), [raw('[]{#a}'), link('a'), anchor('b')]);
  assert.deepEqual(withAnchors([anchor('_a'), anchor('a'), link('_a'), link('a')]), [raw('[]{#_a}'), raw('[]{#a}'), link('_a'), link('a')]);
  // A name that could close the braces is never written.
  assert.deepEqual(withAnchors([anchor('a} b'), link('a} b')])[0], anchor('a} b'));
});

const cell = (align, ...inlines) => [['', [], []], { t: align }, 1, 1, inlines.length ? [{ t: 'Plain', c: inlines }] : []];
const table = (...rows) => ({
  t: 'Table',
  c: [['', [], []], [null, []], rows[0].map(() => [{ t: 'AlignDefault' }, { t: 'ColWidthDefault' }]), [['', [], []], []], [[['', [], []], 0, [], rows.map((cells) => [['', [], []], cells])]], [['', [], []], []]],
});
const cellOf = (t, row, column) => t.c[4][0][3][row][1][column][4][0].c;

test('a line break inside bold, or an equation on its own line, leaves a table a table', () => {
  const report = { tablesFlattened: 0 };
  const bold = { t: 'Strong', c: [str('a'), { t: 'LineBreak' }, str('b')] };
  const link = { t: 'Link', c: [['', [], []], [str('a'), { t: 'LineBreak' }, str('b')], ['https://a.b', '']] };
  const t = table([cell('AlignDefault', bold), cell('AlignDefault', link)], [cell('AlignDefault', { t: 'Math', c: [{ t: 'DisplayMath' }, 'x'] }), cell('AlignDefault')]);
  withSingleLineCells(t, report);
  assert.deepEqual(cellOf(t, 0, 0), [{ t: 'Strong', c: [str('a')] }, raw('<br>'), { t: 'Strong', c: [str('b')] }]);
  assert.deepEqual(cellOf(t, 0, 1)[0].c[1], [str('a'), raw('<br>'), str('b')]);
  assert.deepEqual(cellOf(t, 1, 0)[0].c[0], { t: 'InlineMath' });
  assert.equal(report.tablesFlattened, 0);
});

test('an empty cell does not cost its column its alignment', () => {
  const report = { tablesFlattened: 0 };
  const t = table([cell('AlignDefault'), cell('AlignRight', str('a')), cell('AlignLeft', str('b'))], [cell('AlignCenter', str('x')), cell('AlignDefault'), cell('AlignRight', str('c'))]);
  withSingleLineCells(t, report);
  assert.deepEqual(t.c[2].map(([align]) => align.t), ['AlignCenter', 'AlignRight', 'AlignDefault']);
});

test('the zero-width space Pandoc puts after an equation is not text', () => {
  const math = { t: 'Math', c: [{ t: 'InlineMath' }, 'x'] };
  assert.deepEqual(withDollarMath([math, str('\u200b')]), [raw('$x$')]);
  assert.deepEqual(withDollarMath([str('a'), str('\u200b')]), [str('a'), str('\u200b')]);
});

test('the same document: what is set aside, and what is not', () => {
  const tree = treeReader(pandocRunner(pandocBin));
  const same = (a, b) => differencesOf(tree(a), tree(b)).length === 0;
  assert.ok(same('L\'Avare "a"...', 'L’Avare “a”…'));
  assert.ok(same('**a\\\nb**', '**a**\\\n**b**'));
  assert.ok(same('- a\n\n&nbsp;\n\n1. b', '- a\n\n1. b'));
  assert.ok(!same('**a** b', '**a b**'));
  assert.ok(!same('[a](#b)', '[a](#_b)'));
  assert.ok(!same('- a\n\n&nbsp;\n\n- b', '- a\n- b'));
});

test('text of the other direction is kept, whatever Pandoc runs', async () => {
  const zip = new AdmZip((await convert('Start end.')).document);
  zip.updateFile('word/document.xml', Buffer.from(zip.readAsText('word/document.xml').replace(/(<w:r>(?:(?!<\/w:r>).)*Start(?:(?!<\/w:r>).)*<\/w:r>)/s, '$1<w:dir w:val="rtl"><w:r><w:t>in dir</w:t></w:r></w:dir><w:bdo w:val="ltr"><w:r><w:t> in bdo </w:t></w:r></w:bdo>')));
  const { markdown, warnings } = await docxToMarkdown(new Uint8Array(zip.toBuffer()));
  assert.match(markdown, /^Start end\.in dir in bdo$/m);
  assert.deepEqual(warnings, []);
});

test('--check says nothing of straight quotation marks', async () => {
  const run = spawnSync(pandocBin, ['-f', 'markdown-smart', '-t', 'docx', '-o', '-'], { input: 'He said "no", it\'s late...\n', maxBuffer: 1 << 26 });
  assert.equal(run.status, 0, String(run.stderr));
  assert.deepEqual(await checkDocx(new Uint8Array(run.stdout)), []);
});
