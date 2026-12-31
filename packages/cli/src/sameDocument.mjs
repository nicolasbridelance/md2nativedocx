/**
 * Whether two Markdown texts are the same document (ADR 0023 §A): the one definition, for the round-trip test
 * (`scripts/test-roundtrip.mjs`) and for the check of a Word document, by `--check` and in the Word add-in: nothing here
 * needs Node. Two texts are the same document when Pandoc reads one tree from both,
 * by the reader and the filters the conversion uses, once {@link comparable} has set aside what makes no difference.
 */

import { markCriticMarkup } from './criticMarkup.mjs';
import { withDollarDelimiters } from './texDelimiters.mjs';

/** The filters that give their meaning to CriticMarkup, `math` blocks and captions. */
export const TREE_FILTERS = ['criticmarkup', 'equations', 'crossrefs'].map((name) => `${name}.lua`);

/** @typedef {{ meta: Record<string, any>, blocks: any[] }} Tree */

/**
 * Pandoc's tree of a Markdown text, read as `convert()` reads it.
 * @param {(options: Record<string, unknown>, stdin: string, files?: Record<string, Uint8Array | string>) => { stdout: string }} pandoc
 *   The installed one or `pandoc.wasm`.
 * @param {Record<string, string>} files The text of each of {@link TREE_FILTERS}, by name.
 * @param {string} markdown
 * @returns {Tree}
 */
export function treeOf(pandoc, files, markdown) {
  const { stdout } = pandoc({ from: 'markdown', to: 'json', columns: 1, filters: TREE_FILTERS }, markCriticMarkup(withDollarDelimiters(markdown)), files);
  const { meta, blocks } = JSON.parse(stdout);
  return { meta: comparable(meta), blocks: comparable(blocks) };
}

/** An equation without what TeX does not read: spaces, and braces around one character. @param {string} tex */
const equation = (tex) => tex.replace(/(?<!\\)\{\s*(\w)\s*\}/g, ' $1 ').replace(/(\\[A-Za-z]+)\s+(?=[A-Za-z])/g, '$1\0').replace(/\s+/g, '').replace(/\0/g, ' ');

/**
 * The tree without what makes no difference to the document, which is the whole list of what "the same document" sets
 * aside: a line break of the source inside a paragraph (a space); quotation marks typed straight or curved; whether bold,
 * italic or struck text goes on through a line break or stops before it and starts again after; an empty paragraph
 * (`&nbsp;`, which Pandoc writes to keep two lists apart); the proportions of a table's columns, read from the dashes
 * under its header; spaces and optional braces in an equation; the date given to a tracked change or comment, which is the
 * conversion's; `@startuml` and `@enduml`, optional in a PlantUML block.
 * @param {any} node @returns {any}
 */
function comparable(node) {
  if (Array.isArray(node)) {
    /** @type {any[]} */
    const out = [];
    for (const item of node.filter((n) => !isEmptyParagraph(n)).flatMap(quotesAsText).flatMap(cutAtLineBreaks).map(comparable)) {
      const last = out[out.length - 1];
      if (item?.t === 'Str' && last?.t === 'Str') out[out.length - 1] = { t: 'Str', c: last.c + item.c };
      else out.push(item);
    }
    return out;
  }
  if (node === null || typeof node !== 'object') return node;
  if (node.t === 'SoftBreak') return { t: 'Space' };
  if (node.t === 'ColWidth') return { t: 'ColWidthDefault' };
  if (node.t === 'Math') return { t: 'Math', c: [node.c[0], equation(node.c[1])] };
  if (node.t === 'CodeBlock' && node.c[0][1][0] === 'plantuml') {
    return { t: 'CodeBlock', c: [node.c[0], node.c[1].replace(/^\s*@startuml[ \t]*\n/, '').replace(/\n@enduml\s*$/, '')] };
  }
  if (node.t === 'Span' && REVISIONS.has(node.c[0][1][0])) {
    const attributes = node.c[0][2].filter((/** @type {[string, string]} */ [key]) => key !== 'date').sort();
    return { t: 'Span', c: [[node.c[0][0], node.c[0][1], attributes], comparable(node.c[1])] };
  }
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, comparable(value)]));
}

/** What CriticMarkup becomes: dated by the conversion when the text gives no date. */
const REVISIONS = new Set(['insertion', 'deletion', 'comment-start']);

/** @param {any} node */
const isEmptyParagraph = (node) => (node?.t === 'Para' || node?.t === 'Plain') && node.c.every((/** @type {any} */ i) => i.t === 'Space' || (i.t === 'Str' && /^\u00a0*$/.test(i.c)));

/** @param {any} node @returns {any[]} */
function quotesAsText(node) {
  if (node?.t !== 'Quoted') return [node];
  const [open, close] = node.c[0].t === 'DoubleQuote' ? '“”' : '‘’';
  return [{ t: 'Str', c: open }, ...node.c[1].flatMap(quotesAsText), { t: 'Str', c: close }];
}

const FORMATTING = new Set(['Strong', 'Emph', 'Strikeout']);

/** @param {any} node @returns {any[]} */
function cutAtLineBreaks(node) {
  if (!FORMATTING.has(node?.t)) return [node];
  /** @type {any[]} */
  const out = [];
  /** @type {any[]} */
  let run = [];
  const flush = () => {
    if (run.length) out.push({ t: node.t, c: run });
    run = [];
  };
  for (const inline of node.c.flatMap(cutAtLineBreaks)) {
    if (inline.t !== 'LineBreak') run.push(inline);
    else {
      flush();
      out.push(inline);
    }
  }
  flush();
  return out;
}

/**
 * Top-level blocks and metadata keys that differ, each as `before → after`; none for the same document.
 * @param {Tree} before @param {Tree} after @returns {string[]}
 */
export function differencesOf(before, after) {
  const out = [];
  for (const key of new Set([...Object.keys(before.meta), ...Object.keys(after.meta)])) {
    const [a, b] = [JSON.stringify(before.meta[key]), JSON.stringify(after.meta[key])];
    if (a !== b) out.push(`meta ${key}: ${a} → ${b}`);
  }
  const [a, b] = [before.blocks, after.blocks].map((blocks) => blocks.map((/** @type {any} */ block) => JSON.stringify(block)));
  // Common start and end set aside: what is left is where the documents part.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  const [left, right] = [a.slice(start, a.length - end), b.slice(start, b.length - end)];
  if (left.length === right.length) left.forEach((block, i) => block !== right[i] && out.push(`block ${start + i + 1}: ${block} → ${right[i]}`));
  else out.push(`blocks from ${start + 1}: ${left.join(' ')} → ${right.join(' ')}`);
  return out;
}
