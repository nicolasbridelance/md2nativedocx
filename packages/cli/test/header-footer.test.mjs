import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { headerFooterParts, headerFooterPlan, TITLE_PAGE_BREAK_XML } from '../src/headerFooter.mjs';

const WIDTH = 9026;

/** The texts of a part, in order, with each positional tab as `|`. */
function line(xml) {
  return [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:ptab [^>]*\/>|<w:instrText[^>]*>([^<]*)<\/w:instrText>/g)]
    .map((m) => (m[0].startsWith('<w:ptab') ? '|' : m[2] !== undefined ? `{${m[2].trim()}}` : m[1]))
    .join('');
}

const partsOf = (meta, settings) => headerFooterParts(headerFooterPlan(meta, settings).plan, WIDTH);
const part = (parts, name) => parts.find((p) => p.name === `word/${name}.xml`)?.xml;

test('nothing asked: no plan, so the reference document is left as it is', () => {
  assert.deepEqual(headerFooterPlan({}), { plan: null, warnings: [] });
  assert.equal(headerFooterPlan({ title: 'x', lang: 'fr' }).plan, null);
});

test('headertext is placed as ConTeXt places one, two and three arguments', () => {
  const one = part(partsOf({ headertext: 'Rapport' }), 'header1');
  assert.match(one, /<w:jc w:val="center"\/>/);
  assert.equal(line(one), 'Rapport');
  assert.equal(line(part(partsOf({ headertext: ['Rapport', 'Confidentiel'] }), 'header1')), 'Rapport||Confidentiel');
  // Three: a location (one line here), then left and right.
  assert.equal(line(part(partsOf({ headertext: ['margin', 'Rapport', 'Confidentiel'] }), 'header1')), 'Rapport||Confidentiel');
});

test('four or five values (even pages of their own) keep the odd pages\' texts and say so', () => {
  const four = headerFooterPlan({ footertext: ['a', 'b', 'c', 'd'] });
  assert.deepEqual(four.plan.footer, { left: 'a', middle: '', right: 'b' });
  assert.match(four.warnings[0], /^footertext: 4 values give even pages their own footer/);
  assert.deepEqual(headerFooterPlan({ headertext: ['text', 'a', 'b', 'c', 'd'] }).plan.header, { left: 'a', middle: '', right: 'b' });
});

test('the page number takes the middle of the footer, else its right, as a PAGE field', () => {
  assert.equal(line(part(partsOf({}, { footerPageNumber: true }), 'footer1')), '{PAGE}1');
  assert.equal(line(part(partsOf({ footertext: 'Projet', 'page-numbering': '1' }), 'footer1')), '|Projet|{PAGE}1');
  assert.equal(line(part(partsOf({ footertext: ['A', 'B'], 'page-numbering': '1' }), 'footer1')), 'A|{PAGE}1|B');
  assert.equal(line(part(partsOf({ footertext: 'M', 'page-numbering': 'i' }), 'footer1')), '|M|{PAGE \\* roman}1');
});

test('page-numbering patterns: "1 / 1" is « Page X sur Y » in the document language; none turns the setting off', () => {
  assert.equal(line(part(partsOf({ 'page-numbering': '1 / 1', lang: 'fr-FR' }), 'footer1')), 'Page {PAGE}1 sur {NUMPAGES}1');
  assert.equal(line(part(partsOf({ 'page-numbering': '1/1' }, { language: 'de-DE' }), 'footer1')), 'Seite {PAGE}1 von {NUMPAGES}1');
  assert.equal(line(part(partsOf({ 'page-numbering': '1 / 1', lang: 'it' }), 'footer1')), 'Page {PAGE}1 of {NUMPAGES}1');
  for (const [pattern, format] of [['I', 'ROMAN'], ['a', 'alphabetic'], ['A', 'ALPHABETIC']]) {
    assert.ok(part(partsOf({ 'page-numbering': pattern }), 'footer1').includes(` PAGE \\* ${format} `), pattern);
  }
  assert.equal(headerFooterPlan({ 'page-numbering': 'none' }, { footerPageNumber: true }).plan, null);
  assert.equal(headerFooterPlan({ 'page-numbering': false }, { footerPageNumber: true }).plan, null);
});

test('an unknown pattern is never copied into the field: "1" with a warning', () => {
  const { plan, warnings } = headerFooterPlan({ 'page-numbering': '1 } PAGE \\* "x" { INCLUDETEXT' });
  assert.deepEqual(plan.number, { format: '', total: false });
  assert.match(warnings[0], /^page-numbering: pattern not supported/);
  assert.ok(!part(headerFooterParts(plan, WIDTH), 'footer1').includes('INCLUDETEXT'));
});

test('injection: header and footer texts are escaped, never markup, and no field but PAGE and NUMPAGES (rule 2)', () => {
  const hostile = '</w:t></w:r><w:fldSimple w:instr="INCLUDETEXT \\\\server\\x"/><w:r><w:t>"\'&';
  const parts = partsOf({ headertext: [hostile, hostile], footertext: hostile, 'page-numbering': '1 / 1' });
  for (const { xml } of parts) {
    assert.ok(!xml.includes('<w:fldSimple'), 'no field from the text');
    assert.equal(xml.match(/<w:instrText[^>]*>([^<]*)</g)?.map((m) => m.replace(/<w:instrText[^>]*>/, '').trim()).filter((i) => !/^(PAGE|NUMPAGES)( |$)/.test(i)).length ?? 0, 0);
  }
  assert.ok(part(parts, 'header1').includes('&lt;/w:t&gt;&lt;/w:r&gt;&lt;w:fldSimple w:instr=&quot;INCLUDETEXT'));
  assert.ok(part(parts, 'header1').includes('&quot;&apos;&amp;'));
});

test('a title page adds empty first-page parts; alone (no header, footer or number) it adds none', () => {
  const parts = partsOf({ headertext: 'R', titlepage: true });
  assert.deepEqual(parts.map((p) => [p.name, p.kind, p.type]), [
    ['word/header1.xml', 'header', 'default'],
    ['word/header2.xml', 'header', 'first'],
    ['word/footer2.xml', 'footer', 'first'],
  ]);
  assert.equal(line(part(parts, 'header2')), '');
  assert.deepEqual(partsOf({ titlepage: true }), []);
  assert.equal(headerFooterPlan({ titlepage: 'false' }).plan, null);
});

test('left and right texts: positional tabs for Word, stops at the text area\'s middle and end for LibreOffice', () => {
  const xml = part(partsOf({ headertext: ['L', 'R'] }), 'header1');
  assert.ok(xml.includes('<w:tab w:val="center" w:pos="4513"/><w:tab w:val="right" w:pos="9026"/>'));
  assert.equal((xml.match(/<w:ptab w:relativeTo="margin" w:alignment="(center|right)" w:leader="none"\/>/g) ?? []).length, 2);
});

test('right to left (lang ar): paragraphs marked w:bidi, runs w:rtl, words in Arabic', () => {
  const parts = partsOf({ lang: 'ar', headertext: ['تقرير', 'سري'], 'page-numbering': '1 / 1' });
  assert.match(part(parts, 'header1'), /<w:bidi\/>/);
  assert.match(part(parts, 'header1'), /<w:r><w:rPr><w:rtl\/><\/w:rPr><w:t xml:space="preserve">تقرير<\/w:t><\/w:r>/);
  assert.equal(line(part(parts, 'footer1')), 'صفحة {PAGE}1 من {NUMPAGES}1');
  assert.ok(!/<w:bidi\/>/.test(part(partsOf({ lang: 'fr', headertext: 'x' }), 'header1')));
});

test('values Pandoc gives as lists, numbers or empty strings', () => {
  assert.deepEqual(headerFooterPlan({ headertext: 2026 }).plan.header, { left: '', middle: '2026', right: '' });
  assert.deepEqual(headerFooterPlan({ headertext: ['', 'droite'] }).plan.header, { left: '', middle: '', right: 'droite' });
  assert.deepEqual(headerFooterPlan({ footertext: '  deux   espaces ' }).plan.footer, { left: '', middle: 'deux espaces', right: '' });
});

test('the title page break is the Lua filter\'s, written once for the CLI and once for the browser converter', () => {
  const lua = readFileSync(new URL('../../pandoc-filter/md2nativedocx.lua', import.meta.url), 'utf8');
  assert.ok(lua.includes(`local TITLE_PAGE_BREAK = '${TITLE_PAGE_BREAK_XML}'`));
});
