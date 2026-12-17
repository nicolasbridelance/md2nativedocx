/**
 * The instant preview: the preview of a page's example, drawn when the site is built
 * (scripts/instant-previews.mjs) and shown by the page while the engine is still on its way (live-preview.mjs).
 * The engine's own drawing replaces it as soon as it is ready, so it only has to match the example the editor
 * holds and the options that change what it shows.
 */

/** The preview options the instant preview is drawn with (the converter's defaults), besides the language. */
export const INSTANT_OPTIONS = Object.freeze({ smartArt: true });

/**
 * Where the instant preview of a page's example is served, from the site's root.
 * @param {string} pageId A page of site-pages.mjs.
 * @param {string} lang One of the site's languages.
 */
export function instantPreviewPath(pageId, lang) {
  return `instant/${pageId}.${lang}.html`;
}

/**
 * Whether the instant preview drawn from `example` shows what the engine would draw for `markdown` with
 * `options`: the same text, and the same choice of SmartArt. The document's language is not compared: the
 * examples set none, and it only changes the words Pandoc writes itself (a caption's "Figure"), which the
 * engine's drawing corrects a few seconds later.
 * @param {string} markdown The editor's text.
 * @param {string} example The page's example in the page's language.
 * @param {{ smartArt?: unknown }} options The live preview's options.
 */
export function showsInstantPreview(markdown, example, options) {
  return markdown === example && (options.smartArt !== false) === INSTANT_OPTIONS.smartArt;
}
