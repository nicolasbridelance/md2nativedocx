/** The notes on what "Copy for Word" changes, in the page's language when they are common ones. */

/** What `@md2nativedocx/clipboard` says of any flowchart with a way back (vml-converter.ts). */
const FREE_FORM_LINKS = 'links with several bends are pasted as free-form lines';

/**
 * @param {string} warning One of `copy.warnings`.
 * @param {{ copyFreeFormLinks: string }} t The page's texts.
 * @returns {string} The note to show.
 */
export const copyNote = (warning, t) => (warning.includes(FREE_FORM_LINKS) ? t.copyFreeFormLinks : warning);
