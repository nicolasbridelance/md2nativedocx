import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodyParagraphTexts } from '../../cli/src/word/word-paragraphs.mjs';

/** @param {string} text */
const p = (text) => `<w:p w:rsidR="00A1"><w:pPr><w:pStyle w:val="Normal"/></w:pPr><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
/** @param {string} body */
const doc = (body) => `<?xml version="1.0"?><w:document xmlns:w="w"><w:body>${body}<w:sectPr/></w:body></w:document>`;

test('each body paragraph in order, its runs joined, an empty one kept in its place', () => {
  const xml = doc(
    `${p('One')}<w:p/><w:p><w:r><w:t>Tw</w:t></w:r><w:hyperlink r:id="x"><w:r><w:t>o</w:t></w:r></w:hyperlink><w:r><w:tab/><w:t>!</w:t></w:r></w:p>`,
  );
  assert.deepEqual(bodyParagraphTexts(xml), ['One', '', 'Two!']);
});

test('table cells, nested tables and content controls count as Word counts them, in reading order', () => {
  const cell = (inner) => `<w:tc><w:tcPr/>${inner}</w:tc>`;
  const nested = `<w:tbl><w:tr>${cell(p('inner'))}</w:tr></w:tbl>`;
  const xml = doc(`<w:tbl><w:tr>${cell(p('a'))}${cell(nested + p(''))}</w:tr></w:tbl><w:sdt><w:sdtContent>${p('control')}</w:sdtContent></w:sdt>`);
  assert.deepEqual(bodyParagraphTexts(xml), ['a', 'inner', '', 'control']);
});

test('the paragraphs of a text box or a drawing, and the fallback copy of a drawing, are not body paragraphs', () => {
  const box = `<w:txbxContent>${p('in the box')}</w:txbxContent>`;
  const drawing =
    `<w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><wps:txbx>${box}</wps:txbx></w:drawing></mc:Choice>` +
    `<mc:Fallback><w:pict><v:textbox>${box}</v:textbox></w:pict></mc:Fallback></mc:AlternateContent></w:r>`;
  const xml = doc(`<w:p><w:r><w:t>Before </w:t></w:r>${drawing}<w:r><w:t>after</w:t></w:r></w:p>${p('Next')}`);
  assert.deepEqual(bodyParagraphTexts(xml), ['Before after', 'Next']);
});

test('character references are decoded; deleted text and field codes are not text, hidden text is', () => {
  const xml = doc(
    '<w:p><w:r><w:t>R&amp;D &lt;&#233;t&#xE9;&gt; &quot;x&apos;</w:t></w:r></w:p>' +
      '<w:p><w:del><w:r><w:delText>gone</w:delText></w:r></w:del><w:ins><w:r><w:t>new</w:t></w:r></w:ins></w:p>' +
      '<w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>53</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>' +
      '<w:p><w:r><w:t xml:space="preserve">Text </w:t></w:r><w:r><w:rPr><w:vanish/></w:rPr><w:t>partly </w:t></w:r><w:r><w:t>hidden</w:t></w:r></w:p>',
  );
  assert.deepEqual(bodyParagraphTexts(xml), ['R&D <été> "x\'', 'new', '53', 'Text partly hidden']);
});

test('a w:tbl or w:tblPr is not taken for a w:t, nor w:pPr for a w:p', () => {
  const xml = doc('<w:p><w:pPr><w:pStyle w:val="x"/></w:pPr><w:r><w:tab/><w:t>a</w:t><w:tbl/></w:r></w:p>');
  assert.deepEqual(bodyParagraphTexts(xml), ['a']);
});
