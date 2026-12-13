/**
 * Word's edits of a table written as a grid, merged cell by cell (ADR 0015). The document's table is read as a pipe
 * table, one line a cell, where the reader marks the cell's parts (`word-table-cells.mjs`); each row of it is paired
 * with a row of the author's grid, and each changed cell is edited as a text of its own.
 */

import { CELL_BREAK, CELL_ITEM } from '../word/word-table-cells.mjs';
import { writeGrid } from './grid-table.mjs';
import { diagramFences } from './markdown-blocks.mjs';
import { RICH, mergeText, pairInPlace } from './text-merge.mjs';

/**
 * @typedef {import('./grid-table.mjs').Grid} Grid
 * @typedef {import('./markdown-blocks.mjs').DiagramFence} DiagramFence
 * @typedef {{ from: number, cells: string[] }} TableRow `from`: the grid's row it was, -1 for a new one.
 * @typedef {object} TableMerge
 * @property {Grid} grid
 * @property {string} source The table as the author wrote it.
 * @property {number} line Its first line in the file, counted from 0.
 * @property {TableRow[]} rows What it becomes, each diagram as one word.
 * @typedef {{ start: number, end: number, rows: string[][] }} PipeTable
 * @typedef {{ line: number, was: string, now: string }} TableConflict `line`: in the file, from 0.
 */

/** @param {Grid} grid @param {string} text The text it was found in. @param {number} line That text's first line. @returns {TableMerge} */
export function tableOf(grid, text, line) {
  return {
    grid,
    source: text.slice(grid.start, grid.end),
    line: line + text.slice(0, grid.start).split('\n').length - 1,
    rows: grid.rows.map((row, from) => ({ from, cells: row.cells.map((c) => c.text) })),
  };
}

/**
 * The diagrams in a table's cells, in order, each with the cell that holds it.
 * @param {TableMerge} table
 * @returns {Array<{ fence: DiagramFence, line: number, cells: string[], column: number }>} `line`: in the file, from 0.
 */
export function tableFences(table) {
  return table.rows.flatMap(({ cells }, r) =>
    cells.flatMap((text, column) => diagramFences(text).map((fence) => ({ fence, line: table.line + table.grid.rows[r].line + fence.line, cells, column }))),
  );
}

/** The table as it is now. @param {TableMerge} table @param {(cell: string) => string} fill Puts a cell's diagrams back. */
export function tableText({ grid, source, rows }, fill) {
  const filled = rows.map(({ from, cells }) => ({ from, cells: cells.map(fill) }));
  const same = rows.length === grid.rows.length && filled.every(({ from, cells }, r) => from === r && cells.every((t, c) => t === grid.rows[r].cells[c].text));
  return same ? { text: source, widened: false } : writeGrid(grid, filled);
}

/** The pipe tables of a block read from Word, their rule left out. @param {string} block @returns {PipeTable[]} */
export function pipeTables(block) {
  return [...block.matchAll(/^([ \t>]*)(\|.*\|)[ \t]*\n\1\|[-:| ]+\|[ \t]*(?:\n\1\|.*\|[ \t]*)*$/gm)].map((m) => {
    const lines = m[0].split('\n');
    lines.splice(1, 1);
    const start = m.index + m[1].length;
    const rows = lines.map((l) => l.slice(m[1].length).trimEnd().slice(1, -1).match(/(?:\\[\s\S]|[^|\\])*(?:\||$)/g) ?? []);
    // Every cell ends with a `|` but the last, after which the pattern also matches the empty end.
    const cells = rows.map((r) => r.slice(0, r.findIndex((c) => !c.endsWith('|') || c.endsWith('\\|')) + 1).map((c, i, all) => (i < all.length - 1 ? c.slice(0, -1) : c).trim()));
    return { start, end: m.index + m[0].length, rows: cells };
  });
}

/**
 * A cell as the author could write it in a grid: its parts as paragraphs and items again, a diagram's word without the
 * code span it is read in.
 * @param {string} cell @param {string} diagram What a diagram's word begins with.
 */
function cellMarkdown(cell, diagram) {
  const parts = cell.replace(new RegExp(`\`(${diagram}\\w+)\``, 'g'), '$1').split(new RegExp(`${CELL_BREAK};? ?`));
  return parts
    .map((part, i) => {
      const item = part.startsWith(CELL_ITEM);
      const gap = i === 0 ? '' : item && parts[i - 1].startsWith(CELL_ITEM) ? '\n' : '\n\n';
      return gap + part.replaceAll(CELL_ITEM, '- ');
    })
    .join('');
}

/**
 * The edits made to a table, put in `table.rows`.
 * @param {TableMerge} table @param {PipeTable} base @param {PipeTable} theirs @param {string} diagram See {@link cellMarkdown}.
 * @returns {{ applied: number, conflicts: TableConflict[] } | null} Null, and nothing changed, when its columns are
 *   not the author's any more, or its header is gone.
 */
export function mergeTable(table, base, theirs, diagram) {
  const { grid } = table;
  const texts = [base, theirs].map(({ rows }) => {
    // A table without a header is read with an empty one.
    const own = grid.header || rows[0].some(Boolean) ? rows : rows.slice(1);
    return own.map((row) => row.map((c) => cellMarkdown(c, diagram)));
  });
  const [was, now] = texts;
  if (was.length !== grid.rows.length || [...was, ...now].some((r) => r.length !== grid.widths.length) || now.length === 0) return null;
  const pairs = pairInPlace(was.map((r) => r.join('\n')), now.map((r) => r.join('\n')));
  if (grid.header && pairs[0] !== 0) return null;

  let applied = 0;
  /** @type {TableConflict[]} */
  const conflicts = [];
  const rows = now.map((cells, r) => {
    const from = pairs[r];
    if (from < 0) {
      applied++;
      return { from, cells };
    }
    const merged = cells.map((text, c) => {
      const own = table.rows[from].cells[c];
      const edit = mergeText(own, was[from][c], text);
      const plain = ![own, was[from][c], text].some((t) => RICH.test(t) || t.includes(diagram) || /\n\s*\n|^\s*(?:#|[-*+]\s|\d+[.)]\s)/m.test(t));
      if (edit.conflicts.length > 0 && plain) {
        applied++;
        return text;
      }
      applied += edit.applied;
      conflicts.push(...edit.conflicts.map((k) => ({ line: table.line + grid.rows[from].line, was: k.base, now: k.theirs })));
      return edit.text;
    });
    return { from, cells: merged };
  });
  applied += grid.rows.filter((_, i) => !pairs.includes(i)).length;
  table.rows = rows;
  return { applied, conflicts };
}
