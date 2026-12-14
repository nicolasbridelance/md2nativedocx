/**
 * OOXML/DrawingML translator: AST + layout coordinates -> a self-contained
 * WordprocessingML paragraph containing a `wpc:wpc` (drawing canvas) of
 * ungrouped shapes, as an XML string.
 *
 * This is the heart of the project (spec §5.3). It is a pure function from
 * (Flowchart, Layout) to a single XML string that can be injected verbatim into
 * a Pandoc `RawBlock('openxml', ...)` (ADR 0002). "Pure" is load-bearing: the
 * same inputs must always produce byte-identical output, so all shape ids are
 * allocated by a per-call counter (a module-level counter would leak state
 * across calls and break the golden tests' determinism).
 *
 * The emitted fragment is a complete `w:p` paragraph wrapping the drawing in
 * the schema-required hierarchy `w:p -> w:r -> w:drawing -> wp:inline ->
 * a:graphic -> a:graphicData -> wpc:wpc -> [shapes]`. A bare `wpc:wpc` cannot
 * be a direct child of `w:body`; emitting the full paragraph is what makes the
 * `.docx` open cleanly in Word (spec §5.3 "Encapsulation en `<wpg:wgp>` ...
 * inséré dans `<w:drawing><wp:inline>...`" — the spec's own wording predates
 * this file dropping the `wpg:wgp` group it originally described, see
 * `renderContent`'s doc comment; the paragraph-wrapping requirement itself is
 * unchanged). No shape is ever grouped (`wpg:wgp`/`wpg:grpSp`) any more — see
 * `renderContent` and `renderSubgraph`'s doc comments for why.
 *
 * The element structure follows the official Microsoft schemas
 * (ECMA-376 + MS-OE376, as published in the Open XML SDK) and was diffed
 * against a real Word-authored document (`tools/word-reference/`):
 *   - `wps:wsp` requires `wps:cNvPr`, then either `wps:cNvSpPr` (shape) or
 *     `wps:cNvCnPr` (connector), then `wps:spPr`, optional `wps:style`,
 *     optional `wps:txbx`, and `wps:bodyPr`.
 *   - `wp:inline` requires `wp:extent` and `wp:docPr` before `a:graphic`.
 *   - Every `id` in a drawing (`wp:docPr`, `wps:cNvPr`) must be distinct, or
 *     Word reports the file as corrupt and offers to repair it.
 *
 * Security invariants (AGENTS.md):
 * - Every user-controlled string is XML-escaped (rule #2) via {@link escapeXml}.
 * - Colors reaching an XML attribute are validated as 6-digit hex
 *   ({@link hexColor}), not merely escaped: `a:srgbClr/@val` is attacker-
 *   reachable through `classDef` and through the public `TranslateOptions`.
 * - No external OOXML relationship is ever emitted (rule #3): the output is
 *   fully self-contained, with all namespaces declared inline.
 */

import { EDGE_LABEL_PAD_X_PX, SUBGRAPH_TITLE_HEIGHT, edgeLabelSize } from '../layout/layout.js';
import { facingSides, type BoxSide } from './facing-sides.js';
import type {
  EdgeType,
  Flowchart,
  Layout,
  LabelToken,
  LayoutPoint,
  LayoutResult,
  NodeShape,
  Subgraph,
} from '../types.js';
import { escapeXml } from './xml-escape.js';
import { DEFAULT_MAX_DRAWING_CX, DEFAULT_MAX_DRAWING_CY } from './canvas.js';
import { renderLabelRuns } from './label-runs.js';
import { HOLLOW_SIZE_PX, hollowMarker } from './graph-shapes.js';
import { figureConnectBox, isFigureShape, labelledFigure, type FigurePoint, type FigureShape } from './labelled-figure.js';
import { textColorFor } from './text-color.js';
import { elbowConnectorGeometry, elbowRoute, type Direction, type ElbowRoute } from './elbow-connector.js';
import { labelCenterAlongPath } from './path-geometry.js';
import { LANE_GAP_PX, lateralRoutes, withLateralRoutes, type LateralRoute } from './parallel-edges.js';
import { uTurnConnectorGeometry, type UTurnRoute } from './u-turn-connector.js';

/** Pixels -> EMU (English Metric Units). Word uses 914400 EMU per inch; at 96
 * DPI that is 9525 EMU per pixel. */
const EMU_PER_PX = 9525;

/** Default shape fill/line colors (spec §6.1). */
const DEFAULT_FILL = 'D9E2F3';
const DEFAULT_LINE = '2F5496';

/** Subgraph cluster container colors (`renderSubgraph`) -- deliberately
 * neutral gray, not `DEFAULT_FILL`/`DEFAULT_LINE`, so a cluster box reads as
 * "container" rather than "another node" (matches Mermaid's own subgraph
 * convention: a gray dashed border, not a themed one). */
const SUBGRAPH_FILL = 'E8E8E8';
const SUBGRAPH_LINE = '999999';
/** ~1pt at 96 DPI (`EMU_PER_PX` below), matching a typical Mermaid cluster border weight. */
const SUBGRAPH_BORDER_WIDTH_EMU = 9525;

/**
 * Node/subgraph-title text's effective size in half-points (`w:sz`'s unit):
 * 24 = 12pt, Pandoc's `reference.docx` inherited default (`layout.ts`'s
 * `FONT_SIZE_PX` doc comment) — node text never used to declare `w:sz`
 * explicitly, just relying on that inherited default. It has to become
 * explicit now that the root `wpg:wgp` group is gone (`renderContent`'s doc
 * comment): that group used to make an oversized/scaled-down diagram's
 * *rendered* text shrink along with its geometry as one visual unit, for
 * free, regardless of the literal point size declared in the XML — verified
 * directly (2026-09-02): a 3-subgraph diagram scaled to ~40% by
 * `scaledExtent` still rendered legible, properly-proportioned text under
 * the old group-based approach, but rendered blank boxes with text
 * overflowing far outside them once the group (and its free visual scaling)
 * was removed and geometry alone was pre-scaled. Without a group, nothing
 * shrinks text automatically any more, so every text run's `w:sz` is scaled
 * by the same `scale` factor as its container's geometry ({@link
 * scaledFontSizeHalfPt}) to reproduce that same proportion explicitly.
 */
const NODE_FONT_SIZE_HALFPT = 24;
/**
 * Subgraph title size (10pt). The title bar is `SUBGRAPH_TITLE_HEIGHT` px (18pt) tall, too tight for
 * 12pt text plus insets at scale 1 (seen in real Word, 2026-11-16, R4.4); a diagram scaled to ~50% hid it.
 */
const SUBGRAPH_TITLE_FONT_SIZE_HALFPT = 20;
/** Never scale a run below this — a diagram scaled small enough to hit this
 * floor already has other legibility problems (see TODO.md's "lisibilité
 * des gros diagrammes" entry); this only prevents an invalid/zero `w:sz`. */
const MIN_FONT_SIZE_HALFPT = 4;

/** Scale a base `w:sz` (half-points) by the diagram's overall scale factor,
 * floored so it never reaches zero (see {@link MIN_FONT_SIZE_HALFPT}). */
function scaledFontSizeHalfPt(baseHalfPt: number, scale: number): number {
  return Math.max(MIN_FONT_SIZE_HALFPT, Math.round(baseHalfPt * scale));
}

/** Never scale a stroke below this (EMU) — same rationale as
 * {@link MIN_FONT_SIZE_HALFPT}, just in the other unit. */
const MIN_LINE_WIDTH_EMU = 3175; // 0.25pt

/**
 * Scale a base `a:ln`/`w` stroke width (EMU) by the diagram's overall scale
 * factor, floored so it never reaches zero (see {@link MIN_LINE_WIDTH_EMU}).
 *
 * Found 2026-09-02 (user report, real Word, a heavily-scaled-down large
 * diagram): node borders and — much more visibly — connector arrowheads were
 * declared at a fixed width regardless of `scale`, same class of bug as the
 * one {@link scaledFontSizeHalfPt} already fixes for text. `a:tailEnd`'s
 * `w`/`len` (arrowhead size) are enums (`sm`/`med`/`lg`, not a numeric EMU
 * value — no equivalent scaling possible there directly), but their
 * *rendered* physical size is proportional to the connector's own `a:ln w`,
 * so scaling that stroke width alone is enough to make the arrowhead shrink
 * along with the geometry it decorates, without touching the enum itself.
 */
function scaledLineWidth(baseEmu: number, scale: number): number {
  return Math.max(MIN_LINE_WIDTH_EMU, Math.round(baseEmu * scale));
}

/**
 * Pick `a:headEnd`/`a:tailEnd`'s `w`/`len` enum (`sm`/`med`/`lg`, no numeric
 * value exists — see {@link scaledLineWidth}'s doc comment) for a connector
 * whose stroke width came out floored at {@link MIN_LINE_WIDTH_EMU}.
 *
 * Found 2026-09-04 (`docs/specs/FUTURE_full_mermaid_coverage_SPEC.md`'s
 * punch list item 2, root-caused via a real LibreOffice render at 600 DPI —
 * see `test-corpus/visual/fixtures/edge-types-extended.mmd`'s history in
 * TODO.md for the original symptom report): a marker's rendered physical
 * size is proportional to `a:ln w` (confirmed by `scaledLineWidth`'s own
 * 2026-09-02 fix), but every *other* coordinate in this file — including the
 * gap between two adjacent nodes — is multiplied by the uncapped `scale`
 * factor directly (`renderContent`'s doc comment). Once `scale` is small
 * enough to hit the width floor, the marker stops shrinking any further
 * while the gap it sits in keeps shrinking with the uncapped `scale`: at
 * `'med'` (the enum this translator always used before this fix), that gap
 * closes entirely on a long enough compressed chain. A single-headed arrow
 * just looks oversized when that happens; a two-headed one (`<-->`/`o--o`/
 * `x--x`) has its two markers fully overlap into what reads as one solid
 * diamond, with the connecting line itself no longer visible at all —
 * reproduced on a 14-node `flowchart LR` chain, confirmed fixed by this
 * function at the same scale.
 *
 * `'sm'` isn't proportional to how far below the floor the *unfloored*
 * width would have landed — OOXML only offers 3 discrete sizes — but it
 * measurably shrinks the marker-to-gap ratio, and every diagram that never
 * hits the floor (the vast majority — `scale` reaches 1 for anything that
 * already fits the page) is completely unaffected, keeping `'med'` exactly
 * as before.
 */
function arrowMarkerSize(baseWidthEmu: number, scale: number): 'sm' | 'med' {
  return baseWidthEmu * scale < MIN_LINE_WIDTH_EMU ? 'sm' : 'med';
}

/**
 * Map a node shape to its DrawingML preset geometry (spec §6.1, extended to
 * the v11.3+ `@{ shape: ... }` catalog — see `SHAPE_ALIAS_MAP` in
 * `parser.ts` for which Mermaid shape names route here). The `flowChart*`
 * family is Word/PowerPoint's own built-in flowchart shape gallery, so most
 * of these are exact matches rather than approximations.
 */
export const PRST_BY_SHAPE: Readonly<Record<NodeShape, string>> = {
  rect: 'rect',
  roundRect: 'roundRect',
  stadium: 'roundRect', // stadium approximated by roundRect with max adj
  diamond: 'diamond',
  cylinder: 'can', // cylinder approximated by `can`
  ellipse: 'ellipse',
  hexagon: 'hexagon',
  parallelogram: 'parallelogram',
  parallelogramAlt: 'parallelogram', // mirrored via flipH, see MIRRORED_SHAPES
  trapezoid: 'trapezoid',
  trapezoidAlt: 'flowChartManualOperation', // narrow at the bottom
  subroutine: 'flowChartPredefinedProcess', // rect with the two inset bars Mermaid draws
  doubleCircle: 'ellipse', // no double-ring preset exists; approximated by a single ellipse
  document: 'flowChartDocument',
  card: 'flowChartPunchedCard',
  delay: 'flowChartDelay',
  triangle: 'flowChartExtract',
  triangleInverted: 'flowChartMerge', // point down
  windowPane: 'flowChartInternalStorage',
  hourglass: 'flowChartCollate',
  curvedTrapezoid: 'flowChartDisplay',
  bolt: 'lightningBolt',
  braceLeft: 'leftBrace',
  braceRight: 'rightBrace',
  bracePair: 'bracePair',
  crossedCircle: 'flowChartOr',
  filledCircle: 'flowChartSummingJunction', // no plain-filled-dot preset; closest built-in junction symbol
  paperTape: 'flowChartPunchedTape',
  horizontalCylinder: 'flowChartMagneticDrum', // Word's "direct access storage", a cylinder on its side
  linedCylinder: 'flowChartMagneticDisk', // Word's "magnetic disk", upright with a ring under the lid
  manualInput: 'flowChartManualInput',
  actor: 'rect', // drawn by figureGeometryXml (custom geometry), never as this preset
  interface: 'rect', // same
  cloud: 'cloud',
  collapsedGroup: 'roundRect', // a folded subgraph; subgraph colours, see renderContent
  asymmetric: 'homePlate', // Mermaid's asymmetric/flag shape (id>Text]); closest built-in preset
};

/**
 * Shapes drawn as their preset mirrored left to right (`[\Text\]`). Never mirror a shape top to bottom: Word
 * turns its text upside down with it, and its "top" connection site ends up at the bottom (LibreOffice
 * keeps the text upright, so only a Word render shows it, 2026-11-30). A shape that points down needs a
 * preset of its own.
 */
const MIRRORED_SHAPES: ReadonlySet<NodeShape> = new Set(['parallelogramAlt']);

/**
 * Arrowhead marker at one connector end (`a:headEnd`/`a:tailEnd` `@type`).
 * `cross` (Mermaid's `--x`/`x--x`) has no built-in DrawingML marker — no enum
 * value draws an X — so it is approximated by `diamond`, the built-in shape
 * least likely to be confused with `triangle` (arrow) or `oval` (circle).
 */
type ArrowMarker = 'none' | 'triangle' | 'oval' | 'diamond';

/**
 * Map an edge type to its connector line style (spec §6.2): dash pattern,
 * stroke width, and the marker at each end (`headEnd` = the `from` node,
 * `tailEnd` = the `to` node — Word's connector direction always runs
 * start-to-end regardless of Mermaid's arrow direction). `invisible` (`~~~`)
 * still gets a real connector (so Word's Selection Pane and any future
 * docx2mermaid reader see it) but with `<a:noFill/>` instead of a stroke —
 * the edge stays in the AST purely for Dagre's ranking, same as Mermaid's
 * own behavior for invisible links.
 */
const LINE_STYLE_BY_EDGE: Readonly<
  Record<EdgeType, { dash: string; width: number; headEnd: ArrowMarker; tailEnd: ArrowMarker; invisible?: boolean }>
> = {
  arrow: { dash: 'solid', width: 12700, headEnd: 'none', tailEnd: 'triangle' },
  line: { dash: 'solid', width: 12700, headEnd: 'none', tailEnd: 'none' },
  dotted: { dash: 'dash', width: 12700, headEnd: 'none', tailEnd: 'triangle' },
  dottedLine: { dash: 'dash', width: 12700, headEnd: 'none', tailEnd: 'none' },
  thick: { dash: 'solid', width: 25400, headEnd: 'none', tailEnd: 'triangle' },
  thickLine: { dash: 'solid', width: 25400, headEnd: 'none', tailEnd: 'none' },
  bidirectional: { dash: 'solid', width: 12700, headEnd: 'triangle', tailEnd: 'triangle' },
  circle: { dash: 'solid', width: 12700, headEnd: 'none', tailEnd: 'oval' },
  cross: { dash: 'solid', width: 12700, headEnd: 'none', tailEnd: 'diamond' },
  circleBoth: { dash: 'solid', width: 12700, headEnd: 'oval', tailEnd: 'oval' },
  crossBoth: { dash: 'solid', width: 12700, headEnd: 'diamond', tailEnd: 'diamond' },
  invisible: { dash: 'solid', width: 12700, headEnd: 'none', tailEnd: 'none', invisible: true },
  dottedBidirectional: { dash: 'dash', width: 12700, headEnd: 'triangle', tailEnd: 'triangle' },
  thickBidirectional: { dash: 'solid', width: 25400, headEnd: 'triangle', tailEnd: 'triangle' },
  dottedCircleBoth: { dash: 'dash', width: 12700, headEnd: 'oval', tailEnd: 'oval' },
  thickCircleBoth: { dash: 'solid', width: 25400, headEnd: 'oval', tailEnd: 'oval' },
  dottedCrossBoth: { dash: 'dash', width: 12700, headEnd: 'diamond', tailEnd: 'diamond' },
  thickCrossBoth: { dash: 'solid', width: 25400, headEnd: 'diamond', tailEnd: 'diamond' },
  // The hollow triangle is a separate polygon laid over the end of the line (see renderEdge).
  generalization: { dash: 'solid', width: 12700, headEnd: 'none', tailEnd: 'none' },
  realization: { dash: 'dash', width: 12700, headEnd: 'none', tailEnd: 'none' },
};

/** Namespaces declared inline on the root `wpg:wgp` (self-contained, rule #3). */
const NS = {
  wpg: 'xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"',
  wps: 'xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"',
  wp: 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"',
  a: 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"',
  pic: 'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"',
  r: 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"',
  w: 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"',
};

export interface TranslateOptions {
  /** Fill color (hex, no `#`) for node shapes. */
  fill?: string;
  /** Line color (hex, no `#`) for node shapes and edges. */
  line?: string;
  /**
   * Maximum drawing width/height in EMU a diagram is scaled to fit, overriding
   * the {@link DEFAULT_MAX_DRAWING_CX}/{@link DEFAULT_MAX_DRAWING_CY} defaults
   * (Letter portrait, 1in margins, room left for a heading). Set this when the
   * export's actual page format/orientation/margins differ from that default
   * (`export_customization_SPEC.md` §2.4) — otherwise a diagram stays sized for
   * Letter portrait even though, say, A4 landscape was chosen, risking an
   * unwanted extra shrink or a page overflow. Taken as is: a caller deriving
   * the height from a page leaves the room for a heading itself (the CLI
   * keeps 0.75in). An unset one falls back to its own default independently.
   */
  maxDrawingCx?: number;
  maxDrawingCy?: number;
}

/** A rectangle in logical pixels. */
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Allocates the distinct `id` values a drawing needs. Word treats
 * `wp:docPr/@id` and every `cNvPr/@id` in the same drawing as one id space and
 * flags the document as corrupt on a collision, so a single counter feeds them
 * all. It is per-call so the translator stays a pure function.
 */
function createIdAllocator(): () => number {
  let next = 1;
  return () => next++;
}

/**
 * Validate a color as 6 hexadecimal digits, falling back to `fallback` when it
 * is not. Applied to every color that reaches an `a:srgbClr/@val` attribute:
 * `classDef` fills and the public {@link TranslateOptions} are both
 * user-controlled, and escaping alone would still let a bad value through into
 * the rendered XML.
 */
function hexColor(value: string | undefined, fallback: string): string {
  return value !== undefined && /^[0-9A-Fa-f]{6}$/.test(value) ? value.toUpperCase() : fallback;
}

/**
 * The paragraph of a text box drawn in the canvas (node, subgraph title, edge label): centered, no space
 * around it, single line spacing. The document's own default (1.08 in Pandoc's reference.docx) would make
 * a wrapped label taller than the box `layout.ts` sized for it.
 */
const CENTERED_BOX_PARAGRAPH =
  '<w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>';

/** Default node-text insets (EMU, unscaled): 0.1in left/right, 0.05in
 * top/bottom — Word's own defaults for a text-bearing shape. */
const NODE_TEXT_INSET_X = 91440;
const NODE_TEXT_INSET_Y = 45720;

/**
 * The full `wps:bodyPr` element Word emits for a text-bearing shape, with all
 * the attributes needed for the fill to render (a bare `<wps:bodyPr/>` makes
 * Word render the group as an empty gray rectangle).
 *
 * Insets scale with `scale` like everything else (`renderContent`'s doc
 * comment): left at a fixed 91440/45720 EMU regardless of how small `scale`
 * has made the surrounding box, a significantly scaled-down node's insets
 * alone can consume the entire box width, leaving no room to lay out the
 * text at all — found rendering a 3-subgraph diagram scaled to ~40%, where
 * every node's label rendered as blank (vertOverflow pushed it entirely
 * outside the visible box) until these insets scaled down too.
 */
function bodyPr(scale: number): string {
  const insX = Math.round(NODE_TEXT_INSET_X * scale);
  const insY = Math.round(NODE_TEXT_INSET_Y * scale);
  return [
    '<wps:bodyPr rot="0" spcFirstLastPara="0" vertOverflow="overflow" horzOverflow="overflow"',
    `  vert="horz" wrap="square" lIns="${insX}" tIns="${insY}" rIns="${insX}" bIns="${insY}"`,
    '  numCol="1" spcCol="0" rtlCol="0" fromWordArt="0" anchor="ctr" anchorCtr="0"',
    '  forceAA="0" compatLnSpc="1">',
    '  <a:prstTxWarp prst="textNoShape"><a:avLst/></a:prstTxWarp>',
    '  <a:noAutofit/>',
    '</wps:bodyPr>',
  ].join('\n');
}

/**
 * The `wps:style` element Word emits for a shape, referencing the document
 * theme. Required for the shape fill/line to render (the `a:solidFill`/`a:ln`
 * in `wps:spPr` alone are not enough — Word resolves the visual style from
 * these theme references).
 */
function style(): string {
  return [
    '<wps:style>',
    '  <a:lnRef idx="2"><a:schemeClr val="accent1"><a:shade val="15000"/></a:schemeClr></a:lnRef>',
    '  <a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef>',
    '  <a:effectRef idx="0"><a:schemeClr val="accent1"/></a:effectRef>',
    '  <a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef>',
    '</wps:style>',
  ].join('\n');
}

/**
 * Translate a flowchart + its layout into a self-contained WordprocessingML
 * paragraph (`w:p`) wrapping the drawing in the schema-required hierarchy.
 *
 * @param flowchart - The parsed flowchart AST.
 * @param layout - Layout result (node + subgraph coordinates) from `layout/layout.ts`.
 * @param options - Optional color overrides.
 * @returns A single XML string (a complete `w:p` paragraph), ready to inject
 *   into a Pandoc `RawBlock('openxml', ...)` (ADR 0002).
 */
export function translateToOoxml(
  flowchart: Flowchart,
  layout: LayoutResult,
  options: TranslateOptions = {},
): string {
  const fill = hexColor(options.fill, DEFAULT_FILL);
  const line = hexColor(options.line, DEFAULT_LINE);
  const nextId = createIdAllocator();
  const maxExtent = maxExtentOf(options);

  // `wp:docPr` shares its id space with the shapes below it, so it draws from
  // the same allocator and must be taken before the group is rendered.
  const docPrId = nextId();
  const routed = withLateralRoutes(layout, lateralRoutesOf(flowchart, layout));
  const bb = computeBoundingBox(routed.layout);
  // Every child coordinate is pre-multiplied by this factor (see
  // `renderContent`'s doc comment) instead of relying on an enclosing
  // group's chOff/chExt-vs-ext transform to apply it implicitly.
  const { scale } = scaledExtent(bb, maxExtent);
  const content = renderContent(flowchart, routed.layout, routed.routes, fill, line, nextId, scale);
  return wrapInParagraph(content, bb, docPrId, maxExtent);
}

function maxExtentOf(options: TranslateOptions): { cx: number; cy: number } {
  return { cx: options.maxDrawingCx ?? DEFAULT_MAX_DRAWING_CX, cy: options.maxDrawingCy ?? DEFAULT_MAX_DRAWING_CY };
}

/**
 * How the node labels fit the page, for the warning when a diagram became too small to read (TODO R2.3):
 * `fontPt`, their size in points as written in the `.docx` (the base 12 pt scaled down by the factor that
 * fits the diagram on the page), and `tooTall`, whether the content overflows the page more in height
 * than in width.
 */
export function nodeTextFit(layout: LayoutResult, options: TranslateOptions = {}): { fontPt: number; tooTall: boolean } {
  // Without the flowchart, lanes of a second link between two nodes (`lateralRoutesOf`) are not counted:
  // at most a few lane widths, which moves the scale by a hair.
  const bb = computeBoundingBox(layout);
  const maxExtent = maxExtentOf(options);
  const { scale } = scaledExtent(bb, maxExtent);
  return {
    fontPt: scaledFontSizeHalfPt(NODE_FONT_SIZE_HALFPT, scale) / 2,
    tooTall: bb.height / maxExtent.cy > bb.width / maxExtent.cx,
  };
}

/**
 * Render subgraphs + nodes + edges as siblings directly under the drawing
 * canvas (`wpc:wpc`, `wrapInParagraph`) — no enclosing root `wpg:wgp`.
 *
 * A `wpg:wgp`/`wpg:grpSp` is a real Word "Group" object: Word treats its
 * contents as one bundled unit on first click (double-click, or "Ungroup",
 * to select an individual shape inside it) and, per user report, visibly
 * doubles the selection outline (the canvas frame plus the group's own
 * boundary) around the whole diagram. Subgraphs don't use `wpg:grpSp` either
 * any more (`renderSubgraph`'s doc comment) — nothing in this translator's
 * output groups shapes at all now. `wpc:wpc` already accepts `wps:wsp`
 * directly per the OOXML schema, with no group needed to hold shapes
 * together as one drawing.
 *
 * Dropping the root group loses its chOff/chExt-vs-ext trick for scaling an
 * oversized diagram down to the page (`scaledExtent`) — that trick worked by
 * giving every descendant coordinate a *native* value and letting Word's
 * single group transform apply the visual shrink uniformly. Without a group,
 * `scale` is applied directly to every coordinate at emission time instead:
 * mathematically the same result (every descendant coordinate ends up
 * multiplied by the same factor either way), just computed here rather than
 * left to Word.
 */
function renderContent(
  flowchart: Flowchart,
  layout: LayoutResult,
  lateral: Map<number, LateralRoute>,
  fill: string,
  line: string,
  nextId: () => number,
  scale: number,
): string {
  const parts: string[] = [];

  // Pre-assign a unique numeric id to every node so connectors (stCxn/endCxn)
  // can reference the shape ids (the `wps:cNvPr id` attribute). Mermaid node
  // ids are arbitrary strings; the OOXML shape id must be a unique number.
  const nodeIds = new Map<string, number>();
  for (const node of flowchart.nodes) {
    nodeIds.set(node.id, nextId());
  }

  // Render subgraph titles (spec §6.1) as flat shapes, then nodes and edges.
  const renderedSubgraphs = new Set<string>();
  const containerIds = new Map<string, number>();
  for (const sg of flowchart.subgraphs) {
    parts.push(renderSubgraph(sg, flowchart, layout, renderedSubgraphs, nextId, scale, containerIds));
  }

  for (const node of flowchart.nodes) {
    const box = layout.nodes[node.id];
    if (!box) continue;
    // Per-node fill/stroke from classDef/style/`:::` take priority over the
    // global default (spec §6.3).
    // A folded subgraph keeps the colours of an open one, so it still reads as a group.
    const folded = node.shape === 'collapsedGroup';
    const nodeFill = hexColor(node.fill, folded ? SUBGRAPH_FILL : fill);
    const nodeLine = hexColor(node.stroke, folded ? SUBGRAPH_LINE : line);
    const nodeText = node.textColor === undefined ? undefined : hexColor(node.textColor, textColorFor(nodeFill));
    parts.push(
      renderNode(
        nodeIds.get(node.id)!,
        node.id,
        node.label,
        node.labelRuns,
        node.shape,
        box,
        nodeFill,
        nodeLine,
        scale,
        nodeText,
      ),
    );
  }

  const attachBox = attachBoxResolver(flowchart, layout);
  const names = edgeNames(flowchart);
  flowchart.edges.forEach((edge, i) => {
    const from = attachBox(edge.from);
    const to = attachBox(edge.to);
    if (!from || !to) return;
    const fromId = nodeIds.get(edge.from) ?? containerIds.get(edge.from);
    const toId = nodeIds.get(edge.to) ?? containerIds.get(edge.to);
    if (fromId === undefined || toId === undefined) return;
    const otherBoxes = otherBoxesOf(layout, edge);
    const around = lateral.get(i);
    const geometry: ConnectorGeometry = around
      ? { stSide: SITE[around.side], endSide: SITE[around.side], points: around.points, uTurnExit: OUTWARD_BY_SIDE[around.side] }
      : connectorGeometry(from, to, layout.edges[i] ?? [], otherBoxes, flowchart.direction);
    // Per-edge stroke color/width from `linkStyle` takes priority over the
    // global default (spec §6.3).
    const edgeLine = hexColor(edge.stroke, line);
    parts.push(renderEdge(fromId, toId, names[i]!, edge.type, geometry, edgeLine, edge.strokeWidth, nextId, scale));
    if (edge.label && edge.labelRuns) {
      parts.push(renderEdgeLabel(names[i]!, edge.labelRuns, geometry.points, [from, to, ...otherBoxes], nextId(), scale));
    }
  });

  return parts.join('\n');
}

/**
 * The name of each edge's connector, unique in the diagram: `A--B`, then `A--B (2)` for a second link between
 * the same two nodes. Its label is named after it (`A--B label`), the only trace in the document of which arrow
 * a label belongs to once someone has deleted or moved shapes in Word (ADR 0015, D2).
 */
function edgeNames(flowchart: Flowchart): string[] {
  const seen = new Map<string, number>();
  return flowchart.edges.map((edge) => {
    const name = `${edge.from}--${edge.to}`;
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return count === 1 ? name : `${name} (${count})`;
  });
}

/**
 * The box each link end attaches to, by Mermaid id. An end that is no node is a subgraph (`A --> S`): the
 * connector stops at its container's border. Connectors attach to an actor's or interface's figure, not to the wider box
 * that also holds its label. One object per node (cached): a self-loop is recognised by its two ends being
 * the same Box object.
 */
function attachBoxResolver(flowchart: Flowchart, layout: LayoutResult): (id: string) => Box | undefined {
  const figures = new Map<string, FigureShape>();
  for (const n of flowchart.nodes) if (isFigureShape(n.shape)) figures.set(n.id, n.shape);
  const attachBoxes = new Map<string, Box>();
  return (id) => {
    const box = layout.nodes[id];
    if (!box) return layout.subgraphs[id];
    const figure = figures.get(id);
    if (!figure) return box;
    let attach = attachBoxes.get(id);
    if (!attach) {
      attach = figureConnectBox(figure, box);
      attachBoxes.set(id, attach);
    }
    return attach;
  };
}

/**
 * Every node's box but the link's own two, i.e. what its connector must NOT be drawn through — see
 * connectorGeometry's doc comment for why this is checked geometrically rather than trusted from Dagre's
 * point count.
 */
function otherBoxesOf(layout: LayoutResult, edge: { from: string; to: string }): Box[] {
  return Object.entries(layout.nodes)
    .filter(([id]) => id !== edge.from && id !== edge.to)
    .map(([, box]) => box);
}

/** The direction a connector leaves a box by each side. */
const OUTWARD_BY_SIDE: Readonly<Record<BoxSide, Direction>> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

/** The links drawn round their two nodes because an earlier link already joins them (`parallel-edges.ts`). */
function lateralRoutesOf(flowchart: Flowchart, layout: LayoutResult): Map<number, LateralRoute> {
  const attachBox = attachBoxResolver(flowchart, layout);
  return lateralRoutes({
    edges: flowchart.edges,
    box: (id) => (layout.nodes[id] ? attachBox(id) : undefined),
    obstacles: Object.values(layout.nodes),
    direction: flowchart.direction,
    routeOf: (i) => {
      const edge = flowchart.edges[i]!;
      const from = attachBox(edge.from);
      const to = attachBox(edge.to);
      if (!from || !to) return [];
      return connectorGeometry(from, to, layout.edges[i] ?? [], otherBoxesOf(layout, edge), flowchart.direction).points;
    },
    gap: LANE_GAP_PX,
  });
}

/**
 * Wrap a `wpg:wgp` group in the schema-required paragraph hierarchy so Word
 * accepts the fragment as a drawing:
 * `w:p -> w:r -> w:drawing -> wp:inline -> a:graphic -> a:graphicData ->
 * wpc:wpc -> [shapes]`.
 *
 * The drawing is **inline** (spec §5.3), so it flows with the surrounding text
 * instead of floating over it, and it sits inside a drawing canvas (`wpc:wpc`)
 * — the container Word itself uses for a set of shapes, hence the
 * `wordprocessingCanvas` `a:graphicData` URI. Content's top-level shapes are
 * direct children of the canvas rather than wrapped in a `wpg:wgp` group
 * (`renderContent`'s doc comment) — `wpc:wpc`'s content model accepts
 * `wps:wsp`/`wpg:grpSp` directly, no enclosing group required — so the
 * `wpg`/`wps`/`pic`/`r` namespaces those children need are declared here,
 * on the canvas, instead of on a root group element that no longer exists.
 */
function wrapInParagraph(
  content: string,
  bb: { width: number; height: number },
  docPrId: number,
  maxExtent: { cx: number; cy: number } = { cx: DEFAULT_MAX_DRAWING_CX, cy: DEFAULT_MAX_DRAWING_CY },
): string {
  const { cx, cy } = scaledExtent(bb, maxExtent);
  return [
    `<w:p ${NS.w}>`,
    '  <w:r>',
    '    <w:drawing>',
    `      <wp:inline ${NS.wp} distT="0" distB="0" distL="0" distR="0">`,
    `        <wp:extent cx="${cx}" cy="${cy}"/>`,
    '        <wp:effectExtent l="0" t="0" r="0" b="0"/>',
    `        <wp:docPr id="${docPrId}" name="Diagram ${docPrId}"/>`,
    '        <wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>',
    `        <a:graphic ${NS.a}>`,
    '          <a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas">',
    `            <wpc:wpc xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas" ${NS.wpg} ${NS.wps} ${NS.pic} ${NS.r}>`,
    '              <wpc:bg><a:solidFill><a:prstClr val="white"/></a:solidFill></wpc:bg>',
    '              <wpc:whole/>',
    content,
    '            </wpc:wpc>',
    '          </a:graphicData>',
    '        </a:graphic>',
    '      </wp:inline>',
    '    </w:drawing>',
    '  </w:r>',
    '</w:p>',
  ].join('\n');
}

/** The native (unscaled) EMU size of the drawing frame: the content's bounding box, never empty. */
function nativeExtent(bb: { width: number; height: number }): { cx: number; cy: number } {
  return { cx: Math.max(1, Math.round(bb.width * EMU_PER_PX)), cy: Math.max(1, Math.round(bb.height * EMU_PER_PX)) };
}

/**
 * Convert a pixel bounding box to the EMU extent of the drawing frame, scaled
 * down uniformly if it would not fit the usable page area. Returns the scale
 * factor so the group's `a:ext` can shrink in step with `wp:extent` while its
 * `a:chExt` stays in native coordinates.
 */
function scaledExtent(
  bb: { width: number; height: number },
  maxExtent: { cx: number; cy: number } = { cx: DEFAULT_MAX_DRAWING_CX, cy: DEFAULT_MAX_DRAWING_CY },
): {
  cx: number;
  cy: number;
  scale: number;
} {
  const { cx: nativeCx, cy: nativeCy } = nativeExtent(bb);
  const scale = Math.min(1, maxExtent.cx / nativeCx, maxExtent.cy / nativeCy);
  return {
    cx: Math.max(1, Math.round(nativeCx * scale)),
    cy: Math.max(1, Math.round(nativeCy * scale)),
    scale,
  };
}

/**
 * Render a subgraph's title as a plain top-level `wps:wsp` text box (spec
 * §6.1), positioned with the same absolute (pre-scaled) coordinates as a
 * node rather than nested in a `wpg:grpSp` group. Nested subgraphs are
 * rendered recursively, each contributing its own flat title box.
 *
 * Not wrapped in a group any more (found 2026-09-02, alongside dropping the
 * root `wpg:wgp` — `renderContent`'s doc comment): a subgraph never actually
 * groups real content in the first place — member nodes are always rendered
 * as separate top-level shapes at absolute coordinates (`renderContent`'s
 * node loop), never nested inside the subgraph's own group — so the
 * `wpg:grpSp` here only ever held a single title textbox positioned at
 * (0,0) local to it. That's not just redundant, it's actively broken
 * without a `wpg:wgp` ancestor: verified directly (2026-09-02) that
 * LibreOffice renders a `wpg:grpSp` nested directly under `wpc:wpc` (no
 * enclosing `wpg:wgp`) at the wrong position — its declared `a:off` is not
 * honored — while the exact same title rendered as a plain top-level
 * `wps:wsp` at the equivalent absolute coordinates lands correctly. A flat
 * shape sidesteps the whole question, and needs no group logic at all.
 */
function renderSubgraph(
  sg: Subgraph,
  flowchart: Flowchart,
  layout: LayoutResult,
  rendered: Set<string>,
  nextId: () => number,
  scale: number,
  containerIds: Map<string, number>,
): string {
  if (rendered.has(sg.id)) return '';
  rendered.add(sg.id);

  const box = layout.subgraphs[sg.id];
  if (!box) return '';
  const x = Math.round(box.x * EMU_PER_PX * scale);
  const y = Math.round(box.y * EMU_PER_PX * scale);
  const w = Math.max(1, Math.round(box.width * EMU_PER_PX * scale));
  const h = Math.max(1, Math.round(box.height * EMU_PER_PX * scale));
  const safeTitle = escapeXml(sg.title);
  const insX = Math.round(NODE_TEXT_INSET_X * scale);

  const parts: string[] = [];

  // Cluster container: a full-size box behind the title/nodes (spec §6.1,
  // "fidelity to the Mermaid preview" — Mermaid's own renderer draws a
  // visible rect around a subgraph's members, this translator's box used to
  // draw only the floating title below with `noFill`/`ln w="0"`, see git
  // history around 2026-09-03). Neutral gray, not the node fill/line colors,
  // matching Mermaid's own convention of a cluster border that reads as
  // "container", not "another node" -- and dashed, also matching Mermaid's
  // default subgraph border style. Rendered first (behind, per emission
  // order = z-order in this format) so it never occludes member nodes/edges,
  // which are drawn later in `renderContent`.
  // Its shape id is kept: a link to the subgraph (`A --> S`) attaches its connector to this box. Like a
  // node, it carries the subgraph's Mermaid id in `name` and its title as alt text (see renderNode).
  const containerId = nextId();
  containerIds.set(sg.id, containerId);
  parts.push('  <wps:wsp>');
  parts.push(`    <wps:cNvPr id="${containerId}" name="${escapeXml(sg.id)}"${safeTitle ? ` descr="${safeTitle}"` : ''}/>`);
  parts.push('    <wps:cNvSpPr/>');
  parts.push('    <wps:spPr>');
  parts.push('      <a:xfrm>');
  parts.push(`        <a:off x="${x}" y="${y}"/>`);
  parts.push(`        <a:ext cx="${w}" cy="${h}"/>`);
  parts.push('      </a:xfrm>');
  parts.push('      <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>');
  parts.push(`      <a:solidFill><a:srgbClr val="${SUBGRAPH_FILL}"><a:alpha val="40000"/></a:srgbClr></a:solidFill>`);
  parts.push(
    `      <a:ln w="${SUBGRAPH_BORDER_WIDTH_EMU}"><a:solidFill><a:srgbClr val="${SUBGRAPH_LINE}"/></a:solidFill>` +
      '<a:prstDash val="dash"/></a:ln>',
  );
  parts.push('    </wps:spPr>');
  parts.push('    <wps:bodyPr/>');
  parts.push('  </wps:wsp>');

  parts.push('  <wps:wsp>');
  parts.push(`    <wps:cNvPr id="${nextId()}" name="${safeTitle}"/>`);
  parts.push('    <wps:cNvSpPr/>');
  parts.push('    <wps:spPr>');
  parts.push('      <a:xfrm>');
  parts.push(`        <a:off x="${x}" y="${y}"/>`);
  parts.push(`        <a:ext cx="${w}" cy="${Math.round(SUBGRAPH_TITLE_HEIGHT * EMU_PER_PX * scale)}"/>`);
  parts.push('      </a:xfrm>');
  parts.push('      <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>');
  parts.push('      <a:noFill/>');
  parts.push('      <a:ln w="0"><a:noFill/></a:ln>');
  parts.push('    </wps:spPr>');
  parts.push('    <wps:txbx>');
  parts.push('      <w:txbxContent>');
  parts.push('        <w:p>');
  parts.push(`          ${CENTERED_BOX_PARAGRAPH}`);
  parts.push('          <w:r>');
  parts.push(
    `            <w:rPr><w:color w:val="000000"/><w:sz w:val="${scaledFontSizeHalfPt(SUBGRAPH_TITLE_FONT_SIZE_HALFPT, scale)}"/></w:rPr>`,
  );
  parts.push(`            <w:t xml:space="preserve">${safeTitle}</w:t>`);
  parts.push('          </w:r>');
  parts.push('        </w:p>');
  parts.push('      </w:txbxContent>');
  parts.push('    </wps:txbx>');
  parts.push(
    `    <wps:bodyPr lIns="${insX}" tIns="0" rIns="${insX}" bIns="0" anchor="ctr" anchorCtr="0"/>`,
  );
  parts.push('  </wps:wsp>');

  // Nested subgraphs, each its own flat title box.
  for (const childId of sg.subgraphIds) {
    const child = flowchart.subgraphs.find((s) => s.id === childId);
    if (child) parts.push(renderSubgraph(child, flowchart, layout, rendered, nextId, scale, containerIds));
  }

  return parts.join('\n');
}

/**
 * The `a:custGeom` of an `actor` (UML stick figure) or `interface` (small circle) node: the circle is filled, the rest open
 * strokes, the text area is the part of the box below the figure, and the four connection sites are the
 * box's edge midpoints (same order as the presets: top, left, bottom, right). Coordinates are absolute EMU
 * for the box as generated; resizing the shape in Word stretches the figure like any custom shape.
 */
function figureGeometryXml(shape: FigureShape, w: number, h: number): string {
  const f = labelledFigure(shape, w, h);
  const n = (v: number): number => Math.round(v);
  const { cx, cy, r } = f.head;
  const strokes = f.strokes
    .map((points) => {
      const [first, ...rest] = points as [FigurePoint, ...FigurePoint[]];
      return [
        `          <a:moveTo><a:pt x="${n(first.x)}" y="${n(first.y)}"/></a:moveTo>`,
        ...rest.map((p) => `          <a:lnTo><a:pt x="${n(p.x)}" y="${n(p.y)}"/></a:lnTo>`),
      ].join('\n');
    })
    .join('\n');
  const angles = ['16200000', '10800000', '5400000', '0'];
  // Sites and text area are ratios of the shape's own size (`*/ w x W`), not absolute EMU: LibreOffice reads
  // absolute values in a 21600-unit space, which hid the label and sent glued connectors to the wrong point.
  const sites = f.sites.map((p, i) => `<a:gd name="cx${i}" fmla="*/ w ${n(p.x)} ${w}"/><a:gd name="cy${i}" fmla="*/ h ${n(p.y)} ${h}"/>`).join('');
  return [
    '      <a:custGeom>',
    '        <a:avLst/>',
    `        <a:gdLst><a:gd name="textTop" fmla="*/ h ${n(f.textTop)} ${h}"/>${sites}</a:gdLst>`,
    '        <a:ahLst/>',
    '        <a:cxnLst>',
    ...f.sites.map((_, i) => `          <a:cxn ang="${angles[i]}"><a:pos x="cx${i}" y="cy${i}"/></a:cxn>`),
    '        </a:cxnLst>',
    '        <a:rect l="l" t="textTop" r="r" b="b"/>',
    '        <a:pathLst>',
    `          <a:path w="${w}" h="${h}">`,
    `          <a:moveTo><a:pt x="${n(cx - r)}" y="${n(cy)}"/></a:moveTo>`,
    `          <a:arcTo wR="${n(r)}" hR="${n(r)}" stAng="10800000" swAng="21600000"/>`,
    '          <a:close/>',
    '          </a:path>',
    ...(strokes === '' ? [] : [`          <a:path w="${w}" h="${h}" fill="none">`, strokes, '          </a:path>']),
    '        </a:pathLst>',
    '      </a:custGeom>',
  ].join('\n');
}

/**
 * Render a single node as a `wps:wsp` (wordprocessing shape).
 *
 * `mermaidId` is stored in `cNvPr/name`, the label in `cNvPr/descr`. `descr` is the shape's Alt Text,
 * which screen readers announce, so it gets what the shape says. `name` is the one other place that
 * reaches the Word add-in reading the shape back: a `.docx` from the CLI opens in compatibility mode,
 * where Word gives a drawing canvas as VML with only `name` (the shape's `id`) and `descr` (its `alt`);
 * `title` and an `a:extLst` survive a save but not that form (measured on Word 16.0.20625, 2026-12-06,
 * `docs/specs/04-roadmap-and-open-decisions.md` §5.2). The CLI makes names unique across the document
 * by appending the shape's id (`A`, then `A 12`), as Word names its own shapes.
 */
function renderNode(
  id: number,
  mermaidId: string,
  label: string,
  labelRuns: LabelToken[],
  shape: NodeShape,
  box: Box,
  fill: string,
  line: string,
  scale: number,
  textColorOverride?: string,
): string {
  const x = Math.round(box.x * EMU_PER_PX * scale);
  const y = Math.round(box.y * EMU_PER_PX * scale);
  const w = Math.max(1, Math.round(box.width * EMU_PER_PX * scale));
  const h = Math.max(1, Math.round(box.height * EMU_PER_PX * scale));
  const prst = PRST_BY_SHAPE[shape] ?? 'rect';
  const flipAttr = MIRRORED_SHAPES.has(shape) ? ' flipH="1"' : '';
  const safeLabel = escapeXml(label);
  const safeMermaidId = escapeXml(mermaidId);
  // The label sits below the figure, on the page: dark text whatever the figure's fill.
  const textColor = textColorOverride ?? (isFigureShape(shape) ? '000000' : textColorFor(fill));
  const geometry = isFigureShape(shape) ? figureGeometryXml(shape, w, h) : `      <a:prstGeom prst="${prst}"><a:avLst/></a:prstGeom>`;

  return [
    '  <wps:wsp>',
    `    <wps:cNvPr id="${id}" name="${safeMermaidId}"${safeLabel ? ` descr="${safeLabel}"` : ''}/>`,
    '    <wps:cNvSpPr/>',
    '    <wps:spPr>',
    `      <a:xfrm${flipAttr}>`,
    `        <a:off x="${x}" y="${y}"/>`,
    `        <a:ext cx="${w}" cy="${h}"/>`,
    '      </a:xfrm>',
    geometry,
    `      <a:solidFill><a:srgbClr val="${fill}"/></a:solidFill>`,
    `      <a:ln w="${scaledLineWidth(12700, scale)}" cap="flat" cmpd="sng" algn="ctr">`,
    `        <a:solidFill><a:srgbClr val="${line}"/></a:solidFill>`,
    '        <a:prstDash val="solid"/>',
    '      </a:ln>',
    '    </wps:spPr>',
    style(),
    '    <wps:txbx>',
    '      <w:txbxContent>',
    // <w:spacing w:before="0" w:after="0"/> overrides Pandoc's reference.docx
    // docDefaults (w:pPrDefault -> w:spacing w:after="200", i.e. 10pt after
    // every paragraph unless overridden). Found from a real Word screenshot
    // (2026-09-02): with `anchor="ctr"` centering the whole paragraph box —
    // including that trailing 10pt nothing renders into — the visible glyphs
    // sat noticeably higher than centered, a bigger gap below the text than
    // above it. No w:before default exists to match, so the extra space was
    // one-sided rather than at least being symmetric.
    '        <w:p>',
    `          ${CENTERED_BOX_PARAGRAPH}`,
    renderLabelRuns(labelRuns, textColor, scaledFontSizeHalfPt(NODE_FONT_SIZE_HALFPT, scale)),
    '        </w:p>',
    '      </w:txbxContent>',
    '    </wps:txbx>',
    bodyPr(scale),
    '  </wps:wsp>',
  ].join('\n');
}

/**
 * The `wps:style` element Word emits for a connector, referencing the document
 * theme. Unlike a shape, a connector has no fill (`fillRef idx="0"`) and uses
 * the text-1 font (`fontRef val="tx1"`).
 */
function connectorStyle(): string {
  return [
    '<wps:style>',
    '  <a:lnRef idx="2"><a:schemeClr val="accent1"/></a:lnRef>',
    '  <a:fillRef idx="0"><a:schemeClr val="accent1"/></a:fillRef>',
    '  <a:effectRef idx="1"><a:schemeClr val="accent1"/></a:effectRef>',
    '  <a:fontRef idx="minor"><a:schemeClr val="tx1"/></a:fontRef>',
    '</wps:style>',
  ].join('\n');
}

/**
 * Connection-site indices for the built-in preset geometries used here (rect,
 * roundRect, diamond, ellipse, can): 0=top, 1=left, 2=bottom, 3=right —
 * counter-clockwise from the top, 0-based.
 *
 * Corrected 2026-09-02 (previously `{ top: 0, right: 1, bottom: 2, left: 3 }`,
 * i.e. right/left swapped). The only empirical check this ever had
 * (`tools/word-reference/`) used a *vertical* connector between two stacked
 * rectangles, which only exercises idx 0 (top) and 2 (bottom) — the
 * right/left half of the mapping was never actually tested, just assumed
 * clockwise-from-top by symmetry. That assumption was wrong: decoded
 * directly from LibreOffice's `oox-drawingml-cs-presets` (its own mirror of
 * Microsoft's official `presetShapeDefinitions.xml`, per
 * https://learn.microsoft.com/en-us/archive/blogs/openspecification/how-to-use-the-presetshapedefinitions-xml-file-and-fun-with-drawingml),
 * both `rect` and `diamond`'s `GluePoints` (OOXML `cxnLst` equivalent) list
 * connection sites in the order top(0)/left/(1)/bottom(2)/right(3) — the
 * same for both shapes, so this isn't diamond-specific.
 *
 * This only affects the `idx` we *stamp* on `stCxn`/`endCxn` (the magnetic
 * attachment Word uses to keep a connector attached to a shape when it's
 * dragged, and — per user report — appears to influence initial rendering
 * too); the connector's own drawn path (`bentConnectorGeometry`/
 * `straightConnectorGeometry`) is a literal point list computed by
 * `sitePoint()` below, unaffected by this constant and geometrically correct
 * either way. That's why the old (wrong) mapping never produced a visibly
 * broken connector in LibreOffice — LibreOffice drew the literal path we
 * provided (no longer so for a routed connector: LibreOffice 26.8 redraws it
 * between its two sites itself, free-form path or elbow alike, measured
 * 2026-11-24) — but did in a real Word, which appears to prefer its own
 * connection-site semantics over the static geometry for at least some
 * shapes/paths. Not independently re-verified against a real Word document
 * with a horizontal connector (`tools/word-reference/` only has the vertical
 * case) — flagged in TODO.md.
 */
const SITE = { top: 0, right: 3, bottom: 2, left: 1 } as const;

/** The point where a connector attaches to a box for a given connection site. */
function sitePoint(box: Box, side: number): { x: number; y: number } {
  switch (side) {
    case SITE.right:
      return { x: box.x + box.width, y: box.y + box.height / 2 };
    case SITE.bottom:
      return { x: box.x + box.width / 2, y: box.y + box.height };
    case SITE.left:
      return { x: box.x, y: box.y + box.height / 2 };
    case SITE.top:
    default:
      return { x: box.x + box.width / 2, y: box.y };
  }
}

/** Which connection sites a connector leaves and arrives by (spec §6.2 magnetic connectors). */
function chooseSides(from: Box, to: Box, direction: Flowchart['direction']): { stSide: number; endSide: number } {
  const { start, end } = facingSides(from, to, direction);
  return { stSide: SITE[start], endSide: SITE[end] };
}

/**
 * The waypoints of Dagre's route that lie between the two connection sites: past
 * the side the link leaves by, and before the one it arrives at. Dagre computes
 * its route from the box's outline, not from the middle of the side chosen here,
 * so with close ranks its first or last points can sit level with the box, and
 * a line through them would cross it.
 */
function waypointsBetween(
  waypoints: LayoutPoint[],
  start: LayoutPoint,
  exit: Direction,
  end: LayoutPoint,
  entry: Direction,
): LayoutPoint[] {
  const outside = (p: LayoutPoint, site: LayoutPoint, facing: Direction): boolean =>
    (p.x - site.x) * facing.x + (p.y - site.y) * facing.y > 0;
  const first = waypoints.findIndex((p) => outside(p, start, exit));
  if (first < 0) return [];
  let last = waypoints.length;
  while (last > first && !outside(waypoints[last - 1]!, end, entry)) last--;
  return waypoints.slice(first, last);
}

/**
 * Which connection site a point sits closest to, by perpendicular distance
 * to each of the box's 4 sides (extended as infinite lines, not clamped to
 * the segment) — used for a self-loop's connection sites, where the point
 * isn't the sitePoint()-computed midpoint of a side but one of Dagre's own
 * loop-route endpoints (still on the box's perimeter, just not centered).
 */
function nearestSite(box: Box, point: { x: number; y: number }): number {
  const distances: Array<[number, number]> = [
    [SITE.top, Math.abs(point.y - box.y)],
    [SITE.bottom, Math.abs(point.y - (box.y + box.height))],
    [SITE.left, Math.abs(point.x - box.x)],
    [SITE.right, Math.abs(point.x - (box.x + box.width))],
  ];
  distances.sort((a, b) => a[1] - b[1]);
  return distances[0]![0];
}

/** A connector's full route, in pixel space. */
interface ConnectorGeometry {
  stSide: number;
  endSide: number;
  /** Every point the connector passes through, start to end, in order. */
  points: { x: number; y: number }[];
  /**
   * Set when `points` is a squared-off detour drawn as Word's own elbow connector
   * ({@link elbowRoute}): the direction it leaves its source.
   */
  elbowExit?: Direction;
  /**
   * Set when `points` is a U leaving and entering by the same side ({@link lateralRoutesOf}), drawn as
   * Word's own `bentConnector3` ({@link uTurnConnectorGeometry}): the direction it leaves its source.
   */
  uTurnExit?: Direction;
}

/** Whether point (x,y) falls within (or on the boundary of) a box. */
function pointInBox(x: number, y: number, box: Box): boolean {
  return x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
}

/** Whether segments (a1,a2) and (b1,b2) cross (standard orientation test). */
function segmentsIntersect(
  a1: { x: number; y: number },
  a2: { x: number; y: number },
  b1: { x: number; y: number },
  b2: { x: number; y: number },
): boolean {
  const ccw = (p: { x: number; y: number }, q: { x: number; y: number }, r: { x: number; y: number }) =>
    (r.y - p.y) * (q.x - p.x) > (q.y - p.y) * (r.x - p.x);
  return ccw(a1, b1, b2) !== ccw(a2, b1, b2) && ccw(a1, a2, b1) !== ccw(a1, a2, b2);
}

/** Whether the segment (x1,y1)-(x2,y2) passes through the given box at all. */
function segmentIntersectsBox(x1: number, y1: number, x2: number, y2: number, box: Box): boolean {
  if (pointInBox(x1, y1, box) || pointInBox(x2, y2, box)) return true;
  const p1 = { x: x1, y: y1 };
  const p2 = { x: x2, y: y2 };
  const { x: left, y: top } = box;
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  const corners = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
  for (let i = 0; i < 4; i++) {
    if (segmentsIntersect(p1, p2, corners[i]!, corners[(i + 1) % 4]!)) return true;
  }
  return false;
}

/**
 * Compute where a connector between two boxes actually starts and ends, i.e.
 * on the boxes' perimeter (the connection site), not their centers — the
 * `a:xfrm` off/ext must match what the connector visually is, or Word draws a
 * line straight through the shape interiors instead of stopping at their edges.
 *
 * `dagrePoints` is the route Dagre computed for this edge (`LayoutResult.edges`)
 * and `otherBoxes` is every OTHER node's box (not this edge's own source/
 * target). The straight line between the two connection sites is used as-is
 * UNLESS it actually passes through one of `otherBoxes` — only then does the
 * connector bend, reusing Dagre's own interior waypoints as the detour.
 *
 * This is deliberately a real geometric test rather than trusting Dagre's
 * point count as a proxy for "needs routing": Dagre hands back more than the
 * usual 3 points (a start, one stylistic mid-rank point, and an end — even
 * for two directly-adjacent, unobstructed nodes) for an edge that crosses a
 * *subgraph cluster* boundary too, not only for one that skips a rank. Empty
 * `otherBoxes`, or a straight line that clears everything, means the simple
 * two-point path — matching what this translator always emitted before edge
 * routing existed, with no dependency on Dagre's point count at all.
 */
function connectorGeometry(
  from: Box,
  to: Box,
  dagrePoints: LayoutPoint[],
  otherBoxes: Box[],
  direction: Flowchart['direction'],
): ConnectorGeometry {
  // A self-loop (`A --> A`): `from`/`to` are the exact same Box object here
  // (both looked up as `layout.nodes[edge.from]`/`layout.nodes[edge.to]` from
  // the same id in renderContent, never cloned) — a reliable proxy for
  // "same node" without threading the Mermaid id through this function too.
  // chooseSides()/sitePoint() below assume two *different* boxes and pick a
  // side from their relative position; for identical boxes that degenerates
  // to dx=dy=0, always resolving to "top -> bottom" — a straight line
  // through the node's own interior, not a loop, found by real-render audit
  // (2026-09-04, punch list item 5). Dagre already computes a real loop
  // bulging away from the node for a self-edge (verified across TD/LR/BT/RL
  // -- the bulge direction rotates with rankdir, but both ends always land
  // on the node's own perimeter), so a self-loop uses those points verbatim
  // instead of ever calling chooseSides()/sitePoint().
  if (from === to) {
    const start = dagrePoints[0]!;
    const end = dagrePoints[dagrePoints.length - 1]!;
    return {
      stSide: nearestSite(from, start),
      endSide: nearestSite(to, end),
      points: dagrePoints.map((p) => ({ x: p.x, y: p.y })),
    };
  }

  const { stSide, endSide } = chooseSides(from, to, direction);
  const start = sitePoint(from, stSide);
  const end = sitePoint(to, endSide);
  const exit = EXIT_BY_SITE[stSide]!;
  const rawWaypoints =
    dagrePoints.length > 2 ? waypointsBetween(dagrePoints.slice(1, -1), start, exit, end, EXIT_BY_SITE[endSide]!) : [];
  const clear = (a: { x: number; y: number }, b: { x: number; y: number }): boolean =>
    !otherBoxes.some((box) => segmentIntersectsBox(a.x, a.y, b.x, b.y, box));
  if (rawWaypoints.length === 0 || clear(start, end)) return { stSide, endSide, points: [start, end] };
  const elbow = elbowRoute(start, end, exit, rawWaypoints, clear);
  if (elbow) return { stSide, endSide, points: elbow, elbowExit: exit };
  return { stSide, endSide, points: [start, ...rawWaypoints, end] };
}

/** The direction a connector leaves a box from each connection site. */
const EXIT_BY_SITE: Readonly<Record<number, Direction>> = {
  [SITE.top]: { x: 0, y: -1 },
  [SITE.right]: { x: 1, y: 0 },
  [SITE.bottom]: { x: 0, y: 1 },
  [SITE.left]: { x: -1, y: 0 },
};

/**
 * The `a:prstGeom`/`a:xfrm` for a straight two-point connector — the common
 * case, byte-identical to what this translator emitted before edge routing
 * existed.
 */
function straightConnectorGeometry(startX: number, startY: number, endX: number, endY: number): string {
  // `a:xfrm` is a top-left box, so a connector running right-to-left or
  // bottom-to-top has to be flipped for the arrow head to land on the target.
  const flipH = endX < startX ? ' flipH="1"' : '';
  const flipV = endY < startY ? ' flipV="1"' : '';
  return [
    `      <a:xfrm${flipH}${flipV}>`,
    `        <a:off x="${Math.min(startX, endX)}" y="${Math.min(startY, endY)}"/>`,
    `        <a:ext cx="${Math.abs(endX - startX)}" cy="${Math.abs(endY - startY)}"/>`,
    '      </a:xfrm>',
    '      <a:prstGeom prst="line">',
    '        <a:avLst/>',
    '      </a:prstGeom>',
  ].join('\n');
}

/**
 * The `a:custGeom`/`a:xfrm` for a connector Dagre routed around an
 * intermediate rank's nodes (spec §9 "0 croisement de flèches") when no
 * squared-off elbow ({@link elbowRoute}) stays clear of the nodes: an explicit
 * `moveTo`/`lnTo*` path through every waypoint. It is the fallback because
 * Word loads a connector with a custom geometry as a free-form shape and drops
 * its `stCxn`/`endCxn` (measured on Word 16.0.20625 by the agent benchmark),
 * so the line no longer follows its nodes; the elbow keeps that attachment.
 *
 * The path's own coordinate space is set to exactly the shape's EMU extent
 * (`w`/`h` on `a:path` equal to `a:ext`'s `cx`/`cy`), so every path point can
 * be a plain EMU offset from the bounding box's top-left with no extra scale
 * factor to track.
 */
function bentConnectorGeometry(points: { x: number; y: number }[]): string {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const w = Math.max(1, Math.max(...xs) - minX);
  const h = Math.max(1, Math.max(...ys) - minY);
  const [first, ...rest] = points;

  return [
    `      <a:xfrm>`,
    `        <a:off x="${minX}" y="${minY}"/>`,
    `        <a:ext cx="${w}" cy="${h}"/>`,
    '      </a:xfrm>',
    '      <a:custGeom>',
    '        <a:avLst/>',
    '        <a:gdLst/>',
    '        <a:ahLst/>',
    '        <a:cxnLst/>',
    '        <a:rect l="0" t="0" r="0" b="0"/>',
    '        <a:pathLst>',
    `          <a:path w="${w}" h="${h}">`,
    `            <a:moveTo><a:pt x="${first!.x - minX}" y="${first!.y - minY}"/></a:moveTo>`,
    ...rest.map((p) => `            <a:lnTo><a:pt x="${p.x - minX}" y="${p.y - minY}"/></a:lnTo>`),
    '          </a:path>',
    '        </a:pathLst>',
    '      </a:custGeom>',
  ].join('\n');
}

/**
 * Render an edge as a `wps:wsp` connector (with `wps:cNvCnPr`), following the
 * route Dagre computed (`dagrePoints`, from `LayoutResult.edges`) when the
 * straight line between the two connection sites would actually cross
 * another node — see {@link connectorGeometry}: squared off as Word's own
 * elbow connector when that stays clear ({@link elbowConnectorGeometry}),
 * Dagre's polyline otherwise ({@link bentConnectorGeometry}).
 *
 * `cNvPr/name` is set to `"{mermaidFromId}--{mermaidToId}"` ({@link edgeNames}) rather than a
 * generic label (spec follow-up, `docs/specs/FUTURE_docx2mermaid_SPEC.md` §4) — no
 * downside here, unlike node `name`: connectors don't currently carry a
 * friendlier alternative Word would otherwise show in its Selection Pane.
 *
 * A self-loop (`A --> A`) is declared `wps:cNvSpPr` (a plain shape) instead
 * of `wps:cNvCnPr` (a connector), even though its geometry (custom, from
 * {@link connectorGeometry}'s dedicated self-loop branch) is identical
 * either way — found by real-render audit (2026-09-04, punch list item 5):
 * LibreOffice **discards** a `wps:cNvCnPr` shape's own `a:custGeom`/`a:xfrm`
 * entirely and substitutes its own computed path once `stCxn`/`endCxn` name
 * the *same* shape id, whether at the same connection index (collapses to
 * an invisible zero-length line — the original bug) or two different ones
 * (a visible but unrelated auto-routed shape, ignoring the real Dagre loop
 * geometry). A plain shape's `a:custGeom` is never second-guessed this way
 * — same rendering path already trusted for a routed edge between two
 * *different* shapes (`bentConnectorGeometry`'s own doc comment) — so a
 * self-loop uses it too, verified end to end against a real LibreOffice
 * render (the "audit" — no prior attempt existed to compare against). The
 * accepted tradeoff: a self-loop won't visually follow its node if the node
 * is later dragged in Word (no real `stCxn`/`endCxn` magnetic attachment,
 * since there is nothing meaningfully different to attach the two ends
 * *to* on the very same shape) — far better than the alternatives above.
 */
function renderEdge(
  fromId: number,
  toId: number,
  name: string,
  type: EdgeType,
  geometry: ConnectorGeometry,
  line: string,
  strokeWidthPx: number | undefined,
  nextId: () => number,
  scale: number,
): string {
  const lineStyle = LINE_STYLE_BY_EDGE[type] ?? LINE_STYLE_BY_EDGE.arrow!;
  // `linkStyle N stroke-width:Npx` overrides the type's default line weight
  // (spec §6.3); px -> EMU the same way every other coordinate in the AST is
  // converted, not pre-scaled here since `scaledLineWidth` below applies the
  // diagram's overall `scale` uniformly to whichever width wins.
  const baseWidthEmu =
    strokeWidthPx !== undefined ? Math.max(1, Math.round(strokeWidthPx * EMU_PER_PX)) : lineStyle.width;
  const { stSide, endSide, points, elbowExit, uTurnExit } = geometry;
  const emuPoints = points.map((p) => ({
    x: Math.round(p.x * EMU_PER_PX * scale),
    y: Math.round(p.y * EMU_PER_PX * scale),
  }));

  // Rounding each coordinate the same way keeps an elbow route's segments axis-aligned in EMU.
  const shapeGeometry =
    emuPoints.length === 2
      ? straightConnectorGeometry(emuPoints[0]!.x, emuPoints[0]!.y, emuPoints[1]!.x, emuPoints[1]!.y)
      : uTurnExit
        ? uTurnConnectorGeometry(emuPoints as UTurnRoute, uTurnExit)
        : elbowExit
          ? elbowConnectorGeometry(emuPoints as ElbowRoute, elbowExit)
          : bentConnectorGeometry(emuPoints);
  const markerSize = arrowMarkerSize(baseWidthEmu, scale);
  const headEnd =
    lineStyle.headEnd !== 'none'
      ? `        <a:headEnd type="${lineStyle.headEnd}" w="${markerSize}" len="${markerSize}"/>`
      : '';
  const tailEnd =
    lineStyle.tailEnd !== 'none'
      ? `        <a:tailEnd type="${lineStyle.tailEnd}" w="${markerSize}" len="${markerSize}"/>`
      : '';
  const safeName = escapeXml(name);
  const isSelfLoop = fromId === toId;
  const connectionProps = isSelfLoop
    ? '    <wps:cNvSpPr/>'
    : [
        '    <wps:cNvCnPr>',
        `      <a:stCxn id="${fromId}" idx="${stSide}"/>`,
        `      <a:endCxn id="${toId}" idx="${endSide}"/>`,
        '    </wps:cNvCnPr>',
      ].join('\n');

  const connectorXml = [
    '  <wps:wsp>',
    `    <wps:cNvPr id="${nextId()}" name="${safeName}"/>`,
    connectionProps,
    '    <wps:spPr>',
    shapeGeometry,
    `      <a:ln w="${scaledLineWidth(baseWidthEmu, scale)}" cap="flat" cmpd="sng" algn="ctr">`,
    lineStyle.invisible
      ? '        <a:noFill/>'
      : [
          `        <a:solidFill><a:srgbClr val="${line}"/></a:solidFill>`,
          `        <a:prstDash val="${lineStyle.dash}"/>`,
        ].join('\n'),
    ...(lineStyle.invisible ? [] : [headEnd, tailEnd].filter(Boolean)),
    '      </a:ln>',
    '    </wps:spPr>',
    connectorStyle(),
    '    <wps:bodyPr/>',
    '  </wps:wsp>',
  ].join('\n');
  if (type !== 'generalization' && type !== 'realization') return connectorXml;
  // UML's open triangle at the target: a line end is always filled, so it is its own white polygon over the end
  // of the line (the connector stays attached to its two shapes; the triangle does not follow if one is moved).
  const tip = emuPoints[emuPoints.length - 1]!;
  const before = emuPoints[emuPoints.length - 2] ?? tip;
  const size = HOLLOW_SIZE_PX.triangle;
  const unit = EMU_PER_PX * scale;
  const triangle = hollowMarker(
    nextId(),
    'triangle',
    tip,
    before,
    Math.round(size.length * unit),
    Math.round(size.width * unit),
    line,
    scaledLineWidth(baseWidthEmu, scale),
  );
  return `${connectorXml}\n${triangle}`;
}

/**
 * An edge label's box size in EMU. The size itself (sized to the label's own
 * text, one 0.25in line per `<br/>`-separated line) is computed in px by
 * `layout.ts`'s `edgeLabelSize`, so Dagre reserves exactly this room between
 * ranks and the box never overhangs the node it points to.
 */
function edgeLabelSizeEmu(labelRuns: LabelToken[]): { cx: number; cy: number } {
  const { width, height } = edgeLabelSize(labelRuns);
  return { cx: Math.round(width * EMU_PER_PX), cy: Math.round(height * EMU_PER_PX) };
}

/**
 * Render an edge label (`-->|Texte|`) as a borderless, fill-free `wps:txbx`
 * centered on the midpoint of the connector's actual path (spec §6.2), not the
 * midpoint between the two node centers — a node sitting between the source
 * and target (a common case: a decision node's branches fan out past a third
 * node) would otherwise get the label superimposed on it. It is a sibling
 * shape rather than text on the connector itself: Word renders connector-owned
 * text along the line, which is unreadable for a diagram caption. Named after
 * its edge, see {@link edgeNames}.
 */
function renderEdgeLabel(
  edgeName: string,
  labelRuns: LabelToken[],
  points: { x: number; y: number }[],
  boxes: Box[],
  id: number,
  scale: number,
): string {
  // The midpoint by arc length along the real (possibly bent) path, not the
  // straight line between the two ends — for a routed edge, that straight
  // line is exactly the segment the routing was drawn to avoid. Moved along
  // the path when it would cover a node, its own two ends included.
  const size = edgeLabelSizeEmu(labelRuns);
  const mid = labelCenterAlongPath(points, size.cx / EMU_PER_PX, size.cy / EMU_PER_PX, boxes);
  const cx = Math.round(size.cx * scale);
  const cy = Math.round(size.cy * scale);
  const x = Math.round(mid.x * EMU_PER_PX * scale - cx / 2);
  const y = Math.round(mid.y * EMU_PER_PX * scale - cy / 2);
  const insetEmu = Math.round((EDGE_LABEL_PAD_X_PX / 2) * EMU_PER_PX * scale);

  return [
    '  <wps:wsp>',
    `    <wps:cNvPr id="${id}" name="${escapeXml(`${edgeName} label`)}"/>`,
    '    <wps:cNvSpPr txBox="1"/>',
    '    <wps:spPr>',
    '      <a:xfrm>',
    `        <a:off x="${x}" y="${y}"/>`,
    `        <a:ext cx="${cx}" cy="${cy}"/>`,
    '      </a:xfrm>',
    '      <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>',
    '      <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>',
    '      <a:ln><a:noFill/></a:ln>',
    '    </wps:spPr>',
    '    <wps:txbx>',
    '      <w:txbxContent>',
    '        <w:p>',
    `          ${CENTERED_BOX_PARAGRAPH}`,
    renderLabelRuns(labelRuns, '000000', scaledFontSizeHalfPt(16, scale)),
    '        </w:p>',
    '      </w:txbxContent>',
    '    </wps:txbx>',
    // `wrap="square"`, never `"none"`: real Word shrinks a `wrap="none"` box to its text with the left edge
    // fixed, which shifted every label left of its edge (see `unwrappedTextFrame` in `canvas.ts`). The box
    // is already sized to its text with a safety margin (`edgeLabelSize`), so the text does not wrap.
    `    <wps:bodyPr rot="0" vert="horz" wrap="square" lIns="${insetEmu}" tIns="0" rIns="${insetEmu}" bIns="0"`,
    '      anchor="ctr" anchorCtr="1"><a:noAutofit/></wps:bodyPr>',
    '  </wps:wsp>',
  ].join('\n');
}

/**
 * Compute the total bounding box of a layout, in pixels.
 *
 * Subgraph containers are included: a cluster box can extend past the nodes it
 * holds, and leaving it out of the extent makes Word clip the cluster.
 */
function computeBoundingBox(layout: LayoutResult): { width: number; height: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const boxes: Box[] = [
    ...Object.values(layout.nodes as Layout),
    ...Object.values(layout.subgraphs),
  ];
  for (const box of boxes) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }
  // An edge route can extend past every node/subgraph box: found via a
  // self-loop audit (2026-09-04, punch list item 5) — a self-loop's route
  // (connectorGeometry's doc comment) always bulges out past its own node's
  // perimeter, so the diagram's declared canvas size (this function) has to
  // include it too, or the loop is clipped by the canvas frame even though
  // its own XML geometry is entirely correct. The same could in principle
  // happen for a normal edge routed wide around an obstacle, just less
  // reliably than a self-loop's guaranteed bulge — included here for both.
  for (const points of layout.edges) {
    for (const point of points) {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }
  }
  if (minX === Infinity) return { width: 0, height: 0 };
  return { width: maxX - minX, height: maxY - minY };
}
