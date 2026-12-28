import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withSingleLineCells } from '../../cli/src/word/word-table-cells.mjs';

const A = ['', [], []];
const str = (c) => ({ t: 'Str', c });
/** Words as inlines, spaces between them. */
const words = (text) => text.split(' ').flatMap((w, i) => (i ? [{ t: 'Space' }, str(w)] : [str(w)]));
const para = (text) => ({ t: 'Para', c: words(text) });
const plain = (text) => ({ t: 'Plain', c: words(text) });
const cell = (...blocks) => [A, { t: 'AlignDefault' }, 1, 1, blocks];
const row = (...cells) => [A, cells];
/** A table as Pandoc's docx reader gives it: a head row, one body. */
const table = (head, ...rows) => ({
  t: 'Table',
  c: [A, [null, []], head[1].map(() => [{ t: 'AlignDefault' }, { t: 'ColWidthDefault' }]), [A, [head]], [[A, 0, [], rows]], [A, []]],
});
/** The text of a cell's single line, as Markdown would show it. */
const lineOf = (c) => {
  assert.equal(c[4].length, 1);
  assert.equal(c[4][0].t, 'Plain');
  const text = (i) => (i.t === 'Space' ? ' ' : i.t === 'Code' ? `\`${i.c[1]}\`` : i.t === 'Strong' ? i.c.map(text).join('') : i.t === 'RawInline' ? i.c[1] : i.c);
  return c[4][0].c.map(text).join('');
};
const bodyCell = (t, r, c) => t.c[4][0][3][r][1][c];

test('a table of single lines is left as it is and not counted', () => {
  const t = table(row(cell(plain('A')), cell(plain('B'))), row(cell(para('x y')), cell()));
  const before = JSON.stringify(t);
  const report = { tablesFlattened: 0 };
  withSingleLineCells({ blocks: [t] }, report);
  assert.equal(JSON.stringify(t), before);
  assert.equal(report.tablesFlattened, 0);
});

test('paragraphs and line breaks are joined by <br>, and nothing is reported as lost', () => {
  const t = table(
    row(cell(plain('A')), cell(plain('B'))),
    row(cell(para('first'), para('second')), cell(para('One sentence.'), para('Another one'))),
    row(cell({ t: 'Para', c: [str('line'), { t: 'LineBreak' }, str('break')] }), cell(para('x'), { t: 'Para', c: [] }, para('y'))),
  );
  const report = { tablesFlattened: 0 };
  withSingleLineCells({ blocks: [t] }, report);
  assert.equal(lineOf(bodyCell(t, 0, 0)), 'first<br>second');
  assert.equal(lineOf(bodyCell(t, 0, 1)), 'One sentence.<br>Another one');
  assert.equal(lineOf(bodyCell(t, 1, 0)), 'line<br>break');
  assert.equal(lineOf(bodyCell(t, 1, 1)), 'x<br>y');
  assert.equal(report.tablesFlattened, 0);
});

test('lists, a heading, code and a definition become parts of the line; formatting inside is kept', () => {
  const bold = { t: 'Strong', c: [str('bold')] };
  const t = table(
    row(cell(plain('A')), cell(plain('B'))),
    row(
      cell(para('Items:'), { t: 'BulletList', c: [[plain('a')], [plain('b'), { t: 'BulletList', c: [[plain('b1')]] }]] }),
      cell({ t: 'OrderedList', c: [[3, { t: 'Decimal' }, { t: 'Period' }], [[plain('c')], [{ t: 'Plain', c: [bold] }]]] }),
    ),
    row(
      cell({ t: 'Header', c: [2, A, words('Title')] }, { t: 'CodeBlock', c: [A, 'x = 1\n\ny = 2'] }),
      cell({ t: 'DefinitionList', c: [[words('term'), [[plain('meaning')]]], [words('alone'), []]] }),
    ),
  );
  withSingleLineCells({ blocks: [t] }, { tablesFlattened: 0 });
  assert.equal(lineOf(bodyCell(t, 0, 0)), 'Items:<br>a<br>b<br>b1');
  assert.equal(lineOf(bodyCell(t, 0, 1)), '3. c<br>4. bold');
  assert.deepEqual(bodyCell(t, 0, 1)[4][0].c.at(-1), bold);
  assert.equal(lineOf(bodyCell(t, 1, 0)), 'Title<br>`x = 1`<br>`y = 2`');
  assert.equal(lineOf(bodyCell(t, 1, 1)), 'term: meaning<br>alone');
});

test('a nested table is read into its cell, cells by “, ”, rows by <br>; the head row is flattened too', () => {
  const inner = table(row(cell(plain('k')), cell(plain('v'))), row(cell(plain('a')), cell(para('1'), para('2'))));
  const t = table(row(cell(para('Head'), para('more')), cell(plain('B'))), row(cell(inner), cell(plain('x'))));
  const report = { tablesFlattened: 0 };
  withSingleLineCells({ blocks: [{ t: 'Div', c: [A, [t]] }] }, report);
  assert.equal(lineOf(t.c[3][1][0][1][0]), 'Head<br>more');
  assert.equal(lineOf(bodyCell(t, 0, 0)), 'k, v<br>a, 1<br>2');
  assert.equal(report.tablesFlattened, 1);
});

test('a cell with nothing to read becomes empty, and each table changed counts once', () => {
  const t1 = table(row(cell(plain('A'))), row(cell({ t: 'HorizontalRule' }, { t: 'Null' })));
  const list = { t: 'BulletList', c: [[plain('a')], [plain('b')]] };
  const t2 = table(row(cell(plain('A'))), row(cell(list)), row(cell(list)));
  const report = { tablesFlattened: 0 };
  withSingleLineCells({ blocks: [t1, t2] }, report);
  assert.deepEqual(bodyCell(t1, 0, 0)[4], []);
  assert.equal(report.tablesFlattened, 2);
});
