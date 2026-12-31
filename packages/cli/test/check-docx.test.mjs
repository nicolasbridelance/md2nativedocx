import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';
import { convert, docxToMarkdown } from '@md2nativedocx/cli';
import { checkDocx } from '../src/checkDocx.mjs';
import { roundTrip } from '../src/word/conformance.mjs';
import { beyondLine, beyondMarkdown } from '../src/word/word-beyond.mjs';

const path = (/** @type {string} */ name) => fileURLToPath(new URL(name, import.meta.url));
// Written by Word 16 itself, not by this project.
const plain = readFileSync(path('fixtures/word-plain.docx'));
const beyond = readFileSync(path('fixtures/word-beyond.docx'));

const linesOf = (/** @type {string} */ body) =>
  beyondMarkdown([{ name: 'word/document.xml', data: `<w:document><w:body>${body}</w:body></w:document>` }]).map(beyondLine);
const p = (/** @type {string} */ inside) => `<w:p>${inside}</w:p>`;
const t = (/** @type {string} */ text) => `<w:r><w:t>${text}</w:t></w:r>`;

test('a document Word wrote conforms when Markdown has words for all of it', async () => {
  assert.deepEqual(await checkDocx(plain), []);
});

test('what Markdown has no words for is said, with its place, by --check and by the reading', async () => {
  const expected = [
    '1 endnote, written as a footnote: “The visit was long.”',
    '1 field that Word updates (DATE), written as the text it shows now: “Printed on 2026”',
    '1 form control (check box, list or date), written as the text it shows now: “Safety shoes worn: ☐”',
    '1 table with merged cells, written with each cell apart: “North”',
  ];
  assert.deepEqual(await checkDocx(beyond), [...expected, '1 drawing(s) md2nativedocx did not write, kept as [drawing: …] with their alternative text: “[drawing]Beside the box.”']);
  assert.deepEqual((await docxToMarkdown(beyond)).warnings, expected);
});

test('a document of this project conforms, its diagrams, callouts, revisions and symbols included', async () => {
  const { document } = await convert(
    '---\ntitle: T\nauthor: Ada\n---\n\n# A © ☐\n\n{++added++} and {>>a note<<} [link](other.md)\n\n> [!NOTE]\n> Kept.\n\n- [ ] task\n\n```mermaid\nflowchart LR\n  A --> B\n```\n\n: Caption {#fig:a}\n',
  );
  assert.deepEqual(await checkDocx(new Uint8Array(document)), []);
});

test('a list in a cell, a link to a file and another reviewer are said', async () => {
  const { document } = await convert('| A |\n|---|\n| x |\n\n[here](https://example.org) {++added++}\n');
  const zip = new AdmZip(document);
  const edit = (/** @type {string} */ name, /** @type {(xml: string) => string} */ change) => zip.updateFile(name, Buffer.from(change(zip.readAsText(name))));
  edit('word/_rels/document.xml.rels', (xml) => xml.replace('https://example.org', 'file:///C:/secret.txt'));
  edit('word/document.xml', (xml) => xml.replace(/w:author="[^"]*"/g, 'w:author="Someone"').replace(/(<w:t[^>]*>)x<\/w:t>/, '$1outer</w:t></w:r></w:p><w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/></w:tcPr><w:p><w:r><w:t>inner</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:p><w:r><w:t>end</w:t>'));
  assert.deepEqual(await checkDocx(new Uint8Array(zip.toBuffer())), [
    '1 link(s) kept as text: their target was not http, https, mailto or tel: “here”',
    '1 table(s) with a list, a nested table or code in a cell, written as plain lines: “outer inner end”',
    'tracked changes and comments of 1 other author(s): their text is kept, not the names',
  ]);
});

test('an element nobody thought of is said; formatting never is', () => {
  assert.deepEqual(linesOf(p(`${t('Read ')}<w:ruby><w:rt/></w:ruby>`) + p('<w:r><w:object><v:shape/></w:object></w:r>')), [
    '1 content this version does not know (w:ruby): “Read”',
    '1 object of another program (a worksheet, for example), left out: “Read”',
  ]);
  assert.deepEqual(linesOf(p(`<w:pPr><w:ind w:left="1"/><w:framePr/><w:sectPr><w:cols w:num="2"/></w:sectPr></w:pPr><w:r><w:rPr><w:emboss/></w:rPr><w:t>a</w:t></w:r>`)), []);
});

test('fields: those read are not said, a calculation and one without a result are, once each', () => {
  const run = (/** @type {string} */ inside) => `<w:r>${inside}</w:r>`;
  const field = (/** @type {string[]} */ code, /** @type {string} */ result) =>
    run('<w:fldChar w:fldCharType="begin"/>') + code.map((c) => run(`<w:instrText>${c}</w:instrText>`)).join('') + (result ? run('<w:fldChar w:fldCharType="separate"/>') + t(result) : '') + run('<w:fldChar w:fldCharType="end"/>');
  assert.deepEqual(linesOf(p(field([' HYPER', 'LINK "x"'], 'a') + field(['SEQ Figure'], '1'))), []);
  assert.deepEqual(linesOf(p(field(['= 1+1'], '2') + field(['XE "word"'], ''))), [
    '1 field that Word updates (a calculation), written as the text it shows now: “2”',
    '1 field that Word updates (XE), written as the text it shows now: “2”',
  ]);
  assert.deepEqual(linesOf(p(`<w:fldSimple w:instr=" AUTHOR ">${t('Ada')}</w:fldSimple>`)), ['1 field that Word updates (AUTHOR), written as the text it shows now: “Ada”']);
});

test('the command line: 0 it conforms, 1 it does not, 2 it could not be checked', () => {
  const run = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [path('../bin/md2nativedocx.mjs'), ...args], { encoding: 'utf8', cwd: path('fixtures') });
  const good = run('word-plain.docx', '--check');
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /^word-plain\.docx: conforms/);
  const bad = run('--check', 'word-beyond.docx');
  assert.equal(bad.status, 1, bad.stderr);
  assert.match(bad.stdout, /^word-beyond\.docx: 5 thing\(s\)[^\n]*\n- 1 endnote/);
  for (const args of [['missing.docx', '--check'], ['word-clipboard.html', '--check'], ['--check'], ['word-plain.docx', '--check', '--toc']]) assert.equal(run(...args).status, 2, args.join(' '));
});

test('where the text parts: the lines that differ, a blank line shown as one', async () => {
  const parts = async (/** @type {string} */ before, /** @type {string} */ after) =>
    (await roundTrip({ markdown: before, flatOpc: '', hasRevisions: false }, { again: async () => ({ markdown: after, flatOpc: '' }), tree: (text) => ({ meta: {}, blocks: [text] }) })).differs;
  assert.deepEqual(await parts('a\n\nb\n\nc\n', 'a\n\nB\n\nc\n'), { before: 'b', after: 'B' });
  assert.deepEqual(await parts('a\n\nb\n', 'a\n'), { before: 'b', after: '' });
  assert.deepEqual(await parts('```\nint a;\n\n```\n', '```\nint a;\n```\n'), { before: 'int a; / ¶ / ```', after: 'int a; / ```' });
  assert.equal(await parts('a\n', 'a\n'), null);
});
