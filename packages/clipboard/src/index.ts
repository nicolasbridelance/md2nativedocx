/**
 * `@md2nativedocx/clipboard` — "Copy for Word": diagrams from `@md2nativedocx/core` as HTML with VML,
 * which Word pastes as native shapes in a drawing canvas, connectors attached to their boxes.
 */
export { diagramToClipboard, clipboardHtml } from './clipboard-html.js';
export type { ClipboardContent, DiagramClipboardOptions } from './clipboard-html.js';
export { fragmentToVml, fragmentText } from './vml-converter.js';
export type { VmlDiagram } from './vml-converter.js';
export { fragmentToSvg } from './svg-converter.js';
export type { SvgDiagram } from './svg-converter.js';
export { ClipboardConversionError } from './errors.js';
