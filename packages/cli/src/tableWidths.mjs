/**
 * Column widths by content for the tables of a `.docx`, on the Pandoc JSON AST: the Lua filter's `content_widths`
 * (`packages/pandoc-filter/md2nativedocx.lua`), which says why. Keep the two in step.
 */

/** Left plus right cell margin of the reference document's table style, in twips. */
const CELL_MARGINS = 2 * 108;
const NARROW = /^[iljtfI.,;:'|!()[\] ]$/;
const WIDE = /^[mwMW%@]$/;
/** Blocks and inlines whose width is not that of a text. */
const NOT_TEXT = new Set(['CodeBlock', 'RawBlock', 'Table', 'Figure', 'Image']);
const HEADER_WEIGHT = 1.08;

/** The width of a character in the 11 pt body font, in twips. @param {string} char @param {number} code */
export function charTwips(char, code) {
  if (code >= 0x2e80) return 220;
  if (NARROW.test(char)) return 76;
  if (WIDE.test(char)) return 200;
  return /^[A-Z]$/.test(char) ? 146 : 124;
}

/**
 * The text of a cell, a line break before each paragraph; `false` when it holds something other than text.
 * @param {any} node
 * @param {string[]} text
 * @returns {boolean}
 */
function collectText(node, text) {
  if (Array.isArray(node)) return node.every((item) => collectText(item, text));
  if (node === null || typeof node !== 'object') return true;
  if (NOT_TEXT.has(node.t)) return false;
  if (node.t === 'Note') return true;
  if (node.t === 'Str') text.push(node.c);
  else if (node.t === 'Code' || node.t === 'Math') text.push(node.c[1]);
  else if (node.t === 'Space' || node.t === 'SoftBreak') text.push(' ');
  else if (node.t === 'LineBreak') text.push('\n');
  else {
    if (node.t === 'Para' || node.t === 'Plain') text.push('\n');
    return collectText(node.c, text);
  }
  return true;
}

/**
 * The widest word and the widest line of one cell, in twips; `null` when it holds something other than text.
 * @param {any} contents
 */
function measureCell(contents) {
  /** @type {string[]} */
  const text = [];
  if (!collectText(contents, text)) return null;
  let word = 0;
  let line = 0;
  let widestWord = 0;
  let widestLine = 0;
  for (const char of text.join('')) {
    if (char === '\n') {
      word = 0;
      line = 0;
      continue;
    }
    const code = /** @type {number} */ (char.codePointAt(0));
    const width = charTwips(char, code);
    line += width;
    // Word breaks a line at a space, after a hyphen and between two ideographs.
    word = char === ' ' ? 0 : code >= 0x2e80 ? width : word + width;
    widestWord = Math.max(widestWord, word);
    widestLine = Math.max(widestLine, line);
    if (char === '-') word = 0;
  }
  return { word: widestWord, line: widestLine };
}

/**
 * @param {any} rows
 * @param {number[]} words
 * @param {number[]} lines
 * @param {number} weight
 * @returns {boolean} `false` when a cell holds something other than text.
 */
function measureRows(rows, words, lines, weight) {
  if (!Array.isArray(rows)) return true;
  /** @type {number[]} rows still taken, by column */
  const taken = [];
  for (const row of rows) {
    let col = 0;
    for (const cell of row[1]) {
      while ((taken[col] ?? 0) > 0) col += 1;
      const [, , rowSpan, colSpan, contents] = cell;
      const size = measureCell(contents);
      if (size === null) return false;
      if (colSpan === 1 && col < words.length) {
        words[col] = Math.max(words[col], size.word * weight);
        lines[col] = Math.max(lines[col], size.line * weight);
      }
      for (let k = col; k < col + colSpan; k++) taken[k] = rowSpan;
      col += colSpan;
    }
    for (let k = 0; k < taken.length; k++) if (taken[k]) taken[k] -= 1;
  }
  return true;
}

/**
 * @param {any[]} table The `c` of a Pandoc `Table`: [attr, caption, colspecs, head, bodies, foot].
 * @param {Array<number | undefined>} widths Its column widths, shares of the text width.
 * @param {number} room The width the table can take, in twips.
 * @returns {number[] | null} The new widths, or `null` to leave the table alone.
 */
export function contentWidths(table, widths, room) {
  const [, , , head, bodies, foot] = table;
  if (widths.length < 2) return null;
  // The share of the text width the whole table has, kept: all of it unless the Markdown says less.
  const total = widths.some((width) => width === undefined) ? 1 : widths.reduce((/** @type {number} */ all, width) => all + Number(width), 0);
  room *= total;
  const words = widths.map(() => 0);
  const lines = widths.map(() => 0);
  if (!measureRows(head?.[1], words, lines, HEADER_WEIGHT)) return null;
  for (const body of bodies ?? []) {
    if (!measureRows(body[2], words, lines, HEADER_WEIGHT) || !measureRows(body[3], words, lines, 1)) return null;
  }
  if (!measureRows(foot?.[1], words, lines, 1)) return null;
  // One word never takes more than 40 % of the room: a long URL is cut rather than the other columns.
  const floors = words.map((word) => Math.min(word + CELL_MARGINS, 0.4 * room) / room);
  const wanted = lines.map((line, k) => Math.max((line + CELL_MARGINS) / room, floors[k]));
  const sum = (/** @type {number[]} */ values) => values.reduce((all, value) => all + value, 0);
  // Equal columns ask for nothing: they are what `|---|---|` gives.
  const uneven = widths.every((width) => width !== undefined) && widths.some((width) => Math.abs(Number(width) - Number(widths[0])) > 1e-6);
  const given = /** @type {number[]} */ (uneven ? widths.map((width) => Number(width) / total) : []);
  /** @type {number[]} */
  let out;
  if (given.length > 0) {
    const spare = sum(given.map((width, k) => Math.max(width - floors[k], 0)));
    const short = sum(given.map((width, k) => Math.max(floors[k] - width, 0)));
    if (short === 0 || short > spare) return null;
    out = given.map((width, k) => (width < floors[k] ? floors[k] : width - ((width - floors[k]) * short) / spare));
  } else if (sum(floors) >= 1) {
    out = floors.map((floor) => floor / sum(floors));
  } else if (sum(wanted) <= 1) {
    out = wanted.map((width) => width / sum(wanted));
  } else {
    // The height `level` at which columns capped to it fill the room, by bisection.
    const capped = (/** @type {number} */ level) => wanted.map((width, k) => Math.min(width, Math.max(level, floors[k])));
    let low = 0;
    let high = 1;
    for (let i = 0; i < 40; i++) {
      const level = (low + high) / 2;
      if (sum(capped(level)) > 1) high = level;
      else low = level;
    }
    out = capped(low);
  }
  return out.map((width) => Math.floor(width * total * 10000) / 10000);
}
