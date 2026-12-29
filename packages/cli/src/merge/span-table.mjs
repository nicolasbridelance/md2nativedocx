/**
 * Grid tables with merged cells, for the merge of Word's edits (ADR 0015): taken apart into the same rows of cells as the
 * others (`grid-table.mjs`), a cell that covers several being at its first place and the others empty, and drawn again
 * with the shape Word gave them.
 */

import { displayWidth, usualWidth, wrapped, ZERO_WIDTH } from './grid-table.mjs';

/**
 * @typedef {import('./grid-table.mjs').Grid} Grid
 * @typedef {{ row: number, column: number, width: number, height: number }} Span A cell that covers several columns or rows.
 */

/** A line as the columns it takes: a wide character is followed by an empty one. @param {string} line */
function columnsOf(line) {
  /** @type {string[]} */
  const out = [];
  for (const c of line) {
    if (ZERO_WIDTH.test(c) && out.length > 0) {
      let at = out.length - 1;
      while (at > 0 && out[at] === '') at--;
      out[at] += c;
    } else {
      out.push(c);
      if (displayWidth(c) === 2) out.push('');
    }
  }
  return out;
}

const HORIZONTAL = /^[-=:+]$/;

/**
 * The smallest cell whose first corner is here: its last line and column, or null.
 * @param {string[][]} canvas @param {number} top @param {number} left
 */
function boxAt(canvas, top, left) {
  for (let right = left + 1; right < canvas[top].length && HORIZONTAL.test(canvas[top][right]); right++) {
    if (canvas[top][right] !== '+' || right === left + 1) continue;
    for (let bottom = top + 1; bottom < canvas.length && /^[|+]$/.test(canvas[bottom][right]) && /^[|+]$/.test(canvas[bottom][left]); bottom++) {
      if (bottom === top + 1 || canvas[bottom][right] !== '+' || canvas[bottom][left] !== '+') continue;
      if (canvas[bottom].slice(left + 1, right).every((c) => HORIZONTAL.test(c))) return { bottom, right };
    }
  }
  return null;
}

/**
 * A grid table with merged cells, or null when its borders do not make one.
 * @param {string[]} lines Without what is before the table on each line.
 * @returns {Pick<Grid, 'widths' | 'header' | 'headerRows' | 'rows' | 'spans'> | null}
 */
export function parseSpans(lines) {
  const canvas = lines.map(columnsOf);
  const [height, width] = [canvas.length - 1, canvas[0].length - 1];
  if (lines[0].includes('=') || lines.some((l) => l.includes('\t')) || canvas.some((l) => l.length !== width + 1)) return null;
  /** @type {Array<{ top: number, left: number, bottom: number, right: number }>} */
  const boxes = [];
  const corners = [[0, 0]];
  const seen = new Set(['0 0']);
  let area = 0;
  for (let at = 0; at < corners.length; at++) {
    const [top, left] = corners[at];
    const box = boxAt(canvas, top, left);
    if (!box) return null;
    boxes.push({ top, left, ...box });
    area += (box.bottom - top) * (box.right - left);
    // Boxes that overlap would cover more than the table.
    if (area > height * width) return null;
    for (const [y, x] of [[top, box.right], [box.bottom, left]]) {
      if (y >= height || x >= width || seen.has(`${y} ${x}`)) continue;
      // The corner may be inside a side of the cell next to it, which begins elsewhere.
      if (canvas[y][x + 1] === undefined || !HORIZONTAL.test(canvas[y][x + 1]) || !/^[|+]$/.test(canvas[y + 1][x])) continue;
      seen.add(`${y} ${x}`);
      corners.push([y, x]);
    }
  }
  if (area !== height * width) return null;
  const places = (/** @type {number[]} */ all) => [...new Set(all)].sort((a, b) => a - b);
  const xs = places(boxes.flatMap((b) => [b.left, b.right]));
  const ys = places(boxes.flatMap((b) => [b.top, b.bottom]));
  const rules = ys.filter((y) => canvas[y].includes('='));
  if (rules.length > 1 || (rules.length === 1 && (rules[0] === height || boxes.some((b) => b.top < rules[0] && b.bottom > rules[0])))) return null;
  const headerRows = rules.length ? ys.indexOf(rules[0]) : 0;
  /** @type {Grid['rows']} */
  const rows = ys.slice(0, -1).map((y, r) => ({ line: y + 1, height: ys[r + 1] - y - 1, cells: xs.slice(1).map(() => ({ text: '', margin: 1 })) }));
  /** @type {Span[]} */
  const spans = [];
  for (const { top, left, bottom, right } of boxes) {
    const [row, column] = [ys.indexOf(top), xs.indexOf(left)];
    const span = { row, column, width: xs.indexOf(right) - column, height: ys.indexOf(bottom) - row };
    if (span.width > 1 || span.height > 1) spans.push(span);
    const text = canvas.slice(top + 1, bottom).map((l) => l.slice(left + 1, right).join('').trimEnd());
    const some = text.filter(Boolean);
    const margin = some.length ? Math.min(...some.map((l) => l.length - l.trimStart().length)) : 1;
    rows[row].cells[column] = { text: text.map((l) => l.slice(margin)).join('\n').trimEnd(), margin };
  }
  return { widths: xs.slice(1).map((x, c) => x - xs[c] - 1), header: headerRows > 0, headerRows, rows, spans: inOrder(spans) };
}

/** @param {Span[]} spans */
const inOrder = (spans) => [...spans].sort((a, b) => a.row - b.row || a.column - b.column);

/** Whether two tables have the same merged cells, both in order. @param {Span[]} a @param {Span[]} b */
export function sameSpans(a, b) {
  return a.length === b.length && a.every((s, i) => s.row === b[i].row && s.column === b[i].column && s.width === b[i].width && s.height === b[i].height);
}

/**
 * Whether each place belongs to a cell that starts elsewhere, or null when the cells overlap or leave the table.
 * @param {number} rows @param {number} columns @param {Span[]} spans
 */
export function coveredPlaces(rows, columns, spans) {
  const covered = Array.from({ length: rows }, () => new Array(columns).fill(false));
  const taken = covered.map((r) => [...r]);
  for (const { row, column, width, height } of spans) {
    if (row + height > rows || column + width > columns) return null;
    for (let r = row; r < row + height; r++) {
      for (let c = column; c < column + width; c++) {
        if (taken[r][c]) return null;
        taken[r][c] = true;
        covered[r][c] = r !== row || c !== column;
      }
    }
  }
  return covered;
}

/** How many of these rows are the header, by the rows each one was. @param {Grid} grid @param {number[]} from */
export function headerRowsOf(grid, from) {
  const own = grid.headerRows ?? Number(grid.header);
  return from.findLastIndex((f) => f >= 0 && f < own) + 1;
}

/**
 * The table drawn again, its columns as wide and its rows as high as they were unless a text needs more.
 * @param {Grid} grid
 * @param {Array<{ from: number, cells: string[] }>} rows Each row's texts, and which row of the table it was (-1: new).
 * @param {number[]} columns Which column of the table each one was (-1: new).
 * @param {Span[]} spans Its merged cells now, none across the header's rule.
 * @returns {{ text: string, widened: boolean }} `text`: its lines after the first begin with the prefix.
 */
export function writeSpans(grid, rows, columns, spans) {
  const covered = /** @type {boolean[][]} */ (coveredPlaces(rows.length, columns.length, spans));
  const sameShape =
    rows.length === grid.rows.length && rows.every(({ from }, r) => from === r) &&
    columns.length === grid.widths.length && columns.every((from, c) => from === c) &&
    sameSpans(spans, grid.spans ?? []);
  const sum = (/** @type {number[]} */ all) => all.reduce((n, x) => n + x, 0);
  const cells = rows.flatMap(({ from, cells: texts }, row) =>
    texts.flatMap((text, column) => {
      if (covered[row][column]) return [];
      const own = columns[column] < 0 ? undefined : grid.rows[from]?.cells[columns[column]];
      const { width, height } = spans.find((s) => s.row === row && s.column === column) ?? { width: 1, height: 1 };
      return [{ row, column, width, height, text, margin: own?.margin ?? 1, kept: own?.text === text }];
    }),
  );
  /** @typedef {typeof cells[number]} Placed */

  const longest = (/** @type {string} */ text) => Math.max(...text.split('\n').map(displayWidth));
  const before = columns.map((from, c) => {
    if (from >= 0) return grid.widths[from];
    const needed = Math.max(0, ...cells.filter((cell) => cell.column === c && cell.width === 1).map((cell) => longest(cell.text) + 2));
    return Math.max(3, Math.min(usualWidth(grid), Math.max(needed, 10)));
  });
  const widths = [...before];
  const room = (/** @type {Placed} */ cell) => sum(widths.slice(cell.column, cell.column + cell.width)) + cell.width - 1;
  // The narrow cells first: what they add to a column, those that cover it have too.
  for (const cell of [...cells].sort((a, b) => a.width - b.width)) {
    if (cell.kept && cell.margin + longest(cell.text) <= room(cell)) continue;
    cell.text = wrapped(cell.text, room(cell) - cell.margin - 1);
    widths[cell.column + cell.width - 1] += Math.max(0, cell.margin + longest(cell.text) + 1 - room(cell));
  }

  /** The rows' heights these texts need, a cell of several rows making the last one higher. @param {Array<Pick<Placed, 'row' | 'height' | 'text'>>} texts @param {number[]} least */
  const heightsFor = (texts, least) => {
    const heights = [...least];
    for (const { row, height, text } of [...texts].sort((a, b) => a.height - b.height)) {
      const missing = text.split('\n').length - sum(heights.slice(row, row + height)) - (height - 1);
      if (missing > 0) heights[row + height - 1] += missing;
    }
    return heights;
  };
  const ownCells = grid.rows.flatMap(({ cells: own }, row) =>
    own.map(({ text }, column) => ({ row, text, height: grid.spans?.find((s) => s.row === row && s.column === column)?.height ?? 1 })),
  );
  // Blank lines the author left at the foot of a row stay there.
  const needed = heightsFor(ownCells, grid.rows.map(() => 1));
  const one = heightsFor(cells, rows.map(() => 1));
  const heights = heightsFor(cells, rows.map(({ from }, r) => Math.max(1, one[r] + (from < 0 ? 0 : grid.rows[from].height - needed[from]))));

  const xs = [0];
  for (const w of widths) xs.push(xs[xs.length - 1] + w + 1);
  const ys = [0];
  for (const h of heights) ys.push(ys[ys.length - 1] + h + 1);
  const canvas = Array.from({ length: ys[rows.length] + 1 }, () => new Array(xs[columns.length] + 1).fill(' '));
  const header = headerRowsOf(grid, rows.map((r) => r.from));
  for (const { row, column, width, height, text, margin } of cells) {
    const [top, bottom, left, right] = [ys[row], ys[row + height], xs[column], xs[column + width]];
    for (const [y, r] of [[top, row], [bottom, row + height]]) {
      for (let x = left + 1; x < right; x++) if (canvas[y][x] === ' ') canvas[y][x] = header > 0 && r === header ? '=' : '-';
    }
    for (const x of [left, right]) for (let y = top + 1; y < bottom; y++) if (canvas[y][x] === ' ') canvas[y][x] = '|';
    for (const y of [top, bottom]) for (const x of [left, right]) canvas[y][x] = '+';
    text.split('\n').forEach((line, l) => columnsOf(line).forEach((c, i) => (canvas[top + 1 + l][left + 1 + margin + i] = c)));
  }

  // The colons that align the columns, and the crossings the author drew where no cell has a corner.
  const ownYs = [0, ...grid.rows.map((r) => r.line + r.height)];
  const ownXs = [0];
  for (const w of grid.widths) ownXs.push(ownXs[ownXs.length - 1] + w + 1);
  const ownRule = grid.headerRows ?? Number(grid.header);
  ys.forEach((y, r) => {
    const from = sameShape ? r : r === header && (header > 0) === ownRule > 0 ? ownRule : -1;
    if (from < 0) return;
    const own = columnsOf(grid.lines[ownYs[from]]);
    columns.forEach((column, c) => {
      if (column < 0) return;
      const [start, end] = [xs[c] + 1, xs[c + 1] - 1];
      if (own[ownXs[column] + 1] === ':' && HORIZONTAL.test(canvas[y][start])) canvas[y][start] = ':';
      if (own[ownXs[column + 1] - 1] === ':' && HORIZONTAL.test(canvas[y][end])) canvas[y][end] = ':';
      if (sameShape && own[ownXs[column + 1]] === '+' && HORIZONTAL.test(canvas[y][xs[c + 1]])) canvas[y][xs[c + 1]] = '+';
    });
  });
  return { text: canvas.map((l) => l.join('')).join(`\n${grid.prefix}`), widened: widths.some((w, c) => columns[c] >= 0 && w !== before[c]) };
}
