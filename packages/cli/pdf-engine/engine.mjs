/**
 * What the PDF output (`src/pdf.mjs`, ADR 0022 §B) takes from the site: the live preview's engine and its style
 * sheet, unchanged. Both live in packages of this monorepo that are not on npm, so `scripts/build-pdf-engine.mjs`
 * bundles them into `dist/pdf-engine.mjs`, which the published package carries.
 */
export { createPreviewer } from '../../web/src/preview-engine.mjs';
export { default as previewCss } from '../../web/src/preview.css';
