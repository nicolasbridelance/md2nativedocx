/**
 * Underlined text, small capitals and superscripts read back as they are written in Pandoc's Markdown, which the
 * Markdown → Word direction reads: `[text]{.underline}`, `[text]{.smallcaps}`, `10^th^`.
 *
 * GitHub's Markdown has none of the three, and Pandoc's writer for it changes the text instead: underlined text becomes
 * italic, small capitals become capitals, and a superscript Unicode has no characters for becomes `^(th)`. A superscript
 * it has them for stays `x²`, which every viewer shows; so do subscripts (`H₂O`). Any other subscript is `x~max~`, though
 * GitHub strikes that through: its writer's `x_(max)` is no subscript to anyone, and breaks the italics around it.
 *
 * A backslash of the text is written twice. Pandoc's writer for GitHub leaves it alone before a letter, but the reader of
 * the Markdown → Word direction takes `\log`, or the end of `K:\folder`, for a TeX command and drops it.
 *
 * The marks are raw Markdown, so this comes after `sanitize`, which drops what is raw.
 */

/** @typedef {{ t: string, c?: any }} Node */

/** What Unicode has superscript and subscript characters for, as Pandoc's writer uses them. */
const HAS_CHARACTERS = /^[0-9+\-=()]*$/;

/** @param {string} text @returns {Node} */
const raw = (text) => ({ t: 'RawInline', c: ['gfm', text] });

/**
 * Whether a superscript or subscript can be written between two marks: a space or a mark in it would end it for Pandoc.
 * @param {Node[]} inlines
 */
function isMarkable(inlines) {
  if (!inlines.length || !inlines.every((c) => c.t === 'Str' || c.t === 'Code')) return false;
  if (inlines.some((c) => c.t === 'Code')) return !/[\s^~]/.test(plainText(inlines));
  const text = plainText(inlines);
  return !HAS_CHARACTERS.test(text) && !/[\s^~]/.test(text);
}

/** Whether inlines show something: a run of underlined spaces, as in a form to fill in, does not. @param {any} node @returns {boolean} */
function hasText(node) {
  if (Array.isArray(node)) return node.some(hasText);
  if (!node || typeof node !== 'object') return false;
  if (node.t === 'Str') return node.c.trim() !== '';
  if (node.t === 'Code' || node.t === 'Math' || node.t === 'RawInline' || node.t === 'Image') return true;
  return hasText(node.c);
}

/**
 * The Pandoc AST, or part of one, with those three written out.
 * @param {any} node @param {boolean} [inLink] In a link, whose underline is how Word shows it.
 * @returns {any}
 */
export function withInlineMarks(node, inLink = false) {
  if (Array.isArray(node)) {
    return node.flatMap((item) => {
      if (item?.t === 'Underline' || item?.t === 'SmallCaps') {
        const content = withInlineMarks(item.c, inLink);
        if (!hasText(item.c) || (item.t === 'Underline' && inLink)) return content;
        return [raw('['), ...content, raw(item.t === 'Underline' ? ']{.underline}' : ']{.smallcaps}')];
      }
      if ((item?.t === 'Superscript' || item?.t === 'Subscript') && isMarkable(item.c)) {
        const mark = item.t === 'Superscript' ? '^' : '~';
        return [raw(mark), ...withInlineMarks(item.c, inLink), raw(mark)];
      }
      if (item?.t === 'Str' && item.c.includes('\\')) {
        return item.c.split(/(\\)/).filter(Boolean).map((/** @type {string} */ part) => (part === '\\' ? raw('\\\\') : { t: 'Str', c: part }));
      }
      return [withInlineMarks(item, inLink)];
    });
  }
  if (!node || typeof node !== 'object') return node;
  // A paragraph that opens with a colon of its own would be read as the definition of the one before.
  if ((node.t === 'Para' || node.t === 'Plain') && node.c[0]?.t === 'Str' && node.c[0].c === ':') return { t: node.t, c: [raw('\\:'), ...withInlineMarks(node.c.slice(1), inLink)] };
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, withInlineMarks(value, inLink || node.t === 'Link')]));
}

/** The text of a part of the Pandoc AST, for a message that says where something is. @param {any} node @returns {string} */
export function plainText(node) {
  if (Array.isArray(node)) return node.map(plainText).join('');
  if (!node || typeof node !== 'object') return '';
  if (node.t === 'Str') return node.c;
  if (node.t === 'Space' || node.t === 'SoftBreak' || node.t === 'LineBreak' || node.t === 'RawInline') return ' ';
  if (node.t === 'Code' || node.t === 'Math') return node.c[1];
  return plainText(node.c);
}

/**
 * Text without the emoji selector (U+FE0F) after a character that is an emoji without it: `postprocess.mjs` adds one
 * after each lone emoji. After any other (`⚠️`, `❤️`) it changes what is shown, and people type it: it stays.
 * @param {string} text
 */
export const withoutSpareSelectors = (text) => text.replace(/(\p{Emoji_Presentation})\uFE0F/gu, '$1');
