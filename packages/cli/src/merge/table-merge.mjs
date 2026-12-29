/**
 * Word's edits of a table written as a grid or with pipes, merged cell by cell (ADR 0015). The document's table is
 * read as a pipe table, one line a cell, where the reader marks the cell's parts (`word-table-cells.mjs`); its columns,
 * then its rows, are paired with the author's, and each changed cell is edited as a text of its own.
 */

import { CELL_BREAK, CELL_ITEM, CELL_SPAN, CELL_TALL, CELL_WIDE } from '../word/word-table-cells.mjs';
import { writeGrid } from './grid-table.mjs';
import { diagramFences } from './markdown-blocks.mjs';
import { alignmentOf, cellsOf, writePipe } from './pipe-table.mjs';
import { coveredPlaces, headerRowsOf, sameSpans, writeSpans } from './span-table.mjs';
import { RICH, mergeText, pairInPlace, pairOneToOne } from './text-merge.mjs';

/**
 * @typedef {import('./grid-table.mjs').Grid} Grid
 * @typedef {import('./pipe-table.mjs').PipeSource} PipeSource
 * @typedef {import('./span-table.mjs').Span} Span
 * @typedef {import('./pipe-table.mjs').Alignment} Alignment
 * @typedef {import('./markdown-blocks.mjs').DiagramFence} DiagramFence
 * @typedef {{ from: number, cells: string[] }} TableRow `from`: the grid's row it was, -1 for a new one.
 * @typedef {object} TableMerge
 * @property {Grid | PipeSource} grid
 * @property {string} source The table as the author wrote it.
 * @property {number} line Its first line in the file, counted from 0.
 * @property {TableRow[]} rows What it becomes, each diagram as one word.
 * @property {number[]} columns Which of its columns each one was, -1 for a new one.
 * @property {Span[]} spans Its merged cells, in order; none for a pipe table, which has no way to say them.
 * @property {Alignment[]} alignments Each column's, as the rule of a pipe table says it; a grid's borders keep theirs.
 * @typedef {{ start: number, end: number, rows: string[][], alignments: Alignment[] }} PipeTable
 * @typedef {{ line: number, was: string, now: string }} TableConflict `line`: in the file, from 0.
 */

/** @param {Grid | PipeSource} grid @param {string} text The text it was found in. @param {number} line That text's first line. @returns {TableMerge} */
export function tableOf(grid, text, line) {
  return {
    grid,
    source: text.slice(grid.start, grid.end),
    line: line + text.slice(0, grid.start).split('\n').length - 1,
    rows: grid.rows.map((row, from) => ({ from, cells: row.cells.map((c) => c.text) })),
    columns: grid.widths.map((_, c) => c),
    spans: 'raw' in grid ? [] : (grid.spans ?? []),
    alignments: 'raw' in grid ? grid.raw[1].map(alignmentOf) : [],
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
export function tableText({ grid, source, rows, columns, spans, alignments }, fill) {
  const filled = rows.map(({ from, cells }) => ({ from, cells: cells.map(fill) }));
  if ('raw' in grid) return { text: writePipe(grid, filled, columns, alignments), widened: false };
  const same =
    sameSpans(spans, grid.spans ?? []) &&
    rows.length === grid.rows.length &&
    columns.length === grid.widths.length &&
    columns.every((from, c) => from === c) &&
    filled.every(({ from, cells }, r) => from === r && cells.every((t, c) => t === grid.rows[r].cells[c].text));
  if (same) return { text: source, widened: false };
  return grid.spans?.length || spans.length ? writeSpans(grid, filled, columns, spans) : writeGrid(grid, filled, columns);
}

/** The pipe tables of a block read from Word, their rule left out. @param {string} block @returns {PipeTable[]} */
export function pipeTables(block) {
  return [...block.matchAll(/^([ \t>]*)(\|.*\|)[ \t]*\n\1\|[-:| ]+\|[ \t]*(?:\n\1\|.*\|[ \t]*)*$/gm)].map((m) => {
    const lines = m[0].split('\n');
    const alignments = lines.splice(1, 1)[0].slice(m[1].length).trim().slice(1, -1).split('|').map(alignmentOf);
    const start = m.index + m[1].length;
    const cells = lines.map((l) => cellsOf(l.slice(m[1].length).trimEnd()).cells.map((c) => c.trim()));
    return { start, end: m.index + m[0].length, rows: cells, alignments };
  });
}

const SPAN_MARK = new RegExp(`${CELL_SPAN}(${CELL_WIDE}*)(${CELL_TALL}*)`);

/** The merged cells of a table read from Word, in order. @param {string[][]} rows @returns {Span[]} */
function spansOf(rows) {
  return rows.flatMap((cells, row) =>
    cells.flatMap((text, column) => {
      const mark = SPAN_MARK.exec(text);
      return mark ? [{ row, column, width: mark[1].length + 1, height: mark[2].length + 1 }] : [];
    }),
  );
}

/**
 * A cell as the author could write it in a grid: its parts as paragraphs and items again, a diagram's word without the
 * code span it is read in.
 * @param {string} cell @param {string} diagram What a diagram's word begins with.
 */
function cellMarkdown(cell, diagram) {
  const parts = cell.replace(SPAN_MARK, '').replace(new RegExp(`\`(${diagram}\\w+)\``, 'g'), '$1').split(new RegExp(`${CELL_BREAK}(?:<br>)?`));
  return parts
    .map((part, i) => {
      const item = part.startsWith(CELL_ITEM);
      const gap = i === 0 ? '' : item && parts[i - 1].startsWith(CELL_ITEM) ? '\n' : '\n\n';
      return gap + part.replaceAll(CELL_ITEM, '- ');
    })
    .join('');
}

/**
 * Which column of `was` each one of `now` is, or -1: the same texts, wherever it went; the same header; nearly the
 * same texts. As many columns as before and none seen to have moved: the same ones, whatever was typed in them.
 * @param {string[][]} was @param {string[][]} now Rows of cells. @param {boolean} header
 */
function pairColumns(was, now, header) {
  const [a, b] = [was, now].map((rows) => rows[0].map((_, c) => rows.map((r) => r[c])));
  const whole = (/** @type {string[][]} */ columns) => columns.map((c) => c.join('\n'));
  const pairs = pairOneToOne(whole(a), whole(b));
  if (header) {
    const [ha, hb] = [a, b].map((columns) => columns.map((c) => c[0]));
    const once = (/** @type {string[]} */ all, /** @type {string} */ name) => name !== '' && all.indexOf(name) === all.lastIndexOf(name) && all.includes(name);
    hb.forEach((name, c) => {
      const from = ha.indexOf(name);
      if (pairs[c] < 0 && once(ha, name) && once(hb, name) && !pairs.includes(from)) pairs[c] = from;
    });
  }
  if (a.length === b.length && pairs.every((from, c) => from < 0 || from === c)) return b.map((_, c) => c);
  const left = a.flatMap((_, c) => (pairs.includes(c) ? [] : [c]));
  const open = b.flatMap((_, c) => (pairs[c] < 0 ? [c] : []));
  pairInPlace(left.map((c) => whole(a)[c]), open.map((c) => whole(b)[c])).forEach((from, k) => {
    if (from >= 0) pairs[open[k]] = left[from];
  });
  return [...pairs];
}

/**
 * The edits made to a table, put in `table`.
 * @param {TableMerge} table @param {PipeTable} base @param {PipeTable} theirs @param {string} diagram See {@link cellMarkdown}.
 * @returns {{ applied: number, conflicts: TableConflict[] } | null} Null, and nothing changed, when it is not the
 *   table the author wrote any more: none of its columns left, its header gone or merged with a row under it.
 */
export function mergeTable(table, base, theirs, diagram) {
  const { grid } = table;
  const pipe = 'raw' in grid;
  // A table without a header is read with an empty one.
  const read = [base, theirs].map(({ rows }) => (grid.header || rows[0].some(Boolean) ? rows : rows.slice(1)));
  const [was, now] = read.map((rows) => (pipe ? rows : rows.map((row) => row.map((c) => cellMarkdown(c, diagram)))));
  const [wasSpans, spans] = read.map((rows) => (pipe ? [] : spansOf(rows)));
  if (was.length !== grid.rows.length || was.some((r) => r.length !== grid.widths.length)) return null;
  if (now.length === 0 || now.some((r) => r.length !== now[0].length)) return null;
  if (!pipe && !sameSpans(wasSpans, grid.spans ?? [])) return null;
  const [wasCovered, covered] = [coveredPlaces(was.length, was[0].length, wasSpans), coveredPlaces(now.length, now[0].length, spans)];
  if (!wasCovered || !covered) return null;
  const columns = pairColumns(was, now, grid.header);
  const shared = columns.flatMap((from, c) => (from < 0 ? [] : [[from, c]]));
  if (shared.length === 0) return null;
  // Rows are told by the columns both have.
  const pairs = pairInPlace(was.map((r) => shared.map(([from]) => r[from]).join('\n')), now.map((r) => shared.map(([, c]) => r[c]).join('\n')));
  if (grid.header && pairs[0] !== 0) return null;
  const header = pipe ? 1 : headerRowsOf(grid, pairs);
  if (spans.some((s) => s.row < header && s.row + s.height > header)) return null;

  let applied = columns.filter((from) => from < 0).length + grid.widths.filter((_, c) => !columns.includes(c)).length;
  // A column moved, the others in their order.
  if (applied === 0 && columns.some((from, c) => from !== c)) applied++;
  // Cells merged or split; a row or a column added or deleted counts by itself.
  if (applied === 0 && now.length === was.length && !sameSpans(wasSpans, spans)) applied++;
  /** @type {TableConflict[]} */
  const conflicts = [];
  const rows = now.map((cells, r) => {
    const from = pairs[r];
    if (from < 0) {
      applied++;
      return { from, cells };
    }
    const merged = cells.map((text, c) => {
      if (covered[r][c]) return '';
      if (columns[c] < 0 || wasCovered[from][columns[c]]) return text;
      const own = table.rows[from].cells[columns[c]];
      const before = was[from][columns[c]];
      const edit = mergeText(own, before, text);
      const plain = ![own, before, text].some((t) => RICH.test(t) || t.includes(diagram) || /\n\s*\n|^\s*(?:#|[-*+]\s|\d+[.)]\s)/m.test(t));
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
  if (pipe) {
    table.alignments = columns.map((from, c) => {
      if (from >= 0 && base.alignments[from] === theirs.alignments[c]) return table.alignments[from];
      applied += from < 0 ? 0 : 1;
      return theirs.alignments[c];
    });
  }
  table.rows = rows;
  table.columns = columns;
  table.spans = spans;
  return { applied, conflicts };
}
