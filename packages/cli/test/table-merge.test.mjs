import { test } from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import { convert } from '@md2nativedocx/cli';
import { displayWidth, gridTables, writeGrid } from '../src/merge/grid-table.mjs';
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

test('gridTables: taken apart and written back the same; merged cells said, code left alone', () => {
  const [grid] = gridTables(around(TABLE)).grids;
  assert.equal(grid.header, true);
  assert.equal(grid.rows[1].cells[0].text, 'Le premier cas, qui\nest le plus simple.\n\nSecond paragraphe.');
  assert.equal(writeGrid(grid, grid.rows.map((r, from) => ({ from, cells: r.cells.map((c) => c.text) }))).text, TABLE);
  assert.deepEqual(gridTables('+---+---+\n| a | b |\n+---+---+\n| c     |\n+-------+'), { grids: [], irregular: true });
  assert.deepEqual(gridTables(`~~~\n${TABLE}\n~~~`), { grids: [], irregular: false });
  assert.equal(displayWidth('é中é'), 4);
});

test('pipeTables: escaped bars and empty cells', () => {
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
  // Before 3.8.3, Pandoc does not read the bookmark that ties a caption to its table, and says the two differ.
  assert.ok(warnings.every((w) => /Les cas/.test(w.message)), JSON.stringify(warnings));
});

test('mergeWordEdits: what cannot be merged in a table is reported with its line, and the table kept', async () => {
  const sequence = around(TABLE.replace('flowchart TD                 ', 'sequenceDiagram              ').replace('  a[Lire] --> b{Bon ?}  ', '  A->>B: Bonjour        ').replace('  b -- oui --> c[Ranger]', '  B->>A: Merci          '));
  const unread = await merged(sequence, (xml) => xml.replaceAll('Bonjour', 'Coucou'));
  assert.equal(unread.markdown, sequence);
  assert.deepEqual(unread.warnings.map((w) => w.line), [6]);

  const spans = around('+-------+-------+\n| un    | deux  |\n+-------+-------+\n| trois quatre  |\n+---------------+');
  const kept = await merged(spans, (xml) => xml.replace('deux', 'dix mille'));
  assert.equal(kept.markdown, spans);
  assert.match(kept.warnings[0].message, /merged cells/);

  const column = await merged(around(TABLE), (xml) =>
    xml.replace(/<w:tr[ >][\s\S]*?<\/w:tr>/g, (row) => row.replace(/<w:tc>(?:(?!<\/w:tc>)[\s\S])*<\/w:tc>/, '')),
  );
  assert.equal(column.markdown, around(TABLE));
  assert.match(column.warnings[0].message, /columns or header/);

  // Moved by hand elsewhere and rewritten: taken for a new table, whose diagram has no place in a pipe table's row.
  const moved = await merged(around(TABLE), (xml) => {
    const [start, end] = around_(xml, 'Autre ligne', 'w:tbl');
    const rest = xml.slice(0, start) + xml.slice(end);
    const at = around_(rest, 'Avant le', 'w:p')[0];
    return rest.slice(0, at) + xml.slice(start, end).replace('Le premier cas', 'Tout autre chose') + rest.slice(at);
  });
  assert.equal(moved.markdown.match(/```/g)?.length ?? 0, /\[drawing/.test(moved.markdown) ? 0 : 2, moved.markdown);
});
