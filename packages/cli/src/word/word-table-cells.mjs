/**
 * Word tables read back as Markdown tables, whatever their cells hold.
 *
 * A Markdown table (GitHub's pipe table) holds one line of text per cell. A Word cell often holds more:
 * several paragraphs, a list, a line break (Shift+Enter), a heading, a nested table. Given such a table,
 * Pandoc's `gfm` writer falls back to an HTML table and, with `raw_html` off (as here: the Markdown is shown
 * elsewhere), writes the bare word `[TABLE]` in its place: the whole table lost, nothing said (verified
 * 2026-12-05 with Pandoc 3.1.3 and 3.14; a caption, merged cells or a long cell do not cause it).
 *
 * So, in the Pandoc AST, every cell that is not a single line becomes one, its parts joined by `<br>`: the one
 * HTML tag this project writes, a fixed text of its own and never anything from the document (ADR 0014). The
 * parts are its paragraphs and line breaks, a list's items (numbered when the list is), a definition's term
 * and definitions, a code block's lines, and a nested table's cells (`, ` within a row, rows as parts).
 * Formatting inside a line (bold, links, code spans, notes) is kept. Paragraphs and line breaks stay the lines
 * they were; the tables where a cell held more than that (a list, a heading, code, a nested table…) are counted,
 * for the pane to say so.
 *
 * The merge of Word's edits (ADR 0015) needs to know where the parts were, to put them back in a grid table: with
 * `marks`, {@link CELL_BREAK} stands before each separator, {@link CELL_ITEM} before each item of a bullet list, and
 * {@link CELL_SPAN} at the start of a cell that covers several, which no pipe table can say, followed by a
 * {@link CELL_WIDE} for each column more and a {@link CELL_TALL} for each row more.
 */

import { plainText } from './word-inlines.mjs';

/** Some of Unicode's noncharacters, kept for a program's own use: no text has them. */
export const CELL_BREAK = '\ufdd0';
export const CELL_ITEM = '\ufdd1';
export const CELL_SPAN = '\ufdd2';
export const CELL_WIDE = '\ufdd3';
export const CELL_TALL = '\ufdd4';

/** Between two parts of a cell. The writer is `gfm-raw_html`: only a raw text of its own format goes through. */
const LINE_BREAK = Object.freeze({ t: 'RawInline', c: ['gfm', '<br>'] });

/** @typedef {{ t: string, c?: any }} Node */

/** @param {string} c @returns {Node} */
const str = (c) => ({ t: 'Str', c });

/**
 * A single line of text, as a Markdown table cell can hold it: a cell of no block, or of one `Plain` or
 * `Para` without a line break.
 * @param {Node[]} blocks
 */
function isSingleLine(blocks) {
  if (blocks.length === 0) return true;
  if (blocks.length > 1 || (blocks[0].t !== 'Plain' && blocks[0].t !== 'Para')) return false;
  return !blocks[0].c.some((/** @type {Node} */ inline) => inline.t === 'LineBreak');
}

/**
 * Whether a cell holds only what comes back as it was: paragraphs and line breaks.
 * @param {Node[]} blocks @returns {boolean}
 */
function isOnlyLines(blocks) {
  return blocks.every((block) => block.t === 'Plain' || block.t === 'Para' || (block.t === 'Div' && isOnlyLines(block.c[1])));
}

/**
 * Inlines split at their line breaks; soft breaks become spaces.
 * @param {Node[]} inlines @returns {Node[][]}
 */
function lines(inlines) {
  /** @type {Node[][]} */
  const out = [[]];
  for (const inline of inlines) {
    if (inline.t === 'LineBreak') out.push([]);
    else out[out.length - 1].push(inline.t === 'SoftBreak' ? { t: 'Space' } : inline);
  }
  return out;
}

/**
 * Parts joined into one line, `<br>` between them.
 * @param {Node[][]} parts @param {boolean} marks See {@link CELL_BREAK}.
 * @param {Node[]} [separator] What goes between parts instead of `<br>`.
 * @returns {Node[]}
 */
function joined(parts, marks, separator) {
  /** @type {Node[]} */
  const out = [];
  for (const part of parts.map(trimmed).filter((p) => p.length > 0)) {
    if (out.length) {
      if (marks && !separator) out.push(str(CELL_BREAK));
      out.push(...(separator ?? [{ ...LINE_BREAK }]));
    }
    out.push(...part);
  }
  return out;
}

/** Inlines without leading or trailing spaces. @param {Node[]} inlines */
function trimmed(inlines) {
  let start = 0;
  let end = inlines.length;
  while (start < end && inlines[start].t === 'Space') start++;
  while (end > start && inlines[end - 1].t === 'Space') end--;
  return inlines.slice(start, end);
}

/**
 * The parts of a sequence of blocks, each one line of inlines.
 * @param {Node[]} blocks @param {boolean} marks @returns {Node[][]}
 */
function blockParts(blocks, marks) {
  return blocks.flatMap((block) => {
    switch (block.t) {
      case 'Plain':
      case 'Para':
        return lines(block.c);
      case 'Header':
        return lines(block.c[2]);
      case 'LineBlock':
        return block.c.map((/** @type {Node[]} */ line) => line);
      case 'CodeBlock':
        return String(block.c[1]).split('\n').filter((l) => l.trim()).map((l) => [{ t: 'Code', c: [['', [], []], l] }]);
      case 'BulletList':
        return block.c.map((/** @type {Node[]} */ item) => {
          const line = joined(blockParts(item, marks), marks);
          return marks && line.length > 0 ? [str(CELL_ITEM), ...line] : line;
        });
      case 'OrderedList': {
        const start = Number(block.c[0][0]) || 1;
        return block.c[1].map((/** @type {Node[]} */ item, /** @type {number} */ i) => [str(`${start + i}.`), { t: 'Space' }, ...joined(blockParts(item, marks), marks)]);
      }
      case 'DefinitionList':
        return block.c.map((/** @type {[Node[], Node[][]]} */ [term, definitions]) => {
          const meaning = joined(definitions.map((d) => joined(blockParts(d, marks), marks)), marks);
          return meaning.length ? [...term, str(':'), { t: 'Space' }, ...meaning] : term;
        });
      case 'BlockQuote':
        return blockParts(block.c, marks);
      case 'Div':
        return blockParts(block.c[1], marks);
      case 'Figure':
        return blockParts(block.c[2], marks);
      case 'Table':
        return tableRows(block).map((row) => joined(row.map((cell) => joined(blockParts(cell[4], marks), marks)), marks, [str(','), { t: 'Space' }]));
      default:
        // HorizontalRule, RawBlock (already removed by `sanitize`), Null: nothing to read.
        return [];
    }
  });
}

/**
 * Every row of a table: head, each body's head rows and rows, foot.
 * @param {Node} table @returns {any[][]} The rows' cells.
 */
function tableRows(table) {
  const [, , , head, bodies, foot] = table.c;
  return [
    ...head[1],
    ...bodies.flatMap((/** @type {any[]} */ body) => [...body[2], ...body[3]]),
    ...foot[1],
  ].map((row) => row[1]);
}

/**
 * Rewrites the Pandoc AST in place: in every table, each cell that is not a single line becomes one.
 * Nested tables inside a cell are read into that cell's line, so only tables outside cells remain tables.
 * @param {unknown} node A Pandoc AST, or part of one.
 * @param {{ tablesFlattened: number, places?: { tablesFlattened: string[] } }} report Counts the tables where a cell lost more than its lines.
 * @param {boolean} [marks] For the merge: where the parts of a cell were is marked.
 * @returns {unknown} `node`.
 */
export function withSingleLineCells(node, report, marks = false) {
  if (Array.isArray(node)) {
    for (const item of node) withSingleLineCells(item, report, marks);
    return node;
  }
  if (!node || typeof node !== 'object') return node;
  const el = /** @type {Node} */ (node);
  if (el.t === 'Table') {
    let changed = false;
    let place = '';
    for (const cells of tableRows(el)) {
      for (const cell of cells) {
        if (!isSingleLine(cell[4])) {
          const more = !isOnlyLines(cell[4]);
          const line = joined(blockParts(cell[4], marks), marks);
          if (more && !changed) place = plainText(line);
          changed ||= more;
          cell[4] = line.length ? [{ t: 'Plain', c: line }] : [];
        }
        if (marks && (cell[2] > 1 || cell[3] > 1)) cell[4] = [{ t: 'Plain', c: [str(CELL_SPAN + CELL_WIDE.repeat(cell[3] - 1) + CELL_TALL.repeat(cell[2] - 1)), ...(cell[4][0]?.c ?? [])] }];
      }
    }
    if (changed) {
      report.tablesFlattened++;
      report.places?.tablesFlattened.push(place);
    }
    return node;
  }
  for (const value of Object.values(el)) withSingleLineCells(value, report, marks);
  return node;
}
