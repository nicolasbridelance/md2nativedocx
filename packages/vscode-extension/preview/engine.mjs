/**
 * The live preview's engine for the extension (bundled into dist/preview/engine.cjs by
 * scripts/bundle-preview.mjs): the site's, unchanged. previewPanel.ts gives it the Pandoc program as its
 * runner (previewPandoc.ts) where the site gives it `pandoc.wasm`.
 */
export { createPreviewer } from '../../web/src/preview-engine.mjs';
export { needsWholeDocument } from '../../web/src/preview-sections.mjs';
// "Paste from Office as Markdown" (wordPaste.ts): the site's reading of the clipboard.
export { isOfficeHtml, isStructuredHtml, markdownFromOfficeHtml, placedMarkdown } from '../../cli/src/word/word-clipboard.mjs';
export { WAY_BACK_NOTES, wayBackNotes } from '../../web/src/way-back-notes.mjs';
