/**
 * The live preview's engine for the extension (bundled into dist/preview/engine.cjs by
 * scripts/bundle-preview.mjs): the site's, unchanged. previewPanel.ts gives it the Pandoc program as its
 * runner (previewPandoc.ts) where the site gives it `pandoc.wasm`.
 */
export { createPreviewer } from '../../web/src/preview-engine.mjs';
export { needsWholeDocument } from '../../web/src/preview-sections.mjs';
