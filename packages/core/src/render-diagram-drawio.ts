/**
 * `renderDiagramDrawio()` and `buildDrawioFile()`: diagrams in, a `.drawio` file out (ADR 0020).
 *
 * A function of its own, like `renderDiagramOdf()` (ADR 0013): `renderDiagram()`'s result is shaped for Word.
 * One diagram makes one draw.io page; `buildDrawioFile()` puts the pages of a document in one file, which is
 * where page ids are given and page names escaped, so neither can come out wrong whatever the caller does.
 *
 * Pure, like the rest of `core`: no filesystem, no environment, no network.
 */

import { prepareSource } from './parser/frontmatter.js';
import { detectDiagramType } from './parser/diagram-type.js';
import { flowchartParserFor } from './parser/flowchart-family.js';
import { escapeXml } from './translator/xml-escape.js';
import { collapseSubgraphs } from './layout/collapse-subgraphs.js';
import { DiagramTooLargeError, type GraphLimits } from './layout/graph-limits.js';
import { layout } from './layout/layout.js';
import { translateToDrawio } from './translator/drawio-translator.js';
import { buildDrawioNote } from './translator/drawio-cells.js';
import { DEFAULT_MAX_SOURCE_LENGTH, type RenderMetadata } from './render-diagram.js';
import type { DiagramType } from './parser/diagram-type.js';
import type { ClassDiagram } from './diagrams/class-diagram/types.js';
import { parseClassDiagram } from './diagrams/class-diagram/parser.js';
import { parsePlantUmlClass } from './diagrams/plantuml/class-parser.js';
import { translateClassDiagramToDrawio } from './diagrams/class-diagram/drawio-translator.js';
import type { StateDiagram } from './diagrams/state-diagram/types.js';
import { parseStateDiagram } from './diagrams/state-diagram/parser.js';
import { parsePlantUmlState } from './diagrams/plantuml/state-parser.js';
import { translateStateDiagramToDrawio } from './diagrams/state-diagram/drawio-translator.js';
import type { ErDiagram } from './diagrams/er-diagram/types.js';
import { parseErDiagram } from './diagrams/er-diagram/parser.js';
import { parsePlantUmlEr } from './diagrams/plantuml/er-parser.js';
import { translateErDiagramToDrawio } from './diagrams/er-diagram/drawio-translator.js';
import type { SequenceDiagram } from './diagrams/sequence/types.js';
import { parseSequence } from './diagrams/sequence/parser.js';
import { parsePlantUmlSequence } from './diagrams/plantuml/sequence-parser.js';
import { parseZenuml } from './diagrams/zenuml/parser.js';
import { translateSequenceToDrawio } from './diagrams/sequence/drawio-translator.js';

/** How {@link renderDiagramDrawio} may render a diagram. Every field is optional. */
export interface DrawioRenderOptions extends GraphLimits {
  /**
   * The page's name when the diagram has no `title:` of its own (default: the diagram type's label, such as
   * `Flowchart`). draw.io shows it on the page's tab. Any text: it is escaped by {@link buildDrawioFile}.
   */
  fallbackPageName?: string;
  /** Longest accepted source, in characters (default {@link DEFAULT_MAX_SOURCE_LENGTH}). */
  maxSourceLength?: number;
}

/** One draw.io page: what {@link buildDrawioFile} assembles. */
export interface DrawioPage {
  /** The page's name, as plain text (not escaped: {@link buildDrawioFile} does it). */
  name: string;
  /**
   * The page's drawing: one `<mxGraphModel>` element, uncompressed, every text in it already escaped. Built
   * by {@link renderDiagramDrawio}; a string from anywhere else is not checked.
   */
  graphModel: string;
}

/** One diagram rendered for a `.drawio` file. */
export interface DrawioRenderResult {
  page: DrawioPage;
  metadata: RenderMetadata;
}

/**
 * Render one Mermaid or PlantUML diagram as one draw.io page of native, editable cells: one shape per node
 * (draw.io's own built-in shapes), one edge attached to its two shapes per link, subgraphs as containers that
 * carry their contents. The layout is the one the `.docx` and `.odt` outputs use.
 *
 * Drawn: the flowchart family (Mermaid flowcharts, text with no recognised header, PlantUML activity,
 * description and outline diagrams, agent flows, use case diagrams), class diagrams (Mermaid and PlantUML,
 * as draw.io's UML classes), state diagrams (both languages, composite states as containers), ER diagrams
 * (both languages, as draw.io's tables) and sequence diagrams (both languages and ZenUML, as draw.io's UML
 * lifelines). Any other recognised type gives a page holding a visible note and a
 * warning, never an empty page.
 *
 * Every label and title is escaped twice (draw.io renders labels as HTML) and every colour validated. No
 * link, image, custom property, stencil or plugin is ever written.
 *
 * @throws {DiagramTooLargeError} when the source or the graph exceeds the limits in {@link DrawioRenderOptions}.
 */
export function renderDiagramDrawio(source: string, options: DrawioRenderOptions = {}): DrawioRenderResult {
  const maxSource = options.maxSourceLength ?? DEFAULT_MAX_SOURCE_LENGTH;
  if (source.length > maxSource) throw new DiagramTooLargeError('source', source.length, maxSource);
  const { type, label } = detectDiagramType(source);
  const warnings: string[] = [];
  const metadata = (): RenderMetadata => ({ diagramType: type, label, warnings, notes: [] });
  const fallbackName = options.fallbackPageName ?? label;

  const limits: GraphLimits = {};
  if (options.maxNodes !== undefined) limits.maxNodes = options.maxNodes;
  if (options.maxEdges !== undefined) limits.maxEdges = options.maxEdges;
  if (options.maxWork !== undefined) limits.maxWork = options.maxWork;

  const parse = flowchartParserFor(type);
  const other = OTHER_TYPES[type];
  if (parse === undefined && other === undefined) {
    const message = `${label} not converted: .drawio output does not draw this type yet.`;
    warnings.push(message);
    return { page: { name: fallbackName, graphModel: buildDrawioNote(message) }, metadata: metadata() };
  }

  const prepared = prepareSource(source, type);
  warnings.push(...prepared.warnings);
  const name = prepared.title ?? fallbackName;
  if (other !== undefined) {
    const graphModel = other(prepared.source, limits, warnings) ?? buildDrawioNote(`This ${label} has no content to render.`);
    return { page: { name, graphModel }, metadata: metadata() };
  }
  const parsed = parse!(prepared.source);
  warnings.push(...parsed.warnings);
  const flowchart = collapseSubgraphs(parsed.ast);
  const laidOut = layout(flowchart, limits);
  warnings.push(...laidOut.warnings);
  const graphModel = translateToDrawio(flowchart, laidOut, { warnings });
  return { page: { name, graphModel }, metadata: metadata() };
}

/**
 * A type outside the flowchart family drawn on a draw.io page: its prepared source in, the page's drawing out
 * (`undefined` for a diagram with nothing to draw), its warnings appended to `warnings`.
 */
type DrawioTypeRenderer = (source: string, limits: GraphLimits, warnings: string[]) => string | undefined;

/** A class diagram parser's result drawn on a page. */
function classPage(parse: (source: string) => { ast: ClassDiagram; warnings: string[] }): DrawioTypeRenderer {
  return (source, limits, warnings) => {
    const parsed = parse(source);
    warnings.push(...parsed.warnings);
    return translateClassDiagramToDrawio(parsed.ast, { ...limits, warnings });
  };
}

/** A state diagram parser's result drawn on a page. */
function statePage(parse: (source: string) => { ast: StateDiagram; warnings: string[] }): DrawioTypeRenderer {
  return (source, limits, warnings) => {
    const parsed = parse(source);
    warnings.push(...parsed.warnings);
    return translateStateDiagramToDrawio(parsed.ast, limits);
  };
}

/** An ER diagram parser's result drawn on a page. */
function erPage(parse: (source: string) => { ast: ErDiagram; warnings: string[] }): DrawioTypeRenderer {
  return (source, limits, warnings) => {
    const parsed = parse(source);
    warnings.push(...parsed.warnings);
    return translateErDiagramToDrawio(parsed.ast, limits);
  };
}

/** A sequence diagram parser's result drawn on a page. */
function sequencePage(parse: (source: string) => { ast: SequenceDiagram; warnings: string[] }): DrawioTypeRenderer {
  return (source, _limits, warnings) => {
    const parsed = parse(source);
    warnings.push(...parsed.warnings);
    return translateSequenceToDrawio(parsed.ast, warnings);
  };
}

/** The types drawn besides the flowchart family, one at a time (ADR 0020 §4). */
const OTHER_TYPES: Readonly<Partial<Record<DiagramType, DrawioTypeRenderer>>> = {
  class: classPage(parseClassDiagram),
  plantumlClass: classPage(parsePlantUmlClass),
  state: statePage(parseStateDiagram),
  plantumlState: statePage(parsePlantUmlState),
  er: erPage(parseErDiagram),
  plantumlEr: erPage(parsePlantUmlEr),
  sequence: sequencePage(parseSequence),
  plantumlSequence: sequencePage(parsePlantUmlSequence),
  zenuml: sequencePage(parseZenuml),
};

/**
 * Assemble pages into one `.drawio` file (an uncompressed `<mxfile>`, which draw.io opens and saves as is).
 * Pages keep their order; each gets the id `page-<n>`, and its name is escaped here. An empty list gives a
 * file with one empty page, which draw.io opens; callers normally refuse to write one.
 */
export function buildDrawioFile(pages: readonly DrawioPage[]): string {
  const list = pages.length > 0 ? pages : [{ name: 'Page 1', graphModel: '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel>' }];
  const diagrams = list
    .map((page, i) => `<diagram id="page-${i + 1}" name="${escapeXml(page.name)}">${page.graphModel}</diagram>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="md2nativedocx">${diagrams}</mxfile>\n`;
}

/**
 * A page holding only a note, for a diagram the caller could not render (for instance one that exceeded the
 * limits: {@link renderDiagramDrawio} throws {@link DiagramTooLargeError}, and the file still gets a page
 * saying so). `message` and `name` are plain text, escaped on the way out.
 */
export function drawioNotePage(message: string, name: string): DrawioPage {
  return { name, graphModel: buildDrawioNote(message) };
}
