import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withDollarMath } from '../src/word/word-math.mjs';

const math = (tex, kind = 'InlineMath') => ({ t: 'Math', c: [{ t: kind }, tex] });
const written = (tex) => withDollarMath([math(tex)])[0];

test('an inline equation is written between dollars', () => {
  assert.deepEqual(written(' t_{k} '), { t: 'RawInline', c: ['gfm', '$t_{k}$'] });
  assert.equal(written('a\\ ').c[1], '$a\\ {}$', 'the closing dollar is not escaped');
  assert.equal(written('a \\\\').c[1], '$a \\\\$');
});

test('what dollars would not carry, and display equations, are left to Pandoc', () => {
  for (const node of [math('\\text{$5}'), math(' '), math('x', 'DisplayMath')]) assert.deepEqual(withDollarMath([node]), [node]);
  const money = [math('x'), { t: 'Str', c: '2' }];
  assert.deepEqual(withDollarMath(money), money);
});

test('in a table, a bar does not end the cell', () => {
  const table = withDollarMath({ t: 'Table', c: [[math('|x| \\| y')]] });
  assert.equal(table.c[0][0].c[1], '$\\vert x\\vert  \\Vert  y$');
});
