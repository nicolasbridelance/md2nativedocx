/**
 * `@md2nativedocx/pptx` — Markdown with Mermaid diagrams -> `.pptx`, one slide per diagram,
 * built by rewriting the DrawingML shapes `@md2nativedocx/core` already produces.
 */
export { exportPptx, buildPptx } from './write-pptx.js';
export type { ExportPptxResult, BuiltPptx } from './write-pptx.js';
export { exportPptxParts, coreBridgeProvider } from './export-pptx.js';
export type { ExportPptxOptions, ExportPptxPartsResult, FragmentProvider } from './export-pptx.js';
export { buildPptxParts, diagramAreaFor } from './build-pptx.js';
export type { DiagramArea, PptxPart, PptxParts, SlideInput } from './build-pptx.js';
export { convertFragment } from './fragment-converter.js';
export type { ConvertedFragment } from './fragment-converter.js';
export { fitScale, measureFragment, placeDiagrams } from './deck-diagrams.js';
export type { DeckPackage, FragmentMeasure } from './deck-diagrams.js';
export { extractMermaidBlocks, holdsOnlyDiagrams } from './markdown-blocks.js';
export type { MermaidBlock } from './markdown-blocks.js';
export { PptxConversionError } from './errors.js';
