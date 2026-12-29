/**
 * Inline equations of a Word document, written `$…$` in the Markdown.
 *
 * Pandoc's `gfm` writer gives `$…$` up to some version and GitHub's own `` $`…`$ `` in later ones (seen with 3.14).
 * Written here instead: the same Markdown whatever Pandoc runs, the form people type (so an equation nobody touched
 * comes back as it was), and the one every Markdown reader with mathematics knows.
 */

/** @typedef {{ t?: string, c?: any }} Node */

/**
 * The TeX between two `$`, or null when that would not be read back as the same equation.
 * @param {string} tex @param {boolean} inTable
 */
function dollarMath(tex, inTable) {
  let text = tex.replace(/\s+/g, ' ').trim();
  if (!text || text.includes('$')) return null;
  // A final `\ ` (a space in TeX) has lost its space: a lone backslash would escape the closing `$`.
  if ((/\\+$/.exec(text)?.[0].length ?? 0) % 2 === 1) text += ' {}';
  // A `|` would end the table's cell. Same signs in TeX: `|` is \vert, `\|` is \Vert.
  if (inTable) text = text.replace(/\\[\s\S]|\|/g, (m) => (m === '|' ? '\\vert ' : m === '\\|' ? '\\Vert ' : m)).trim();
  return `$${text}$`;
}

/**
 * The zero-width space Pandoc writes after an equation that ends a paragraph, so that Word keeps it in the line: no text.
 * @param {Node} item @param {Node | undefined} before
 */
const isSpacer = (item, before) => item?.t === 'Str' && item.c === '\u200b' && before?.t === 'Math';

/**
 * Each inline `Math` of a Pandoc AST as raw Markdown. After every pass that reads the AST, before Pandoc writes it.
 * @template T
 * @param {T} node @param {boolean} [inTable]
 * @returns {T}
 */
export function withDollarMath(node, inTable = false) {
  if (Array.isArray(node)) {
    return /** @type {T} */ (/** @type {unknown} */ (node.filter((item, i) => !isSpacer(item, node[i - 1])).map((item, i, items) => {
      if (item?.t !== 'Math' || item.c[0]?.t !== 'InlineMath') return withDollarMath(item, inTable);
      // `$x$2` is money to Pandoc, not an equation: its own writer decides there.
      const next = items[i + 1];
      const text = next?.t === 'Str' && /^\d/.test(next.c) ? null : dollarMath(item.c[1], inTable);
      return text === null ? item : { t: 'RawInline', c: ['gfm', text] };
    })));
  }
  if (!node || typeof node !== 'object') return node;
  const inside = inTable || /** @type {Node} */ (node).t === 'Table';
  return /** @type {T} */ (Object.fromEntries(Object.entries(node).map(([key, value]) => [key, withDollarMath(value, inside)])));
}
