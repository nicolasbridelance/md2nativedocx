/**
 * Live Markdown (UX_SPEC §2.4, D11) while the person types: the line of the paragraph being typed in is
 * brought up to date on its own, without converting the whole document again.
 *
 * Two steps, each on one line:
 * - {@link splicedLine}, as soon as Word says which paragraph changed and gives its new text: the change
 *   (what the paragraph's text gained or lost, as one splice) is made at the same place in its Markdown
 *   line, the line's marks (`## `, `- `, `**`, a link's target) kept around it. What is typed is escaped as
 *   Pandoc escapes it, so the line rarely moves when the next step comes;
 * - {@link exactLine}, once the paragraph alone has gone through Pandoc: Pandoc's Markdown of its content,
 *   under the line's own block marks (a list item alone would restart its numbering and lose its depth).
 *
 * A line where this cannot be done exactly is left as it is, for the reconciliation on the whole document a
 * few seconds later, which stays the reference: a line several paragraphs share (a table row, a cell made
 * one line), a line in a code block or in the front matter (YAML, quoted by rules of its own), a paragraph with a line break, a change of the block's kind (a
 * paragraph made a heading, a list item made a quote), a paragraph whose text cannot be found in its line.
 *
 * And for the reconciliation, {@link lineDelta}: only the lines that differ are replaced in the pane.
 */

import { frontMatterLength } from './live-map.mjs';

/** The block marks at the start of a line: quote marks, indentation, then a heading's or a list item's. */
const BLOCK = /^((?:[ \t]*>[ \t]?)*)([ \t]*)(#{1,6}[ \t]+|[-*+][ \t]+(?:\[[ xX]\][ \t]+)?|\d{1,9}[.)][ \t]+)?/;

/**
 * @typedef {object} BlockMarks
 * @property {string} prefix All the marks, as written.
 * @property {string} quote The quote marks alone.
 * @property {'heading' | 'bullet' | 'ordered' | 'plain'} kind
 */

/** @param {string} line @returns {BlockMarks} */
export function blockMarks(line) {
  const m = /** @type {RegExpExecArray} */ (BLOCK.exec(line));
  const mark = m[3] ?? '';
  const kind = mark.startsWith('#') ? 'heading' : /^[-*+]/.test(mark) ? 'bullet' : mark ? 'ordered' : 'plain';
  return { prefix: m[0], quote: m[1], kind };
}

/** Characters Pandoc's GitHub Markdown writer escapes in text. */
const ESCAPED = /[\\`*_[\]<>#|]/g;

/** @param {string} text */
const escaped = (text) => text.replace(ESCAPED, (c) => `\\${c}`);

/**
 * The line with the paragraph's change made in it, or null when it cannot be placed exactly.
 * @param {string} line The paragraph's Markdown line.
 * @param {string} before The paragraph's text the line was written from.
 * @param {string} after Its text now.
 * @returns {string | null}
 */
export function splicedLine(line, before, after) {
  if (before === after) return line;
  if (!after || /[\n\r\v\f]/.test(after) || line.endsWith('\\')) return null;
  // The change as one splice: what both texts start and end with stays.
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let end = 0;
  while (end < before.length - start && end < after.length - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
  const { prefix } = blockMarks(line);
  const body = line.slice(prefix.length);
  // Where each character of the old text starts and ends in the line, found in order (the marks skipped).
  // Spacing Pandoc drops (spaces at the end, several in a row) is found nowhere: it takes no room.
  /** @type {number[]} */
  const from = [];
  /** @type {number[]} */
  const to = [];
  let next = 0;
  for (const c of before) {
    const space = /\s/.test(c);
    const i = body.indexOf(c, next);
    if (i < 0 && !space) return null;
    if (i < 0 || (space && body.slice(next, i).trim())) {
      from.push(next);
      to.push(next);
    } else {
      from.push(i);
      to.push(i + 1);
      next = i + 1;
    }
  }
  // Dropped spacing just before the change comes back with it: a space at the end, once typed after, is inside.
  while (start > 0 && from[start - 1] === to[start - 1]) start--;
  const removed = before.length - start - end;
  const cutFrom = removed > 0 ? from[start] : start > 0 ? to[start - 1] : before.length > 0 ? from[0] : body.length;
  const cutTo = removed > 0 ? to[start + removed - 1] : cutFrom;
  return prefix + body.slice(0, cutFrom) + escaped(after.slice(start, after.length - end)) + body.slice(cutTo);
}

/**
 * The line as Pandoc writes the paragraph, or null when that changes the block (the reconciliation decides).
 * @param {string} line The paragraph's Markdown line now.
 * @param {string} markdown Pandoc's Markdown of the paragraph alone.
 * @returns {string | null}
 */
export function exactLine(line, markdown) {
  const written = markdown.replace(/\r\n/g, '\n').trim();
  if (!written || written.includes('\n')) return null; // emptied, front matter, a line break, a drawing…
  const now = blockMarks(line);
  const alone = blockMarks(written);
  // A definition alone is no longer one of its list.
  if (alone.kind !== now.kind || alone.quote || /^\s*: /.test(line)) return null;
  // A heading's level is the paragraph's own; a list item's marks depend on the items around it.
  return now.kind === 'heading' ? now.quote + written : now.prefix + written.slice(alone.prefix.length);
}

/**
 * The lines that are not Markdown text, where a paragraph's change cannot be spliced: those of the front matter and of
 * the fenced code blocks, delimiters included.
 * @param {string[]} lines
 * @returns {Set<number>}
 */
export function literalLines(lines) {
  const front = frontMatterLength(lines);
  const inside = new Set(lines.slice(0, front).keys());
  /** @type {string | null} */
  let fence = null;
  lines.forEach((line, i) => {
    if (i < front) return;
    const open = /^[ \t]{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence === null && open) {
      fence = open;
      inside.add(i);
    } else if (fence !== null) {
      inside.add(i);
      if (open && open[0] === fence[0] && open.length >= fence.length && line.trim() === open) fence = null;
    }
  });
  return inside;
}

/**
 * The smallest run of lines to replace for `before` to become `after`: the lines both start and end with stay.
 * @param {string[]} before
 * @param {string[]} after
 * @returns {{ start: number, removed: number, added: string[] }}
 */
export function lineDelta(before, after) {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let end = 0;
  while (end < before.length - start && end < after.length - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
  return { start, removed: before.length - start - end, added: after.slice(start, after.length - end) };
}
