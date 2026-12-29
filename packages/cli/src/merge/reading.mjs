/**
 * A Word document's reading (`word-markdown.mjs`, its `merge` option) in the form the merge compares (ADR 0015):
 * blocks whose spelling does not depend on the rest of the document, footnotes apart, drawings as tokens.
 */

import { CELL_BREAK, CELL_ITEM, CELL_SPAN, CELL_TALL, CELL_WIDE } from '../word/word-table-cells.mjs';
import { frontMatterOf, markdownBlocks } from './markdown-blocks.mjs';

/**
 * @typedef {import('../word/word-markdown.mjs').MergeDrawing} MergeDrawing
 * @typedef {object} Reading
 * @property {string} front The title block, as YAML.
 * @property {string[]} blocks The body's blocks, footnotes left out.
 * @property {string[]} cells The same blocks, where the parts of a table's cell were still marked ({@link CELL_BREAK}).
 * @property {string[]} notes The text of footnote 1, 2…, in order.
 * @property {MergeDrawing[]} drawings In document order; each one's token stands in a block.
 * @property {number} headersLeft Headers and footers the front matter cannot say (`word-front-matter.mjs`).
 */

/** A pipe table's row without its padding, which every row shares and one longer cell changes. @param {string} line */
function tableRow(line) {
  // Word does not write the left alignment, its default: `:---` comes back as `---`.
  if (/^[\s>]*\|[-:| ]+\|\s*$/.test(line)) return line.replace(/[-:]+/g, (rule) => (rule.endsWith(':') ? (rule.startsWith(':') ? ':---:' : '---:') : '---')).replace(/ {2,}/g, ' ');
  return line.replace(/(\S) {2,}/g, '$1 ');
}

/** @param {string} markdown Every table without padding, code left alone. */
function withPlainTables(markdown) {
  let fence = '';
  return markdown
    .split('\n')
    .map((line) => {
      const mark = /^[\s>]*(`{3,}|~{3,})/.exec(line)?.[1];
      if (mark && (!fence || mark.startsWith(fence))) fence = fence ? '' : mark;
      return !fence && /^[\s>]*\|.*\|\s*$/.test(line) ? tableRow(line) : line;
    })
    .join('\n');
}

/**
 * A diagram's block as its token alone, its caption under it as a paragraph of its own: the form the source takes too
 * ({@link captionUnder}).
 * @param {string} markdown @param {MergeDrawing[]} drawings
 */
function withBareTokens(markdown, drawings) {
  const tokens = new Set(drawings.map((d) => d.token));
  return markdown.replace(/```(?: ?mermaid|\{\.mermaid ([^\n]*)\})\n[ \t>]*(\w+)\n[ \t>]*```/g, (whole, attributes, token) => {
    if (!tokens.has(token)) return whole;
    const label = /^#(\S+)/.exec(attributes ?? '')?.[1];
    const caption = /caption="((?:\\.|[^"\\])*)"/.exec(attributes ?? '')?.[1]?.replace(/\\(.)/g, '$1');
    return token + captionUnder(caption, label);
  });
}

/** @param {string | undefined} caption @param {string | undefined} label */
export function captionUnder(caption, label) {
  return caption === undefined && label === undefined ? '' : `\n\n: ${caption ?? ''}${label ? ` {#${label}}` : ''}`;
}

const CELL_MARKS = new RegExp(`[${CELL_BREAK}${CELL_ITEM}${CELL_SPAN}${CELL_WIDE}${CELL_TALL}]`, 'g');

/** @param {{ markdown: string, drawings?: MergeDrawing[], report?: { headersLeft?: number } }} read @returns {Reading} */
export function readingOf({ markdown, drawings = [], report }) {
  const front = frontMatterOf(markdown);
  const body = withPlainTables(withBareTokens(markdown.slice(front.length), drawings));
  /** @type {Reading} */
  const reading = { front, blocks: [], cells: [], notes: [], drawings, headersLeft: report?.headersLeft ?? 0 };
  for (const { text } of markdownBlocks(body)) {
    const note = /^\[\^(\d+)\]:[ \t]*/.exec(text);
    if (note) reading.notes[Number(note[1]) - 1] = text.slice(note[0].length).replace(CELL_MARKS, '');
    else {
      reading.blocks.push(text.replace(CELL_MARKS, ''));
      reading.cells.push(text);
    }
  }
  return reading;
}

/** The numbered labels (`fig:md2n-3`), note marks and drawing tokens of a text replaced, each by what `names` gives.
 * @param {string} text
 * @param {{ label?: (kind: string, index: string) => string | undefined, note?: (index: number) => string | undefined, drawing?: Map<string, string> }} names */
export function renamed(text, { label, note, drawing }) {
  let out = text;
  if (drawing && drawing.size > 0) out = out.replace(/\w+/g, (word) => drawing.get(word) ?? word);
  if (note) out = out.replace(/\[\^(\d+)\]/g, (whole, n) => (note(Number(n)) === undefined ? whole : `[^${note(Number(n))}]`));
  if (label) {
    out = out.replace(/([@#])([fFtT])(ig|bl):md2n-(\d+)/g, (whole, sign, first, rest, index) => {
      const name = label((first + rest).toLowerCase(), index);
      return name === undefined ? whole : `${sign}${first}${name.slice(1)}`;
    });
  }
  return out;
}

/**
 * A block as two documents converted apart spell it: drawings, labels and note numbers left out.
 * @param {string} block @param {MergeDrawing[]} drawings
 */
export function comparable(block, drawings) {
  return renamed(block, { drawing: new Map(drawings.map((d) => [d.token, 'DRAWING'])), label: (kind) => `${kind}:`, note: () => '' });
}
