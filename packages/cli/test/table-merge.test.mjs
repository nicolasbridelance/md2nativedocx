import { test } from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import { convert } from '@md2nativedocx/cli';
import { displayWidth, gridTables, writeGrid } from '../src/merge/grid-table.mjs';
import { pipeSources } from '../src/merge/pipe-table.mjs';
import { pipeTables } from '../src/merge/table-merge.mjs';
import { mergeWordEdits } from '../src/merge/word-merge.mjs';

const TABLE = `+----------------------+--------------------------------+
| Texte                | Diagramme                      |
+======================+================================+
| Le premier cas, qui  | \`\`\`mermaid                     |
| est le plus simple.  | flowchart TD                   |
|                      |   a[Lire] --> b{Bon ?}         |
| Second paragraphe.   |   b -- oui --> c[Ranger]       |
|                      | \`\`\`                            |
+----------------------+--------------------------------+
| Autre ligne          | - un                           |
|                      | - deux                         |
+----------------------+--------------------------------+`;
const around = (/** @type {string} */ table) => `Avant le tableau, une phrase.\n\n${table}\n\nAprès le tableau, une autre phrase.\n`;

/** @param {string} source @param {(xml: string) => string} edit @param {boolean} [smartArt] */
async function merged(source, edit, smartArt = false) {
  const zip = new AdmZip((await convert(source, { smartArt })).document);
  let changed = false;
  for (const { entryName } of zip.getEntries()) {
    if (!/^word\/(?:document|diagrams\/data\d*)\.xml$/.test(entryName)) continue;
    const xml = zip.readAsText(entryName);
    const out = edit(xml);
    changed ||= out !== xml;
    zip.updateFile(entryName, Buffer.from(out, 'utf8'));
  }
  assert.ok(changed, 'the edit must change something');
  return mergeWordEdits(source, zip.toBuffer());
}
/** The place of the element around a text. @param {string} xml @param {string} text @param {string} tag @returns {[number, number]} */
function around_(xml, text, tag) {
  const at = xml.indexOf(text);
  return [Math.max(xml.lastIndexOf(`<${tag}>`, at), xml.lastIndexOf(`<${tag} `, at)), xml.indexOf(`</${tag}>`, at) + tag.length + 3];
}

test('gridTables: taken apart and written back the same; borders out of line said, code left alone', () => {
  const [grid] = gridTables(around(TABLE)).grids;
  assert.equal(grid.header, true);
  assert.equal(grid.rows[1].cells[0].text, 'Le premier cas, qui\nest le plus simple.\n\nSecond paragraphe.');
  assert.equal(writeGrid(grid, grid.rows.map((r, from) => ({ from, cells: r.cells.map((c) => c.text) }))).text, TABLE);
  assert.deepEqual(gridTables('+---+---+\n| a | b |\n+---+---+\n| c   |\n+-------+'), { grids: [], irregular: true });
  assert.deepEqual(gridTables(`~~~\n${TABLE}\n~~~`), { grids: [], irregular: false });
  assert.equal(displayWidth('é中é'), 4);
});

test('pipeTables: escaped bars, bars in code, empty cells', () => {
  assert.deepEqual(pipeTables('| a | b |\n|---|---|\n| `x -->|oui| y` | d |')[0].rows[1], ['`x -->|oui| y`', 'd']);
  assert.deepEqual(pipeTables('| a \\| b |  |\n|---|---|\n| c | d |')[0].rows, [['a \\| b', ''], ['c', 'd']]);
});

test('mergeWordEdits: a diagram in a cell is edited, its column kept or widened', async () => {
  for (const smartArt of [false, true]) {
    const short = await merged(around(TABLE), (xml) => xml.replaceAll('Ranger', 'Classer'), smartArt);
    assert.deepEqual(short, { markdown: around(TABLE).replace('[Ranger] ', '[Classer]'), applied: 1, warnings: [], notes: [] });
  }
  const long = await merged(around(TABLE), (xml) => xml.replaceAll('Ranger', 'Ranger dans le grand classeur'));
  assert.deepEqual(long.warnings, []);
  assert.match(long.markdown, /\| {3}b -- oui --> c\[Ranger dans le grand classeur\] \|/);
  assert.deepEqual(long.notes.map((n) => n.line), [3]);
});

test('mergeWordEdits: text of a cell, wrapped in its column; an item added to its list', async () => {
  const { markdown, warnings, notes } = await merged(around(TABLE), (xml) => {
    const [start, end] = around_(xml, 'deux', 'w:p');
    const item = xml.slice(start, end);
    return (xml.slice(0, end) + item.replace('deux', 'trois') + xml.slice(end)).replace('premier', 'tout nouveau');
  });
  assert.deepEqual([warnings, notes], [[], []]);
  assert.match(markdown, /^\| Le tout nouveau cas, \| ```mermaid {21}\|\n\| qui {18}\| flowchart TD/m);
  assert.match(markdown, /\| - deux {25}\|\n\| {22}\| - trois {24}\|\n\+-/);
});

test('mergeWordEdits: rows deleted and added', async () => {
  const gone = await merged(around(TABLE), (xml) => {
    const [start, end] = around_(xml, 'Autre ligne', 'w:tr');
    return xml.slice(0, start) + xml.slice(end);
  });
  assert.equal(gone.markdown, around(TABLE.split('\n').slice(0, 9).join('\n')));
  const added = await merged(around(TABLE), (xml) => {
    const [start, end] = around_(xml, 'Autre ligne', 'w:tr');
    return xml.slice(0, end) + xml.slice(start, end).replace('Autre', 'Encore une').replace('deux', 'vingt') + xml.slice(end);
  });
  assert.deepEqual(added.warnings, []);
  assert.ok(added.markdown.startsWith(around(TABLE).slice(0, around(TABLE).indexOf('\n\nAprès'))), added.markdown);
  assert.match(added.markdown, /\| Encore une ligne {5}\| - un/);
});

test('mergeWordEdits: no header, two diagrams in a row, wide characters, a quote, Windows line ends', async () => {
  const table = `+---------------------------+---------------------------+
| \`\`\`mermaid                | \`\`\`mermaid                |
| flowchart TD              | flowchart LR              |
|   a[开始] --> b[结束]     |   x[Lire] --> y[Ranger]   |
| \`\`\`                       | \`\`\`                       |
+---------------------------+---------------------------+
| 第一段文字                | fin                       |
+---------------------------+---------------------------+`;
  const quote = table.split('\n').map((l) => `> ${l}`).join('\n');
  for (const source of [around(table), around(quote), around(table).replace(/\n/g, '\r\n')]) {
    const { markdown, warnings } = await merged(source, (xml) => xml.replaceAll('结束', '完成').replaceAll('Ranger', 'Trier').replace('第一段', '第二段'));
    assert.deepEqual(warnings, []);
    assert.equal(markdown, source.replace('结束', '完成').replace('[Ranger]', '[Trier] ').replace('第一段', '第二段'));
  }
});

test('mergeWordEdits: a captioned table keeps its label, its caption is edited', async () => {
  const source = around(`${TABLE}\n\n: Les cas {#tbl:cas}`);
  const { markdown, warnings } = await merged(source, (xml) => xml.replaceAll('Les cas', 'Tous les cas').replaceAll('Ranger', 'Classer'));
  assert.equal(markdown, source.replace('Les cas', 'Tous les cas').replace('[Ranger] ', '[Classer]'));
  assert.deepEqual(warnings, []);
});

test('mergeWordEdits: a sequence diagram in a cell takes the text typed in Word', async () => {
  const sequence = around(TABLE.replace('flowchart TD                 ', 'sequenceDiagram              ').replace('  a[Lire] --> b{Bon ?}  ', '  A->>B: Bonjour        ').replace('  b -- oui --> c[Ranger]', '  B->>A: Merci          '));
  const { markdown, warnings } = await merged(sequence, (xml) => xml.replaceAll('Bonjour', 'Coucou'));
  assert.deepEqual(warnings, []);
  assert.equal(markdown, sequence.replace('Bonjour', 'Coucou '));
});

test('mergeWordEdits: what cannot be merged in a table is reported with its line, and the table kept', async () => {
  const journey = around(TABLE.replace('flowchart TD                 ', 'journey                      ').replace('  a[Lire] --> b{Bon ?}  ', '  Bonjour: 5: Moi       ').replace('  b -- oui --> c[Ranger]', '  Merci: 3: Moi         '));
  const unread = await merged(journey, (xml) => xml.replaceAll('Bonjour', 'Coucou'));
  assert.equal(unread.markdown, journey);
  assert.deepEqual(unread.warnings.map((w) => w.line), [6]);

  // The first line is two columns too long: Pandoc still reads a table, not the one drawn.
  const crooked = around('+-------+-------+\n| un      | deux  |\n+-------+-------+\n| trois | quatre |\n+-------+-------+');
  const kept = await merged(crooked, (xml) => xml.replace('quatre', 'dix mille'));
  assert.equal(kept.markdown, crooked);
  assert.match(kept.warnings[0].message, /borders do not line up/);

  // Moved by hand elsewhere and rewritten: taken for a new table, whose diagram has no place in a pipe table's row.
  const moved = await merged(around(TABLE), (xml) => {
    const [start, end] = around_(xml, 'Autre ligne', 'w:tbl');
    const rest = xml.slice(0, start) + xml.slice(end);
    const at = around_(rest, 'Avant le', 'w:p')[0];
    return rest.slice(0, at) + xml.slice(start, end).replace('Le premier cas', 'Tout autre chose') + rest.slice(at);
  });
  assert.equal(moved.markdown.match(/```/g)?.length ?? 0, /\[drawing/.test(moved.markdown) ? 0 : 2, moved.markdown);
});

/**
 * Each row's cells rearranged, and a column width for each, as Word writes them.
 * @param {(cells: string[], row: number) => string[]} edit @returns {(xml: string) => string}
 */
const inRows = (edit) => (xml) => {
  let row = 0;
  let count = 0;
  const out = xml.replace(/<w:tr[ >][\s\S]*?<\/w:tr>/g, (tr) => {
    const cells = tr.match(/<w:tc>[\s\S]*?<\/w:tc>/g) ?? [];
    const now = edit(cells, row++);
    count = Math.max(count, now.length);
    return tr.replace(cells.join(''), () => now.join(''));
  });
  return out.replace(/<w:tblGrid>[\s\S]*?<\/w:tblGrid>/, `<w:tblGrid>${'<w:gridCol w:w="2000"/>'.repeat(count)}</w:tblGrid>`);
};
/** A new cell. @param {string} text */
const cell = (text) => `<w:tc><w:tcPr/><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:tc>`;

const PIPES = `| Nom     | Prix  | Note                |
|:--------|------:|---------------------|
| Pomme   | $x^2$ | voir [^n]           |
| _Poire_ |    20 | \`a\\|b\` et **gras**  |`;
const noted = (/** @type {string} */ table) => `${around(table)}\n[^n]: Une note.\n`;

test('pipeSources: bars in code and formulas, short rows, a quote; code blocks left alone', () => {
  const [table] = pipeSources('texte\n\n> | a | b |\n> |---|:-:|\n> | `x|y` | $|z|$ |\n> | seul |\n\nfin');
  assert.deepEqual(table.rows.map((r) => r.cells.map((c) => c.text)), [['a', 'b'], ['`x|y`', '$|z|$'], ['seul', '']]);
  assert.deepEqual([table.prefix, table.start, table.end], ['> ', 9, 61]);
  assert.deepEqual(pipeSources('~~~\n| a | b |\n|---|---|\n~~~'), []);
  assert.deepEqual(pipeSources('| a | b |\n|---|---|\n| c | d | e |'), []);
});

test('mergeWordEdits: columns deleted, added and moved in a pipe table, each with its alignment', async () => {
  /** @type {Array<[(cells: string[], row: number) => string[], string]>} */
  const cases = [
    [([a, , c]) => [a, c], '| Nom     | Note                |\n|:--------|---------------------|\n| Pomme   | voir [^n]           |\n| _Poire_ | `a\\|b` et **gras**  |'],
    [([a, b, c]) => [b, a, c], '| Prix  | Nom     | Note                |\n|------:|:--------|---------------------|\n| $x^2$ | Pomme   | voir [^n]           |\n|    20 | _Poire_ | `a\\|b` et **gras**  |'],
    [([a, b, c], r) => [a, cell(`n${r}`), b, c], '| Nom     | n0  | Prix  | Note                |\n|:--------|-----|------:|---------------------|\n| Pomme   | n1  | $x^2$ | voir [^n]           |\n| _Poire_ | n2  |    20 | `a\\|b` et **gras**  |'],
  ];
  for (const [edit, wanted] of cases) {
    const { markdown, warnings } = await merged(noted(PIPES), inRows(edit));
    assert.equal(markdown, noted(wanted));
    assert.deepEqual(warnings, []);
  }
});

test('mergeWordEdits: a pipe table with a column deleted, a cell edited and a row added', async () => {
  const { markdown, warnings } = await merged(noted(PIPES), (xml) => {
    const out = inRows(([a, , c]) => [a, c])(xml).replace('Pomme', 'Mangue');
    const [start, end] = around_(out, 'Mangue', 'w:tr');
    return `${out.slice(0, start)}<w:tr>${cell('Kiwi')}${cell('vert')}</w:tr>${out.slice(start, end)}${out.slice(end)}`;
  });
  assert.deepEqual(warnings, []);
  assert.match(markdown, /\n\| Kiwi {4}\| vert {16}\|\n\| Mangue {2}\| voir \[\^n\] {11}\|\n\| _Poire_ \|/);
});

test('mergeWordEdits: columns deleted, added and moved in a grid table, its diagram with them', async () => {
  const gone = await merged(around(TABLE), inRows(([, b]) => [b]));
  assert.equal(gone.markdown, around(TABLE.split('\n').map((l) => l[0] + l.slice(24)).join('\n')));
  assert.deepEqual(gone.warnings, []);

  const moved = await merged(around(TABLE), (xml) => inRows(([a, b]) => [b, a])(xml).replaceAll('Ranger', 'Classer'));
  assert.equal(moved.markdown, around(TABLE.split('\n').map((l) => l[0] + l.slice(24) + l.slice(1, 24)).join('\n')).replace('[Ranger] ', '[Classer]'));
  assert.deepEqual(moved.warnings, []);

  const added = await merged(around(TABLE), inRows(([a, b], r) => [a, cell(['Avis', 'Une remarque assez longue pour être repliée', ''][r]), b]));
  assert.deepEqual(added.warnings, []);
  const [grid] = gridTables(added.markdown).grids;
  assert.deepEqual(grid.rows.map((r) => r.cells[1].text.replace(/\n/g, ' ')), ['Avis', 'Une remarque assez longue pour être repliée', '']);
  const [own] = gridTables(around(TABLE)).grids;
  assert.deepEqual(grid.rows.map((r) => [r.cells[0], r.cells[2]]), own.rows.map((r) => r.cells));
});

test('mergeWordEdits: a table whose columns were all replaced is kept, and said', async () => {
  for (const table of [TABLE, PIPES]) {
    const { markdown, warnings } = await merged(noted(table), inRows((_, r) => [cell(`tout autre ${r}`)]));
    if (table === TABLE) assert.equal(markdown, noted(table));
    assert.ok(warnings.length > 0);
  }
});

test('mergeWordEdits: cells merged in Word are said for a pipe table, and merged in a grid, even when no text changed', async () => {
  for (const table of [TABLE, PIPES]) {
    const { markdown, warnings } = await merged(noted(table), inRows((cells, r) => (r === 2 ? [cells[0].replace(/<w:tcPr ?\/>|<w:tcPr>/, (t) => `<w:tcPr><w:gridSpan w:val="2"/>${t.endsWith('/>') ? '</w:tcPr>' : ''}`), ...cells.slice(2)] : cells)));
    const said = warnings.some((w) => w.line === 3 && /merged or split/.test(w.message));
    assert.equal(said, table === PIPES, JSON.stringify(warnings));
    if (table === TABLE) assert.match(markdown, /\n\| Autre ligne {43}\|\n\+-{55}\+\n/);
  }
});
