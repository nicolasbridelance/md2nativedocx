/**
 * Word's revisions and comments read back as CriticMarkup, the pendant of `packages/pandoc-filter/criticmarkup.lua`
 * (TODO.md §5.2, lot B): what a reviewer did in Word comes back into the Markdown instead of being accepted or
 * dropped without a word.
 *
 * Pandoc's docx reader, with `track-changes: all`, gives each revision and comment as a span: `insertion` and
 * `deletion` around the changed text, `comment-start` (holding the comment's text) and `comment-end` around the
 * commented text, and empty `paragraph-insertion` / `paragraph-deletion` marks. In the Pandoc AST:
 * - an insertion becomes `{++ text ++}`, a deletion `{-- text --}`, a deletion and an insertion side by side
 *   (in either order) `{~~ old ~> new ~~}`;
 * - a comment whose end is in the same run of text becomes `{== commented ==}{>> comment <<}`, any other one
 *   `{>> comment <<}` where it starts (CriticMarkup cannot span paragraphs or formatting);
 * - a comment that starts inside a commented or highlighted passage (a reply in Word, two reviewers on the same words)
 *   follows that passage, `{== text ==}{>> one <<}{>> two <<}`: passages do not nest, so its own bounds are not kept.
 *   They come in the order of their ends, the one Word shows them in: it may save their starts in another;
 * - a highlight (`mark`) becomes `{== text ==}`, unless the same marks are already around it: they do not nest;
 * - the paragraph marks go: the paragraphs themselves are there.
 * Spaces at either end of a revision move outside it, since the way to Word trims them inside. The
 * delimiters are raw Markdown, so the writer neither escapes them nor reads `~~` as a strikeout. Authors and
 * dates are not written: CriticMarkup has no place for them.
 */

/** @typedef {{ t: string, c?: any }} Node */
/** @typedef {{ id: string | undefined, comment: Node[] }} Lifted A comment taken out of the passage it starts in. */

/** @param {string} text @returns {Node} */
const delimiter = (text) => ({ t: 'RawInline', c: ['gfm', text] });

/** @param {Node} el @param {string} cls */
const isSpan = (el, cls) => el?.t === 'Span' && el.c[0][1].includes(cls);
const CRITIC_CLASSES = ['insertion', 'deletion', 'comment-start', 'comment-end', 'mark', 'paragraph-insertion', 'paragraph-deletion'];
/** @param {Node} el */
const isCritic = (el) => el?.t === 'Span' && CRITIC_CLASSES.some((cls) => el.c[0][1].includes(cls));
/**
 * A comment span's id: `comment-id` since Pandoc 3.2 or so (3.14 in the browser), `id` in 3.1.3.
 * @param {Node} el @returns {string | undefined}
 */
const commentId = (el) => el.c[0][2].find((/** @type {[string, string]} */ [key]) => key === 'comment-id' || key === 'id')?.[1];
/** @param {Node} el */
const isBlank = (el) => el?.t === 'Space' || el?.t === 'SoftBreak';

/**
 * `content` between an opening and a closing delimiter, its blank ends moved outside.
 * @param {string} open @param {Node[]} content @param {string} close @returns {Node[]}
 */
function wrapped(open, content, close) {
  let start = 0;
  let end = content.length;
  while (start < end && isBlank(content[start])) start++;
  while (end > start && isBlank(content[end - 1])) end--;
  if (start === end) return content; // nothing but spaces: no construct
  return [...content.slice(0, start), delimiter(open), ...content.slice(start, end), delimiter(close), ...content.slice(end)];
}

const PASSAGE = new Set(['{== ', ' ==}']);
/**
 * Content about to be put between `{==` and `==}`, without those it holds, at any depth.
 * @template T @param {T} node @returns {T}
 */
function withoutPassages(node) {
  if (Array.isArray(node)) return /** @type {T} */ (node.filter((el) => !(el?.t === 'RawInline' && PASSAGE.has(el.c[1]))).map(withoutPassages));
  if (!node || typeof node !== 'object') return node;
  return /** @type {T} */ (Object.fromEntries(Object.entries(node).map(([key, value]) => [key, withoutPassages(value)])));
}

/**
 * A comment's end with the ends side by side with it, which Pandoc puts inside it.
 * @param {Node} el @returns {Node[]}
 */
const separateEnds = (el) => (isSpan(el, 'comment-end') ? [{ t: 'Span', c: [el.c[0], []] }, ...el.c[1].flatMap(separateEnds)] : [el]);

/**
 * One inline list with its revision, comment and highlight spans written as CriticMarkup.
 * @param {Node[]} nodes @param {{ revisions: number, comments: number }} report
 * @param {Lifted[]} [lifted] Inside a passage: where its comments go, to be written after it.
 * @returns {Node[]}
 */
function criticInlines(nodes, report, lifted) {
  const inlines = nodes.flatMap(separateEnds);
  /** @type {Node[]} */
  const out = [];
  for (let i = 0; i < inlines.length; i++) {
    const el = inlines[i];
    if (!isCritic(el)) {
      out.push(/** @type {Node} */ (withCriticMarkup(el, report, lifted)));
      continue;
    }
    /** @type {Lifted[]} The comments inside a highlight, unless a passage around it takes them. */
    const inside = [];
    const content = /** @type {Node[]} */ (withCriticMarkup(el.c[1], report, lifted ?? (isSpan(el, 'mark') ? inside : undefined)));
    // A replacement: Word writes the insertion first when the new text was typed over a selection.
    const replaced = (isSpan(el, 'deletion') && isSpan(inlines[i + 1], 'insertion')) || (isSpan(el, 'insertion') && isSpan(inlines[i + 1], 'deletion'));
    if (replaced) {
      report.revisions++;
      const other = /** @type {Node[]} */ (withCriticMarkup(inlines[i + 1].c[1], report, lifted));
      const [removed, added] = isSpan(el, 'deletion') ? [content, other] : [other, content];
      out.push(...wrapped('{~~ ', [...removed, delimiter(' ~> '), ...added], ' ~~}'));
      i++;
    } else if (isSpan(el, 'insertion')) {
      report.revisions++;
      out.push(...wrapped('{++ ', content, ' ++}'));
    } else if (isSpan(el, 'deletion')) {
      report.revisions++;
      out.push(...wrapped('{-- ', content, ' --}'));
    } else if (isSpan(el, 'comment-start')) {
      report.comments++;
      const id = commentId(el);
      const comment = wrapped('{>> ', content, ' <<}');
      if (lifted) {
        lifted.push({ id, comment });
        continue;
      }
      const end = id === undefined ? -1 : inlines.findIndex((other, j) => j > i && isSpan(other, 'comment-end') && commentId(other) === id);
      /** @type {Lifted[]} */
      const comments = [{ id, comment }];
      const commented = end > i ? criticInlines(inlines.slice(i + 1, end), report, comments) : [];
      const endOf = (/** @type {Lifted} */ one) => {
        const at = inlines.findIndex((other) => isSpan(other, 'comment-end') && commentId(other) === one.id);
        return at < 0 ? inlines.length : at;
      };
      const written = comments.sort((a, b) => endOf(a) - endOf(b)).flatMap((one) => one.comment);
      // The spaces that end the passage go after its comments, which are on it only when they touch it.
      let last = commented.length;
      while (last > 0 && isBlank(commented[last - 1])) last--;
      if (last > 0) out.push(...wrapped('{== ', withoutPassages(commented.slice(0, last)), ' ==}'), ...written, ...commented.slice(last));
      else out.push(...written);
      if (end > i) i = end;
    } else if (isSpan(el, 'mark')) {
      out.push(...wrapped('{== ', withoutPassages(content), ' ==}'), ...inside.flatMap((one) => one.comment));
    }
    // A comment's end met here belongs to a comment started elsewhere; paragraph marks carry no text.
  }
  return out;
}

/**
 * The Pandoc AST with every revision, comment and highlight span written as CriticMarkup, counted in `report`.
 * @param {unknown} node @param {{ revisions: number, comments: number }} report
 * @param {Lifted[]} [lifted] See {@link criticInlines}. @returns {unknown}
 */
export function withCriticMarkup(node, report, lifted) {
  if (Array.isArray(node)) {
    if (node.some(isCritic)) return criticInlines(node, report, lifted);
    return node.map((item) => withCriticMarkup(item, report, lifted));
  }
  if (!node || typeof node !== 'object') return node;
  const el = /** @type {Record<string, unknown>} */ (node);
  for (const key of Object.keys(el)) el[key] = withCriticMarkup(el[key], report, lifted);
  return el;
}
