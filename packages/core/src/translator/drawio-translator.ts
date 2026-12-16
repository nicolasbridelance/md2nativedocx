/**
 * Flowchart + layout -> one draw.io page (`mxGraphModel`), for a `.drawio` file (ADR 0020).
 *
 * The draw.io counterpart of `odf-translator.ts`: it starts from the same `layout()` output, not from a Word
 * fragment, so the result is a graph again (shapes, containers, attached edges), not a picture of one.
 *
 * - One vertex per node, its shape from a closed table of draw.io's own built-in styles.
 * - One container per subgraph; its nodes and inner subgraphs are its children, in coordinates relative to
 *   it, so moving the container moves its contents.
 * - One edge per link, attached to its two cells (`source`, `target`), so it follows when a shape moves. It
 *   leaves and enters by the sides `chooseGluePoints` picks (shared with the `.odt` output) and is drawn by
 *   draw.io's orthogonal router, like Word's elbow connectors. An edge belongs to the innermost container
 *   holding both its ends, as draw.io itself does it.
 *
 * Security (AGENTS.md rules 2 and 3, ADR 0020 "Sécurité"): draw.io renders an `html=1` label as HTML, so
 * every text from the source is escaped twice: as HTML text, then, with the few tags written here, as an XML
 * attribute value. Styles are written from closed tables only; the one value from the source that reaches a
 * style is a colour, through `validateHexColor`. No link, image, placeholder, custom property, stencil or
 * plugin is ever written. Every number is checked finite.
 */

import type { EdgeType, FlowEdge, Flowchart, FlowNode, LabelToken, LayoutPoint, LayoutResult, NodeShape } from '../types.js';
import { escapeXml, validateHexColor } from './xml-escape.js';
import { withLateralRoutes } from './parallel-edges.js';
import { chooseGluePoints, lateralRoutesOf, otherBoxesOf, type Box } from './connector-sides.js';
import { boundsOf, subgraphsOuterFirst } from './flowchart-geometry.js';
import { GLUE } from './odf-connector-route.js';
import { labelledFigure } from './labelled-figure.js';
import { textColorFor } from './text-color.js';

/** Fill, border and text defaults: the `.docx` and `.odt` outputs' own, so a diagram looks the same in all three. */
const DEFAULT_FILL = 'D9E2F3';
const DEFAULT_LINE = '2F5496';
const SUBGRAPH_FILL = 'E8E8E8';
const SUBGRAPH_LINE = '999999';

/**
 * Text sizes in px, draw.io's unit. 16 px is the size `layout()` sized the boxes for (12 pt in Word);
 * subgraph titles and link labels keep their Word sizes, 10 pt and 8 pt, rounded to whole pixels.
 */
const NODE_FONT_PX = 16;
const SUBGRAPH_TITLE_FONT_PX = 13;
const EDGE_LABEL_FONT_PX = 11;
/** Line widths in px: draw.io's default, and twice that for `==>`. */
const LINE_PX = 1;
const THICK_LINE_PX = 2;

/**
 * How far draw.io's orthogonal router runs an edge straight out of a shape before it turns (its `auto` jetty
 * size is about this), in px: the escape the glue-point choice estimates routes with.
 */
const DRAWIO_JETTY_PX = 20;

/** Blank space left above and to the left of the drawing, so it does not sit on the page's corner. */
const ORIGIN_MARGIN_PX = 40;

/** Width of the brace of a comment shape (`brace`, `brace-r`, `braces`), the label beside it taking the rest. */
const BRACE_WIDTH_PX = 14;

/** Options of {@link translateToDrawio}. */
export interface DrawioTranslateOptions {
  /** Warnings about what could not be drawn exactly are appended here. */
  warnings: string[];
}

/** A cell's place: its own box in absolute layout px. */
type Geometry = Box;

/**
 * The style of each node shape: draw.io built-in shapes only (no stencil, no image), keys and values written
 * here, never taken from the source. Functions get the node's box when a size depends on it, so the shape
 * keeps Mermaid's proportions whatever its width.
 */
const STYLE_BY_SHAPE: Readonly<Record<NodeShape, (box: Box) => string>> = {
  rect: () => 'rounded=0',
  bar: () => 'rounded=0', // a thin one, sized by the layout, filled by the parser
  roundRect: () => 'rounded=1',
  stadium: () => 'rounded=1;arcSize=50',
  diamond: () => 'rhombus',
  cylinder: (b) => `shape=cylinder3;boundedLbl=1;backgroundOutline=1;size=${px(Math.min(15, b.height / 5))}`,
  ellipse: () => 'ellipse',
  hexagon: (b) => `shape=hexagon;perimeter=hexagonPerimeter2;fixedSize=1;size=${px(b.height / 4)}`,
  parallelogram: (b) => `shape=parallelogram;perimeter=parallelogramPerimeter;fixedSize=1;size=${px(b.height / 3)}`,
  parallelogramAlt: (b) => `shape=parallelogram;perimeter=parallelogramPerimeter;fixedSize=1;size=${px(b.height / 3)};flipH=1`,
  trapezoid: (b) => `shape=trapezoid;perimeter=trapezoidPerimeter;fixedSize=1;size=${px(b.height / 3)}`,
  trapezoidAlt: (b) => `shape=trapezoid;perimeter=trapezoidPerimeter;fixedSize=1;size=${px(b.height / 3)};flipV=1`,
  subroutine: () => 'shape=process;backgroundOutline=1',
  doubleCircle: () => 'ellipse;shape=doubleEllipse',
  document: () => 'shape=document;boundedLbl=1',
  card: (b) => `shape=card;size=${px(Math.min(b.width, b.height) / 4)}`,
  delay: () => 'shape=delay',
  triangle: () => 'triangle',
  triangleInverted: () => 'triangle',
  windowPane: (b) => `shape=internalStorage;backgroundOutline=1;dx=${px(Math.min(12, b.width / 6))};dy=${px(Math.min(12, b.height / 4))}`,
  hourglass: () => 'shape=collate',
  curvedTrapezoid: () => 'shape=display',
  bolt: () => 'shape=mxgraph.basic.flash',
  // Comment braces are drawn by brace cells beside their label (see braceCells); never through this table.
  braceLeft: () => 'shape=curlyBracket;rounded=1',
  braceRight: () => 'shape=curlyBracket;rounded=1;flipH=1',
  bracePair: () => 'shape=curlyBracket;rounded=1',
  crossedCircle: () => 'shape=sumEllipse;perimeter=ellipsePerimeter',
  filledCircle: () => 'ellipse', // filled with its line colour, see nodeStyle
  paperTape: () => 'shape=tape;size=0.2',
  horizontalCylinder: (b) => `shape=cylinder3;boundedLbl=1;backgroundOutline=1;size=${px(Math.min(15, b.width / 5))}`,
  linedCylinder: () => 'shape=datastore',
  manualInput: (b) => `shape=manualInput;size=${px(b.height / 4)}`,
  // Mermaid's flag (`>text]`): a rectangle notched on the left, which is draw.io's notched arrow with no head.
  asymmetric: (b) => `shape=mxgraph.arrows2.arrow;dy=0;dx=0;notch=${px(b.height / 2)}`,
  actor: () => 'shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top',
  interface: () => 'ellipse;verticalLabelPosition=bottom;verticalAlign=top',
  cloud: () => 'ellipse;shape=cloud',
  collapsedGroup: () => 'rounded=1', // a folded subgraph, in the subgraph colours
};

/**
 * The shapes drawn turned (draw.io's `direction`): a triangle points east unless turned, a cylinder stands
 * upright. draw.io turns a shape's connection points with it (measured in draw.io, 2026-12-16: with `south` a
 * point asked on the top lands on the right, with `north` on the left; `flipH` and `flipV` move none), so the
 * points asked for are turned back first ({@link ownPoint}).
 */
type Direction = 'north' | 'south';
const DIRECTION_BY_SHAPE: Readonly<Partial<Record<NodeShape, Direction>>> = {
  triangle: 'north',
  triangleInverted: 'south',
  horizontalCylinder: 'south',
};

/**
 * The point to ask draw.io for, in a cell's own (unturned) frame, so that it lands on `visual` once draw.io
 * turns it: `south` turns a point a quarter clockwise, `(x, y) -> (1 - y, x)`, `north` a quarter
 * anticlockwise, `(x, y) -> (y, 1 - x)`; these are their inverses.
 */
export function ownPoint(visual: { x: number; y: number }, direction: Direction | undefined): { x: number; y: number } {
  if (direction === 'south') return { x: visual.y, y: 1 - visual.x };
  if (direction === 'north') return { x: 1 - visual.y, y: visual.x };
  return visual;
}

type Arrow = 'none' | 'block' | 'oval' | 'cross' | 'hollow';

/** Line of each link type; `start` is at the `from` cell, `end` at the `to` cell. */
const LINE_BY_EDGE: Readonly<Record<Exclude<EdgeType, 'invisible'>, { dashed: boolean; widthPx: number; start: Arrow; end: Arrow }>> = {
  arrow: { dashed: false, widthPx: LINE_PX, start: 'none', end: 'block' },
  line: { dashed: false, widthPx: LINE_PX, start: 'none', end: 'none' },
  dotted: { dashed: true, widthPx: LINE_PX, start: 'none', end: 'block' },
  dottedLine: { dashed: true, widthPx: LINE_PX, start: 'none', end: 'none' },
  thick: { dashed: false, widthPx: THICK_LINE_PX, start: 'none', end: 'block' },
  thickLine: { dashed: false, widthPx: THICK_LINE_PX, start: 'none', end: 'none' },
  bidirectional: { dashed: false, widthPx: LINE_PX, start: 'block', end: 'block' },
  circle: { dashed: false, widthPx: LINE_PX, start: 'none', end: 'oval' },
  cross: { dashed: false, widthPx: LINE_PX, start: 'none', end: 'cross' },
  circleBoth: { dashed: false, widthPx: LINE_PX, start: 'oval', end: 'oval' },
  crossBoth: { dashed: false, widthPx: LINE_PX, start: 'cross', end: 'cross' },
  dottedBidirectional: { dashed: true, widthPx: LINE_PX, start: 'block', end: 'block' },
  thickBidirectional: { dashed: false, widthPx: THICK_LINE_PX, start: 'block', end: 'block' },
  dottedCircleBoth: { dashed: true, widthPx: LINE_PX, start: 'oval', end: 'oval' },
  thickCircleBoth: { dashed: false, widthPx: THICK_LINE_PX, start: 'oval', end: 'oval' },
  dottedCrossBoth: { dashed: true, widthPx: LINE_PX, start: 'cross', end: 'cross' },
  thickCrossBoth: { dashed: false, widthPx: THICK_LINE_PX, start: 'cross', end: 'cross' },
  // UML's hollow triangle, which draw.io draws as such (the `.odt` cannot).
  generalization: { dashed: false, widthPx: LINE_PX, start: 'none', end: 'hollow' },
  realization: { dashed: true, widthPx: LINE_PX, start: 'none', end: 'hollow' },
};

/** draw.io style keys of one line end. */
function arrowStyle(at: 'start' | 'end', arrow: Arrow): string {
  switch (arrow) {
    case 'none':
      return `${at}Arrow=none`;
    case 'block':
      return `${at}Arrow=block;${at}Fill=1`;
    case 'oval':
      return `${at}Arrow=oval;${at}Fill=1`;
    case 'cross':
      return `${at}Arrow=cross`;
    case 'hollow':
      return `${at}Arrow=block;${at}Fill=0;${at}Size=12`;
  }
}

/** Where a glue point sits on its cell, as draw.io's relative constraint. */
const CONSTRAINT_BY_GLUE: Readonly<Record<number, { x: number; y: number }>> = {
  [GLUE.top]: { x: 0.5, y: 0 },
  [GLUE.right]: { x: 1, y: 0.5 },
  [GLUE.bottom]: { x: 0.5, y: 1 },
  [GLUE.left]: { x: 0, y: 0.5 },
};

/** A number for a style or a geometry: finite (an internal error otherwise), at most two decimals. */
function px(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError(`non-finite coordinate in a .drawio drawing: ${value}`);
  return String(Math.round(value * 100) / 100);
}

/** A relative position on a cell (0 to 1), at most four decimals. */
function ratio(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError(`non-finite attachment point in a .drawio drawing: ${value}`);
  return String(Math.round(Math.min(1, Math.max(0, value)) * 10000) / 10000);
}

/** A `linkStyle` stroke width in px, or `undefined` when absent or not a sane positive number. */
function strokeWidthPx(value: number | undefined): number | undefined {
  return value !== undefined && Number.isFinite(value) && value > 0 && value <= 100 ? value : undefined;
}

/**
 * A label as the HTML draw.io shows (`html=1`): its text escaped as HTML, bold and italic runs as `<b>`/`<i>`,
 * breaks as `<br>`. The caller escapes the result again for the attribute it goes into.
 */
function labelHtml(tokens: readonly LabelToken[] | null): string {
  if (!tokens) return '';
  return tokens
    .map((token) => {
      if ('break' in token) return '<br>';
      let html = escapeXml(token.text);
      if (token.italic) html = `<i>${html}</i>`;
      if (token.bold) html = `<b>${html}</b>`;
      return html;
    })
    .join('');
}

/** Plain text as the HTML of an `html=1` label. */
function textHtml(text: string): string {
  return escapeXml(text);
}

/** One `mxCell` vertex. `value` is the label's HTML (escaped here for the attribute); `style` is ours. */
function vertex(id: string, parent: string, valueHtml: string, style: string, box: Geometry, extra = ''): string {
  return (
    `<mxCell id="${id}" value="${escapeXml(valueHtml)}" style="${escapeXml(style)}" vertex="1" parent="${parent}"${extra}>` +
    `<mxGeometry x="${px(box.x)}" y="${px(box.y)}" width="${px(Math.max(1, box.width))}" height="${px(Math.max(1, box.height))}" as="geometry"/>` +
    '</mxCell>'
  );
}

/** The style keys every node shares: wrapping HTML label, colours, size. */
function nodeStyle(node: FlowNode, box: Box): string {
  const folded = node.shape === 'collapsedGroup';
  const fill = validateHexColor(node.fill, folded ? SUBGRAPH_FILL : DEFAULT_FILL);
  const line = validateHexColor(node.stroke, folded ? SUBGRAPH_LINE : DEFAULT_LINE);
  const figure = node.shape === 'actor' || node.shape === 'interface';
  // A figure's label stands below it, on the page: black, unless the source says otherwise.
  const autoText = figure ? '000000' : textColorFor(node.shape === 'filledCircle' ? line : fill);
  const text = node.textColor === undefined ? autoText : validateHexColor(node.textColor, autoText);
  const keys = [
    STYLE_BY_SHAPE[node.shape](box),
    'whiteSpace=wrap',
    'html=1',
    `fillColor=#${node.shape === 'filledCircle' ? line : fill}`,
    `strokeColor=#${line}`,
    `fontColor=#${text}`,
    `fontSize=${NODE_FONT_PX}`,
  ];
  if (figure) keys.push(`labelWidth=${px(box.width)}`);
  const direction = DIRECTION_BY_SHAPE[node.shape];
  if (direction !== undefined) keys.push(`direction=${direction}`);
  return `${keys.join(';')};`;
}

/** The style of a subgraph container: dashed grey frame, title at the top, a container in draw.io's sense. */
function containerStyle(): string {
  return (
    [
      'rounded=0',
      'whiteSpace=wrap',
      'html=1',
      'container=1',
      'dashed=1',
      `fillColor=#${SUBGRAPH_FILL}`,
      'fillOpacity=40',
      `strokeColor=#${SUBGRAPH_LINE}`,
      'fontColor=#000000',
      `fontSize=${SUBGRAPH_TITLE_FONT_PX}`,
      'verticalAlign=top',
      'align=center',
    ].join(';') + ';'
  );
}

/** Where an edge attaches to its two cells, in each cell's own frame (draw.io's `exitX`/`entryX`...). */
interface Attachment {
  exit: { x: number; y: number };
  entry: { x: number; y: number };
}

/** The style of a link, with the points it leaves and enters by when they are fixed. */
function edgeStyle(edge: FlowEdge, attachment: Attachment | undefined): string {
  const kind = LINE_BY_EDGE[edge.type as Exclude<EdgeType, 'invisible'>] ?? LINE_BY_EDGE.arrow;
  const keys = [
    'edgeStyle=orthogonalEdgeStyle',
    'rounded=0',
    'orthogonalLoop=1',
    'jettySize=auto',
    'html=1',
    `strokeColor=#${validateHexColor(edge.stroke, DEFAULT_LINE)}`,
    `strokeWidth=${px(strokeWidthPx(edge.strokeWidth) ?? kind.widthPx)}`,
    arrowStyle('start', kind.start),
    arrowStyle('end', kind.end),
    'fontColor=#000000',
    `fontSize=${EDGE_LABEL_FONT_PX}`,
    'labelBackgroundColor=#FFFFFF',
  ];
  if (kind.dashed) keys.push('dashed=1');
  if (attachment) {
    const { exit, entry } = attachment;
    keys.push(
      `exitX=${ratio(exit.x)}`,
      `exitY=${ratio(exit.y)}`,
      'exitDx=0',
      'exitDy=0',
      `entryX=${ratio(entry.x)}`,
      `entryY=${ratio(entry.y)}`,
      'entryDx=0',
      'entryDy=0',
    );
  }
  return `${keys.join(';')};`;
}

/**
 * The geometry a node's cell takes: its layout box, except for the shapes whose label stands outside the
 * drawn figure. A stick figure or an interface circle is the figure alone (the label below it, through
 * `verticalLabelPosition`), so edges attach to the figure, not to the label's wider box.
 */
function nodeGeometry(node: FlowNode, box: Box): Geometry {
  if (node.shape === 'actor') {
    const { bounds } = labelledFigure('actor', box.width, box.height);
    return { x: box.x + bounds.x, y: box.y + bounds.y, width: bounds.width, height: bounds.height };
  }
  if (node.shape === 'interface') {
    const { head } = labelledFigure('interface', box.width, box.height);
    return { x: box.x + head.cx - head.r, y: box.y + head.cy - head.r, width: 2 * head.r, height: 2 * head.r };
  }
  if (node.shape === 'braceLeft' || node.shape === 'bracePair') return { ...box, width: Math.min(BRACE_WIDTH_PX, box.width / 3) };
  if (node.shape === 'braceRight') {
    const width = Math.min(BRACE_WIDTH_PX, box.width / 3);
    return { ...box, x: box.x + box.width - width, width };
  }
  return box;
}

/**
 * A comment brace (`brace`, `brace-r`, `braces`): the brace is the node's cell, as narrow as a brace, and its
 * label stands beside it, as wide as the rest of the box (`labelWidth`). The pair's second brace is a child of
 * the first, so the two move together. draw.io's `curlyBracket` spans the whole width of its cell, which is why
 * the brace cannot simply be the node's whole box.
 */
function braceCells(id: string, parent: string, node: FlowNode, box: Box, geometry: Geometry, relative: Geometry): string {
  const base = nodeStyle(node, box);
  const labelWidth = Math.max(1, box.width - 2 * geometry.width);
  if (node.shape === 'braceRight') {
    return vertex(id, parent, labelHtml(node.labelRuns), `${base}labelPosition=left;align=right;labelWidth=${px(box.width - geometry.width)};fillColor=none;`, relative);
  }
  const onlyLeft = node.shape === 'braceLeft';
  const own = vertex(
    id,
    parent,
    labelHtml(node.labelRuns),
    `${base}labelPosition=right;align=${onlyLeft ? 'left' : 'center'};labelWidth=${px(onlyLeft ? box.width - geometry.width : labelWidth)};fillColor=none;`,
    relative,
  );
  if (onlyLeft) return own;
  // The closing brace, a child placed at the far end of the box (coordinates relative to the first brace).
  const closing = vertex(
    `${id}b`,
    id,
    '',
    `shape=curlyBracket;rounded=1;flipH=1;html=1;fillColor=none;strokeColor=#${validateHexColor(node.stroke, DEFAULT_LINE)};`,
    { x: box.width - geometry.width, y: 0, width: geometry.width, height: box.height },
    ' connectable="0"',
  );
  return own + closing;
}

/**
 * Translate a flowchart and its layout into one draw.io `mxGraphModel`. Coordinates are draw.io pixels, the
 * layout's own (no scaling: draw.io's canvas has no page width to fit).
 *
 * @throws {RangeError} on a non-finite coordinate, which would be an internal error of the layout.
 */
export function translateToDrawio(flowchart: Flowchart, dagreLayout: LayoutResult, options: DrawioTranslateOptions): string {
  const { warnings } = options;
  // A further link between two nodes already joined goes round them, on its own lane (`parallel-edges.ts`).
  const { layout, routes: lateral } = withLateralRoutes(dagreLayout, lateralRoutesOf(flowchart, dagreLayout, DRAWIO_JETTY_PX));
  const bounds = boundsOf(layout);
  const shift = (box: Box): Box => ({
    x: box.x - bounds.minX + ORIGIN_MARGIN_PX,
    y: box.y - bounds.minY + ORIGIN_MARGIN_PX,
    width: box.width,
    height: box.height,
  });
  const shiftPoint = (p: LayoutPoint): LayoutPoint => ({ x: p.x - bounds.minX + ORIGIN_MARGIN_PX, y: p.y - bounds.minY + ORIGIN_MARGIN_PX });

  // Cell ids are ours (never the source's): `0` and `1` are draw.io's root and default layer.
  const cellIds = new Map<string, string>();
  // The container each node or subgraph sits in directly, by source id (absent: the layer).
  const containerOf = new Map<string, string>();
  for (const sg of flowchart.subgraphs) {
    for (const nodeId of sg.nodeIds) containerOf.set(nodeId, sg.id);
    for (const childId of sg.subgraphIds) containerOf.set(childId, sg.id);
  }
  // Absolute geometry of every placed cell, by source id: what children and edge points are made relative to.
  const absolute = new Map<string, Geometry>();
  const parentCell = (sourceId: string): string => {
    const container = containerOf.get(sourceId);
    return container !== undefined ? (cellIds.get(container) ?? '1') : '1';
  };
  const relativeTo = (sourceId: string, box: Box): Box => {
    const container = containerOf.get(sourceId);
    const origin = container !== undefined ? absolute.get(container) : undefined;
    return origin ? { ...box, x: box.x - origin.x, y: box.y - origin.y } : box;
  };

  const cells: string[] = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>'];

  // Containers first, outer before inner: a parent cell must come before its children.
  subgraphsOuterFirst(flowchart).forEach((sg, i) => {
    const raw = layout.subgraphs[sg.id];
    if (!raw) return;
    const id = `s${i + 1}`;
    const box = shift(raw);
    const parent = parentCell(sg.id);
    cellIds.set(sg.id, id);
    absolute.set(sg.id, box);
    cells.push(vertex(id, parent, textHtml(sg.title), containerStyle(), relativeTo(sg.id, box)));
  });

  // Nodes. The geometry used for routing is the one the cell takes.
  const routingBox = new Map<string, Box>();
  flowchart.nodes.forEach((node, i) => {
    const raw = layout.nodes[node.id];
    if (!raw) return;
    const id = `n${i + 1}`;
    const box = shift(raw);
    const geometry = nodeGeometry(node, box);
    const parent = parentCell(node.id);
    cellIds.set(node.id, id);
    absolute.set(node.id, geometry);
    routingBox.set(node.id, geometry);
    const relative = relativeTo(node.id, geometry);
    if (node.shape === 'braceLeft' || node.shape === 'braceRight' || node.shape === 'bracePair') {
      cells.push(braceCells(id, parent, node, box, geometry, relative));
      return;
    }
    cells.push(vertex(id, parent, labelHtml(node.labelRuns), nodeStyle(node, box), relative));
  });
  for (const sg of flowchart.subgraphs) {
    const box = absolute.get(sg.id);
    if (box) routingBox.set(sg.id, box);
  }

  // The innermost container holding both ends of an edge (draw.io's own rule for where an edge lives).
  const ancestors = (sourceId: string): string[] => {
    const chain: string[] = [];
    const seen = new Set<string>();
    let current = containerOf.get(sourceId);
    while (current !== undefined && !seen.has(current)) {
      seen.add(current);
      chain.push(current);
      current = containerOf.get(current);
    }
    return chain;
  };
  const edgeContainer = (from: string, to: string): string | undefined => {
    const fromChain = new Set(ancestors(from));
    return ancestors(to).find((c) => fromChain.has(c) && c !== from && c !== to);
  };

  const obstacles = (edge: FlowEdge): Box[] => otherBoxesOf(layout, edge).map(shift);

  // First the sides each edge leaves and enters by (and the lane of one drawn round its nodes)...
  interface Planned {
    index: number;
    edge: FlowEdge;
    source: string;
    target: string;
    sides?: { start: number; end: number };
    points: LayoutPoint[];
  }
  const planned: Planned[] = [];
  let invisible = 0;
  flowchart.edges.forEach((edge, i) => {
    if (edge.type === 'invisible') {
      invisible += 1;
      return;
    }
    const source = cellIds.get(edge.from);
    const target = cellIds.get(edge.to);
    const a = routingBox.get(edge.from);
    const b = routingBox.get(edge.to);
    if (source === undefined || target === undefined || !a || !b) return;
    const around = lateral.get(i);
    if (edge.from === edge.to) {
      // A loop: draw.io draws it round its one cell by itself.
      planned.push({ index: i, edge, source, target, points: [] });
    } else if (around) {
      planned.push({ index: i, edge, source, target, sides: { start: GLUE[around.side], end: GLUE[around.side] }, points: [around.points[1], around.points[2]].map(shiftPoint) });
    } else {
      planned.push({ index: i, edge, source, target, sides: chooseGluePoints(a, b, obstacles(edge), flowchart.direction, DRAWIO_JETTY_PX), points: [] });
    }
  });

  // ...then where along its side each end attaches: alone in the middle, as in Word; several on one side of a
  // cell are spread along it, in the order of what they lead to, so they do not lie on one another (Word has
  // one connection site a side; draw.io takes any point).
  const shapeOf = new Map(flowchart.nodes.map((node) => [node.id, node.shape]));
  const centre = (id: string): LayoutPoint => {
    const box = routingBox.get(id);
    return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : { x: 0, y: 0 };
  };
  const bySide = new Map<string, Array<{ plan: Planned; end: 'exit' | 'entry'; other: LayoutPoint }>>();
  for (const plan of planned) {
    if (!plan.sides) continue;
    const ends: Array<['exit' | 'entry', string, number, LayoutPoint]> = [
      ['exit', plan.edge.from, plan.sides.start, plan.points[0] ?? centre(plan.edge.to)],
      ['entry', plan.edge.to, plan.sides.end, plan.points[plan.points.length - 1] ?? centre(plan.edge.from)],
    ];
    for (const [end, id, side, other] of ends) {
      const key = `${id}\u0000${side}`;
      const list = bySide.get(key) ?? [];
      list.push({ plan, end, other });
      bySide.set(key, list);
    }
  }
  const attachments = new Map<Planned, Attachment>();
  for (const [key, list] of bySide) {
    const [id = '', sideText = '0'] = key.split('\u0000');
    const side = Number(sideText);
    const along = side === GLUE.top || side === GLUE.bottom ? (p: LayoutPoint): number => p.x : (p: LayoutPoint): number => p.y;
    list.sort((p, q) => along(p.other) - along(q.other) || p.plan.index - q.plan.index);
    const base = CONSTRAINT_BY_GLUE[side] ?? { x: 0.5, y: 0.5 };
    list.forEach((item, k) => {
      const t = list.length === 1 ? 0.5 : (k + 1) / (list.length + 1);
      const visual = side === GLUE.top || side === GLUE.bottom ? { x: t, y: base.y } : { x: base.x, y: t };
      const point = ownPoint(visual, DIRECTION_BY_SHAPE[shapeOf.get(id) ?? 'rect']);
      const current = attachments.get(item.plan) ?? { exit: { x: 0.5, y: 1 }, entry: { x: 0.5, y: 0 } };
      attachments.set(item.plan, { ...current, [item.end]: point });
    });
  }

  for (const plan of planned) {
    const { edge } = plan;
    const container = edgeContainer(edge.from, edge.to);
    const parent = container !== undefined ? (cellIds.get(container) ?? '1') : '1';
    const origin = container !== undefined ? absolute.get(container) : undefined;
    const relative = plan.points.map((p) => (origin ? { x: p.x - origin.x, y: p.y - origin.y } : p));
    const pointsXml =
      relative.length > 0 ? `<Array as="points">${relative.map((p) => `<mxPoint x="${px(p.x)}" y="${px(p.y)}"/>`).join('')}</Array>` : '';
    cells.push(
      `<mxCell id="e${plan.index + 1}" value="${escapeXml(labelHtml(edge.labelRuns))}" style="${escapeXml(edgeStyle(edge, attachments.get(plan)))}" ` +
        `edge="1" parent="${parent}" source="${plan.source}" target="${plan.target}">` +
        `<mxGeometry relative="1" as="geometry">${pointsXml}</mxGeometry></mxCell>`,
    );
  }
  if (invisible > 0) {
    warnings.push(`${invisible} invisible link${invisible === 1 ? '' : 's'} (\`~~~\`) not written: they only spaced the layout.`);
  }

  return `<mxGraphModel><root>${cells.join('')}</root></mxGraphModel>`;
}

/**
 * A page holding only a note (a diagram not drawn, and why): one borderless text cell, grey and italic. The
 * message is escaped here.
 */
export function buildDrawioNote(message: string): string {
  const style = 'text;html=1;whiteSpace=wrap;align=left;verticalAlign=top;fontStyle=2;fontColor=#808080;fontSize=12;';
  return (
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
    vertex('note', '1', textHtml(message), style, { x: ORIGIN_MARGIN_PX, y: ORIGIN_MARGIN_PX, width: 480, height: 60 }) +
    '</root></mxGraphModel>'
  );
}
