import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withTightLists } from '../../cli/src/word/word-lists.mjs';

const str = (c) => ({ t: 'Str', c });
const para = (text) => ({ t: 'Para', c: [str(text)] });
const plain = (text) => ({ t: 'Plain', c: [str(text)] });
const bullets = (...items) => ({ t: 'BulletList', c: items });
const numbered = (...items) => ({ t: 'OrderedList', c: [[1, { t: 'Decimal' }, { t: 'Period' }], items] });
const kinds = (list) => (list.t === 'BulletList' ? list.c : list.c[1]).map((item) => item.map((b) => b.t));

test('a list of one-paragraph items, as Pandoc reads a list made in Word, becomes tight', () => {
  const [b, n] = withTightLists([bullets([para('a')], [para('b')]), numbered([para('x')], [para('y')])]);
  assert.deepEqual(kinds(b), [['Plain'], ['Plain']]);
  assert.deepEqual(kinds(n), [['Plain'], ['Plain']]);
  assert.deepEqual(n.c[0], [1, { t: 'Decimal' }, { t: 'Period' }]);
  assert.deepEqual(b.c[0][0].c, [str('a')]);
});

test('nested lists are made tight at every level, an item with its sub-list counting as one paragraph', () => {
  const [outer] = withTightLists([bullets([para('a'), bullets([para('a1')], [para('a2')])], [para('b')])]);
  assert.deepEqual(kinds(outer), [['Plain', 'BulletList'], ['Plain']]);
  assert.deepEqual(kinds(outer.c[0][1]), [['Plain'], ['Plain']]);
});

test('a list with an item of two paragraphs or a code block stays loose; a list inside it is still made tight', () => {
  const [twoParas] = withTightLists([bullets([para('a'), para('more')], [para('b')])]);
  assert.deepEqual(kinds(twoParas), [['Para', 'Para'], ['Para']]);
  const [withCode] = withTightLists([bullets([para('a'), { t: 'CodeBlock', c: [['', [], []], 'x'] }, bullets([para('i')])])]);
  assert.deepEqual(kinds(withCode), [['Para', 'CodeBlock', 'BulletList']]);
  assert.deepEqual(kinds(withCode.c[0][2]), [['Plain']]);
});

test('lists anywhere in the document are reached, other blocks left as they are', () => {
  const doc = { meta: {}, blocks: [para('intro'), { t: 'BlockQuote', c: [bullets([para('q')])] }] };
  const out = withTightLists(doc);
  assert.deepEqual(out.blocks[0], para('intro'));
  assert.deepEqual(kinds(out.blocks[1].c[0]), [['Plain']]);
  assert.deepEqual(withTightLists([bullets([plain('a')])]), [bullets([plain('a')])]);
});
