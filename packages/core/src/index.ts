/**
 * `@md2nativedocx/core` — public API.
 *
 * A pure TypeScript engine: Mermaid or PlantUML text -> AST -> layout -> OOXML/DrawingML, SmartArt parts, a Word chart,
 * ODF shapes or a draw.io page. It has zero knowledge of Pandoc, VS Code, or Office.js, so it runs in Node.js and in
 * the browser.
 *
 * Everything exported here is guaranteed (`docs/interfaces.md`, section 4), and `scripts/interfaces.test.mjs` fails on
 * an export that document does not list. Adding one is an API decision (AGENTS.md, "Escalate to a human"). What the
 * project's other packages need beyond it is in `./internals.ts`, without any guarantee.
 */

// One diagram in, one Word fragment out, whatever its type: detection, parser, SmartArt / native chart / shapes choice,
// parts returned as data (ADR 0012, docs/specs/01-v2-engine-spec.md §4).
export { renderDiagram, DEFAULT_MAX_SOURCE_LENGTH } from './render-diagram.js';
export type { RenderOptions, RenderResult, RenderMetadata, TextFit, RenderedPart, SmartArtPart, ChartPart, NativeChartType } from './render-diagram.js';
export type { ChartWorkbook } from './translator/native-chart.js';
export type { CanvasOptions } from './translator/canvas.js';
export { SMARTART_STYLES } from './smartart/styles.js';
export type { SmartArtStyle } from './smartart/styles.js';

// A diagram over the limits, and the visible note that takes its place.
export { DiagramTooLargeError, DEFAULT_MAX_NODES, DEFAULT_MAX_EDGES, DEFAULT_MAX_WORK } from './layout/graph-limits.js';
export type { DiagramLimit } from './layout/graph-limits.js';
export { buildDiagramTooLargeNoteXml } from './translator/unsupported-diagram-note.js';

// One diagram in, one ODF drawing out, for a `.odt` (ADR 0013 decision 1, spec 05).
export { renderDiagramOdf, buildOdfDiagramTooLargeNote } from './render-diagram-odf.js';
export type { OdfRenderOptions, OdfRenderResult } from './render-diagram-odf.js';
export { ODF_STYLE_NAMES, ODF_GRAPHIC_DEFINITIONS } from './translator/odf-translator.js';

// Diagrams in, a `.drawio` file out (ADR 0020): one page per diagram, pages assembled into one file. A type draw.io
// output does not draw gives a page with a visible note.
export { renderDiagramDrawio, buildDrawioFile, drawioNotePage } from './render-diagram-drawio.js';
export type { DrawioRenderOptions, DrawioRenderResult, DrawioPage } from './render-diagram-drawio.js';

// The other way: a `.drawio` file in, its pages as Word or LibreOffice shapes out (ADR 0017). What is read from the
// file stays internal; the caller gives the inflating, so nothing here depends on Node or the browser.
export { renderDrawioFile } from './render-drawio-file.js';
export type { DrawioFileOptions, DrawioFileResult, DrawnDrawioPage } from './render-drawio-file.js';
export { DrawioRefusedError } from './drawio-reader/limits.js';
export type { Inflater } from './drawio-reader/index.js';

// What a diagram will become in Word (SmartArt, chart, shapes), without generating it — for editor UIs.
export { planRendering } from './rendering-plan.js';
export type { RenderingPlan, RenderingSettings } from './rendering-plan.js';
export { detectDiagramType } from './parser/diagram-type.js';
