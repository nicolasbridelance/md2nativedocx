import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withListMarkers, withMarkedLists, withTableCaptions, withTightLists } from '../src/word/word-lists.mjs';

const STYLES = ['FirstParagraph:First Paragraph', 'BodyText:Body Text', 'Compact:Compact', 'TableCaption:Table Caption', 'Lgende:caption']
  .map((s) => s.split(':'))
  .map(([id, name]) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/></w:style>`)
  .join('');
/** Each list's numbering id, by `numId`. @param {Record<number, string>} ids */
const numbering = (ids) =>
  Object.entries(ids).map(([n, nsid]) => `<w:abstractNum w:abstractNumId="${n}0" w15:x="0"><w:nsid w:val="${nsid}"/></w:abstractNum>`).join('') +
  Object.keys(ids).map((n) => `<w:num w:numId="${n}" w16cid:durableId="5"><w:abstractNumId w:val="${n}0"/></w:num>`).join('');
const p = (/** @type {string} */ style, /** @type {string} */ text, num = 0, inside = '') =>
  `<w:p><w:pPr><w:pStyle w:val="${style}"/>${num ? `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${num}"/></w:numPr>` : ''}</w:pPr>${inside}<w:r><w:t>${text}</w:t></w:r></w:p>`;
/** The mark of each paragraph, `-` without one. @param {string} xml @param {Record<number, string>} [ids] */
const marks = (xml, ids = {}) => {
  const out = withListMarkers(xml, STYLES, numbering(ids));
  return [...out.xml.matchAll(/<w:p>.*?<\/w:p>/g)].map((m) => (out.prefix ? (new RegExp(`${out.prefix}(\\w+?)Z`).exec(m[0])?.[1] ?? '-') : '-')).join(' ');
};

const str = (/** @type {string} */ c) => ({ t: 'Str', c });
const para = (/** @type {string} */ ...texts) => ({ t: 'Para', c: texts.map(str) });
const numbered = (/** @type {string} */ style, /** @type {string} */ delimiter, /** @type {any[][]} */ ...items) => ({ t: 'OrderedList', c: [[1, { t: style }, { t: delimiter }], items] });

test('only what Pandoc wrote is marked: its loose items, its lettered lists, its captions without a number', () => {
  assert.equal(marks(p('FirstParagraph', 'a', 1) + p('Compact', 'b', 1) + p('BodyText', 'c', 1) + p('FirstParagraph', 'text')), 'l - - -');
  // Letters, Roman numerals and (1); not 1. nor 1), nor the numbering Word makes.
  const ids = { 1: '00A99711', 2: '00A99514', 3: '00A99431', 4: '00A99411', 5: '00A99421', 6: '2B3C4D5E', 7: '0000A991' };
  assert.equal(marks([1, 2, 3, 4, 5, 6, 7].map((n) => p('Compact', 'x', n)).join(''), ids), 'm m m - - - -');
  assert.equal(marks(p('TableCaption', 'x') + p('Lgende', 'x') + p('TableCaption', 'x', 0, '<w:bookmarkStart w:id="1" w:name="_Ref_md2n_1"/>')), 'c - -');
  // In a list item, the caption has the style of tight text: the table under it tells it.
  const table = (/** @type {string} */ properties) => `<w:tbl><w:tblPr>${properties}</w:tblPr><w:tblGrid/></w:tbl>`;
  assert.equal(marks(p('Compact', 'x') + table('<w:tblCaption w:val="x"/>') + p('Compact', 'x') + table('') + p('Compact', 'x')), 'c - -');
});

test('a list Word made is tight and numbered as GitHub does, a marked one is as it was written', () => {
  const read = (/** @type {any} */ list) => /** @type {any} */ (withTightLists(withMarkedLists([list], 'X')))[0];
  assert.deepEqual(read(numbered('LowerAlpha', 'Period', [para('a')])).c, [[1, { t: 'Decimal' }, { t: 'Period' }], [[{ t: 'Plain', c: [str('a')] }]]]);
  assert.deepEqual(read(numbered('Decimal', 'TwoParens', [para('a')])).c[0], [1, { t: 'Decimal' }, { t: 'OneParen' }]);
  // One item typed in Word among those of the Markdown has no mark: the list stays what it was.
  assert.deepEqual(read(numbered('LowerAlpha', 'Period', [para('XlmZa')], [para('b')])).c, [[1, { t: 'LowerAlpha' }, { t: 'Period' }], [[para('a')], [para('b')]]]);
});

test('a caption goes under its table, whether Pandoc gives it with the table or over it; without a table it stays text', () => {
  const table = (/** @type {any[]} */ caption, cell = para('1')) => ({ t: 'Table', c: [['', [], []], [null, caption], [], [['', [], []], []], [[['', [], []], 0, [], [[['', [], []], [[['', [], []], {}, 1, 1, [cell]]]]]]], [['', [], []], []]] });
  const under = { t: 'Para', c: [{ t: 'RawInline', c: ['gfm', ': '] }, str('Results')] };
  assert.deepEqual(withTableCaptions([table([para('XcZResults')])], 'X'), [table([]), under]);
  assert.deepEqual(withTableCaptions([para('XcZResults'), table([para('Results')]), para('after')], 'X'), [table([]), under, para('after')]);
  // A paragraph typed in Word over the caption takes its style: it stays.
  assert.deepEqual(withTableCaptions([para('XcZtyped'), table([para('XcZResults')])], 'X'), [para('typed'), table([]), under]);
  assert.deepEqual(withTableCaptions([para('XcZResults'), para('after')], 'X'), [para('Results'), para('after')]);
  assert.deepEqual(withTableCaptions([table([], para('XcZin a cell'))], 'X'), [table([], para('in a cell'))]);
});
