/**
 * `renderDiagram()`: one Mermaid diagram in, one Word fragment out, whatever its type (ADR 0012 rule 1,
 * `docs/specs/01-v2-engine-spec.md` §4).
 *
 * This is the dispatch that used to live in `packages/pandoc-filter/bin/md2nativedocx-core.mjs`, moved
 * here unchanged in behavior: detect the type, run its parser, try SmartArt or a native Word chart when
 * the caller allows it, fall back to the shape-built translator. It centralizes orchestration only; the
 * type-specific intelligence stays in each `diagrams/<type>/` module and in `smartart/`.
 *
 * Pure, like the rest of `core`: no filesystem, no environment variables, no stderr. What the bridge
 * used to write to disk (SmartArt and chart parts) is returned as data in {@link RenderResult.parts};
 * what it used to print to stderr is returned in {@link RenderMetadata.warnings}. Wiring the parts into
 * a `.docx` package stays the caller's job (`packages/cli/src/postprocess.mjs`, `chartParts.mjs`).
 */

import { detectDiagramType, type DiagramType } from './parser/diagram-type.js';
import { parseMermaid } from './parser/index.js';
import { CIRCLE_SHAPES, layout } from './layout/layout.js';
import { nodeTextFit, translateToOoxml } from './translator/ooxml-translator.js';
import { DEFAULT_MAX_DRAWING_CX, DEFAULT_MAX_DRAWING_CY, type CanvasOptions } from './translator/canvas.js';
import { DiagramTooLargeError } from './layout/graph-limits.js';
import { escapeXml } from './translator/xml-escape.js';
import type { ChartWorkbook, NativeChart, NativeChartOptions } from './translator/native-chart.js';
import { isFigureShape } from './translator/labelled-figure.js';
import { MAX_TREE_DEPTH, classifyTopology, flowchartTreeDepth, type SmartArtIneligible } from './smartart/classify.js';
import { generateSmartArt, type SmartArtGenerated, type SmartArtGeneratedLayout } from './smartart/dispatch.js';
import { DRAWING_FRAME, DRAWING_REL_TOKEN } from './smartart/drawing.js';
import { buildSmartArtDrawingXml, smartArtFallbackMessage } from './smartart/embed.js';
import type { SmartArtGenerateOptions } from './smartart/generate-options.js';
import { DEFAULT_SMARTART_STYLE, SMARTART_STYLES, type SmartArtStyle } from './smartart/styles.js';
import { generateMindmapSmartArt, generateTreeViewSmartArt, mindmapToFlowchart, treeViewToFlowchart } from './smartart/from-tree.js';
import {
  generateJourneySmartArt,
  generateTimelineSmartArt,
  journeyFitsSmartArt,
  timelineFitsSmartArt,
} from './smartart/from-timeline.js';
import { generateKanbanSmartArt, kanbanFitsSmartArt } from './smartart/kanban.js';
import {
  classDiagramSmartArtLayout,
  classDiagramToFlowchart,
  generateClassDiagramSmartArt,
  generateGitGraphSmartArt,
  generateStateDiagramSmartArt,
  gitGraphSmartArtLayout,
  stateDiagramSmartArtLayout,
} from './smartart/from-graph.js';
import { parseQuadrantChart } from './diagrams/quadrant/parser.js';
import { translateQuadrantToOoxml } from './diagrams/quadrant/translator.js';
import { parseVennChart } from './diagrams/venn/parser.js';
import { translateVennToOoxml } from './diagrams/venn/translator.js';
import { parseMindmap } from './diagrams/mindmap/parser.js';
import { translateMindmapToOoxml } from './diagrams/mindmap/translator.js';
import { parseClassDiagram } from './diagrams/class-diagram/parser.js';
import { translateClassDiagramToOoxml } from './diagrams/class-diagram/translator.js';
import { parseStateDiagram } from './diagrams/state-diagram/parser.js';
import { translateStateDiagramToOoxml } from './diagrams/state-diagram/translator.js';
import { parseErDiagram } from './diagrams/er-diagram/parser.js';
import { translateErDiagramToOoxml } from './diagrams/er-diagram/translator.js';
import { parseRequirementDiagram } from './diagrams/requirement-diagram/parser.js';
import { translateRequirementDiagramToOoxml } from './diagrams/requirement-diagram/translator.js';
import { parseArchitectureDiagram } from './diagrams/architecture-diagram/parser.js';
import { translateArchitectureDiagramToOoxml } from './diagrams/architecture-diagram/translator.js';
import { parseGanttChart } from './diagrams/gantt/parser.js';
import { translateGanttToOoxml } from './diagrams/gantt/translator.js';
import { parsePlantUmlGantt } from './diagrams/plantuml/gantt-parser.js';
import { parsePlantUmlEbnf } from './diagrams/plantuml/ebnf-parser.js';
import { parsePlantUmlJson } from './diagrams/plantuml/json-parser.js';
import { jsonDiagramTextFit, translateJsonToOoxml } from './diagrams/json-data/translator.js';
import { parseC4Diagram } from './diagrams/c4/parser.js';
import { translateC4DiagramToOoxml } from './diagrams/c4/translator.js';
import { parseGitGraphDiagram } from './diagrams/git-graph/parser.js';
import { translateGitGraphToOoxml } from './diagrams/git-graph/translator.js';
import { parseCynefinDiagram } from './diagrams/cynefin/parser.js';
import { translateCynefinToOoxml } from './diagrams/cynefin/translator.js';
import { parsePieChart } from './diagrams/pie/parser.js';
import { translatePieToOoxml } from './diagrams/pie/translator.js';
import { translatePieToChart } from './diagrams/pie/chart.js';
import { parseTimeline } from './diagrams/timeline/parser.js';
import { translateTimelineToOoxml } from './diagrams/timeline/translator.js';
import { parseKanban } from './diagrams/kanban/parser.js';
import { translateKanbanToOoxml } from './diagrams/kanban/translator.js';
import { parsePacketDiagram } from './diagrams/packet/parser.js';
import { translatePacketToOoxml } from './diagrams/packet/translator.js';
import { parseTreemap } from './diagrams/treemap/parser.js';
import { translateTreemapToOoxml } from './diagrams/treemap/translator.js';
import { parseJourney } from './diagrams/journey/parser.js';
import { translateJourneyToOoxml } from './diagrams/journey/translator.js';
import { parseTreeView } from './diagrams/tree-view/parser.js';
import { translateTreeViewToOoxml } from './diagrams/tree-view/translator.js';
import { parseRadar } from './diagrams/radar/parser.js';
import { translateRadarToOoxml } from './diagrams/radar/translator.js';
import { translateRadarToChart } from './diagrams/radar/chart.js';
import { parseIshikawa } from './diagrams/ishikawa/parser.js';
import { translateIshikawaToOoxml } from './diagrams/ishikawa/translator.js';
import { parseXyChart } from './diagrams/xychart/parser.js';
import { translateXyChartToOoxml } from './diagrams/xychart/translator.js';
import { translateXyChartToChart } from './diagrams/xychart/chart.js';
import { parseBlock } from './diagrams/block/parser.js';
import { translateBlockToOoxml } from './diagrams/block/translator.js';
import { parseSankey } from './diagrams/sankey/parser.js';
import { translateSankeyToOoxml } from './diagrams/sankey/translator.js';
import { parseWardley } from './diagrams/wardley/parser.js';
import { translateWardleyToOoxml } from './diagrams/wardley/translator.js';
import { parseEventModeling } from './diagrams/event-modeling/parser.js';
import { translateEventModelingToOoxml } from './diagrams/event-modeling/translator.js';
import { parseRailroad } from './diagrams/railroad/parser.js';
import { railroadBoxTextFit, translateRailroadToOoxml } from './diagrams/railroad/translator.js';
import type { RailroadDiagram } from './diagrams/railroad/types.js';
import { parseSequence } from './diagrams/sequence/parser.js';
import { parsePlantUmlSequence } from './diagrams/plantuml/sequence-parser.js';
import { parsePlantUmlClass } from './diagrams/plantuml/class-parser.js';
import { parsePlantUmlEr } from './diagrams/plantuml/er-parser.js';
import { parsePlantUmlOutline } from './diagrams/plantuml/outline-parser.js';
import { parsePlantUmlState } from './diagrams/plantuml/state-parser.js';
import { parsePlantUmlActivityEitherSyntax } from './diagrams/plantuml/activity-legacy-parser.js';
import { parsePlantUmlDescription } from './diagrams/plantuml/description-parser.js';
import type { ClassDiagram } from './diagrams/class-diagram/types.js';
import type { StateDiagram } from './diagrams/state-diagram/types.js';
import { buildUnsupportedDiagramTypeNoteXml } from './translator/unsupported-diagram-note.js';
import { parseAgentflow } from './diagrams/agentflow/parser.js';
import { parseUseCase } from './diagrams/usecase/parser.js';
import { prepareSource } from './parser/frontmatter.js';
import { diagramAltText, withAltText } from './translator/alt-text.js';
import { collapseSubgraphs } from './layout/collapse-subgraphs.js';
import { translateSequenceToOoxml } from './diagrams/sequence/translator.js';
import { parseZenuml } from './diagrams/zenuml/parser.js';
import type { Flowchart } from './types.js';

/** Diagram types that can become a native Word chart (ADR 0011). */
export type NativeChartType = 'pie' | 'xychart' | 'radar';

/** How {@link renderDiagram} may render a diagram. Every field is optional. */
export interface RenderOptions extends CanvasOptions {
  /**
   * Try SmartArt for the diagrams that can be one (flowchart chain/tree/cycle, mindmap, treeView,
   * timeline, journey, kanban, and the simple cases of gitGraph, state and class diagrams). Off by
   * default: a SmartArt result comes with {@link SmartArtPart}s the caller must add to the package.
   * A SmartArt larger than `maxDrawingCx` x `maxDrawingCy` is shrunk to fit, frame and pre-rendered
   * drawing alike, as shapes are.
   */
  smartArt?: boolean;
  /** SmartArt look (default `subtle`: one accent, white outline). An unknown value falls back to the default. */
  smartArtStyle?: SmartArtStyle;
  /**
   * Include the pre-rendered `dsp:drawing` part, so Word and LibreOffice show the same geometry
   * (default `true`). `false` lets Word lay the SmartArt out itself.
   */
  smartArtDrawing?: boolean;
  /**
   * Render `pie` / `xychart` / `radar` as native Word charts: `true` for all three, or the list of types
   * to chart. Off by default: a chart result comes with a {@link ChartPart} the caller must add.
   */
  nativeCharts?: boolean | readonly NativeChartType[];
  /**
   * Id generator for the parts of a SmartArt or chart result, embedded in the placeholders of the
   * fragment. Default: `crypto.randomUUID()`. Ids must be unique across one document and match
   * `[A-Za-z0-9_-]{1,64}`; pass a counter for reproducible output.
   */
  newPartId?: () => string;
  /**
   * Longest accepted Mermaid source, in characters (default {@link DEFAULT_MAX_SOURCE_LENGTH}). Longer
   * input throws {@link DiagramTooLargeError} before anything is parsed. The graph caps `maxNodes` and
   * `maxEdges` and `maxWork` (inherited, defaults 500, 800 and 1 500 000 estimated work units) apply to every type laid out with Dagre.
   */
  maxSourceLength?: number;
}

/** Default for {@link RenderOptions.maxSourceLength}. */
export const DEFAULT_MAX_SOURCE_LENGTH = 1_000_000;

/**
 * The parts of one SmartArt graphic, as XML strings. The fragment references them through placeholder
 * relationship ids `SMARTART_PLACEHOLDER:<id>:dm` (data), `:lo` (layout), `:qs` (quick style) and `:cs`
 * (colors); `dataXml` references the drawing through `SMARTART_PLACEHOLDER:<id>:dr`. The caller adds
 * the parts under `word/diagrams/` and replaces each placeholder with a real relationship id.
 */
export interface SmartArtPart {
  kind: 'smartart';
  /** The id embedded in this part's placeholders. */
  id: string;
  dataXml: string;
  layoutXml: string;
  colorsXml: string;
  styleXml: string;
  /** Pre-rendered `dsp:drawing` part; absent when {@link RenderOptions.smartArtDrawing} is `false`. */
  drawingXml?: string;
}

/**
 * One native Word chart. The fragment references it through the relationship id
 * `CHART_PLACEHOLDER:<id>`; the caller adds `chartXml` under `word/charts/`, builds the embedded
 * workbook from `workbook` when `hasWorkbook` is true, and replaces the placeholder.
 */
export interface ChartPart {
  kind: 'chart';
  /** The id embedded in this part's placeholder. */
  id: string;
  /** Complete `c:chartSpace` part. */
  chartXml: string;
  /** The data the chart displays, for the embedded workbook. */
  workbook: ChartWorkbook;
  /** Whether `chartXml` references an embedded workbook (relationship id `rId1`). */
  hasWorkbook: boolean;
}

/** A package part produced alongside a fragment. */
export type RenderedPart = SmartArtPart | ChartPart;

/** What is known about a rendering besides its XML. */
export interface RenderMetadata {
  /** Detected Mermaid type (`unknown` is rendered as a flowchart). */
  diagramType: DiagramType;
  /** Mermaid's own name for the type. */
  label: string;
  /**
   * Non-fatal problems, in the order they occurred: syntax the parser ignored, a layout retried, a
   * SmartArt or chart rendering that failed and fell back to shapes. Plain text, no prefix.
   */
  warnings: string[];
  /**
   * Rendering choices worth knowing that ask for no change to the source, in the order they were made:
   * today, why a flowchart could not be a SmartArt and was drawn as shapes. Kept apart from
   * {@link warnings} so that a caller counting or fixing warnings does not touch a correct diagram.
   * Plain text, no prefix.
   */
  notes: string[];
  /**
   * How readable the node text stays once the diagram is scaled to the drawing area. Set for flowcharts
   * (and the types drawn as one) rendered as shapes, for railroad diagrams (the text of their boxes) and PlantUML
   * JSON diagrams (the text of their tables);
   * absent for every other result, which is not measured. A caller with a larger page to offer can render again with a larger drawing area and
   * compare.
   */
  textFit?: TextFit;
}

/** See {@link RenderMetadata.textFit}. */
export interface TextFit {
  /** Node text size in points, after scaling. */
  nodeTextPt: number;
  /** `false` when it is too small to read comfortably (below 7 pt); a warning then says so. */
  readable: boolean;
}

/** One rendered diagram. */
export interface RenderResult {
  /** `shapes`: editable Word shapes · `smartart`: a SmartArt graphic · `chart`: a native Word chart. */
  kind: 'shapes' | 'smartart' | 'chart';
  /**
   * WordprocessingML to insert in `word/document.xml`: one or more `<w:p>` paragraphs (a title
   * paragraph may precede the drawing: a SmartArt's own title, or a frontmatter `title:` on a type with
   * no `title` statement; a note may follow a flowchart that SmartArt could not take).
   * Drawing ids (`wp:docPr/@id`, `cNvPr/@id`) restart at 1 in every fragment: renumber them across the
   * document.
   */
  fragment: string;
  /** Parts the fragment references through placeholders; empty when `kind` is `shapes`. */
  parts: RenderedPart[];
  metadata: RenderMetadata;
}

/** What one type renderer gives back; `renderDiagram` adds the metadata. */
interface Rendered {
  kind: RenderResult['kind'];
  fragment: string;
  parts: RenderedPart[];
}

/** Shared state and fallbacks handed to every type renderer. */
interface RenderContext {
  options: RenderOptions;
  canvas: CanvasOptions;
  warnings: string[];
  notes: string[];
  /** Set by a renderer that measures its text; copied into the metadata. */
  textFit?: TextFit;
  /** Run a SmartArt generator; `null` when SmartArt is off, not applicable, or failed (warning added). */
  smartArt(generate: (options: SmartArtGenerateOptions) => GeneratedSmartArt | null): Rendered | null;
  /** Build a native chart; `null` when charts are off for `type` or the chart failed (warning added). */
  chart(type: NativeChartType, translate: (id: string, options: NativeChartOptions) => NativeChart): Rendered | null;
}

type TypeRenderer = (source: string, ctx: RenderContext) => Rendered;

/** A SmartArt graphic a diagram can become: its family, and for a tree its number of levels. */
export interface SmartArtShape {
  layout: SmartArtGeneratedLayout;
  depth?: number;
}

/**
 * What a diagram can become, whatever the settings: decided by parsing and classification only, no
 * layout and no XML. `planRendering` applies the settings to it. Internal to `core`.
 */
export type Capability =
  | { kind: 'shapes'; smartArtRejected?: SmartArtIneligible }
  | { kind: 'smartart'; smartArt: SmartArtShape }
  | { kind: 'chart'; chart: NativeChartType };

/**
 * Both sides of one type: `render` produces it, `plan` predicts it cheaply for an editor (CodeLens,
 * hover). They are built by the same helpers below so that the prediction cannot drift from the export.
 */
interface TypeHandler {
  render: TypeRenderer;
  plan: (source: string) => Capability;
}

const SHAPES: Capability = { kind: 'shapes' };

/** What every SmartArt generator returns (the dispatching one also says which layout it chose). */
type GeneratedSmartArt = Omit<SmartArtGenerated, 'layout'>;

const shapes = (fragment: string): Rendered => ({ kind: 'shapes', fragment, parts: [] });

/** Parse with `parse`, collect its warnings, return the AST. */
function parsed<T>(ctx: RenderContext, result: { ast: T; warnings: string[] }): T {
  ctx.warnings.push(...result.warnings);
  return result.ast;
}

/** A type with only a shape translator. The plan still parses, so a source that throws shows as invalid. */
function shapesOnly<T>(
  parse: (source: string) => { ast: T; warnings: string[] },
  translate: (ast: T, options: CanvasOptions) => string,
): TypeHandler {
  return {
    render: (source, ctx) => shapes(translate(parsed(ctx, parse(source)), ctx.canvas)),
    plan: (source) => (parse(source), SHAPES),
  };
}

/**
 * A type that becomes SmartArt when it can, shapes otherwise. `fits` is the cheap test the plan uses:
 * the SmartArt `generate` would produce, or `undefined` when it would decline. `titleOf`, for a SmartArt
 * with no place for the diagram title, puts that title in a paragraph above it; with `titleAboveShapes`,
 * also above the shapes, aligned with the drawing like a frontmatter title (for a type whose shape-built
 * translator does not draw its title either).
 */
function smartArtOrShapes<T>(
  parse: (source: string) => { ast: T; warnings: string[] },
  fits: (ast: T) => SmartArtShape | undefined,
  generate: (ast: T, options: SmartArtGenerateOptions) => GeneratedSmartArt | null,
  translate: (ast: T, options: CanvasOptions) => string,
  titleOf?: (ast: T) => string | undefined,
  titleAboveShapes = false,
): TypeHandler {
  return {
    render: (source, ctx) => {
      const ast = parsed(ctx, parse(source));
      const smartArt = ctx.smartArt((options) => generate(ast, options));
      if (!smartArt) {
        const fragment = translate(ast, ctx.canvas);
        return shapes(titleOf && titleAboveShapes ? titleParagraphXml(titleOf(ast), 'left') + fragment : fragment);
      }
      return titleOf ? { ...smartArt, fragment: titleParagraphXml(titleOf(ast)) + smartArt.fragment } : smartArt;
    },
    plan: (source) => {
      const smartArt = fits(parse(source).ast);
      return smartArt ? { kind: 'smartart', smartArt } : SHAPES;
    },
  };
}

/** Whether a state diagram has description lines (PlantUML `State : text`), which only the shapes show. */
function hasStateDescriptions(ast: StateDiagram): boolean {
  return ast.states.some((s) => (s.description?.length ?? 0) > 0);
}

/** A class diagram (Mermaid or PlantUML): an inheritance-only tree becomes a SmartArt hierarchy, members in each box. */
function classRenderer(parse: (source: string) => { ast: ClassDiagram; warnings: string[] }): TypeHandler {
  return smartArtOrShapes(
    parse,
    (ast) => {
      const tree = classDiagramToFlowchart(ast);
      return tree && classDiagramSmartArtLayout(ast) ? { layout: 'tree', depth: flowchartTreeDepth(tree) } : undefined;
    },
    generateClassDiagramSmartArt,
    translateClassDiagramToOoxml,
  );
}

/** A type that becomes a native chart when charts are on for it, shapes otherwise. */
function chartOrShapes<T>(
  type: NativeChartType,
  parse: (source: string) => { ast: T; warnings: string[] },
  toChart: (ast: T, id: string, options: NativeChartOptions) => NativeChart,
  translate: (ast: T, options: CanvasOptions) => string,
): TypeHandler {
  return {
    render: (source, ctx) => {
      const ast = parsed(ctx, parse(source));
      return ctx.chart(type, (id, options) => toChart(ast, id, options)) ?? shapes(translate(ast, ctx.canvas));
    },
    // Not translated: a chart the translator then refuses (a horizontal xychart with a line series)
    // is still announced as a chart.
    plan: (source) => (parse(source), { kind: 'chart', chart: type }),
  };
}

/** SmartArt hierarchy of a tree-shaped diagram (`mindmap`, `treeView`), or `undefined` if it cannot be one. */
function treeShape(flowchart: Flowchart | null): SmartArtShape | undefined {
  if (!flowchart || flowchart.nodes.length < 2) return undefined;
  const depth = flowchartTreeDepth(flowchart);
  return depth >= 2 && depth <= MAX_TREE_DEPTH ? { layout: 'tree', depth } : undefined;
}

/** `layout`, as a shape, when the type's classifier returned one. */
const shapeOf = (layout: SmartArtGeneratedLayout | null): SmartArtShape | undefined => (layout ? { layout } : undefined);

/**
 * The diagram title as a bold paragraph above the drawing: for a SmartArt that has no place for it
 * (timeline, journey, gitGraph), and for a frontmatter `title:` on a type with no `title` statement
 * (flowchart, class, state, ER…), which Mermaid draws above the diagram. Kept with the next paragraph,
 * so a page break never separates it from its diagram. Empty when there is no title. Escaped: the title
 * is untrusted text.
 *
 * `center` suits a SmartArt, whose frame spans the text width. A shape drawing sits at the left margin
 * and is often narrower than the page: a title centred on the page would float away from it (seen in
 * Word and LibreOffice, 2026-11-20), so a frontmatter title is aligned with the drawing's left edge.
 */
function titleParagraphXml(title: string | undefined, align: 'center' | 'left' = 'center'): string {
  return title
    ? `<w:p><w:pPr><w:keepNext/><w:jc w:val="${align}"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t xml:space="preserve">${escapeXml(title)}</w:t></w:r></w:p>`
    : '';
}

/** Node text below this size (points) after the diagram is scaled to the page triggers a warning. */
const MIN_READABLE_FONT_PT = 7;

/**
 * The same for the text on a flowchart's links, which starts at 8 pt: at 7 pt nearly every diagram scaled at all
 * would warn. Below 6 pt "Yes" and "No" are hard to read while the boxes still are (Codex's first document,
 * 2026-12-27: 5.5 pt, no warning).
 */
const MIN_READABLE_LINK_FONT_PT = 6;

/**
 * A stick figure or an interface is drawn by this project's own geometry, which a SmartArt box cannot take
 * (it would be a rectangle): a flowchart with one stays in shapes, whatever its topology.
 */
const hasFigure = (ast: Flowchart): boolean => ast.nodes.some((node) => isFigureShape(node.shape));

/**
 * A start or end point (a round shape with no text) is a small disc in shapes, but a SmartArt gives every
 * node a full box: it became a large black ellipse across the page (seen in Word 16, 2026-12-16).
 */
const hasPoint = (ast: Flowchart): boolean => ast.nodes.some((node) => CIRCLE_SHAPES.has(node.shape) && node.label.trim() === '');

/** A parser into the flowchart AST; `shapesReason` says why this diagram must not become a SmartArt. */
type FlowchartParser = (source: string) => { ast: Flowchart; warnings: string[]; shapesReason?: string };

/** Why a flowchart must stay in shapes whatever its topology, if it must. */
const shapesOnlyReason = (ast: Flowchart, fromParser: string | undefined): string | undefined =>
  fromParser ??
  (hasFigure(ast) ? 'a SmartArt cannot draw a stick figure or an interface' : hasPoint(ast) ? 'a SmartArt cannot draw a start or end point' : undefined);

/**
 * Railroad diagrams (Mermaid's and PlantUML's EBNF): every rule in one picture, so a long grammar is scaled
 * down with its text; below {@link MIN_READABLE_FONT_PT} a warning says so (TODO: one drawing per page).
 */
function railroadHandler(parse: (source: string) => { ast: RailroadDiagram; warnings: string[] }): TypeHandler {
  return {
    render: (source, ctx) => {
      const ast = parsed(ctx, parse(source));
      const { fontPt, tooTall } = railroadBoxTextFit(ast, ctx.canvas);
      ctx.textFit = { nodeTextPt: fontPt, readable: fontPt >= MIN_READABLE_FONT_PT };
      if (!ctx.textFit.readable) {
        ctx.warnings.push(
          `diagram scaled down to fit the page: box text is ${fontPt} pt (below ${MIN_READABLE_FONT_PT} pt, hard to read). ` +
            (tooTall
              ? `Split the grammar into several diagrams (${ast.rules.length} rules in this one).`
              : 'Split its widest rule into smaller rules.'),
        );
      }
      return shapes(translateRailroadToOoxml(ast, ctx.canvas));
    },
    plan: (source) => (parse(source), SHAPES),
  };
}

/** Flowchart (and text with no recognized header): SmartArt when its topology allows, else Dagre + shapes. */
const renderFlowchartWith = (parse: FlowchartParser): TypeRenderer => (source, ctx) => {
  const input = parse(source);
  const ast = collapseSubgraphs(parsed(ctx, input));
  const onlyShapes = shapesOnlyReason(ast, input.shapesReason);
  const smartArt = onlyShapes !== undefined ? undefined : ctx.smartArt((options) => generateSmartArt(ast, options));
  if (smartArt) return smartArt;
  const result = layout(ast, ctx.canvas);
  ctx.warnings.push(...result.warnings);
  const fragment = translateToOoxml(ast, result, ctx.canvas);
  const { fontPt, linkFontPt, tooTall } = nodeTextFit(result, ctx.canvas);
  ctx.textFit = { nodeTextPt: fontPt, readable: fontPt >= MIN_READABLE_FONT_PT };
  const smallText = !ctx.textFit.readable
    ? `node text is ${fontPt} pt (below ${MIN_READABLE_FONT_PT} pt, hard to read)`
    : linkFontPt < MIN_READABLE_LINK_FONT_PT && ast.edges.some((edge) => edge.labelRuns)
      ? `the text on its links is ${linkFontPt} pt (below ${MIN_READABLE_LINK_FONT_PT} pt, hard to read)`
      : undefined;
  if (smallText !== undefined) {
    // The advice follows the axis that overflows: a vertical direction only helps a diagram too wide.
    ctx.warnings.push(
      `diagram scaled down to fit the page: ${smallText}. ` +
        (tooTall
          ? 'Try a horizontal direction (LR), split the diagram, or use fewer levels.'
          : 'Try a vertical direction (TB), split the diagram, or use fewer nodes per level.'),
    );
  }
  // Say why only when SmartArt was attempted and rejected for a structural reason (spec §10.3); never
  // when SmartArt is off, and never for a generation error (a warning). Since 2026-11-17 the reason is
  // reported to the author, no longer a paragraph in the document, which reached every reader in
  // English. Since 2026-11-26 it is a note, not a warning: a loop or a merge is a correct flowchart,
  // and an agent told to fix the diagram each warning names would change it for nothing.
  if (ctx.options.smartArt) {
    const classification = classifyTopology(ast);
    if (onlyShapes !== undefined) ctx.notes.push(`Drawn as shapes: ${onlyShapes}.`);
    else if (!classification.eligible) ctx.notes.push(smartArtFallbackMessage(classification));
  }
  return shapes(fragment);
};

const planFlowchartWith = (parse: FlowchartParser) => (source: string): Capability => {
  const result = parse(source);
  const ast = collapseSubgraphs(result.ast);
  if (shapesOnlyReason(ast, result.shapesReason) !== undefined) return SHAPES;
  const classification = classifyTopology(ast);
  if (!classification.eligible) return { kind: 'shapes', smartArtRejected: classification };
  const { layout: family } = classification;
  return { kind: 'smartart', smartArt: family === 'tree' ? { layout: family, depth: flowchartTreeDepth(ast) } : { layout: family } };
};

const flowchartHandler = (parse: FlowchartParser): TypeHandler => ({
  render: renderFlowchartWith(parse),
  plan: planFlowchartWith(parse),
});
const flowchart: TypeHandler = flowchartHandler(parseMermaid);

/**
 * One handler per detected type, the single place where a type's rendering is decided, for the export
 * and for the editor's prediction alike. A `Record` so that a new `DiagramType` cannot be forgotten here.
 */
const RENDERERS: Record<DiagramType, TypeHandler> = {
  flowchart,
  unknown: flowchart,
  quadrant: shapesOnly(parseQuadrantChart, translateQuadrantToOoxml),
  venn: shapesOnly(parseVennChart, translateVennToOoxml),
  // A mindmap becomes a left-to-right SmartArt hierarchy; the radial shape-built one otherwise.
  mindmap: smartArtOrShapes(parseMindmap, (ast) => treeShape(mindmapToFlowchart(ast)), generateMindmapSmartArt, translateMindmapToOoxml),
  // An inheritance-only class tree becomes a SmartArt hierarchy (members in each box).
  class: classRenderer(parseClassDiagram),
  // Same AST, SmartArt rule and drawing as classDiagram; only the parser differs.
  plantumlClass: classRenderer(parsePlantUmlClass),
  // An activity diagram becomes a flowchart: same layout, shapes and SmartArt rule.
  plantumlActivity: flowchartHandler(parsePlantUmlActivityEitherSyntax),
  // Mind maps and work breakdown structures: trees, drawn as flowcharts (a one-sided single tree is SmartArt).
  plantumlOutline: flowchartHandler(parsePlantUmlOutline),
  // Use case, component and deployment diagrams: one grammar, drawn as a flowchart.
  plantumlDescription: flowchartHandler(parsePlantUmlDescription),
  // Agent flows and use case diagrams are flowcharts under another name: same layout, shapes and SmartArt rule.
  agentflow: flowchartHandler(parseAgentflow),
  usecase: flowchartHandler(parseUseCase),
  // A state machine shaped as a chain or a loop becomes a SmartArt process or cycle.
  state: smartArtOrShapes(parseStateDiagram, (ast) => shapeOf(stateDiagramSmartArtLayout(ast)), generateStateDiagramSmartArt, translateStateDiagramToOoxml),
  // Same AST and drawing as stateDiagram. States with description lines stay shapes: SmartArt would drop them.
  plantumlState: smartArtOrShapes(
    parsePlantUmlState,
    (ast) => (hasStateDescriptions(ast) ? undefined : shapeOf(stateDiagramSmartArtLayout(ast))),
    (ast, options) => (hasStateDescriptions(ast) ? null : generateStateDiagramSmartArt(ast, options)),
    translateStateDiagramToOoxml,
  ),
  er: shapesOnly(parseErDiagram, translateErDiagramToOoxml),
  // Same AST and drawing as erDiagram; only the parser differs.
  plantumlEr: shapesOnly(parsePlantUmlEr, translateErDiagramToOoxml),
  requirement: shapesOnly(parseRequirementDiagram, translateRequirementDiagramToOoxml),
  // Shapes only; the layout reports its own warnings (contradictory ports or align lines, pack icons).
  architecture: {
    render: (source, ctx) => shapes(translateArchitectureDiagramToOoxml(parsed(ctx, parseArchitectureDiagram(source)), ctx.canvas, ctx.warnings)),
    plan: (source) => (parseArchitectureDiagram(source), SHAPES),
  },
  gantt: shapesOnly(parseGanttChart, translateGanttToOoxml),
  // Same AST and drawing as Mermaid's gantt; the parser computes PlantUML's dates.
  plantumlGantt: shapesOnly(parsePlantUmlGantt, translateGanttToOoxml),
  c4: shapesOnly(parseC4Diagram, translateC4DiagramToOoxml),
  // A main-branch-only history becomes a SmartArt process, one box per commit.
  gitGraph: smartArtOrShapes(
    parseGitGraphDiagram,
    (ast) => shapeOf(gitGraphSmartArtLayout(ast)),
    generateGitGraphSmartArt,
    translateGitGraphToOoxml,
    (ast) => ast.title,
  ),
  cynefin: shapesOnly(parseCynefinDiagram, translateCynefinToOoxml),
  pie: chartOrShapes('pie', parsePieChart, translatePieToChart, translatePieToOoxml),
  // A section-less timeline becomes a SmartArt process, one box per period, events under it.
  timeline: smartArtOrShapes(
    parseTimeline,
    (ast) => shapeOf(timelineFitsSmartArt(ast) ? 'timeline' : null),
    generateTimelineSmartArt,
    translateTimelineToOoxml,
    (ast) => ast.title,
  ),
  // A board becomes a SmartArt grouped list (columns, then cards) when its text fits.
  kanban: smartArtOrShapes(parseKanban, (ast) => shapeOf(kanbanFitsSmartArt(ast) ? 'list' : null), generateKanbanSmartArt, translateKanbanToOoxml),
  packet: shapesOnly(parsePacketDiagram, translatePacketToOoxml),
  treemap: shapesOnly(parseTreemap, translateTreemapToOoxml),
  // A journey becomes a SmartArt time line grouped by section (task, stars, actors per card).
  journey: smartArtOrShapes(
    parseJourney,
    (ast) => shapeOf(journeyFitsSmartArt(ast) ? 'timeline' : null),
    generateJourneySmartArt,
    translateJourneyToOoxml,
    (ast) => ast.title,
  ),
  // A single-root file tree becomes a top-down SmartArt hierarchy.
  treeView: smartArtOrShapes(
    parseTreeView,
    (ast) => treeShape(treeViewToFlowchart(ast)),
    generateTreeViewSmartArt,
    translateTreeViewToOoxml,
    (ast) => ast.title,
    true,
  ),
  radar: chartOrShapes('radar', parseRadar, translateRadarToChart, translateRadarToOoxml),
  ishikawa: shapesOnly(parseIshikawa, translateIshikawaToOoxml),
  xychart: chartOrShapes('xychart', parseXyChart, translateXyChartToChart, translateXyChartToOoxml),
  block: shapesOnly(parseBlock, translateBlockToOoxml),
  sankey: shapesOnly(parseSankey, translateSankeyToOoxml),
  wardley: shapesOnly(parseWardley, translateWardleyToOoxml),
  eventModeling: shapesOnly(parseEventModeling, translateEventModelingToOoxml),
  railroad: railroadHandler(parseRailroad),
  // Same AST and drawing as Mermaid's railroad; PlantUML's comments become notes.
  plantumlEbnf: railroadHandler(parsePlantUmlEbnf),
  // A JSON value as PlantUML draws it: one table per object or array, arrows to nested values.
  plantumlJson: {
    render: (source, ctx) => {
      const ast = parsed(ctx, parsePlantUmlJson(source));
      const { fontPt, tooTall } = jsonDiagramTextFit(ast, ctx.canvas);
      ctx.textFit = { nodeTextPt: fontPt, readable: fontPt >= MIN_READABLE_FONT_PT };
      if (!ctx.textFit.readable) {
        ctx.warnings.push(
          `diagram scaled down to fit the page: table text is ${fontPt} pt (below ${MIN_READABLE_FONT_PT} pt, hard to read). ` +
            (tooTall ? 'Split the JSON into several diagrams, or shorten its longest arrays.' : 'Split the JSON into several diagrams, or nest it less deeply.'),
        );
      }
      return shapes(translateJsonToOoxml(ast, ctx.canvas));
    },
    plan: (source) => (parsePlantUmlJson(source), SHAPES),
  },
  sequence: shapesOnly(parseSequence, translateSequenceToOoxml),
  // Same AST and translator as sequenceDiagram; only the parser differs.
  zenuml: shapesOnly(parseZenuml, translateSequenceToOoxml),
  plantumlSequence: shapesOnly(parsePlantUmlSequence, translateSequenceToOoxml),
  // Mermaid types not drawn yet: the same visible note and warning.
  mermaidUnsupported: {
    render: (source, ctx) => {
      const info = detectDiagramType(source);
      ctx.warnings.push(`${info.label}s are not converted yet; a note stands in their place.`);
      return shapes(buildUnsupportedDiagramTypeNoteXml(info));
    },
    plan: () => SHAPES,
  },
  // Other PlantUML diagrams: a visible note in place of the diagram, and a warning, until they are drawn.
  plantuml: {
    render: (source, ctx) => {
      const info = detectDiagramType(source);
      ctx.warnings.push(`${info.label} diagrams are not converted yet; a note stands in their place.`);
      return shapes(buildUnsupportedDiagramTypeNoteXml(info));
    },
    plan: () => SHAPES,
  },
};

/** Whether a `nativeCharts` setting (here or in `RenderingSettings`) turns charts on for `type`. */
export function chartTypeEnabled(setting: boolean | readonly string[] | undefined, type: NativeChartType): boolean {
  return setting === true || (Array.isArray(setting) && setting.includes(type));
}

/**
 * What `source`, already detected as `type`, can become (see {@link Capability}). Throws what the
 * type's parser throws. Internal to `core`: `planRendering` is the public face.
 */
export function planDiagram(type: DiagramType, source: string): Capability {
  return RENDERERS[type].plan(prepareSource(source, type).source);
}

/** Part ids end up in XML attribute values and package paths: keep them to a safe alphabet. */
const PART_ID = /^[A-Za-z0-9_-]{1,64}$/;

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Render one Mermaid diagram (the text inside a ```` ```mermaid ```` block, or a `.mmd` file) as
 * WordprocessingML, choosing between editable shapes, SmartArt and a native Word chart.
 *
 * SmartArt and charts are off unless {@link RenderOptions} turns them on; with both off the fragment
 * is self-contained and `parts` is empty. When either is on and applies, the fragment carries
 * placeholder relationship ids and `parts` holds what they point to (see {@link SmartArtPart},
 * {@link ChartPart}). A SmartArt or chart rendering that fails falls back to shapes and adds a warning;
 * it never fails the call.
 *
 * Every label, title and other text from `source` is XML-escaped before it reaches the fragment or a
 * part. No external relationship is ever produced.
 *
 * Each drawing carries alternative text (`wp:docPr` `descr`, and `title` when there is a short name), for
 * screen readers and Word's accessibility checker: the source's `accDescr` / `accTitle` when it has them,
 * otherwise the diagram's title and its text in drawing order.
 *
 * The parsers are lenient: syntax they do not understand becomes a warning, not an error.
 *
 * @throws {DiagramTooLargeError} when the source or the graph exceeds the limits in {@link RenderOptions}.
 * @throws RangeError when {@link RenderOptions.newPartId} returns an id outside `[A-Za-z0-9_-]{1,64}`.
 * An unexpected internal error in a parser or translator propagates as is.
 */
export function renderDiagram(source: string, options: RenderOptions = {}): RenderResult {
  const maxSource = options.maxSourceLength ?? DEFAULT_MAX_SOURCE_LENGTH;
  if (source.length > maxSource) throw new DiagramTooLargeError('source', source.length, maxSource);
  const { type, label } = detectDiagramType(source);
  const warnings: string[] = [];
  const notes: string[] = [];
  const generateId = options.newPartId ?? (() => globalThis.crypto.randomUUID());
  const newPartId = (): string => {
    const id = generateId();
    if (!PART_ID.test(id)) throw new RangeError(`newPartId returned ${JSON.stringify(id)}; part ids must match ${PART_ID}`);
    return id;
  };
  const canvas: CanvasOptions = {};
  if (options.maxDrawingCx !== undefined) canvas.maxDrawingCx = options.maxDrawingCx;
  if (options.maxDrawingCy !== undefined) canvas.maxDrawingCy = options.maxDrawingCy;
  if (options.maxNodes !== undefined) canvas.maxNodes = options.maxNodes;
  if (options.maxEdges !== undefined) canvas.maxEdges = options.maxEdges;
  if (options.maxWork !== undefined) canvas.maxWork = options.maxWork;

  const ctx: RenderContext = {
    options,
    canvas,
    warnings,
    notes,
    smartArt(generate) {
      if (!options.smartArt) return null;
      const id = newPartId();
      try {
        const style = options.smartArtStyle && SMARTART_STYLES.includes(options.smartArtStyle) ? options.smartArtStyle : DEFAULT_SMARTART_STYLE;
        const drawing = options.smartArtDrawing !== false;
        let generated = generate({ drawing, style });
        if (!generated) return null;
        // The generators lay out in their own frame; a narrower text area shrinks frame and drawing alike.
        const natural = generated.frame ?? DRAWING_FRAME;
        const scale = Math.min(
          1,
          (options.maxDrawingCx ?? DEFAULT_MAX_DRAWING_CX) / natural.cx,
          (options.maxDrawingCy ?? DEFAULT_MAX_DRAWING_CY) / natural.cy,
        );
        if (scale < 1 && drawing) {
          generated = generate({ drawing, style, drawingScale: scale });
          if (!generated) return null;
        }
        const frame = { cx: Math.round(natural.cx * scale), cy: Math.round(natural.cy * scale) };
        const placeholder = (rel: string): string => `SMARTART_PLACEHOLDER:${id}:${rel}`;
        const part: SmartArtPart = {
          kind: 'smartart',
          id,
          dataXml: generated.dataXml.split(DRAWING_REL_TOKEN).join(placeholder('dr')),
          layoutXml: generated.layoutXml,
          colorsXml: generated.colorsXml,
          styleXml: generated.styleXml,
          ...(generated.drawingXml !== undefined ? { drawingXml: generated.drawingXml } : {}),
        };
        const fragment = buildSmartArtDrawingXml(
          { dm: placeholder('dm'), lo: placeholder('lo'), qs: placeholder('qs'), cs: placeholder('cs') },
          { widthEmu: frame.cx, heightEmu: frame.cy },
        );
        return { kind: 'smartart', fragment, parts: [part] };
      } catch (err) {
        // Deliberate fallback: SmartArt is an alternate rendering, never guaranteed; shapes always work.
        warnings.push(`SmartArt path failed, falling back to shapes: ${errorMessage(err)}`);
        return null;
      }
    },
    chart(chartType, translate) {
      if (!chartTypeEnabled(options.nativeCharts, chartType)) return null;
      const id = newPartId();
      try {
        const chart = translate(id, { ...canvas, embedWorkbook: true });
        const part: ChartPart = { kind: 'chart', id, chartXml: chart.chartXml, workbook: chart.workbook, hasWorkbook: chart.hasWorkbook };
        return { kind: 'chart', fragment: chart.paragraphXml, parts: [part] };
      } catch (err) {
        // Deliberate fallback, e.g. a horizontal xychart with a line series, which Word cannot chart.
        warnings.push(`native chart not used, drawn as shapes instead: ${errorMessage(err)}`);
        return null;
      }
    },
  };

  const prepared = prepareSource(source, type);
  warnings.push(...prepared.warnings);
  const rendered = RENDERERS[type].render(prepared.source, ctx);
  // Word's alternative text, on the drawing whatever it became: the accessibility checker asks for it.
  const alt = diagramAltText(rendered.fragment, rendered.parts, prepared.accessibility, prepared.title);
  const fragment = titleParagraphXml(prepared.title, 'left') + withAltText(rendered.fragment, alt);
  const metadata: RenderMetadata = { diagramType: type, label, warnings, notes };
  if (ctx.textFit) metadata.textFit = ctx.textFit;
  return { ...rendered, fragment, metadata };
}
