/**
 * Word lists read back as the lists a person writes in Markdown: one item per line.
 *
 * Markdown tells a tight list (`- a` / `- b`) from a loose one (items separated by blank lines); Word has no
 * such thing, the space between items being the paragraph style's. Pandoc's docx reader makes an item tight
 * only when its paragraph has Pandoc's own `Compact` style, so a list made in Word (`List Paragraph`) or
 * pasted by the add-in (which gives the destination document's styles, `Normal`) came back loose, a blank
 * line between every two items (seen 2026-12-06 in Word 16.0.20625, and with Pandoc 3.1.3 on a list made
 * with Word's Bullets button).
 *
 * So, in the Pandoc AST, a bullet or numbered list whose every item is one paragraph, optionally followed by
 * a nested list, is made tight (`Para` → `Plain`), as a person would write it. A list with an item of two
 * paragraphs, a code block or a table stays loose: Markdown needs the blank lines there.
 */

/** @typedef {{ t: string, c?: any }} Node */

/** @param {Node[]} item */
function isOneParagraph(item) {
  const [first, ...rest] = item;
  if (!first || (first.t !== 'Para' && first.t !== 'Plain')) return false;
  return rest.length === 0 || (rest.length === 1 && (rest[0].t === 'BulletList' || rest[0].t === 'OrderedList'));
}

/** @param {Node[][]} items @returns {Node[][]} */
function tightened(items) {
  const walked = items.map((item) => /** @type {Node[]} */ (withTightLists(item)));
  if (!walked.every(isOneParagraph)) return walked;
  return walked.map(([first, ...rest]) => [{ t: 'Plain', c: first.c }, ...rest]);
}

/**
 * The Pandoc AST with each list of one-paragraph items made tight, nested lists included.
 * @param {unknown} node @returns {unknown}
 */
export function withTightLists(node) {
  if (Array.isArray(node)) return node.map(withTightLists);
  if (!node || typeof node !== 'object') return node;
  const el = /** @type {Node} */ (node);
  if (el.t === 'BulletList') return { t: 'BulletList', c: tightened(el.c) };
  if (el.t === 'OrderedList') return { t: 'OrderedList', c: [el.c[0], tightened(el.c[1])] };
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [key, value] of Object.entries(el)) out[key] = withTightLists(value);
  return out;
}
