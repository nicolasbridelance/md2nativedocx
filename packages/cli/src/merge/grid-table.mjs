/**
 * Pandoc's grid tables (`+---+---+`), the only Markdown tables whose cells hold blocks, a diagram among them, for the
 * merge of Word's edits (ADR 0015). Their columns are places on the line: a text edited in one moves every border
 * after it, and Pandoc no longer sees a table. So a table is taken apart into cells, and only what changed is drawn
 * again: the rows of the cells edited, and every line only when a column has to be wider.
 *
 * A table with merged cells is read and drawn by `span-table.mjs`, into the same rows of cells. One whose borders make no
 * table is not taken apart ({@link gridTables} says so): it is reported, not merged.
 */

import { parseSpans } from './span-table.mjs';

/** What takes no column: accents typed apart, joiners. */
export const ZERO_WIDTH = /[\p{M}​-‍⁠]/u;

const BORDER = /^\+(?:[-=:]+\+)+$/;
/** A line that begins so is something else than the rest of a paragraph. */
const OPENS_BLOCK = /^(?:[-+*#>|:~`=]|\(?[\w#@]{1,4}[.)](?:\s|$))/;

/**
 * @typedef {object} Cell
 * @property {string} text Its Markdown, margin and padding left out.
 * @property {number} margin The spaces before it.
 * @typedef {{ line: number, height: number, cells: Cell[] }} Row `line`: in the table, from 0; `height`: in lines.
 * @typedef {object} Grid
 * @property {number} start @property {number} end Offsets in the text, the first line's prefix left out.
 * @property {string} prefix What each of its lines begins with: the indentation of a list, the `>` of a quote.
 * @property {string[]} lines Its lines, without the prefix.
 * @property {number[]} widths Each column's, its spaces included.
 * @property {boolean} header Whether its first row is a header.
 * @property {number} [headerRows] How many, for a table with merged cells.
 * @property {Row[]} rows
 * @property {import('./span-table.mjs').Span[]} [spans] Its merged cells, in order: each one's text is at its first place.
 */

/** The columns a text takes, as Pandoc counts them: two for a wide East Asian character or an emoji. @param {string} text */
export function displayWidth(text) {
  let width = 0;
  for (const c of text) {
    if (ZERO_WIDTH.test(c)) continue;
    width += /[ᄀ-ᅟ⺀-〾ぁ-꓏가-힣豈-﫿︰-﹯＀-｠￠-￦]|\p{Emoji_Presentation}|[\u{20000}-\u{3fffd}]/u.test(c) ? 2 : 1;
  }
  return width;
}

/** A line cut at its columns, or null when a border is not where it should be. @param {string} line @param {number[]} widths */
function segments(line, widths) {
  const chars = [...line];
  /** @type {string[]} */
  const out = [];
  let at = 0;
  for (const width of widths) {
    if (chars[at++] !== '|') return null;
    let text = '';
    let taken = 0;
    while (at < chars.length && (taken < width || /\p{M}|[​-‍⁠]/u.test(chars[at]))) {
      taken += displayWidth(chars[at]);
      text += chars[at++];
    }
    if (taken !== width) return null;
    out.push(text);
  }
  return chars[at] === '|' && at === chars.length - 1 ? out : null;
}

/** @param {string[]} parts One cell's part of each line of its row. @returns {Cell} */
function cellOf(parts) {
  const lines = parts.map((p) => p.trimEnd());
  const margin = Math.min(...lines.filter(Boolean).map((l) => l.length - l.trimStart().length), parts[0].length);
  return { text: lines.map((l) => l.slice(margin)).join('\n').trimEnd(), margin: lines.some(Boolean) ? margin : 1 };
}

/** @param {string[]} lines @returns {Pick<Grid, 'widths' | 'header' | 'rows'> | null} */
function parse(lines) {
  const top = lines[0];
  if (top.includes('=') || lines.some((l) => l.includes('\t'))) return null;
  const widths = top.slice(1, -1).split('+').map((s) => s.length);
  const frame = top.replace(/[-:]/g, '-');
  /** @type {Row[]} */
  const rows = [];
  let header = false;
  let first = 1;
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].startsWith('+')) continue;
    if (lines[i].replace(/[-:=]/g, '-') !== frame || i === first) return null;
    if (lines[i].includes('=')) {
      if (rows.length > 0) return null;
      header = true;
    }
    const cut = lines.slice(first, i).map((l) => segments(l, widths));
    if (cut.includes(null)) return null;
    const parts = /** @type {string[][]} */ (cut);
    rows.push({ line: first, height: i - first, cells: widths.map((_, c) => cellOf(parts.map((p) => p[c]))) });
    first = i + 1;
  }
  return first === lines.length && rows.length > 0 ? { widths, header, rows } : null;
}

/**
 * The grid tables of a text, code blocks apart.
 * @param {string} text
 * @returns {{ grids: Grid[], irregular: boolean }} `irregular`: one of them has borders out of line.
 */
export function gridTables(text) {
  const lines = text.split('\n');
  /** @type {Grid[]} */
  const grids = [];
  let irregular = false;
  let fence = '';
  let offset = 0;
  for (let i = 0; i < lines.length; offset += lines[i].length + 1, i++) {
    const mark = /^[\s>]*(?:(?:[-*+]|\d+[.)])\s+)?(`{3,}|~{3,})/.exec(lines[i])?.[1];
    if (mark && (!fence || mark.startsWith(fence))) fence = fence ? '' : mark;
    const lead = /^[ \t>]*/.exec(lines[i])?.[0] ?? '';
    if (fence || mark || !BORDER.test(lines[i].slice(lead.length).trimEnd())) continue;
    /** @type {string[]} */
    const own = [];
    let end = offset;
    let j = i;
    for (; j < lines.length && lines[j].startsWith(lead) && /^[|+]/.test(lines[j].slice(lead.length)); j++) {
      own.push(lines[j].slice(lead.length).trimEnd());
      end += lines[j].length + 1;
    }
    const table = parse(own) ?? parseSpans(own);
    if (table) grids.push({ start: offset + lead.length, end: end - 1, prefix: lead, lines: own, ...table });
    else irregular = true;
    offset = end - lines[j - 1].length - 1;
    i = j - 1;
  }
  return { grids, irregular };
}

/**
 * Prose lines too long for their column, each cut where a paragraph can be. One that cannot (a title, code, a long
 * word) stays, and makes the column wider.
 * @param {string} text @param {number} width
 */
export function wrapped(text, width) {
  let fence = '';
  return text
    .split('\n')
    .flatMap((line) => {
      const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
      if (mark && (!fence || mark.startsWith(fence))) fence = fence ? '' : mark;
      if (fence || mark || /^\s*(?:#{1,6}\s|[|+:>]|\s{4})/.test(line)) return [line];
      const indent = ' '.repeat(/^\s*(?:(?:[-*+]|\d+[.)])\s+)?/.exec(line)?.[0].length ?? 0);
      /** @type {string[]} */
      const out = [];
      let rest = line;
      while (displayWidth(rest) > width) {
        let cut = -1;
        for (let at = rest.indexOf(' ', indent.length + 1); at >= 0 && displayWidth(rest.slice(0, at)) <= width; at = rest.indexOf(' ', at + 1)) {
          if (!OPENS_BLOCK.test(rest.slice(at).trimStart())) cut = at;
        }
        if (cut < 0) break;
        out.push(rest.slice(0, cut).trimEnd());
        rest = indent + rest.slice(cut).trimStart();
      }
      return [...out, rest];
    })
    .join('\n');
}

/** The widest a column added in Word begins: a longer text is wrapped. @param {Grid} grid */
export const usualWidth = (grid) => Math.round(grid.widths.reduce((sum, w) => sum + w, 0) / grid.widths.length);

/**
 * The table with some of its cells changed, its other lines as they were.
 * @param {Grid} grid
 * @param {Array<{ from: number, cells: string[] }>} rows Each row's texts, and which row of the table it was (-1: new).
 * @param {number[]} [columns] Which column of the table each one was (-1: new); without it, the same ones.
 * @returns {{ text: string, widened: boolean }} `text`: its lines after the first begin with the prefix.
 */
export function writeGrid(grid, rows, columns = grid.widths.map((_, c) => c)) {
  const ownCell = (/** @type {number} */ from, /** @type {number} */ c) => (columns[c] < 0 ? undefined : grid.rows[from]?.cells[columns[c]]);
  const marginOf = (/** @type {number} */ from, /** @type {number} */ c) => ownCell(from, c)?.margin ?? 1;
  const before = columns.map((column, c) => {
    if (column >= 0) return grid.widths[column];
    const longest = Math.max(...rows.flatMap(({ cells }) => cells[c].split('\n').map(displayWidth))) + 2;
    return Math.max(3, Math.min(usualWidth(grid), Math.max(longest, 10)));
  });
  const texts = rows.map(({ from, cells }) =>
    cells.map((text, c) => (text === ownCell(from, c)?.text ? text : wrapped(text, before[c] - marginOf(from, c) - 1))),
  );
  const widths = before.map((width, c) =>
    Math.max(
      width,
      ...rows.map(({ from }, r) => {
        if (texts[r][c] === ownCell(from, c)?.text) return 0;
        return marginOf(from, c) + Math.max(...texts[r][c].split('\n').map(displayWidth)) + 1;
      }),
    ),
  );
  const widened = widths.some((w, c) => columns[c] >= 0 && w !== before[c]);
  const redrawn = widened || columns.length !== grid.widths.length || columns.some((column, c) => column !== c);
  const border = (/** @type {string} */ line) => {
    const own = line.slice(1, -1).split('+');
    const drawn = columns.map((column, c) => {
      const s = own[column] ?? '';
      const rest = (line.includes('=') ? '=' : '-').repeat(widths[c] - s.length);
      return s ? s.slice(0, -1) + rest + s.slice(-1) : rest;
    });
    return `+${drawn.join('+')}+`;
  };
  const rowLines = (/** @type {number} */ from, /** @type {string[]} */ cells) => {
    const own = grid.rows[from];
    if (own && !redrawn && cells.every((t, c) => t === own.cells[c].text)) return grid.lines.slice(own.line, own.line + own.height);
    const parts = cells.map((t) => t.split('\n'));
    // Blank lines the author left at the foot of the row stay there.
    const spare = own ? own.height - Math.max(...own.cells.map((c) => c.text.split('\n').length)) : 0;
    return Array.from({ length: Math.max(...parts.map((p) => p.length)) + spare }, (_, l) => {
      const line = parts.map((p, c) => {
        const text = p[l] ? ' '.repeat(marginOf(from, c)) + p[l] : '';
        return text + ' '.repeat(widths[c] - displayWidth(text));
      });
      return `|${line.join('|')}|`;
    });
  };
  const last = grid.lines[grid.lines.length - 1];
  const out = [border(grid.lines[0])];
  rows.forEach(({ from }, r) => {
    const own = grid.rows[from];
    out.push(...rowLines(from, texts[r]), border(own && (r < rows.length - 1 || from === grid.rows.length - 1 || (grid.header && from === 0)) ? grid.lines[own.line + own.height] : last));
  });
  return { text: out.join(`\n${grid.prefix}`), widened };
}
