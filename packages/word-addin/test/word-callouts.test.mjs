import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withCalloutMarkers, withCallouts } from '../../cli/src/word/word-callouts.mjs';

const callout = (style, title, body = '<w:p><w:r><w:t>Corps</w:t></w:r></w:p>') =>
  `<w:tbl><w:tblPr><w:tblStyle w:val="${style}"/></w:tblPr><w:tr><w:tc><w:p><w:r><w:t xml:space="preserve">${title}</w:t></w:r></w:p></w:tc></w:tr>` +
  `<w:tr><w:tc>${body}</w:tc></w:tr></w:tbl>`;

test('the title of each callout table is marked with its family; other tables are not', () => {
  const xml = callout('CalloutWarning', 'Attention') + callout('TableGrid', 'Autre') + callout('CalloutNote', 'Note');
  const { xml: marked, prefix } = withCalloutMarkers(xml);
  assert.equal(prefix, 'MDNDXCALLOUT');
  assert.match(marked, /<w:t xml:space="preserve">MDNDXCALLOUTwarningZAttention</);
  assert.match(marked, /<w:t xml:space="preserve">Autre</);
  assert.match(marked, />MDNDXCALLOUTnoteZNote</);
  // A prefix already in the document is lengthened, as for the drawings' markers.
  assert.equal(withCalloutMarkers(`MDNDXCALLOUT${xml}`).prefix, 'MDNDXCALLOUTX');
});

test('a callout table whose title row has no text is left alone', () => {
  const xml = '<w:tbl><w:tblPr><w:tblStyle w:val="CalloutTip"/></w:tblPr><w:tr><w:tc><w:p/></w:tc></w:tr><w:tr><w:tc><w:p><w:r><w:t>Corps</w:t></w:r></w:p></w:tc></w:tr></w:tbl>';
  assert.equal(withCalloutMarkers(xml).xml, xml);
});

const str = (c) => ({ t: 'Str', c });
const attr = ['', [], []];
const cell = (blocks) => [attr, { t: 'AlignDefault' }, 1, 1, blocks];
const row = (blocks) => [attr, [cell(blocks)]];
const table = (titleInlines, bodyBlocks) => ({
  t: 'Table',
  c: [attr, [null, []], [[{ t: 'AlignDefault' }, { t: 'ColWidthDefault' }]], [attr, [row([{ t: 'Para', c: titleInlines }])]], [[attr, 0, [], [row(bodyBlocks)]]], [attr, []]],
});
const raw = (node) => JSON.stringify(node);

test('a marked table becomes a quote opening with the alert line; the default title in any language is not written', () => {
  const [quote] = /** @type {any[]} */ (withCallouts([table([str('MDNDXCALLOUTcautionZAttention')], [{ t: 'Para', c: [str('Corps')] }])], 'MDNDXCALLOUT'));
  assert.equal(quote.t, 'BlockQuote');
  assert.equal(raw(quote.c[0]), raw({ t: 'Para', c: [{ t: 'RawInline', c: ['gfm', '[!CAUTION]'] }, { t: 'RawInline', c: ['gfm', '\n'] }, str('Corps')] }));
});

test('a title of its own is kept as text after the alert; a body that opens with a list keeps its own block', () => {
  const list = { t: 'BulletList', c: [[{ t: 'Plain', c: [str('a')] }]] };
  const [quote] = /** @type {any[]} */ (withCallouts([table([str('MDNDXCALLOUTtipZMon'), { t: 'Space' }, str('<titre>')], [list])], 'MDNDXCALLOUT'));
  assert.equal(raw(quote.c[0]), raw({ t: 'Para', c: [{ t: 'RawInline', c: ['gfm', '[!TIP] '] }, str('Mon'), { t: 'Space' }, str('<titre>')] }));
  assert.equal(quote.c[1].t, 'BulletList');
});

test('a marker in a table that is not read as a callout is dropped, the table kept', () => {
  const t = table([{ t: 'Emph', c: [str('MDNDXCALLOUTnoteZTitre')] }], []);
  const [out] = /** @type {any[]} */ (withCallouts([t], 'MDNDXCALLOUT'));
  assert.equal(out.t, 'Table');
  assert.doesNotMatch(raw(out), /MDNDXCALLOUT/);
});
