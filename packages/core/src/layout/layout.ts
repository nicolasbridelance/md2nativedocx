/**
 * Layered graph layout engine producing pixel coordinates.
 *
 * V1 delegates to **Dagre** (the same engine Mermaid uses internally, spec §5.2,
 * ADR 0001). This is a thin, pure wrapper: AST -> Dagre graph -> pixel
 * coordinates. Graphviz-WASM remains an optional future fallback for dense
 * graphs (>25 nodes) via the `engine` option, without changing the output
 * contract (pixel coordinates).
 *
 * This module is a pure function from AST to coordinates. It has no knowledge
 * of OOXML.
 */

import dagre from 'dagre';
import { assertWithinLimits, safeDagreLayout } from './dagre-layout.js';
import type { GraphLimits } from './graph-limits.js';
import type {
  Flowchart,
  FlowEdge,
  FlowNode,
  Layout,
  LayoutBox,
  LayoutPoint,
  LayoutResult,
  LabelToken,
  NodeShape,
  Subgraph,
  SubgraphBox,
} from '../types.js';
import { labelLines } from '../label-runs.js';

/**
 * Minimum node dimensions in logical pixels — a floor under
 * {@link nodeDimensions}'s text-driven sizing, not the fixed size every node
 * used to get regardless of its label. Kept as the public export name for
 * source compatibility (`packages/core`'s barrel, `index.ts`).
 */
export const NODE_WIDTH = 70;
export const NODE_HEIGHT = 40;
/** Horizontal gap between nodes in the same rank. */
export const RANK_GAP = 30;
/** Vertical gap between ranks. */
export const LEVEL_GAP = 40;
/**
 * Vertical space reserved at the top of every subgraph box for its title bar.
 * Dagre sizes a cluster tightly around its child nodes with no allowance for
 * a label, so without this a subgraph's title (drawn by the translator at the
 * top of the box) overlaps the first contained node. Shared with
 * `ooxml-translator.ts`, which sizes the title textbox to this same height
 * (in EMU) — a single source of truth so the two can't drift apart.
 */
export const SUBGRAPH_TITLE_HEIGHT = 24;

export interface LayoutOptions extends GraphLimits {
  nodeWidth?: number;
  nodeHeight?: number;
  /**
   * The box of a node, by node id, for a diagram that draws its own nodes (an ER entity with its attribute
   * rows): used instead of the size estimated from the node's label. A node absent from the map is sized
   * as usual.
   */
  nodeSizes?: ReadonlyMap<string, { width: number; height: number }>;
  /** Layout engine. `dagre` is the default; `graphviz` is reserved for future use. */
  engine?: 'dagre' | 'graphviz';
}

/**
 * Text-driven node sizing (spec follow-up, found 2026-09-02): every node used
 * to get the exact same fixed box (`NODE_WIDTH`x`NODE_HEIGHT`) regardless of
 * its label — short labels sat lost in an oversized box, long ones wrapped
 * awkwardly, and a `diamond`'s usable interior (a diamond's inscribed text
 * area is much smaller than its bounding box) was routinely too small for
 * its own label, which is what produced the severe text clipping/corruption
 * documented in TODO.md. Mermaid's own renderer sizes every node to its
 * text; this is the same idea, minus real font-metrics measurement (no DOM,
 * no canvas, no new dependency — rule #6, AGENTS.md) — a per-character-class
 * average-width estimate instead. It won't match Word's actual glyph metrics
 * pixel-for-pixel (nothing short of asking Word to lay out the text could),
 * but it only has to get the box roughly right: Word still wraps the text
 * itself at render time (`wrap="square"` in `bodyPr()`), this just has to
 * stop being wrong by a factor of 2-3x.
 */

/** Effective font size node/subgraph-title text renders at: no explicit
 * `w:sz` is set on that text (`ooxml-translator.ts`), so it inherits Pandoc's
 * reference.docx `docDefaults` (`w:sz w:val="24"` = 12pt = 16px at 96 DPI) —
 * which, calibrating against it, turns out to already be close to Mermaid's
 * own 16px default. Duplicated here rather than imported: the translator
 * doesn't set this value, it merely doesn't override the inherited default,
 * so there is no single source of truth to import from. */
const FONT_SIZE_PX = 16;
/** Roughly 1.25x font size, the usual single-line-height rule of thumb. */
const LINE_HEIGHT_PX = 20;
/** Horizontal/vertical padding between a node's text and its border. */
const PAD_X = 16;
const PAD_Y = 12;
/**
 * Width `wrapEstimate`'s greedy word-packing wraps to a new line past —
 * otherwise a long label would produce an arbitrarily wide, increasingly
 * implausible box. Mermaid does the same (wrap past a threshold rather than
 * grow forever). Safe to size on the generous side now that wrapping only
 * ever happens at a word boundary (never mid-word, see `wrapEstimate`):
 * wrapping a little earlier than strictly necessary just costs a bit of
 * vertical space, which is a much smaller problem than the mid-word breaks
 * an earlier, lower value caused.
 */
const MAX_LINE_WIDTH_PX = 190;
/**
 * Safety margin applied to every box's text-driven dimensions, to survive
 * `scaledExtent()` shrinking the whole diagram to fit the page.
 *
 * Found empirically (2026-09-02): a box sized to exactly fit its label at
 * native scale wraps anyway once the diagram is large enough that
 * `scaledExtent()` (further down this file) scales the whole group down —
 * `wp:extent` (display size) ends up smaller than `a:chExt` (native size),
 * and Word/LibreOffice appear to scale a group's *shape geometry* by that
 * ratio without correspondingly shrinking the *literal point size* of text
 * inside its `wps:txbx` content — so the same text that fit its box at
 * native scale visibly no longer does once the group is displayed smaller.
 * Reproduced directly: the label "Traitement" fits its exactly-sized box on
 * one line in an isolated single-node diagram (never scaled down), but
 * wraps to two lines in a 5-node `flowchart LR` where the whole group is
 * scaled to ~80% to fit the page — identical computed box width in both
 * cases, different rendered outcome. There is no single correct
 * compensation factor (the actual scale ratio isn't known until the whole
 * diagram's bounding box is computed, after node sizing), so this errs
 * generous rather than trying to predict it exactly.
 *
 * Width and height have their own margin (2026-11-30; both were 1.5). Every
 * spare pixel shrinks the whole diagram on the page, and with it the text. On
 * 60 real-world flowcharts (988 boxes), asking real Word which text frames
 * overflow (`TextFrame.Overflowing`): 38 with 1.5, 27 with these two, once wide
 * East Asian characters were counted and the boxes set to single line spacing.
 */
const WIDTH_SAFETY_MARGIN = 1.35;
const HEIGHT_SAFETY_MARGIN = 1.15;

/**
 * Per-character-class average glyph width, as a fraction of font size (em).
 * A coarse three-tier estimate — no real font metrics available without a
 * DOM/canvas or a new dependency. Calibrated empirically (2026-09-02) by
 * bisecting the real minimum non-wrapping box width for "Rectangle" (9
 * characters, no space to wrap at — the `shapes` fixture's worst case) in an
 * *unscaled* single-node diagram, isolating this baseline from the separate
 * safety-margin effect (above): 120px fit, 80px didn't. A first pass at this
 * table (0.52 em/char for lowercase) implied ~77px was enough — undershooting
 * by roughly a third even before any scale-down is in play.
 */
const AVG_CHAR_WIDTH_EM = {
  upper: 0.7,
  digit: 0.58,
  space: 0.3,
  other: 0.6,
  /** East Asian wide characters ({@link WIDE_CHAR}) take a full em. */
  wide: 1,
} as const;

/** CJK ideographs, kana, Hangul and full-width forms: one em wide, and Word breaks a line between any two. */
const WIDE_CHAR = /[\u1100-\u115f\u2e80-\u303f\u3040-\u33ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]/;
/** Splits a word before and after every wide character, keeping the others together. */
const WIDE_CHAR_SPLIT = new RegExp(`(${WIDE_CHAR.source})`);

/** Pixels (96 per inch, the unit of every layout here) of a font size given in half-points (`w:sz`). */
export function pxFromHalfPt(halfPt: number): number {
  return (halfPt / 2) * (96 / 72);
}

/**
 * Estimate a label's single-line rendered width in pixels at `fontSizePx`
 * (defaults to `FONT_SIZE_PX`, node/subgraph-title text's effective size —
 * pass a different size for text that renders at an explicit `w:sz`, e.g.
 * the 8pt edge-label captions in `ooxml-translator.ts`). Exported (not part
 * of the public `packages/core` barrel, `index.ts`) so the translator can
 * size an edge-label box to its own text instead of a fixed constant, the
 * same reasoning `nodeDimensions` below already applies to node boxes.
 */
export function estimateTextWidth(text: string, fontSizePx: number = FONT_SIZE_PX): number {
  let em = 0;
  for (const ch of text) {
    if (ch === ' ') em += AVG_CHAR_WIDTH_EM.space;
    else if (WIDE_CHAR.test(ch)) em += AVG_CHAR_WIDTH_EM.wide;
    else if (ch >= '0' && ch <= '9') em += AVG_CHAR_WIDTH_EM.digit;
    else if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) em += AVG_CHAR_WIDTH_EM.upper;
    else em += AVG_CHAR_WIDTH_EM.other;
  }
  return em * fontSizePx;
}

/** Point size of edge-label text (8pt, `w:sz` 16 in `ooxml-translator.ts`), in px at 96 DPI. */
const EDGE_LABEL_FONT_SIZE_PX = (8 * 96) / 72;
/** Height of one line of an edge label's box, in px (0.25in). */
const EDGE_LABEL_LINE_HEIGHT_PX = 24;
/**
 * Horizontal padding (px, each side) between an edge label's text and its box
 * edge. The translator uses half of it as the box's `lIns`/`rIns`, so an error
 * in `estimateTextWidth` (an approximation, no real font metrics) still leaves
 * the text clear of the edge instead of exactly touching it.
 */
export const EDGE_LABEL_PAD_X_PX = 8;
/**
 * Safety multiplier applied to `estimateTextWidth` for an edge label. Found
 * empirically (2026-09-02): the em table is calibrated at `FONT_SIZE_PX`
 * (16px); scaled down to an 8pt caption it undershot by about 1.7x (bisected
 * in LibreOffice on "Non"), since small glyphs don't shrink as fast as their
 * point size.
 */
const EDGE_LABEL_TEXT_SAFETY_MARGIN = 1.8;
/** Floor under an edge label's width, so a one-character label stays readable. */
const MIN_EDGE_LABEL_WIDTH_PX = 44;

/**
 * An edge label's box size in px, sized to its own text: its widest line (a
 * `<br/>` splits lines) by one 0.25in line per line. Exported (not part of the
 * public barrel) for two users that must agree: Dagre, which reserves this room
 * between ranks (without it a label wider than the rank gap overhung the target
 * node and its white box cut a notch out of it, seen in PowerPoint 2026-11-18),
 * and the translator, which draws the box.
 */
export function edgeLabelSize(labelRuns: LabelToken[]): { width: number; height: number } {
  const lines = labelLines(labelRuns);
  const widestLinePx = Math.max(0, ...lines.map((line) => estimateTextWidth(line, EDGE_LABEL_FONT_SIZE_PX)));
  const width = Math.max(MIN_EDGE_LABEL_WIDTH_PX, widestLinePx * EDGE_LABEL_TEXT_SAFETY_MARGIN + 2 * EDGE_LABEL_PAD_X_PX);
  return { width, height: EDGE_LABEL_LINE_HEIGHT_PX * Math.max(1, lines.length) };
}

/**
 * How many lines a label wraps to, and the resulting box's inner (text)
 * width, simulating a real greedy word-wrap (pack words onto a line until
 * the next word would push it past `MAX_LINE_WIDTH_PX`, then start a new
 * line) rather than dividing the label's total width by the cap.
 *
 * That flatter approach — this function's first version — actively broke
 * things: dividing "Commande recue"'s total estimated width by a threshold
 * doesn't know where the word boundary is, so it could (and did, once the
 * threshold was lowered enough to fix the clipping below) size a box too
 * narrow for even a *single* word, forcing Word to hyphenate/break mid-word
 * ("Reserver" -> "Rese" / "rver"). Wrapping only ever happens at a space, so
 * this has to reason in words, not raw character counts. A lone word wider
 * than the cap is left on its own line at its own (over-cap) width rather
 * than force-broken — the resulting box is wider than `MAX_LINE_WIDTH_PX`
 * for that one case, which is a far smaller problem than a split word.
 *
 * A wide East Asian character ({@link WIDE_CHAR}) needs no space to break at:
 * Chinese or Japanese text has none, and counting it as one word would make a
 * box as wide as the whole sentence.
 *
 * `WIDTH_SAFETY_MARGIN` is applied to the width each packing decision is
 * based on, not just to the final box — seeding the *packing itself* with
 * the optimistic, un-margined estimate under-packed lines relative to what
 * Word's own (wider, in practice) wrapping produced, which is what caused
 * the clipping this function was rewritten to fix in the first place: a
 * label predicted to need one line that actually needed two, with no height
 * reserved for the second.
 */
function wrapEstimate(label: string): { lines: number; textWidth: number } {
  // The pieces a line may break between, each knowing whether a space preceded it.
  const pieces = label
    .split(' ')
    .filter((word) => word.length > 0)
    .flatMap((word) =>
      word
        .split(WIDE_CHAR_SPLIT)
        .filter((part) => part.length > 0)
        .map((text, i) => ({ text, spaced: i === 0 })),
    );
  if (pieces.length === 0) return { lines: 1, textWidth: 1 };

  const lineWidths: number[] = [];
  let current = pieces[0]!.text;
  for (const { text, spaced } of pieces.slice(1)) {
    const candidate = `${current}${spaced ? ' ' : ''}${text}`;
    if (estimateTextWidth(candidate) * WIDTH_SAFETY_MARGIN <= MAX_LINE_WIDTH_PX) {
      current = candidate;
    } else {
      lineWidths.push(estimateTextWidth(current) * WIDTH_SAFETY_MARGIN);
      current = text;
    }
  }
  lineWidths.push(estimateTextWidth(current) * WIDTH_SAFETY_MARGIN);

  return { lines: lineWidths.length, textWidth: Math.max(1, ...lineWidths) };
}

/**
 * A node's box dimensions, sized to its label instead of a fixed constant.
 *
 * `diamond` (and the other {@link HALF_TEXT_SHAPES}) doubles both axes over
 * what a rectangle with the same label would need: a rhombus's largest centered inscribed rectangle of half-width
 * x and half-height y, within a rhombus of half-diagonals a and b, must
 * satisfy x/a + y/b <= 1 — setting the rhombus's full width/height to twice
 * the text box's is a simple sufficient (not tightest) bound that guarantees
 * the label fits without clipping, at the cost of a visibly larger diamond
 * than a tightly-fitted one. Favouring "clearly big enough" over "exactly
 * as small as provably safe" on purpose: the bug this fixes was severe text
 * corruption from a diamond sized too close to the edge, not a diamond a
 * few pixels larger than ideal.
 */
function nodeDimensions(labelRuns: LabelToken[], shape: NodeShape): { width: number; height: number } {
  // A `<br/>` (types.ts's `LabelToken` `{ break: true }`) is a forced line
  // break, not something wrapEstimate's own greedy word-wrap should ever
  // reflow across — each forced line is wrapped independently and their line
  // counts summed, so a 2-line label that also wraps once still reports 3
  // lines rather than either line bleeding into the other's word-wrap.
  // wrapEstimate's textWidth already has WIDTH_SAFETY_MARGIN baked in (it
  // needs it before the 1-vs-2-line decision, see its own doc comment); only
  // height still needs its own margin applied here.
  let lines = 0;
  let textWidth = 1;
  for (const line of labelLines(labelRuns)) {
    const estimate = wrapEstimate(line);
    lines += estimate.lines;
    textWidth = Math.max(textWidth, estimate.textWidth);
  }
  // A small fractional buffer, not a whole extra line: wrapEstimate's greedy
  // word-packing (with WIDTH_SAFETY_MARGIN already folded into its
  // own packing decisions) is the thing actually responsible for predicting
  // the right line count now: inflating every box's height by a full line
  // regardless of whether it needs one (an earlier version of this line)
  // made every box taller than its label warranted — including single-word
  // labels that never wrap at all ("Fin" got a 96px-tall box for 3
  // characters) — which in turn made scaledExtent() shrink the whole
  // diagram more aggressively to fit the page, which made
  // the safety margins' job *harder*, not easier. This buffer only has to
  // cover descender/rounding slack at a line boundary.
  const textHeight = (lines + 0.3) * LINE_HEIGHT_PX;
  const rectWidth = textWidth + 2 * PAD_X;
  const rectHeight = (textHeight + 2 * PAD_Y) * HEIGHT_SAFETY_MARGIN;

  // A circle with no text (an activity's start / stop / end point, a junction) is a small marker, not a box.
  if (lines === 0 && CIRCLE_SHAPES.has(shape)) return { width: MARKER_SIZE_PX, height: MARKER_SIZE_PX };
  if (shape === 'bolt') return { width: BOLT_WIDTH_PX, height: BOLT_HEIGHT_PX };
  if (shape === 'cylinder') {
    // The `can` preset keeps its text under the lid and above the bottom curve: in a box w by h, the text
    // has h minus CAN_CAPS_RATIO times min(w, h). Grow h so that this is the height a rectangle would get.
    const width = Math.max(NODE_WIDTH, rectWidth);
    const tallerThanWide = rectHeight + CAN_CAPS_RATIO * width;
    const height = Math.min(rectHeight / (1 - CAN_CAPS_RATIO), tallerThanWide);
    return { width, height: Math.max(NODE_HEIGHT, height) };
  }
  if (shape === 'actor') {
    // The figure takes the top share of the box; the label (and its padding) must fit in the rest.
    return {
      width: Math.max(ACTOR_MIN_WIDTH_PX, textWidth + 8),
      height: Math.max(ACTOR_MIN_HEIGHT_PX, ((textHeight + PAD_Y) * HEIGHT_SAFETY_MARGIN) / (1 - ACTOR_FIGURE_RATIO)),
    };
  }
  if (shape === 'interface') {
    // The circle takes a fixed share of the height; the label (and its padding) must fit in the rest.
    const { diameter, minHeight } = INTERFACE_FIGURE_PX;
    return {
      width: Math.max(ACTOR_MIN_WIDTH_PX, textWidth + 8),
      height: Math.max(minHeight, ((textHeight + PAD_Y) * HEIGHT_SAFETY_MARGIN) / (1 - (1.1 * diameter) / minHeight)),
    };
  }
  const share = TEXT_SHARE_BY_SHAPE[shape];
  if (share) {
    // The preset gives its text only this share of the box on one axis: grow the box along it. The height
    // keeps a rectangle's safety margin: without it a Chinese label (taller lines than Latin text) still
    // overflowed in eight round, brace, delay and actor shapes (Word's own `Overflowing`, 2026-12-01).
    return {
      width: Math.max(NODE_WIDTH, share.width ? (textWidth + PAD_X) / share.width : rectWidth),
      height: Math.max(NODE_HEIGHT, share.height ? ((textHeight + PAD_Y) * HEIGHT_SAFETY_MARGIN) / share.height : rectHeight),
    };
  }
  if (HALF_TEXT_SHAPES.has(shape)) {
    return {
      width: Math.max(NODE_WIDTH, 2 * rectWidth),
      height: Math.max(NODE_HEIGHT, 2 * rectHeight),
    };
  }
  if (SLANTED_SHAPES.has(shape)) {
    // Like diamond above, but milder: a hexagon/parallelogram/trapezoid's
    // slanted sides eat into the corners of its bounding box, just less
    // aggressively than a rhombus does. The text box itself isn't clipped by
    // the shape outline (it's an independent overlay), but without this the
    // label visibly overhangs the slant near a corner.
    return {
      width: Math.max(NODE_WIDTH, SLANTED_WIDTH_MARGIN * rectWidth),
      height: Math.max(NODE_HEIGHT, rectHeight),
    };
  }
  return {
    width: Math.max(NODE_WIDTH, rectWidth),
    height: Math.max(NODE_HEIGHT, rectHeight),
  };
}

/**
 * What the lid and bottom curve of Word's `can` preset take from its text area, as a share of the shorter
 * side: at the default adjustment (25000), `presetShapeDefinitions.xml` puts the text between `ss/4` and
 * `h - ss/8`.
 */
const CAN_CAPS_RATIO = 0.375;

/** Share of an `actor` node's box height taken by the stick figure; the label is laid out in the rest. */
export const ACTOR_FIGURE_RATIO = 0.6;
/** Smallest box of an `actor` node (UML stick figure plus its label), in logical pixels. */
const ACTOR_MIN_WIDTH_PX = 60;
const ACTOR_MIN_HEIGHT_PX = 100;

/** An `interface` node: its circle's diameter, and the smallest box (circle plus a one-line label), in logical pixels. */
export const INTERFACE_FIGURE_PX = { diameter: 24, minHeight: 70 } as const;

/** Round shapes drawn as a small marker when they carry no text (an activity's start or end point). */
export const CIRCLE_SHAPES: ReadonlySet<NodeShape> = new Set(['ellipse', 'doubleCircle', 'crossedCircle', 'filledCircle']);
/** Side of a text-less circle marker, in logical pixels. */
const MARKER_SIZE_PX = 26;

/**
 * Shapes whose Word preset narrows its text area on one axis (`presetShapeDefinitions.xml`): a cylinder on
 * its side keeps the text in the middle half of its width, a magnetic disk in the middle half of its
 * height, a punched tape in the middle three fifths of its height. Sized as rectangles, their labels were
 * cut off in Word (2026-11-30).
 */
const TEXT_SHARE_BY_SHAPE: Readonly<Partial<Record<NodeShape, { width?: number; height?: number }>>> = {
  horizontalCylinder: { width: 0.5 },
  linedCylinder: { height: 0.5 },
  paperTape: { height: 0.6 },
  // Round presets (`ellipse`, `flowChartOr`, `flowChartSummingJunction`) keep their text in the inscribed
  // rectangle, cos 45° of each axis; a single brace keeps it on its open side, 1 - cos 45° / 2 of the width;
  // `flowChartDelay` from its flat side to cos 45° into the curve. Sized as rectangles, their last line or
  // last letters were cut off in Word (2026-11-30, a Chinese sentence in a circle; `brace`: "N o").
  ellipse: { width: 0.707, height: 0.707 },
  doubleCircle: { width: 0.707, height: 0.707 },
  crossedCircle: { width: 0.707, height: 0.707 },
  filledCircle: { width: 0.707, height: 0.707 },
  braceLeft: { width: 0.35, height: 0.95 },
  braceRight: { width: 0.35, height: 0.95 },
  delay: { width: 0.85, height: 0.707 },
  // The `cloud` preset keeps its text between 2977 and 17087 of 21600 across, 3262 and 17337 down.
  cloud: { width: 0.653, height: 0.651 },
};

/** A synchronisation bar (`bar`): its length across the flow and its thickness, in logical pixels. */
const BAR_LENGTH_PX = 120;
const BAR_THICKNESS_PX = 8;

/** A synchronisation bar lies across the flow: wide in a top-down diagram, tall in a left-to-right one. */
function barDimensions(direction: Flowchart['direction']): { width: number; height: number } {
  return direction === 'LR' || direction === 'RL' ? { width: BAR_THICKNESS_PX, height: BAR_LENGTH_PX } : { width: BAR_LENGTH_PX, height: BAR_THICKNESS_PX };
}

/** A lightning bolt (`com-link`), drawn without text as in Mermaid: its box, in logical pixels. */
const BOLT_WIDTH_PX = 35;
const BOLT_HEIGHT_PX = 70;

/**
 * Shapes whose Word preset gives its text half the width and half the height of the box: a diamond, a
 * triangle either way up and an hourglass. Sized as rectangles, the last three cut their label short
 * ("Fichier manuel" showed as "Fichier", 2026-11-30).
 */
const HALF_TEXT_SHAPES: ReadonlySet<NodeShape> = new Set(['diamond', 'triangle', 'triangleInverted', 'hourglass']);

/** Node shapes whose sides slant inward, needing extra width so a label clears the corners. */
const SLANTED_SHAPES: ReadonlySet<NodeShape> = new Set([
  'hexagon',
  'parallelogram',
  'parallelogramAlt',
  'trapezoid',
  'trapezoidAlt',
]);

/** Extra width factor for {@link SLANTED_SHAPES}, well under diamond's 2x since the loss is milder. */
const SLANTED_WIDTH_MARGIN = 1.35;

/**
 * Compute pixel coordinates for every node and subgraph in the flowchart.
 * Returns a {@link LayoutResult} with node boxes and subgraph container boxes.
 */
export function layout(flowchart: Flowchart, options: LayoutOptions = {}): LayoutResult {
  return layoutWithSubgraphDirections(flowchart, options);
}

/** Fixed box sizes for synthetic placeholder nodes (see {@link layoutWithSubgraphDirections}). */
type SizeOverrides = ReadonlyMap<string, { width: number; height: number }>;

/** One Dagre pass over `flowchart` under a single global `rankdir`. */
function layoutBase(
  flowchart: Flowchart,
  options: LayoutOptions,
  overrides: SizeOverrides = new Map(),
): LayoutResult {
  // Explicit nodeWidth/nodeHeight forces every node to that fixed size, as
  // before (an escape hatch, e.g. for a caller comparing layouts head-to-head
  // without label-length noise). Omitted (the normal case): each node is
  // sized to its own label via nodeDimensions().
  const fixedSize =
    options.nodeWidth !== undefined || options.nodeHeight !== undefined
      ? { width: options.nodeWidth ?? NODE_WIDTH, height: options.nodeHeight ?? NODE_HEIGHT }
      : null;
  const engine = options.engine ?? 'dagre';

  if (engine === 'graphviz') {
    // Graphviz-WASM is a reserved future option (ADR 0001). Not wired up yet.
    throw new Error('Layout engine "graphviz" is not implemented yet (see ADR 0001).');
  }

  // Dagre's `rankdir` values are `TB`/`BT`/`LR`/`RL` — note `TB`, not `TD`.
  // Mermaid's `TD` (top-down) had been passed straight through as the literal
  // string `'TD'`, which isn't a value Dagre recognizes; it silently fell
  // back to Dagre's own default (`TB`), which happens to coincide visually
  // with `TD`, masking the mismatch. Mapped explicitly here now that `BT`/
  // `RL` are real, distinct directions this parser produces (`parser.ts`).
  const RANKDIR_BY_DIRECTION: Record<Flowchart['direction'], 'TB' | 'BT' | 'LR' | 'RL'> = {
    TD: 'TB',
    BT: 'BT',
    LR: 'LR',
    RL: 'RL',
  };

  const warnings: string[] = [];

  // Subgraphs get their own keys in Dagre's graph: Mermaid lets a node and a subgraph share an id
  // (`subgraph S` holding a node `S`), and one shared key made Dagre throw "Setting S as parent of S
  // would create a cycle" (found by the ODF fuzz property, 2026-10-08). A NUL cannot appear in an id.
  const clusterKey = (id: string): string => `\u0000subgraph:${id}`;
  const nodeIdSet = new Set(flowchart.nodes.map((n) => n.id));
  const subgraphById = new Map(flowchart.subgraphs.map((s) => [s.id, s]));
  // Dagre takes no edge to a cluster, so a link to a subgraph (`A --> S`) is ranked as a link to a node
  // standing for it: the placeholder of a subgraph laid out on its own (its whole box), else its first
  // node, depth first, as Mermaid does. The translator ends the link on the subgraph's box, not on that
  // node. `undefined` (no such node or subgraph, or a subgraph with no node): the edge gets no route.
  const firstNode = (sg: Subgraph, seen: Set<string>): string | undefined => {
    if (seen.has(sg.id)) return undefined;
    seen.add(sg.id);
    const own = sg.nodeIds.find((id) => nodeIdSet.has(id));
    if (own !== undefined) return own;
    for (const childId of sg.subgraphIds) {
      const child = subgraphById.get(childId);
      const found = child && firstNode(child, seen);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  const dagreEnd = (id: string): string | undefined => {
    if (nodeIdSet.has(id)) return id;
    if (nodeIdSet.has(`${PLACEHOLDER_PREFIX}${id}`)) return `${PLACEHOLDER_PREFIX}${id}`;
    const sg = subgraphById.get(id);
    return sg && firstNode(sg, new Set());
  };
  const buildGraph = (useClusters: boolean) => {
    const g = new dagre.graphlib.Graph({ compound: true });
    g.setGraph({
      rankdir: RANKDIR_BY_DIRECTION[flowchart.direction],
      nodesep: RANK_GAP,
      ranksep: LEVEL_GAP,
      marginx: 0,
      marginy: 0,
    });
    g.setDefaultEdgeLabel(() => ({}));

    for (const node of flowchart.nodes) {
      const { width, height } =
        overrides.get(node.id) ??
        options.nodeSizes?.get(node.id) ??
        fixedSize ??
        (node.shape === 'bar' ? barDimensions(flowchart.direction) : nodeDimensions(node.labelRuns, node.shape));
      g.setNode(node.id, { width, height });
    }
    for (const edge of flowchart.edges) {
      const from = dagreEnd(edge.from);
      const to = dagreEnd(edge.to);
      if (from !== undefined && to !== undefined) {
        // A labelled edge tells Dagre its label's size, so the gap between the two ranks makes room for
        // it (Dagre puts the label on its own intermediate rank, labelpos 'c').
        const runs = edge.labelRuns;
        const hasLabel = runs !== null && labelLines(runs).some((l) => l.trim().length > 0);
        g.setEdge(from, to, hasLabel ? { ...edgeLabelSize(runs), labelpos: 'c' } : {});
      }
    }

    if (useClusters) {
      // Register subgraphs as Dagre clusters and assign their nodes to them.
      // Every cluster must exist before any parent link is made: an outer subgraph is listed before the
      // subgraphs it contains, and `hasNode` was false for a child registered later, so the nesting was
      // silently dropped (an outer box with no direct node came out 0 wide; found in Word, 2026-11-16).
      for (const sg of flowchart.subgraphs) {
        g.setNode(clusterKey(sg.id), { width: 0, height: 0, cluster: true });
      }
      for (const sg of flowchart.subgraphs) {
        for (const nodeId of sg.nodeIds) {
          if (g.hasNode(nodeId)) g.setParent(nodeId, clusterKey(sg.id));
        }
        for (const childId of sg.subgraphIds) {
          if (g.hasNode(clusterKey(childId))) g.setParent(clusterKey(childId), clusterKey(sg.id));
        }
      }
    }

    return g;
  };

  // Dagre has a long-standing, unfixed bug (dagre is unmaintained upstream)
  // where its `order` phase crashes — `Cannot set properties of undefined
  // (setting 'order')` — on some large graphs that combine many compound
  // clusters (subgraphs) with cycles among their members. Found empirically
  // (2026-09-04) on a 169-node/295-edge/36-subgraph real-world fixture
  // (`medium3.mmd`): reproduces with clustering on, but the identical
  // node/edge set lays out fine with clustering off, and isolating the
  // implicated subgraph alone (or pre-breaking every cycle before handing
  // the graph to Dagre) does not stop the crash — so this is Dagre's own
  // cluster+order interaction, not something this parser's output can
  // sidestep by construction. Retrying without clusters trades subgraph
  // container boxes (silently dropped by the translator when
  // `layout.subgraphs` has no entry for an id, see `renderSubgraph`) for a
  // diagram that still renders, instead of the whole export falling back to
  // ~1000 lines of raw ```mermaid text (spec §10 "surface warnings" — this
  // degradation is reported as a warning, not hidden).
  let g = buildGraph(true);
  assertWithinLimits(g, options);
  try {
    safeDagreLayout(g);
  } catch (err) {
    if (flowchart.subgraphs.length === 0) throw err;
    const message = err instanceof Error ? err.message : String(err);
    warnings.push(
      `Layout with subgraph containers failed (${message}); retried without them -- subgraph boxes are omitted from this diagram.`,
    );
    g = buildGraph(false);
    safeDagreLayout(g);
  }

  // Use a null-prototype object so hostile node ids like `__proto__` or
  // `constructor` cannot collide with Object.prototype members (prototype
  // pollution). This is a security boundary: node ids come from untrusted text.
  const nodes: Layout = Object.create(null) as Layout;
  for (const node of flowchart.nodes) {
    const n = g.node(node.id);
    // Dagre positions by center; convert to top-left origin.
    nodes[node.id] = {
      x: n.x - n.width / 2,
      y: n.y - n.height / 2,
      width: n.width,
      height: n.height,
    };
  }

  // Subgraph container boxes from Dagre cluster geometry.
  const subgraphs: Record<string, SubgraphBox> = Object.create(null) as Record<string, SubgraphBox>;
  for (const sg of flowchart.subgraphs) {
    const c = g.node(clusterKey(sg.id));
    if (c) {
      subgraphs[sg.id] = {
        x: c.x - c.width / 2,
        y: c.y - c.height / 2,
        width: c.width,
        height: c.height,
      };
    }
  }

  // The route Dagre computed for each edge (>2 points when it routed around
  // an intermediate rank's nodes — see LayoutPoint's doc comment). Captured
  // in the same raw coordinate space as `nodes`/`subgraphs` above, before
  // normalization.
  const edges: LayoutPoint[][] = flowchart.edges.map((edge) => {
    const from = dagreEnd(edge.from);
    const to = dagreEnd(edge.to);
    const e = from !== undefined && to !== undefined ? g.edge({ v: from, w: to }) : undefined;
    return e ? e.points.map((p) => ({ x: p.x, y: p.y })) : [];
  });

  // Normalize so the top-left of the diagram is at (0,0), using ONE offset
  // derived from nodes, subgraph boxes, AND edge routes, applied consistently
  // to all three. A subgraph's cluster box is not just the tight bbox of its
  // children — Dagre pads it with its own cluster margin — so it can extend
  // further left/up than every node combined; computing the offset from
  // nodes alone (an earlier version of this function did, matching the
  // original pre-refactor code's behaviour for nodes) left such a subgraph at
  // a negative x/y, which breaks rendering entirely (verified empirically:
  // LibreOffice renders nothing at all for a drawing with a negative-origin
  // child, no partial/degraded output). (That earlier version also inherited
  // a second, previously-latent bug: subgraphs were normalized using the
  // *already-normalized* nodes' minX/minY, i.e. always 0, so they were never
  // actually shifted at all — invisible only because Dagre's raw subgraph
  // origin happened to already be non-negative in every shape tried so far.)
  // Edge routes joined the offset for the same reason (self-loop audit,
  // 2026-09-04, punch list item 5): a self-loop's route bulges out past its
  // own node's perimeter by construction (`ooxml-translator.ts`'s
  // `connectorGeometry` doc comment) — every case actually exercised so far
  // bulges toward positive x/y (away from the origin), but there is no
  // guarantee from Dagre that some rankdir/position combination couldn't
  // bulge the other way, and the failure mode if one ever did (an
  // un-accounted-for negative coordinate) is the same total rendering
  // failure the subgraph case above already hit once.
  const [minX, minY] = boundsOrigin(nodes, subgraphs, edges);
  const normalizedNodes = shiftLayout(nodes, minX, minY);
  const normalizedSubgraphs = shiftSubgraphs(subgraphs, minX, minY);
  const normalizedEdges = edges.map((points) => points.map((p) => ({ x: p.x - minX, y: p.y - minY })));

  // Reserve title-bar space in every subgraph box (spec §6.1), moving nodes, boxes and routes together.
  reserveSubgraphTitleSpace(normalizedNodes, normalizedSubgraphs, normalizedEdges);

  return { nodes: normalizedNodes, subgraphs: normalizedSubgraphs, edges: normalizedEdges, warnings };
}

/** Prefix of the synthetic node standing in for an isolated subgraph in its parent's pass. NUL cannot appear in an id. */
const PLACEHOLDER_PREFIX = '\u0000direction:';

/**
 * Lay out a flowchart, honouring a subgraph's own `direction` statement and the links to a subgraph.
 *
 * Dagre ranks a whole graph under one `rankdir`, so a subgraph with a different direction is laid out
 * on its own (recursively, in its own direction), then placed in the parent's pass as one fixed-size
 * block. A subgraph a link ends at (`A --> S`, `S --> B`) is laid out on its own the same way, in the
 * direction it would have anyway, so the link ranks against the whole box: `S --> B` puts `B` after all
 * of `S`, not just after its first node. Same rule as Mermaid, which lays out every such subgraph as one
 * block: this only applies when no edge crosses the subgraph's boundary; when a node inside is linked to
 * one outside, the subgraph is laid out with the rest (a direction of its own is then ignored, with a
 * warning). A link to the subgraph itself does not cross it.
 */
function layoutWithSubgraphDirections(flowchart: Flowchart, options: LayoutOptions): LayoutResult {
  const warnings: string[] = [];
  const hasOwnDirection = (sg: Subgraph): boolean => sg.direction !== undefined && sg.direction !== flowchart.direction;
  const linked = new Set(flowchart.edges.flatMap((e) => [e.from, e.to]));
  const parentOf = new Map<string, Subgraph>();
  for (const sg of flowchart.subgraphs) for (const childId of sg.subgraphIds) parentOf.set(childId, sg);
  const ancestors = (sg: Subgraph): string[] => {
    const ids: string[] = [];
    for (let p = parentOf.get(sg.id); p && !ids.includes(p.id); p = parentOf.get(p.id)) ids.push(p.id);
    return ids;
  };
  // Outermost first: a candidate inside one that is laid out on its own is handled by that one's
  // recursive pass; inside one that is not, it is still a candidate here.
  const candidates = flowchart.subgraphs
    .filter((sg) => hasOwnDirection(sg) || linked.has(sg.id))
    .map((sg) => ({ sg, depth: ancestors(sg).length }))
    .sort((a, b) => a.depth - b.depth)
    .map(({ sg }) => sg);
  if (candidates.length === 0) return layoutBase(flowchart, options);

  interface Isolated {
    sg: Subgraph;
    placeholderId: string;
    inner: LayoutResult;
    innerEdgeIndexes: number[];
    box: SubgraphBox;
  }
  const isolated: Isolated[] = [];

  for (const sg of candidates) {
    if (ancestors(sg).some((id) => isolated.some((iso) => iso.sg.id === id))) continue;
    // What a link can end at inside `sg`: its nodes and the subgraphs nested in it. A link to `sg`
    // itself (`A --> S`) stops at its border, so, as in Mermaid, it does not cross it: it is laid out in
    // the parent pass, to the placeholder standing for `sg`.
    const inside = new Set([...descendantNodeIds(sg, flowchart), ...descendantSubgraphIds(sg, flowchart)]);
    const crosses = (e: FlowEdge): boolean =>
      e.from !== sg.id && e.to !== sg.id && inside.has(e.from) !== inside.has(e.to);
    if (flowchart.edges.some(crosses)) {
      if (hasOwnDirection(sg)) {
        warnings.push(
          `Subgraph "${sg.id}" direction (${sg.direction}) is ignored: something inside is linked to something outside, so it follows the flowchart's direction (same as Mermaid).`,
        );
      }
      continue;
    }
    const innerEdgeIndexes: number[] = [];
    flowchart.edges.forEach((e, i) => {
      if (inside.has(e.from) && inside.has(e.to)) innerEdgeIndexes.push(i);
    });
    const subIds = new Set([sg.id, ...descendantSubgraphIds(sg, flowchart)]);
    const innerChart: Flowchart = {
      direction: sg.direction ?? flowchart.direction,
      nodes: flowchart.nodes.filter((n) => inside.has(n.id)),
      edges: innerEdgeIndexes.map((i) => flowchart.edges[i]!),
      // The subgraph itself stays in the inner chart so its box and title bar come out of the inner pass.
      subgraphs: flowchart.subgraphs
        .filter((s) => subIds.has(s.id))
        .map((s) => (s.id === sg.id ? { ...s, direction: undefined } : s)),
    };
    const inner = layoutWithSubgraphDirections(innerChart, options);
    const box = inner.subgraphs[sg.id];
    if (!box) {
      warnings.push(
        hasOwnDirection(sg)
          ? `Subgraph "${sg.id}" direction (${sg.direction}) could not be applied (its container failed to lay out).`
          : `Subgraph "${sg.id}" could not be laid out as one block (its container failed to lay out); links to it are ranked against its first node.`,
      );
      continue;
    }
    isolated.push({ sg, placeholderId: `${PLACEHOLDER_PREFIX}${sg.id}`, inner, innerEdgeIndexes, box });
  }

  if (isolated.length === 0) {
    const base = layoutBase(flowchart, options);
    return { ...base, warnings: [...warnings, ...base.warnings] };
  }

  // Parent pass: each isolated subgraph (and everything in it) becomes one fixed-size node.
  const removedNodes = new Set<string>();
  const removedSubgraphs = new Set<string>();
  const removedEdges = new Set<number>();
  for (const iso of isolated) {
    for (const id of descendantNodeIds(iso.sg, flowchart)) removedNodes.add(id);
    removedSubgraphs.add(iso.sg.id);
    for (const id of descendantSubgraphIds(iso.sg, flowchart)) removedSubgraphs.add(id);
    for (const i of iso.innerEdgeIndexes) removedEdges.add(i);
  }
  const placeholdersByParent = new Map<string, string[]>();
  for (const iso of isolated) {
    const parent = flowchart.subgraphs.find((s) => s.subgraphIds.includes(iso.sg.id));
    if (parent && !removedSubgraphs.has(parent.id)) {
      placeholdersByParent.set(parent.id, [...(placeholdersByParent.get(parent.id) ?? []), iso.placeholderId]);
    }
  }

  const keptEdgeIndexes: number[] = [];
  flowchart.edges.forEach((_, i) => {
    if (!removedEdges.has(i)) keptEdgeIndexes.push(i);
  });
  const reduced: Flowchart = {
    direction: flowchart.direction,
    nodes: [
      ...flowchart.nodes.filter((n) => !removedNodes.has(n.id)),
      ...isolated.map((iso): FlowNode => ({ id: iso.placeholderId, label: '', labelRuns: [], shape: 'rect' })),
    ],
    edges: keptEdgeIndexes.map((i) => flowchart.edges[i]!),
    subgraphs: flowchart.subgraphs
      .filter((s) => !removedSubgraphs.has(s.id))
      .map((s) => ({
        ...s,
        nodeIds: [...s.nodeIds.filter((id) => !removedNodes.has(id)), ...(placeholdersByParent.get(s.id) ?? [])],
        subgraphIds: s.subgraphIds.filter((id) => !removedSubgraphs.has(id)),
      })),
  };
  const overrides: SizeOverrides = new Map(
    isolated.map((iso) => [iso.placeholderId, { width: iso.box.width, height: iso.box.height }]),
  );
  const outer = layoutBase(reduced, options, overrides);

  // Merge: put each inner layout at its placeholder's final position.
  const nodes: Layout = Object.create(null) as Layout;
  for (const [id, box] of Object.entries(outer.nodes)) {
    if (!id.startsWith(PLACEHOLDER_PREFIX)) nodes[id] = box;
  }
  const subgraphs = Object.assign(Object.create(null) as Record<string, SubgraphBox>, outer.subgraphs);
  const edges: LayoutPoint[][] = Array.from({ length: flowchart.edges.length }, () => []);
  keptEdgeIndexes.forEach((original, k) => {
    edges[original] = outer.edges[k] ?? [];
  });
  const mergedWarnings = [...warnings, ...outer.warnings];
  for (const iso of isolated) {
    const p = outer.nodes[iso.placeholderId];
    if (!p) continue;
    const dx = p.x - iso.box.x;
    const dy = p.y - iso.box.y;
    for (const [id, box] of Object.entries(iso.inner.nodes)) nodes[id] = { ...box, x: box.x + dx, y: box.y + dy };
    for (const [id, box] of Object.entries(iso.inner.subgraphs)) {
      subgraphs[id] = { ...box, x: box.x + dx, y: box.y + dy };
    }
    iso.innerEdgeIndexes.forEach((original, k) => {
      edges[original] = (iso.inner.edges[k] ?? []).map((pt) => ({ x: pt.x + dx, y: pt.y + dy }));
    });
    mergedWarnings.push(...iso.inner.warnings);
  }
  return { nodes, subgraphs, edges, warnings: mergedWarnings };
}

/**
 * The (minX, minY) across every node's top-left corner, every subgraph's
 * top-left corner, AND every edge route point, or (0, 0) if there are none.
 * Must include subgraphs and edges — see the caller.
 */
function boundsOrigin(
  nodes: Layout,
  subgraphs: Record<string, SubgraphBox>,
  edges: LayoutPoint[][],
): [number, number] {
  let minX = Infinity;
  let minY = Infinity;
  for (const box of Object.values(nodes)) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
  }
  for (const box of Object.values(subgraphs)) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
  }
  for (const points of edges) {
    for (const point of points) {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
    }
  }
  return minX === Infinity ? [0, 0] : [minX, minY];
}

/**
 * Collect every node id transitively contained in a subgraph (direct members
 * plus members of any nested subgraph, at any depth).
 */
function descendantNodeIds(sg: Subgraph, flowchart: Flowchart): string[] {
  const ids = [...sg.nodeIds];
  for (const childId of sg.subgraphIds) {
    const child = flowchart.subgraphs.find((s) => s.id === childId);
    if (child) ids.push(...descendantNodeIds(child, flowchart));
  }
  return ids;
}

/**
 * Collect every subgraph id transitively nested inside a subgraph (its direct
 * children plus their own children, at any depth) — not including `sg`
 * itself.
 */
function descendantSubgraphIds(sg: Subgraph, flowchart: Flowchart): string[] {
  const ids: string[] = [];
  for (const childId of sg.subgraphIds) {
    ids.push(childId);
    const child = flowchart.subgraphs.find((s) => s.id === childId);
    if (child) ids.push(...descendantSubgraphIds(child, flowchart));
  }
  return ids;
}

/**
 * Make room for a title bar at the top of every subgraph box, mutating all three in place: Dagre knows
 * nothing about titles, so a horizontal strip `SUBGRAPH_TITLE_HEIGHT` tall is inserted just under the
 * top of each box (one strip for boxes whose tops coincide), and everything lower moves down by it.
 *
 * The move is monotonic in `y`, so it cannot create an overlap or push a box out of the one holding it:
 * a box grows by the strips inside it, a node keeps its size and follows its center. Growing each
 * subgraph's box alone (until 2026-11-30) relied on Dagre's margin around a cluster being taller than a
 * title: with closer ranks, nested boxes stuck out of their parent (57 of 677 real-world flowcharts).
 */
function reserveSubgraphTitleSpace(
  nodes: Layout,
  subgraphs: Record<string, SubgraphBox>,
  edges: LayoutPoint[][],
): void {
  const cuts: number[] = [];
  for (const top of Object.values(subgraphs).map((box) => box.y).sort((a, b) => a - b)) {
    if (cuts.length === 0 || top - cuts[cuts.length - 1]! > SAME_TOP_PX) cuts.push(top);
  }
  const moved = (y: number): number => y + SUBGRAPH_TITLE_HEIGHT * cuts.filter((c) => y > c + SAME_TOP_PX).length;
  for (const box of Object.values(nodes)) box.y = moved(box.y + box.height / 2) - box.height / 2;
  for (const box of Object.values(subgraphs)) {
    const top = moved(box.y);
    box.height = moved(box.y + box.height) - top;
    box.y = top;
  }
  for (const points of edges) for (const point of points) point.y = moved(point.y);
}

/** Subgraph tops closer than this are one line (Dagre's coordinates are floating point). */
const SAME_TOP_PX = 0.5;

function shiftSubgraphs(
  subgraphs: Record<string, SubgraphBox>,
  offsetX: number,
  offsetY: number,
): Record<string, SubgraphBox> {
  const out: Record<string, SubgraphBox> = Object.create(null) as Record<string, SubgraphBox>;
  for (const [id, box] of Object.entries(subgraphs)) {
    out[id] = { ...box, x: box.x - offsetX, y: box.y - offsetY };
  }
  return out;
}

function shiftLayout(layout: Layout, offsetX: number, offsetY: number): Layout {
  const out: Layout = Object.create(null) as Layout;
  for (const [id, box] of Object.entries(layout)) {
    out[id] = { ...box, x: box.x - offsetX, y: box.y - offsetY };
  }
  return out;
}

/** Compute the total bounding box of a layout, in pixels. */
export function boundingBox(layout: Layout): LayoutBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const box of Object.values(layout)) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }
  if (minX === Infinity) return { x: 0, y: 0, width: 0, height: 0 };
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
