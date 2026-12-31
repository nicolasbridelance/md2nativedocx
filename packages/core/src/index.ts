/**
 * md2nativedocx-core — public API.
 *
 * A pure TypeScript engine: Mermaid text (29 diagram types) -> AST -> layout
 * -> OOXML/DrawingML, SmartArt parts or a Word chart. It has zero knowledge of
 * Pandoc, VS Code, or Office.js, so it is importable from Node (CLI/Pandoc
 * filter) and bundleable for the browser.
 *
 * Only what the integrations use is exported, plus the option types needed to
 * call it and the typed parse error. The per-type AST types stay internal
 * (2026-10-06): a smaller surface is fewer SemVer commitments once 1.0 ships.
 * Adding an export is an API decision (AGENTS.md, "Escalate to a human").
 */

// Parser: Mermaid text -> AST
export { parseMermaid, MermaidParseError } from './parser/index.js';
export type { ParseResult } from './parser/index.js';

// Diagram-type guard-rail (docs/specs/FUTURE_full_mermaid_coverage_SPEC.md §4
// "Phase 0", item 1): classify the first significant line of raw Mermaid
// text before ever calling parseMermaid(), so a recognized non-flowchart
// diagram (gitGraph, mindmap, sequenceDiagram, ...) gets a clean rejection
// instead of a silently-wrong flowchart-shaped parse.
export { detectDiagramType } from './parser/diagram-type.js';

// Layout: AST -> pixel coordinates (Dagre, ADR 0001)
export { layout } from './layout/layout.js';
export type { LayoutOptions } from './layout/layout.js';

// Translator: AST + layout -> OOXML/DrawingML XML string
export { translateToOoxml } from './translator/ooxml-translator.js';

// Note shown in place of a diagram whose type is recognized but not yet
// implemented (see detectDiagramType above). Mirrors
// buildSmartArtFallbackNoteXml's "visible note, never a silent blank canvas"
// rule for this different guard-rail.
export { buildUnsupportedDiagramTypeNoteXml, buildDiagramTooLargeNoteXml } from './translator/unsupported-diagram-note.js';
export type { TranslateOptions } from './translator/ooxml-translator.js';
export type { CanvasOptions } from './translator/canvas.js';

// XML escaping for user-controlled text (rule #2)
export { escapeXml } from './translator/xml-escape.js';

// Quadrant chart diagram module (docs/smartart-full-catalog-cross-mermaid.md
// archetype #9 "Matrice", docs/specs/FUTURE_full_mermaid_coverage_SPEC.md §4
// item 2 naming convention: packages/core/src/diagrams/<type>/). Independent
// AST/parser/translator, no Dagre layout step — see
// diagrams/quadrant/translator.ts's module doc comment for why this renders
// as plain OOXML shapes rather than a SmartArt dgm:layoutDef.
export { parseQuadrantChart } from './diagrams/quadrant/parser.js';
export { translateQuadrantToOoxml } from './diagrams/quadrant/translator.js';

// Venn diagram module (docs/smartart-full-catalog-cross-mermaid.md archetype
// #11 "Venn"). Same independent-module convention and "plain OOXML shapes,
// not SmartArt dgm:" strategy as the quadrant chart above — see
// diagrams/venn/translator.ts's module doc comment.
export { parseVennChart } from './diagrams/venn/parser.js';
export { translateVennToOoxml } from './diagrams/venn/translator.js';

// Mindmap diagram module (docs/smartart-full-catalog-cross-mermaid.md
// archetype #5 "Radial") — fixes the exact silent-misparse bug that
// motivated FUTURE_full_mermaid_coverage_SPEC.md §1 (`root((mindmap))`
// coincidentally valid as flowchart circle syntax). Same independent-module,
// plain-OOXML-shapes convention as quadrant/venn above.
export { parseMindmap } from './diagrams/mindmap/parser.js';
export { translateMindmapToOoxml } from './diagrams/mindmap/translator.js';

// Class diagram module (Family B, docs/specs/FUTURE_full_mermaid_coverage_SPEC.md
// §3 — reuses Dagre for layout, unlike quadrant/venn/mindmap above, but keeps
// their same independent-module and plain-OOXML-shapes convention). Node
// rendering extends to a 3-compartment box (name/attributes/methods); see
// diagrams/class-diagram/translator.ts's module doc comment for the v1
// relationship-marker fidelity trade-offs.
export { parseClassDiagram } from './diagrams/class-diagram/parser.js';
export { translateClassDiagramToOoxml } from './diagrams/class-diagram/translator.js';

// State diagram module (Family B). Second consumer of
// translator/graph-shapes.ts (extracted from class-diagram/translator.ts —
// see that module's shared-helpers note).
export { parseStateDiagram } from './diagrams/state-diagram/parser.js';
export { translateStateDiagramToOoxml } from './diagrams/state-diagram/translator.js';

// ER diagram module (Family B).
export { parseErDiagram } from './diagrams/er-diagram/parser.js';
export { translateErDiagramToOoxml } from './diagrams/er-diagram/translator.js';

// Requirement diagram module (Family B).
export { parseRequirementDiagram } from './diagrams/requirement-diagram/parser.js';
export { translateRequirementDiagramToOoxml } from './diagrams/requirement-diagram/translator.js';
export type { RequirementDiagram, Requirement, RequirementElement, RequirementRelationship, RequirementRelationType } from './diagrams/requirement-diagram/types.js';

// Architecture diagram module (drawn as Mermaid draws it: grid from the ports, icons, nested group frames).
export { parseArchitectureDiagram } from './diagrams/architecture-diagram/parser.js';
export { translateArchitectureDiagramToOoxml } from './diagrams/architecture-diagram/translator.js';
export type { ArchitectureDiagram, ArchitectureNode, ArchitectureNodeKind, ArchitectureEdge, ArchitectureSide, ArchitectureAlignment } from './diagrams/architecture-diagram/types.js';

// Gantt module (Family D, option (b): calendar shapes, no `c:chart` — see
// docs/adr/spikes/spike-gantt-parser/spike.md).
export { parseGanttChart } from './diagrams/gantt/parser.js';
export { translateGanttToOoxml } from './diagrams/gantt/translator.js';

// C4 diagram module (Family B — C4Context/C4Container/C4Component/
// C4Dynamic/C4Deployment all collapse onto one AST, see
// diagrams/c4/types.ts's doc comment).
export { parseC4Diagram } from './diagrams/c4/parser.js';
export { translateC4DiagramToOoxml } from './diagrams/c4/translator.js';

// gitGraph module (re-classified Family F — fixed branch lanes + a fixed
// commit-sequence axis, no Dagre — see diagrams/git-graph/types.ts's doc
// comment).
export { parseGitGraphDiagram } from './diagrams/git-graph/parser.js';
export { translateGitGraphToOoxml } from './diagrams/git-graph/translator.js';

// cynefin-beta module (Family D — fixed 5-domain layout + calculated
// shapes, NOT a quadrantChart reuse despite both being "2x2"-shaped, see
// diagrams/cynefin/types.js's doc comment).
export { parseCynefinDiagram } from './diagrams/cynefin/parser.js';
export { translateCynefinToOoxml } from './diagrams/cynefin/translator.js';

// One diagram in, one Word fragment out, whatever its type: detection, parser, SmartArt / native chart /
// shapes choice, parts returned as data (ADR 0012, docs/specs/01-v2-engine-spec.md §4). The supported
// entry point for integrations; the per-type exports below stay for existing callers.
export { renderDiagram, DEFAULT_MAX_SOURCE_LENGTH } from './render-diagram.js';
export { DiagramTooLargeError, DEFAULT_MAX_NODES, DEFAULT_MAX_EDGES, DEFAULT_MAX_WORK } from './layout/graph-limits.js';
export type { DiagramLimit } from './layout/graph-limits.js';
export type { RenderOptions, RenderResult, RenderMetadata, TextFit, RenderedPart, SmartArtPart, ChartPart, NativeChartType } from './render-diagram.js';
export type { ChartWorkbook } from './translator/native-chart.js';

// One diagram in, one ODF drawing out, for a `.odt` (ADR 0013 decision 1, spec 05). Flowcharts for now.
export { renderDiagramOdf, buildOdfDiagramTooLargeNote } from './render-diagram-odf.js';
export type { OdfRenderOptions, OdfRenderResult } from './render-diagram-odf.js';
export { ODF_STYLE_NAMES, ODF_GRAPHIC_DEFINITIONS } from './translator/odf-translator.js';

// Diagrams in, a `.drawio` file out (ADR 0020): one page per diagram, pages assembled into one file.
// The flowchart family for now; other types give a page with a visible note.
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

// SmartArt topology classifier (docs/specs/FUTURE_mmd2smartart_SPEC.md §4, ADR 0004).
// Complements the OOXML translator above; never required by it.
export { classifyTopology } from './smartart/classify.js';
export type { SmartArtLayout, SmartArtClassification, SmartArtEligible, SmartArtIneligible, SmartArtIneligibleReason } from './smartart/classify.js';

// SmartArt generator for the `chain` topology (docs/specs/FUTURE_mmd2smartart_SPEC.md
// §7 step 4, ADR 0004 "Round 5"). Original layout/colors/style — no
// Microsoft content. Caller is responsible for calling classifyTopology()
// first and only invoking this on a 'chain' result.
export { generateChain, CHAIN_LAYOUT_XML, CHAIN_LAYOUT_XML_TD, CHAIN_LAYOUT_URN, CHAIN_LAYOUT_TD_URN, CHAIN_COLORS_XML, CHAIN_STYLE_XML } from './smartart/chain.js';

// SmartArt generator for the `tree` topology (same recipe as `chain` above;
// depth-2 trees only, see MAX_TREE_DEPTH and tree.ts's module doc comment).
export { generateTree, TREE_LAYOUT_XML, TREE_LAYOUT_XML_LR, TREE_LAYOUT_URN, TREE_LAYOUT_LR_URN, TREE_COLORS_XML, TREE_STYLE_XML } from './smartart/tree.js';

// SmartArt generator for the `cycle` topology (same self-authored recipe as
// `chain`/`tree` above).
export { generateCycle, CYCLE_LAYOUT_XML, CYCLE_LAYOUT_URN, CYCLE_COLORS_XML, CYCLE_STYLE_XML } from './smartart/cycle.js';

// SmartArt dispatch: classify + run the matching generator in one call
// (spec §7 step 5). Pure — no filesystem/ZIP knowledge, see dispatch.ts.
export { generateSmartArt } from './smartart/dispatch.js';

// SmartArt for diagram types that are already trees (mindmap, treeView-beta), through the tree generators.
export { generateMindmapSmartArt, generateTreeViewSmartArt, mindmapToFlowchart, treeViewToFlowchart } from './smartart/from-tree.js';
// SmartArt for a section-less `timeline`: a process of periods, through the chain generator.
export { generateJourneySmartArt, generateTimelineSmartArt, journeyFitsSmartArt, timelineFitsSmartArt } from './smartart/from-timeline.js';
// SmartArt for a `kanban` board: a grouped list (columns, then cards).
export { generateKanbanSmartArt } from './smartart/kanban.js';
// SmartArt for the simple cases of gitGraph (main branch only), stateDiagram (chain/loop), classDiagram (inheritance tree).
export { classDiagramSmartArtLayout, generateClassDiagramSmartArt, generateGitGraphSmartArt, generateStateDiagramSmartArt, gitGraphSmartArtLayout, stateDiagramSmartArtLayout } from './smartart/from-graph.js';
export type { SmartArtGenerateOptions } from './smartart/generate-options.js';
export { SMARTART_STYLES } from './smartart/styles.js';
export type { SmartArtStyle } from './smartart/styles.js';

// Build the <w:p> fragment that embeds a SmartArt diagram inline, given 4
// relationship ids (real or placeholder — see embed.ts's doc comment for why
// callers may need to pass placeholders here).
export { buildSmartArtDrawingXml } from './smartart/embed.js';
export type { SmartArtEmbedOptions } from './smartart/embed.js';

// Build the fallback-note <w:p> placed under a diagram that was attempted
// for SmartArt but rejected by classifyTopology() (spec §10.3). Caller-only
// responsibility: only emit this for an actual SmartArt attempt+rejection.
export { buildSmartArtFallbackNoteXml } from './smartart/embed.js';

// Shared types
export type { Flowchart, FlowNode, FlowEdge, Subgraph, NodeShape, EdgeType, Layout, LayoutBox } from './types.js';

// pie module (Family D — calculated `pie`-preset slices on a wpc:wpc canvas;
// see diagrams/pie/translator.ts's module doc comment).
export { parsePieChart } from './diagrams/pie/parser.js';
export { translatePieToOoxml } from './diagrams/pie/translator.js';

// Opt-in native Word chart for `pie` (ADR 0011): chart part + workbook data, caller embeds them.
export { translatePieToChart } from './diagrams/pie/chart.js';
export type { NativeChart, PieChartOptions } from './diagrams/pie/chart.js';
export { translateXyChartToChart } from './diagrams/xychart/chart.js';
export type { XyChartOptions } from './diagrams/xychart/chart.js';
export { translateRadarToChart } from './diagrams/radar/chart.js';
export type { RadarChartOptions } from './diagrams/radar/chart.js';
export type { NativeChartOptions } from './translator/native-chart.js';

// timeline module (Family D — columns of calculated boxes on a wpc:wpc canvas;
// see diagrams/timeline/translator.ts's module doc comment).
export { parseTimeline } from './diagrams/timeline/parser.js';
export { translateTimelineToOoxml } from './diagrams/timeline/translator.js';

// kanban module (Family D — columns of calculated card boxes on a wpc:wpc
// canvas, sharing translator/boxes.ts with timeline).
export { parseKanban } from './diagrams/kanban/parser.js';
export { translateKanbanToOoxml } from './diagrams/kanban/translator.js';

// packet module (Family D — bit-field rows of calculated boxes on a wpc:wpc canvas).
export { parsePacketDiagram } from './diagrams/packet/parser.js';
export { translatePacketToOoxml } from './diagrams/packet/translator.js';

// treemap module (Family D — squarified nested rectangles on a wpc:wpc canvas).
export { parseTreemap } from './diagrams/treemap/parser.js';
export { translateTreemapToOoxml } from './diagrams/treemap/translator.js';

// journey module (Family D — task columns, score row and actor lanes on a wpc:wpc canvas).
export { parseJourney } from './diagrams/journey/parser.js';
export { translateJourneyToOoxml } from './diagrams/journey/translator.js';

// tree-view module (Family D — indented rows with connector bars on a wpc:wpc canvas).
export { parseTreeView } from './diagrams/tree-view/parser.js';
export { translateTreeViewToOoxml } from './diagrams/tree-view/translator.js';

// radar module (Family D — graticule, spokes and translucent curve polygons on a wpc:wpc canvas).
export { parseRadar } from './diagrams/radar/parser.js';
export { translateRadarToOoxml } from './diagrams/radar/translator.js';

// ishikawa module (Family D — spine, diagonal category bones and cause rows on a wpc:wpc canvas).
export { parseIshikawa } from './diagrams/ishikawa/parser.js';
export { translateIshikawaToOoxml } from './diagrams/ishikawa/translator.js';

// xychart module (Family D — gridlines, bars and polylines on a wpc:wpc canvas).
export { parseXyChart } from './diagrams/xychart/parser.js';
export { translateXyChartToOoxml } from './diagrams/xychart/translator.js';

// block module (Family D — column grid of blocks, nested groups and straight links on a wpc:wpc canvas).
export { parseBlock } from './diagrams/block/parser.js';
export { translateBlockToOoxml } from './diagrams/block/translator.js';

// sankey module (Family D — layered nodes joined by proportional ribbons on a wpc:wpc canvas).
export { parseSankey } from './diagrams/sankey/parser.js';
export { translateSankeyToOoxml } from './diagrams/sankey/translator.js';

// wardley module (Family D — components on visibility/evolution axes with links, pipelines and evolve arrows on a wpc:wpc canvas).
export { parseWardley } from './diagrams/wardley/parser.js';
export { translateWardleyToOoxml } from './diagrams/wardley/translator.js';

// event-modeling module (Family D — time-frame columns across UI / command-read model / event swimlanes on a wpc:wpc canvas).
export { parseEventModeling } from './diagrams/event-modeling/parser.js';
export { translateEventModelingToOoxml } from './diagrams/event-modeling/translator.js';

// railroad module (Family D — one track per grammar rule, with boxes, branches and loops, on a wpc:wpc canvas).
export { parseRailroad } from './diagrams/railroad/parser.js';
export type { RailroadParseResult } from './diagrams/railroad/parser.js';
export { layoutRailroad, repeatBounds } from './diagrams/railroad/layout.js';
export type { RailroadLayout, RailRuleLayout, RailBox, RailText, RailPathOp } from './diagrams/railroad/layout.js';
export { translateRailroadToOoxml } from './diagrams/railroad/translator.js';
export type {
  RailroadDiagram,
  RailroadDialect,
  RailroadRule,
  RailroadNode,
  RailroadTerminal,
  RailroadNonTerminal,
  RailroadSequence,
  RailroadChoice,
  RailroadOptional,
  RailroadRepeat,
  RailroadSpecial,
  RailroadNoted,
} from './diagrams/railroad/types.js';

// sequence module (Family E — lifelines, messages, activations, notes and block frames on a wpc:wpc canvas).
export { parseSequence } from './diagrams/sequence/parser.js';
export { translateSequenceToOoxml } from './diagrams/sequence/translator.js';

// PlantUML sequence, class, state and entity diagrams: the ASTs above, with the source lines each element comes from
// (the merge of Word's edits, ADR 0015, 2026-12-31). One function for the four, told apart by `type`.
export { parsePlantUml } from './diagrams/plantuml/parse-plantuml.js';
export type { PlantUmlParseResult } from './diagrams/plantuml/parse-plantuml.js';
export type { SourceLines } from './diagrams/plantuml/source-lines.js';

// zenuml module (parser only — it produces the sequence AST, rendered by translateSequenceToOoxml).
export { parseZenuml } from './diagrams/zenuml/parser.js';

