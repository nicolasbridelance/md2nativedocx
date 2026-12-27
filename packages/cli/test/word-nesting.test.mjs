import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withNesting, withNestingMarkers } from '../src/word/word-nesting.mjs';

const styles = '<w:style w:type="paragraph" w:styleId="Corpsdetexte"><w:name w:val="Body Text"/></w:style><w:style w:type="paragraph" w:styleId="Normalcentr"><w:name w:val="Block Text"/></w:style>';
const start = (/** @type {string} */ name, id = 1) => `<w:bookmarkStart w:id="${id}" w:name="${name}"/>`;
const end = (id = 1) => `<w:bookmarkEnd w:id="${id}"/>`;
const p = (/** @type {string} */ text, properties = '', inside = '') => `<w:p>${properties ? `<w:pPr>${properties}</w:pPr>` : ''}${inside}<w:r><w:t>${text}</w:t></w:r></w:p>`;
const ITEM = '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="7"/></w:numPr>';
const QUOTE = '<w:pStyle w:val="Normalcentr"/>';
const table = (/** @type {string} */ text, inside = '') => `<w:tbl><w:tr><w:tc>${p(text, '', inside)}</w:tc></w:tr></w:tbl>`;

/** The body's texts in order once marked, a marker as its letter, kind and first digit. @param {string} body */
const order = (body) => {
  const { xml, prefix } = withNestingMarkers(`<w:document><w:body>${body}</w:body></w:document>`, styles);
  return [...xml.matchAll(/<w:t>([^<]*)<\/w:t>/g)].map((m) => (prefix && m[1].startsWith(prefix) ? `<${m[1].slice(prefix.length, prefix.length + 3)}>` : m[1])).join(' ');
};

test('a table of an item goes after the list, its place held in the item, as Pandoc writes the bookmark or as Word saves it', () => {
  const name = '_md2nIn_a0000000_b1';
  const expected = 'one <pba> two <oba> cell <cba> after';
  assert.equal(order(p('one', ITEM) + start(name) + table('cell') + end() + p('two', ITEM) + p('after')), expected);
  assert.equal(order(p('one', ITEM) + table('cell', start(name)) + p('two', ITEM, end()) + p('after')), expected);
});

test('ordinary text typed after a quotation is not in it, whatever language the styles have in Word', () => {
  const body = p('q', QUOTE, start('_md2nIn_a0000000_q0')) + table('cell') + p('typed', '<w:pStyle w:val="Corpsdetexte"/>') + p('next', '', end());
  assert.equal(order(body), '<pqa> <oqa> q cell <cqa> typed next');
});

test('the ends of two bookmarks side by side, as Word saves them after a table, are read in either order', () => {
  const body = p('one', QUOTE, start('_md2nIn_a0000000_q0', 1)) + p('item', ITEM) + table('cell', start('_md2nIn_b0000000_b1', 2));
  for (const ends of [end(1) + end(2), end(2) + end(1)]) assert.equal(order(body + ends + p('after')), '<pqa> <oqa> one item <pbb> <obb> cell <cbb> <cqa> after');
});

test('bookmarks that are not ours, broken, twice there or crossed are ignored, their content kept', () => {
  const plain = p('one', ITEM) + table('cell');
  for (const name of ['_Toc1', '_md2nIn_xyz_b1', '_md2nIn_a0000000_z1']) assert.equal(order(start(name) + plain + end()), 'one cell', name);
  assert.equal(order(start('_md2nIn_a0000000_b1') + plain), 'one cell');
  const twice = start('_md2nIn_a0000000_q0') + p('a', QUOTE) + end() + start('_md2nIn_a0000000_q0', 2) + p('b', QUOTE) + end(2);
  assert.equal(order(twice), '<pqa> <oqa> a <cqa> b');
  const crossed = start('_md2nIn_a0000000_q0') + p('a', QUOTE) + start('_md2nIn_b0000000_q0', 2) + p('b', QUOTE) + end() + p('c', QUOTE) + end(2);
  assert.equal(order(crossed), '<pqa> <oqa> a b <cqa> c');
});

test('nothing is lost when Pandoc gives a content without its place, or its start without its end', () => {
  const para = (/** @type {string} */ text) => ({ t: 'Para', c: [{ t: 'Str', c: text }] });
  assert.deepEqual(withNesting([para('Xoba0000000Z'), para('cell'), para('Xcba0000000Z')], 'X'), [para('cell')]);
  assert.deepEqual(withNesting([para('Xpba0000000Z'), para('Xoba0000000Z'), para('cell')], 'X'), [para('cell')]);
});
