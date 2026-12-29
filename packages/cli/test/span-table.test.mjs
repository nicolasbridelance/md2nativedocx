import { test } from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import { convert } from '@md2nativedocx/cli';
import { gridTables } from '../src/merge/grid-table.mjs';
import { coveredPlaces, parseSpans, writeSpans } from '../src/merge/span-table.mjs';
import { mergeWordEdits } from '../src/merge/word-merge.mjs';

const ZONES = `+-------+-------+-----+
| Zone  | Site  | Nb  |
+=======+=======+====:+
| Nord  | A     | 1   |
|       +-------+-----+
|       | B     | 2   |
+-------+-------+-----+
| Sud   | C     | 3   |
+-------+-------+-----+`;
const YEARS = `+-------+-------------+
| Zone  | Ventes      |
|       +------+------+
|       | 2025 | 2026 |
+=======+======+======+
| Nord  | 1    | 2    |
+-------+------+------+`;
const WIDE = `+-------+-------+
| un    | deux  |
+-------+-------+
| trois quatre  |
+---------------+`;
const CORNER = `+---------------+-----+
| Bloc 中文     | 1   |
|               +-----+
| - un          | 2   |
| - deux        |     |
+-------+-------+-----+
| x     | y     | 3   |
|       |       |     |
+-------+-------+-----+`;
const around = (/** @type {string} */ table) => `Avant le tableau, une phrase.\n\n${table}\n\nAprès le tableau, une autre phrase.\n`;

/** @param {string} source @param {(xml: string) => string} edit */
async function merged(source, edit) {
  const zip = new AdmZip((await convert(source)).document);
  const xml = zip.readAsText('word/document.xml');
  const out = edit(xml);
  assert.notEqual(out, xml, 'the edit must change something');
  zip.updateFile('word/document.xml', Buffer.from(out, 'utf8'));
  return mergeWordEdits(source, zip.toBuffer());
}
/** Each row's XML, given to `edit`, which gives the rows back. @param {(rows: string[]) => string[]} edit */
const inTable = (edit) => (/** @type {string} */ xml) => {
  const rows = xml.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) ?? [];
  return xml.replace(rows.join(''), () => edit(rows).join(''));
};
const cellsOf = (/** @type {string} */ row) => row.match(/<w:tc>[\s\S]*?<\/w:tc>/g) ?? [];

test('a table with merged cells is taken apart, and written back the same', () => {
  for (const table of [ZONES, YEARS, WIDE, CORNER, WIDE.replace('+---------------+', '+-------+-------+'), ZONES.replaceAll('\n', '\n> ')]) {
    const text = around(table.includes('> ') ? `> ${table}` : table);
    const { grids, irregular } = gridTables(text);
    assert.equal(irregular, false, table);
    const [grid] = grids;
    const rows = grid.rows.map((r, from) => ({ from, cells: r.cells.map((c) => c.text) }));
    assert.equal(writeSpans(grid, rows, grid.widths.map((_, c) => c), grid.spans ?? []).text, table);
  }
  const [grid] = gridTables(CORNER).grids;
  assert.deepEqual(grid.spans, [{ row: 0, column: 0, width: 2, height: 2 }]);
  assert.deepEqual(grid.rows.map((r) => r.cells.map((c) => c.text)), [['Bloc 中文\n\n- un\n- deux', '', '1'], ['', '', '2'], ['x', 'y', '3']]);
  assert.equal(gridTables(YEARS).grids[0].headerRows, 2);
});

test('any shape written is read back the same', () => {
  let seed = 7;
  const random = (/** @type {number} */ n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 300; i++) {
    const [rows, columns] = [2 + random(5), 2 + random(5)];
    /** @type {import('../src/merge/span-table.mjs').Span[]} */
    const spans = [];
    for (let k = random(5); k > 0; k--) {
      const span = { row: random(rows), column: random(columns), width: 1 + random(3), height: 1 + random(3) };
      if (span.width * span.height > 1 && coveredPlaces(rows, columns, [...spans, span])) spans.push(span);
    }
    spans.sort((a, b) => a.row - b.row || a.column - b.column);
    const covered = coveredPlaces(rows, columns, spans);
    const texts = Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => (covered?.[r][c] ? '' : ['', 'a', 'mot中文', 'deux\nlignes', '+--+', 'a|b'][random(6)])));
    const blank = { start: 0, end: 0, prefix: '', lines: ['+---+'], widths: [3], header: false, rows: [] };
    const { text } = writeSpans(blank, texts.map((cells) => ({ from: -1, cells })), texts[0].map(() => -1), spans);
    const back = parseSpans(text.split('\n'));
    // A row or a column no cell begins or ends in is not in the drawing: the shape said has one less.
    if (back?.rows.length !== rows || back.widths.length !== columns) continue;
    assert.deepEqual(back.spans, spans, text);
    assert.deepEqual(back.rows.map((r) => r.cells.map((c) => c.text)), texts, text);
  }
});

test('borders that make no table are said', () => {
  for (const broken of [WIDE.replace('| trois quatre  |', '| trois quatre |'), ZONES.replace('|       +-------+-----+', '|       +------- -----+'), '+---+---+\n| a | b |\n+---+   |\n| c | d |\n+---+---+\n+']) {
    assert.deepEqual(gridTables(broken), { grids: [], irregular: true }, broken);
  }
});

test('a text edited in any cell, merged or not, changes that cell alone', async () => {
  const cases = /** @type {const} */ ([
    [ZONES, 'Nord', 'Nord-Est', ''],
    [ZONES, '>B<', '>Bis<', ZONES.replace('| B     |', '| Bis   |')],
    [YEARS, 'Ventes', 'Achats', YEARS.replace('Ventes', 'Achats')],
    [WIDE, 'trois quatre', 'cinq', WIDE.replace('trois quatre', 'cinq        ')],
    [CORNER, '>deux<', '>trois<', CORNER.replace('- deux ', '- trois')],
  ]);
  for (const [table, from, to, wanted] of cases) {
    const { markdown, warnings } = await merged(around(table), (xml) => xml.replace(from, to));
    assert.deepEqual(warnings, [], markdown);
    if (wanted) assert.equal(markdown, around(wanted));
    // Wider than its column: the column is widened, on every line.
    else assert.match(markdown, /\| Nord-Est \| A {5}\| 1 {3}\|\n\| {10}\+-------\+-----\+/);
  }
});

test('a long text is wrapped, and makes the row higher', async () => {
  const { markdown, warnings } = await merged(around(WIDE), (xml) => xml.replace('trois quatre', 'trois quatre cinq six'));
  assert.deepEqual(warnings, []);
  assert.ok(markdown.includes('+-------+-------+\n| trois quatre  |\n| cinq six      |\n+---------------+'), markdown);
});

test('rows added and deleted in Word, inside a merged cell or not', async () => {
  const added = await merged(around(ZONES), inTable((rows) => [...rows, rows[3].replace('Sud', 'Est').replace('>C<', '>D<').replace('>3<', '>4<')]));
  assert.deepEqual(added.warnings, []);
  assert.equal(added.markdown, around(`${ZONES}\n| Est   | D     | 4   |\n+-------+-------+-----+`));
  const gone = await merged(around(ZONES), inTable((rows) => rows.slice(0, 3)));
  assert.deepEqual(gone.warnings, []);
  assert.equal(gone.markdown, around(ZONES.split('\n').slice(0, 7).join('\n')));
  const inside = await merged(around(ZONES), inTable((rows) => [rows[0], rows[1], rows[2].replace('>B<', '>B2<').replace('>2<', '>9<'), rows[2], rows[3]]));
  assert.deepEqual(inside.warnings, []);
  assert.equal(inside.markdown, around(ZONES.replace('|       | B     | 2   |', '|       | B2    | 9   |\n|       +-------+-----+\n|       | B     | 2   |')));
});

test('cells merged or split in Word: a grid table takes that shape', async () => {
  const split = await merged(around(WIDE), inTable((rows) => [rows[0], rows[1].replace(/<w:gridSpan[^>]*>/, '').replace('</w:tr>', '<w:tc><w:tcPr/><w:p><w:r><w:t>cinq</w:t></w:r></w:p></w:tc></w:tr>')]));
  assert.deepEqual(split.warnings, [], split.markdown);
  assert.match(split.markdown, /\+-+\+-+\+\n\| trois +\| cinq +\|\n(?:\| quatre +\| +\|\n)?\+-+\+-+\+/);
  const plain = '+-------+-------+\n| Nom   | Note  |\n+=======+=======+\n| a     | b     |\n+-------+-------+\n| c     | d     |\n+-------+-------+';
  const joined = await merged(around(plain), inTable((rows) => {
    const [first] = cellsOf(rows[2]);
    return [rows[0], rows[1], rows[2].replace(cellsOf(rows[2]).join(''), () => first.replace(/<w:tcPr ?\/>|<w:tcPr>/, (t) => `<w:tcPr><w:gridSpan w:val="2"/>${t.endsWith('/>') ? '</w:tcPr>' : ''}`).replace('>c<', '>c et d<'))];
  }));
  assert.deepEqual(joined.warnings, [], joined.markdown);
  assert.equal(joined.markdown, around(plain.replace('| c     | d     |\n+-------+-------+', '| c et d        |\n+---------------+')));
});
