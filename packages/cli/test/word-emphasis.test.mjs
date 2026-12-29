import { test } from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import { convert } from '@md2nativedocx/cli';
import { docxToMarkdown } from '../src/docxToMarkdown.mjs';
import { mergeWordEdits } from '../src/merge/word-merge.mjs';
import { withDroppedFormatting } from '../src/word/word-emphasis.mjs';

const STYLES = `<w:styles>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Titre1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:rPr><w:b/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Sub"><w:name w:val="Sub"/><w:basedOn w:val="Titre1"/></w:style>
<w:style w:type="paragraph" w:styleId="Light"><w:name w:val="Light"/><w:basedOn w:val="Titre1"/><w:rPr><w:b w:val="0"/></w:rPr></w:style>
<w:style w:type="table" w:styleId="Grid"><w:name w:val="Grid"/><w:tblStylePr w:type="firstRow"><w:rPr><w:b/></w:rPr></w:tblStylePr></w:style>
</w:styles>`;
const start = (/** @type {string} */ name, id = 7) => `<w:bookmarkStart w:id="${id}" w:name="${name}"/>`;
const end = (id = 7) => `<w:bookmarkEnd w:id="${id}"/>`;
const p = (/** @type {string} */ style, /** @type {string} */ content) => `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${content}</w:p>`;
const read = (/** @type {string} */ xml) => withDroppedFormatting(xml, STYLES);
const BOLD = '_md2nEmph_0123abcd_b';

test('bold Word dropped comes back where the style is bold, itself or by the one it is based on', () => {
  for (const style of ['Titre1', 'Sub']) {
    assert.equal(read(p(style, `${start(BOLD)}<w:r><w:t>x</w:t></w:r>${end()}<w:r><w:t>y</w:t></w:r>`)), p(style, '<w:r><w:rPr><w:b/></w:rPr><w:t>x</w:t></w:r><w:r><w:t>y</w:t></w:r>'));
  }
  const properties = `${start(BOLD)}<w:r w:rsidR="1"><w:rPr><w:i/></w:rPr><w:t>x</w:t></w:r>${end()}`;
  assert.equal(read(p('Titre1', properties)), p('Titre1', '<w:r w:rsidR="1"><w:rPr><w:b/><w:i/></w:rPr><w:t>x</w:t></w:r>'));
});

test('bold taken out in Word stays out', () => {
  const off = '<w:r><w:rPr><w:b w:val="0"/></w:rPr><w:t>x</w:t></w:r>';
  assert.equal(read(p('Titre1', start(BOLD) + off + end())), p('Titre1', off));
  // Of a style that is not bold, a run that says nothing is not bold.
  const plain = '<w:r><w:t>x</w:t></w:r>';
  for (const style of ['Normal', 'Light', 'Unknown']) assert.equal(read(p(style, start(BOLD) + plain + end())), p(style, plain), style);
  // A heading cut in two in Word: the second half is another paragraph.
  assert.equal(read(p('Titre1', start(BOLD)) + p('Titre1', plain + end())), p('Titre1', '') + p('Titre1', plain));
});

test('in a table, bold comes back in the header row alone', () => {
  const cell = (/** @type {number} */ id, bold = '') => `<w:tr><w:tc><w:p>${bold ? '' : start(BOLD, id)}<w:r>${bold}<w:t>x</w:t></w:r>${bold ? '' : end(id)}</w:p></w:tc></w:tr>`;
  const table = (/** @type {string} */ rows, look = '') => `<w:tbl><w:tblPr><w:tblStyle w:val="Grid"/>${look}</w:tblPr>${rows}</w:tbl>`;
  const bare = '<w:tr><w:tc><w:p><w:r><w:t>x</w:t></w:r></w:p></w:tc></w:tr>';
  assert.equal(read(table(cell(1) + cell(2))), table(cell(1, '<w:rPr><w:b/></w:rPr>') + bare));
  const look = '<w:tblLook w:val="0000" w:firstRow="0"/>';
  assert.equal(read(table(cell(1), look)), table(bare, look));
});

test('a column aligned left is so in all its cells, but those aligned otherwise in Word', () => {
  const cell = (/** @type {string} */ content, span = '') => `<w:tc>${span}${content}</w:tc>`;
  const jc = (/** @type {string} */ value) => `<w:pPr><w:jc w:val="${value}"/></w:pPr>`;
  const span = '<w:tcPr><w:gridSpan w:val="2"/></w:tcPr>';
  const table = (/** @type {string[][]} */ ...rows) => `<w:tbl><w:tblPr/>${rows.map((r) => `<w:tr>${r.join('')}</w:tr>`).join('')}</w:tbl>`;
  assert.equal(
    read(table([cell('<w:p/>'), cell(`<w:p>${start('_md2nLeft_0123abcd')}${end()}</w:p>`)], [cell('<w:p></w:p>'), cell('<w:p></w:p>')], [cell('<w:p></w:p>', span)], [cell('<w:p></w:p>'), cell(`<w:p>${jc('center')}</w:p>`)])),
    table([cell('<w:p/>'), cell(`<w:p>${jc('left')}</w:p>`)], [cell('<w:p></w:p>'), cell(`<w:p>${jc('left')}</w:p>`)], [cell('<w:p></w:p>', span)], [cell('<w:p></w:p>'), cell(`<w:p>${jc('center')}</w:p>`)]),
  );
});

test('a document without these bookmarks, or with others, is left as it is', () => {
  for (const name of ['_Toc1', '_md2nEmph_xyz_b', '_md2nEmph_0123abcd_u', '_md2nLeft_0123abcd_b']) {
    const xml = p('Titre1', `${start(name)}<w:r><w:t>x</w:t></w:r>${end()}`);
    assert.equal(read(xml), xml, name);
  }
});

/** The document as Word saves it: without the formatting its styles already give. @param {Buffer} document */
function savedByWord(document) {
  const zip = new AdmZip(document);
  const xml = zip.readAsText('word/document.xml');
  const saved = xml
    .replace(/<w:p>(?:(?!<\/w:p>)[\s\S])*?<w:pStyle w:val="(?:Heading1|Title|DefinitionTerm)"\s*\/>[\s\S]*?<\/w:p>/g, (one) => one.replace(/<w:b\s*\/>/g, ''))
    .replace(/<w:p>(?:(?!<\/w:p>)[\s\S])*?<w:pStyle w:val="TableCaption"\s*\/>[\s\S]*?<\/w:p>/g, (one) => one.replace(/<w:i\s*\/>/g, ''))
    .replace(/<w:jc w:val="left"\s*\/>/g, '');
  assert.notEqual(saved, xml);
  zip.updateFile('word/document.xml', Buffer.from(saved, 'utf8'));
  return zip.toBuffer();
}

const SOURCE = `---
title: The **final** report
---

# A **bold** word

| Left | Right |
|:-----|------:|
| a    |     1 |

: The *results*

A **bold** term

: Its definition.
`;

test('what Word dropped is in the Markdown read back, and no edit for the merge', async () => {
  const written = (await convert(SOURCE)).document;
  const document = savedByWord(written);
  // Compared with the reading before Word, not with the source: Pandoc 3.1.3 reads no column's alignment at all.
  const { markdown } = await docxToMarkdown(document);
  assert.equal(markdown, (await docxToMarkdown(written)).markdown);
  for (const kept of ['title: The **final** report', '# A **bold** word', ': The *results*', 'A **bold** term']) assert.ok(markdown.includes(kept), markdown);
  assert.deepEqual(await mergeWordEdits(SOURCE, document), { markdown: SOURCE, applied: 0, warnings: [], notes: [] });
});
