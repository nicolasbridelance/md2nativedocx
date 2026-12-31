import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withDollarMath, withMatrixColumns, withMatrixMarkers } from '../src/word/word-math.mjs';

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

const column = (side, count = 1) => `<m:mc><m:mcPr><m:count m:val="${count}"/><m:mcJc m:val="${side}"/></m:mcPr></m:mc>`;
const matrix = (columns, cell = '<m:e><m:r><m:t>1</m:t></m:r></m:e>') => `<m:m><m:mPr><m:mcs>${columns}</m:mcs></m:mPr><m:mr>${cell}</m:mr></m:m>`;
const read = (tex) => withMatrixColumns([math(tex, 'DisplayMath')], 'P')[0].c[1];

test('a matrix with a column aligned left or right is marked, a centred one is not', () => {
  const centred = matrix(column('center', 2));
  assert.deepEqual(withMatrixMarkers(centred), { xml: centred, prefix: '' });
  const { xml, prefix } = withMatrixMarkers(centred + matrix(column('left') + column('right', 2)) + matrix(column('left'), '<m:e/>'));
  assert.deepEqual([...xml.matchAll(new RegExp(`${prefix}([lcr]+)Z`, 'g'))].map((m) => m[1]), ['lrr', 'l']);
  assert.ok(xml.startsWith(centred) && xml.endsWith('</m:t></m:r></m:e></m:mr></m:m>'));
});

test('the columns come back as cases or array, brackets included, one matrix inside another too', () => {
  assert.equal(read('x = \\left\\{ \\begin{matrix}\n\\text{PllZ}1 & 2\n\\end{matrix} \\right.\\ y'), 'x = \\begin{cases}\n1 & 2\n\\end{cases}\\ y');
  assert.equal(read('\\begin{bmatrix}\n\\text{PrZ}1\n\\end{bmatrix}'), '\\left[ \\begin{array}{r}\n1\n\\end{array} \\right]');
  assert.equal(
    read('\\begin{matrix}\n\\text{PrZ}\\begin{matrix}\n\\text{PlZ}a\n\\end{matrix}\n\\end{matrix}\\begin{matrix}\nb\n\\end{matrix}'),
    '\\begin{array}{r}\n\\begin{array}{l}\na\n\\end{array}\n\\end{array}\\begin{matrix}\nb\n\\end{matrix}',
  );
  assert.equal(read('\\text{PrZ}1'), '1', 'a marker never stays');
});

test('matrices left open, by the thousand, are read in a time that follows their length', () => {
  const started = performance.now();
  withMatrixMarkers('<m:m><m:mPr><m:mcPr>'.repeat(200_000) + '</m:mPr>');
  read('\\begin{matrix}\\text{PrZ}'.repeat(50_000));
  assert.ok(performance.now() - started < 5000);
});
