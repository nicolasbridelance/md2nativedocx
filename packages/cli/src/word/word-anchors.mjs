/**
 * Bookmarks a link of the document leads to, written where they are as `[]{#name}`, which the Markdown → Word direction
 * makes a bookmark again. GitHub's Markdown has no such thing, and Pandoc's writer for it drops them without a word: the
 * link was left with nowhere to go. A link to a heading needs none, Pandoc gives it the heading's own identifier.
 *
 * Pandoc writes a bookmark's name with a `_` before it, which has to go, or the name gains one at each round trip. Word's
 * own names start with one too (`_Ref`, `_Toc` and `_Hlk` with a number) and keep it.
 */

const WORD_NAME = /^_(?:Ref|Toc|Hlk)\d/;
/** What can stand in `{#…}`; a bookmark's name in Word is made of letters, digits and `_`. */
const PLAIN_NAME = /^[\p{L}_][\p{L}\p{N}\p{M}_]*$/u;

/** @param {any} node @param {(node: any) => void} visit */
function each(node, visit) {
  if (Array.isArray(node)) for (const item of node) each(item, visit);
  else if (node && typeof node === 'object') {
    visit(node);
    each(node.c, visit);
  }
}

const isAnchor = (/** @type {any} */ node) => node?.t === 'Span' && node.c[0][0] !== '' && node.c[0][1].includes('anchor') && node.c[1].length === 0;

/**
 * Rewrites the Pandoc AST. After this project's own captions and references are read, whose bookmarks are gone by then,
 * and after `sanitize`, which drops what is raw.
 * @template T
 * @param {T} blocks @returns {T}
 */
export function withAnchors(blocks) {
  /** @type {Set<string>} */
  const linked = new Set();
  /** @type {Set<string>} */
  const names = new Set();
  each(blocks, (node) => {
    if (node.t === 'Link' && node.c[2][0].startsWith('#')) linked.add(node.c[2][0].slice(1));
    else if (isAnchor(node)) names.add(node.c[0][0]);
  });
  if (!linked.size) return blocks;
  const written = (/** @type {string} */ name) => {
    if (!name.startsWith('_') || name.includes('_md2n') || WORD_NAME.test(name)) return name;
    const short = name.slice(1);
    // Two bookmarks a `_` apart stay two.
    return short === '' || names.has(short) || linked.has(short) ? name : short;
  };
  /** @param {any} node @returns {any} */
  const walk = (node) => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== 'object') return node;
    if (isAnchor(node) && linked.has(node.c[0][0]) && PLAIN_NAME.test(node.c[0][0])) return { t: 'RawInline', c: ['gfm', `[]{#${written(node.c[0][0])}}`] };
    if (node.t === 'Link' && node.c[2][0].startsWith('#')) return { t: 'Link', c: [node.c[0], walk(node.c[1]), [`#${written(node.c[2][0].slice(1))}`, node.c[2][1]]] };
    return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, walk(value)]));
  };
  return walk(blocks);
}
