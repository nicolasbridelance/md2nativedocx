/**
 * How much room Pandoc blocks take on a slide, estimated: the text sizes are the reference deck's (`geometry.mjs`),
 * the character widths those the tables of a `.docx` are measured with (`tableWidths.mjs`). No Node import.
 *
 * @typedef {{ t: string, c?: any }} Node A block or an inline of Pandoc's JSON.
 */

import { charTwips } from '../tableWidths.mjs';
import { EMU_PER_PT, INSETS, LEVEL_INDENT, PARAGRAPH_GAP_PT, TEXT_PT } from './geometry.mjs';

const LINE = 1.2;
/**
 * `charTwips` leaves a margin, for columns that must never cut a word. Whole lines are narrower: measured in PowerPoint on
 * 76 paragraphs (2026-12-30), 0.86 gives their exact number of lines and this errs on the safe side.
 */
const SLIDE_TEXT = 0.88;
/** `charTwips` is measured for this size. */
const MEASURED_PT = 11;
/** Pandoc writes code in Courier: every character is 0.6 em wide. */
const MONO_EM = 0.6;

/** The width text has in a zone, in points. @param {{ cx: number }} zone */
export const textWidth = (zone) => (zone.cx - INSETS.x) / EMU_PER_PT;
/** The height text has in a zone, in points. @param {{ cy: number }} zone */
export const textHeight = (zone) => (zone.cy - INSETS.y) / EMU_PER_PT;

/** The text of inlines as shown, `\n` for a line break; footnotes left out. @param {any} node @returns {string} */
export function plainText(node) {
  if (Array.isArray(node)) return node.map(plainText).join('');
  if (node === null || typeof node !== 'object') return '';
  switch (node.t) {
    case 'Str': return node.c;
    case 'Space': case 'SoftBreak': return ' ';
    case 'LineBreak': return '\n';
    case 'Code': case 'Math': return node.c[1];
    case 'Note': case 'Image': case 'RawInline': case 'RawBlock': return '';
    case 'CodeBlock': return node.c[1];
    case 'Quoted': return `“${plainText(node.c[1])}”`;
    case 'Link': case 'Span': case 'Cite': return plainText(node.c[1]);
    case 'Para': case 'Plain': return `${plainText(node.c)}\n`;
    default: return plainText(node.c);
  }
}

/** Around code in the text that is measured: private characters, which no font shows. */
const CODE_ON = '\u{F0000}';
const CODE_OFF = '\u{F0001}';

/** {@link plainText} with its code marked, for {@link lineCount}. @param {any} node @returns {string} */
function measuredText(node) {
  if (Array.isArray(node)) return node.map(measuredText).join('');
  if (node?.t === 'Code') return `${CODE_ON}${node.c[1]}${CODE_OFF}`;
  if (node?.t === 'Quoted' || node?.t === 'Link' || node?.t === 'Span' || node?.t === 'Cite') return measuredText(node.c[1]);
  if (node?.t === 'Para' || node?.t === 'Plain') return `${measuredText(node.c)}\n`;
  if (Array.isArray(node?.c) && typeof node.c[0] === 'object' && node.t !== 'Note' && node.t !== 'Image' && node.t !== 'Math') return measuredText(node.c);
  return plainText(node);
}

/**
 * The lines a text takes, broken at spaces, after hyphens and between ideographs.
 * @param {string} text @param {number} width Points. @param {number} size Points.
 */
export function lineCount(text, width, size) {
  const unit = (size / MEASURED_PT / 20) * SLIDE_TEXT;
  let lines = 1;
  let used = 0;
  let word = 0;
  let mono = false;
  /** Ends a word: on this line, or on the next one. @param {number} space What follows it, which never wraps. */
  const end = (space) => {
    if (used + word > width && used > 0) {
      lines += 1;
      used = 0;
    }
    if (word > width) lines += Math.ceil(word / width) - 1;
    used += (word > width ? word % width : word) + space;
    word = 0;
  };
  for (const char of text.replace(/\n+$/, '')) {
    if (char === CODE_ON || char === CODE_OFF) {
      mono = char === CODE_ON;
      continue;
    }
    if (char === '\n') {
      end(0);
      lines += 1;
      used = 0;
      continue;
    }
    const code = /** @type {number} */ (char.codePointAt(0));
    const length = code >= 0x2e80 ? size : mono ? size * MONO_EM : charTwips(char, code) * unit;
    if (char === ' ') end(length);
    else {
      word += length;
      if (char === '-' || code >= 0x2e80) end(0);
    }
  }
  end(0);
  return lines;
}

/** Whether a paragraph is one displayed formula. @param {Node} block */
const isFormula = (block) => block.c.length === 1 && block.c[0].t === 'Math' && block.c[0].c[0].t === 'DisplayMath';

/**
 * The height of a block in a text zone, in points, the space above it included.
 * @param {Node} block @param {number} width Points. @param {number} [level] The list level it is in, from 0.
 * @returns {number}
 */
export function blockHeight(block, width, level = 0) {
  const size = TEXT_PT.levels[Math.min(level, TEXT_PT.levels.length - 1)];
  const gap = level === 0 ? PARAGRAPH_GAP_PT : PARAGRAPH_GAP_PT / 2;
  const all = (/** @type {Node[]} */ blocks, /** @type {number} */ w = width) => blocks.reduce((sum, b) => sum + blockHeight(b, w, level), 0);
  switch (block.t) {
    case 'Para': case 'Plain':
      if (isFormula(block)) return gap + size * LINE * (1 + block.c[0].c[1].split('\\\\').length);
      return gap + lineCount(measuredText(block.c), width, size) * size * LINE;
    case 'BulletList': case 'OrderedList':
      return listItems(block).reduce((sum, item) => sum + itemHeight(item, width, level), 0);
    case 'CodeBlock': {
      const columns = Math.max(1, Math.floor(width / (size * MONO_EM)));
      const lines = block.c[1].split('\n').reduce((/** @type {number} */ n, /** @type {string} */ line) => n + Math.max(1, Math.ceil(line.length / columns)), 0);
      return gap + lines * size * LINE;
    }
    case 'LineBlock': return gap + block.c.length * size * LINE;
    case 'DefinitionList':
      return block.c.reduce((/** @type {number} */ sum, /** @type {[Node[], Node[][]]} */ [term, definitions]) => sum + blockHeight({ t: 'Para', c: term }, width, level) + definitions.reduce((n, d) => n + all(d), 0), 0);
    case 'BlockQuote': return all(block.c, width - (2 * LEVEL_INDENT) / EMU_PER_PT);
    case 'Div': return all(block.c[1]);
    default: return 0;
  }
}

/** @param {Node} list @returns {Node[][]} */
export const listItems = (list) => (list.t === 'OrderedList' ? list.c[1] : list.c);

/** @param {Node[]} item @param {number} width @param {number} level The level of the list it is in. */
export function itemHeight(item, width, level = 0) {
  const inner = width - LEVEL_INDENT / EMU_PER_PT;
  return item.reduce((sum, b) => sum + blockHeight(b, inner, b.t === 'BulletList' || b.t === 'OrderedList' ? level + 1 : level), 0);
}

/** The height of a table row, in points. @param {any} row @param {number[]} widths Column widths, in points. */
export function rowHeight(row, widths) {
  const size = TEXT_PT.table;
  let column = 0;
  let tallest = 1;
  for (const [, , , span, blocks] of row[1]) {
    const width = widths.slice(column, column + span).reduce((a, b) => a + b, 0) - INSETS.x / EMU_PER_PT;
    column += span;
    tallest = Math.max(tallest, lineCount(measuredText(blocks), Math.max(width, size), size));
  }
  return tallest * size * LINE + INSETS.y / EMU_PER_PT;
}
