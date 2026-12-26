/**
 * A `.drawio` page made into what a document draws: shapes and lines, in paint order, in px. Everything that is a
 * choice is made here, once, so that the Word and LibreOffice writers next to this file only write.
 */

import { estimateTextWidth } from '../../layout/layout.js';
import { wrapText } from '../../translator/boxes.js';
import type { NodeShape } from '../../types.js';
import { labelText, type DrawioLabel } from '../label.js';
import type { DrawioArrow, DrawioBox, DrawioConnector, DrawioEnd, DrawioInset, DrawioPage, DrawioPoint, DrawioShape, DrawioStroke, DrawioTextStyle } from '../types.js';
import { arrowMarks } from './arrows.js';
import { figureOfShape, isTurned, mapSteps, type Figure, type FigurePath } from './figures.js';
import { pointOnRoute, rotate, routeOf, terminalOf, type Route, type Terminal } from './routes.js';

export interface DrawnText {
  label: DrawioLabel;
  style: DrawioTextStyle;
  inset: DrawioInset;
}

export interface DrawnShape {
  kind: 'shape';
  /** The page's shape this draws, which lines attach to. */
  id?: string;
  box: DrawioBox;
  /** Clockwise, in degrees, text included. */
  rotation: number;
  /** The ready-made shape to use; {@link DrawnShape.figure} is drawn as it is without one. */
  preset?: NodeShape;
  figure: Figure;
  fill: string | undefined;
  stroke: DrawioStroke;
  /** 1 to 100. */
  opacity: number;
  text?: DrawnText;
  /** Where lines hold to it apart from the middles of its sides. */
  sites: Site[];
}

/** The sides of a box, in the order Word numbers them on a rectangle. */
export const SIDE = { top: 0, left: 1, bottom: 2, right: 3 } as const;
export type Side = (typeof SIDE)[keyof typeof SIDE];

/** A point lines attach to, from the top left of the shape's box before its rotation. */
export interface Site {
  at: DrawioPoint;
  /** The side a line leaves by. */
  side: Side;
}

/** What a line holds to. */
export interface Attachment {
  shape: DrawnShape;
  /** The side it holds to, before the shape's rotation. */
  side: Side;
  /** Its place in {@link DrawnShape.sites}; `undefined` in the middle of the side, where every shape has one. */
  site: number | undefined;
}

export interface DrawnLine {
  kind: 'line';
  route: Route;
  stroke: DrawioStroke & { colour: string };
  /** Only arrows the writer said it has; the others are shapes of their own. */
  startArrow: DrawioArrow;
  endArrow: DrawioArrow;
  from?: Attachment;
  to?: Attachment;
}

export interface Drawing {
  elements: Array<DrawnShape | DrawnLine>;
  /** What all of it takes, line widths included. */
  bounds: DrawioBox;
  /** Smallest text on the page, in px; `undefined` without any. */
  smallestTextPx: number | undefined;
}

/** Line height, as a multiple of the text size. */
const LINE_HEIGHT = 1.25;
/** `estimateTextWidth` leaves room for doubt; draw.io's boxes are already fitted to their text. */
const TEXT_WIDTH_RATIO = 0.87;
/** Room left free around the page, in px, for what a line end or a thick border adds. */
const MARGIN_PX = 2;
const NO_STROKE: DrawioStroke = { colour: undefined, widthPx: 1, dashed: false };
/** An end no further than this from the middle of a side is there, in px. */
const MIDDLE_PX = 1.5;
/** Ends no further apart than this share a site, in px. */
const SAME_SITE_PX = 0.5;
const NO_INSET: DrawioInset = { left: 0, top: 0, right: 0, bottom: 0 };
/** Said in place of a picture: a light grey box. */
const PICTURE_FILL = 'F2F2F2';
const PICTURE_LINE = 'BFBFBF';

/**
 * The figures given as ready-made shapes, with the part of their box (width, height) the applications leave to the
 * text. draw.io leaves it all: a text that needs more is given a drawn figure, which can too.
 */
const PRESETS: Readonly<Partial<Record<DrawioShape['figure'], { preset: NodeShape; room: readonly [number, number] }>>> = {
  rect: { preset: 'rect', room: [1, 1] },
  roundRect: { preset: 'roundRect', room: [0.95, 0.95] },
  stadium: { preset: 'stadium', room: [0.85, 0.9] },
  ellipse: { preset: 'ellipse', room: [0.7, 0.7] },
  crossedCircle: { preset: 'crossedCircle', room: [0.7, 0.7] },
  cylinder: { preset: 'cylinder', room: [1, 0.85] },
  diamond: { preset: 'diamond', room: [0.5, 0.5] },
  triangle: { preset: 'triangle', room: [0.5, 0.5] },
  triangleInverted: { preset: 'triangleInverted', room: [0.5, 0.5] },
  subroutine: { preset: 'subroutine', room: [0.75, 1] },
  document: { preset: 'document', room: [1, 0.8] },
  delay: { preset: 'delay', room: [0.8, 0.7] },
  cloud: { preset: 'cloud', room: [0.65, 0.65] },
};

const isEmpty = (label: DrawioLabel): boolean => labelText(label).trim() === '';

/** The size a label takes, wrapped at `width` when given. */
function textSize(label: DrawioLabel, sizePx: number, width?: number): { width: number; height: number } {
  const text = labelText(label);
  const lines = width === undefined ? text.split('\n') : wrapText(text, sizePx * TEXT_WIDTH_RATIO, Math.max(1, width));
  return {
    width: Math.max(0, ...lines.map((line) => estimateTextWidth(line, sizePx) * TEXT_WIDTH_RATIO)),
    height: lines.length * sizePx * LINE_HEIGHT,
  };
}

const plainBox = (box: DrawioBox): Figure => {
  const { width: w, height: h } = box;
  return {
    paths: [{ filled: true, steps: [{ to: 'move', x: 0, y: 0 }, { to: 'line', x: w, y: 0 }, { to: 'line', x: w, y: h }, { to: 'line', x: 0, y: h }, { to: 'close' }] }],
    textBox: { x: 0, y: 0, width: w, height: h },
  };
};

/** A text on its own. */
function textFrame(label: DrawioLabel, style: DrawioTextStyle, box: DrawioBox, opacity: number, rotation = 0, fill?: string): DrawnShape {
  return { kind: 'shape', box, rotation, preset: 'rect', figure: plainBox(box), fill, stroke: NO_STROKE, opacity, text: { label, style, inset: NO_INSET }, sites: [] };
}

/** A box of `size` holding to `area` by the side the text is set against. */
function heldTo(area: DrawioBox, size: { width: number; height: number }, style: DrawioTextStyle): DrawioBox {
  const x = style.align === 'left' ? area.x : style.align === 'right' ? area.x + area.width - size.width : area.x + (area.width - size.width) / 2;
  const y = style.verticalAlign === 'top' ? area.y : style.verticalAlign === 'bottom' ? area.y + area.height - size.height : area.y + (area.height - size.height) / 2;
  return { x, y, ...size };
}

/** `box` so placed that its middle goes round `centre` as the shape's does. */
function turnedWith(box: DrawioBox, centre: DrawioPoint, rotation: number): DrawioBox {
  const middle = rotate({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, centre, rotation);
  return { ...box, x: middle.x - box.width / 2, y: middle.y - box.height / 2 };
}

/** The label of a shape that stands beside it. */
function labelBeside(shape: DrawioShape): DrawnShape {
  const { box, label, text, inset, labelSide } = shape;
  const upDown = labelSide === 'above' || labelSide === 'below';
  const size = textSize(label, text.sizePx, shape.wrap ? box.width : undefined);
  const width = shape.wrap ? box.width : size.width * 1.1;
  if (upDown) {
    const held = heldTo(box, { width, height: size.height }, text);
    return textFrame(label, text, { ...held, y: labelSide === 'above' ? box.y - size.height - inset.bottom : box.y + box.height + inset.top }, shape.opacity);
  }
  const held = heldTo(box, { width, height: size.height }, text);
  return textFrame(label, text, { ...held, x: labelSide === 'left' ? box.x - width - inset.right : box.x + box.width + inset.left }, shape.opacity);
}

/** A page's shape as drawn: its figure, and its text in it or, where it has no room, over it. */
function drawShape(shape: DrawioShape): DrawnShape[] {
  const { box, rotation, opacity, stroke } = shape;
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  if (shape.figure === 'line') return isEmpty(shape.label) ? [] : [labelBeside({ ...shape, labelSide: shape.labelSide ?? 'below' })];

  const lifeline = shape.figure === 'lifeline';
  const own = lifeline ? { ...shape, box: { ...box, height: Math.min(box.height, shape.headerSize ?? 0) } } : shape;
  const figure = figureOfShape(own);
  const picture = shape.figure === 'picture';
  const drawn: DrawnShape = {
    kind: 'shape',
    id: shape.id,
    box: lifeline ? turnedWith(own.box, centre, rotation) : own.box,
    rotation,
    figure,
    fill: picture ? PICTURE_FILL : shape.fill,
    stroke: picture ? { colour: PICTURE_LINE, widthPx: 1, dashed: true } : stroke,
    opacity,
    sites: [],
  };
  const out: DrawnShape[] = [];
  if (shape.bodyFill !== undefined) out.push({ ...drawn, id: undefined, preset: 'rect', figure: plainBox(box), fill: shape.bodyFill, stroke: NO_STROKE } as DrawnShape);
  out.push(drawn);

  const asRect = shape.figure === 'text' || picture || (lifeline && shape.head === undefined);
  const ready = asRect ? PRESETS.rect : isTurned(shape) ? undefined : PRESETS[shape.figure];
  if (ready !== undefined) drawn.preset = ready.preset;
  if (isEmpty(shape.label)) return out;
  if (shape.labelSide !== undefined) return [...out, labelBeside(own)];

  const { textBox } = figure;
  const { inset } = shape;
  const room: DrawioBox = {
    x: textBox.x + inset.left,
    y: textBox.y + inset.top,
    width: Math.max(1, textBox.width - inset.left - inset.right),
    height: Math.max(1, textBox.height - inset.top - inset.bottom),
  };
  if (shape.headerOnLeft) {
    // Read upwards, along the header.
    const along: DrawioBox = { x: textBox.width / 2 - textBox.height / 2, y: textBox.height / 2 - textBox.width / 2, width: textBox.height, height: textBox.width };
    const placed = turnedWith({ ...along, x: box.x + along.x, y: box.y + along.y }, centre, rotation);
    out.push(textFrame(shape.label, { ...shape.text, verticalAlign: 'middle' }, placed, opacity, (rotation + 270) % 360));
    return out;
  }
  const fits = (width: number, height: number): boolean => {
    const size = textSize(shape.label, shape.text.sizePx, shape.wrap ? width : undefined);
    const longestWord = shape.wrap ? Math.max(0, ...labelText(shape.label).split(/\s+/).map((word) => estimateTextWidth(word, shape.text.sizePx) * TEXT_WIDTH_RATIO)) : 0;
    return size.width <= width && longestWord <= width && size.height <= height;
  };
  if (fits(room.width, room.height)) {
    drawn.text = { label: shape.label, style: shape.text, inset };
    if (ready !== undefined && !fits(room.width * ready.room[0], room.height * ready.room[1])) delete drawn.preset;
    return out;
  }
  // Past the edges, as draw.io lets it: in a frame of its own, for Word cuts what goes past a shape's edges.
  const size = textSize(shape.label, shape.text.sizePx, shape.wrap ? room.width : undefined);
  const held = heldTo(room, { width: shape.wrap ? room.width : Math.max(room.width, size.width * 1.1), height: Math.max(room.height, size.height) }, shape.text);
  out.push(textFrame(shape.label, shape.text, turnedWith({ ...held, x: box.x + held.x, y: box.y + held.y }, centre, rotation), opacity, rotation));
  return out;
}

/** A shape's own straight line: draw.io's `line`, and what hangs below a lifeline's head. */
function ownLine(shape: DrawioShape): DrawnLine | undefined {
  const { box, stroke } = shape;
  if (stroke.colour === undefined) return undefined;
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  let ends: [DrawioPoint, DrawioPoint];
  if (shape.figure === 'line') {
    ends =
      shape.direction === 'north' || shape.direction === 'south'
        ? [{ x: centre.x, y: box.y }, { x: centre.x, y: box.y + box.height }]
        : [{ x: box.x, y: centre.y }, { x: box.x + box.width, y: centre.y }];
  } else if (shape.figure === 'lifeline') {
    const top = box.y + Math.min(box.height, shape.headerSize ?? 0);
    ends = [{ x: centre.x, y: top }, { x: centre.x, y: box.y + box.height }];
  } else return undefined;
  return {
    kind: 'line',
    route: { points: ends.map((p) => rotate(p, centre, shape.rotation)), curved: false },
    stroke: { ...stroke, colour: stroke.colour, dashed: stroke.dashed || shape.figure === 'lifeline' },
    startArrow: 'none',
    endArrow: 'none',
  };
}

/** Hold a line that ends at `end`, coming from `next`, to a shape, which is given a site there if it has none. */
function attach(end: DrawioPoint, next: DrawioPoint, shape: DrawnShape): Attachment {
  const { box } = shape;
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const local = (p: DrawioPoint): DrawioPoint => {
    const q = rotate(p, centre, -shape.rotation);
    return { x: q.x - box.x, y: q.y - box.y };
  };
  const at = local(end);
  const from = local(next);
  const middles: DrawioPoint[] = [{ x: box.width / 2, y: 0 }, { x: 0, y: box.height / 2 }, { x: box.width / 2, y: box.height }, { x: box.width, y: box.height / 2 }];
  const middle = middles.findIndex((m) => Math.hypot(m.x - at.x, m.y - at.y) <= MIDDLE_PX);
  if (middle >= 0) return { shape, side: middle as Side, site: undefined };
  // The nearest side; at a corner, the one the line comes from.
  const away = [Math.abs(at.y), Math.abs(at.x), Math.abs(box.height - at.y), Math.abs(box.width - at.x)];
  const outwards = [at.y - from.y, at.x - from.x, from.y - at.y, from.x - at.x];
  const nearest = Math.min(...away) + SAME_SITE_PX;
  let side: Side = SIDE.top;
  let best = -Infinity;
  for (const s of [SIDE.top, SIDE.left, SIDE.bottom, SIDE.right]) if (away[s]! <= nearest && outwards[s]! > best) [side, best] = [s, outwards[s]!];
  let site = shape.sites.findIndex((s) => s.side === side && Math.hypot(s.at.x - at.x, s.at.y - at.y) <= SAME_SITE_PX);
  if (site < 0) site = shape.sites.push({ at, side }) - 1;
  return { shape, side, site };
}

/** A figure given in the page's px, as a shape of its own. */
function markShape(path: FigurePath, fill: string, stroke: DrawioStroke): DrawnShape {
  const points = path.steps.flatMap((s) => (s.to === 'close' ? [] : s.to === 'curve' ? [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }, s] : [s]));
  const x = Math.min(...points.map((p) => p.x));
  const y = Math.min(...points.map((p) => p.y));
  const box = { x, y, width: Math.max(...points.map((p) => p.x)) - x, height: Math.max(...points.map((p) => p.y)) - y };
  const steps = mapSteps(path.steps, (p) => ({ x: p.x - x, y: p.y - y }));
  return { kind: 'shape', box, rotation: 0, figure: { paths: [{ ...path, steps }], textBox: { ...box, x: 0, y: 0 } }, fill: path.filled ? fill : undefined, stroke, opacity: 100, sites: [] };
}

function drawConnector(connector: DrawioConnector, terminals: ReadonlyMap<string, Terminal>, drawn: ReadonlyMap<string, DrawnShape>, hasArrow: (end: DrawioEnd) => boolean): { line: DrawnLine; marks: DrawnShape[]; labels: DrawnShape[] } {
  const route = routeOf(connector, terminals);
  const { points } = route;
  const { stroke } = connector;
  const marks: DrawnShape[] = [];
  const endOf = (end: DrawioEnd, tip: DrawioPoint, before: DrawioPoint): DrawioArrow => {
    if (end.arrow === 'none' || hasArrow(end)) return end.arrow;
    const fill = end.filled && ['triangle', 'diamond', 'oval'].includes(end.arrow) ? stroke.colour : 'FFFFFF';
    for (const path of arrowMarks(end.arrow, tip, before, stroke.widthPx)) marks.push(markShape(path, fill, { ...stroke, dashed: false }));
    return 'none';
  };
  const last = points.length - 1;
  const line: DrawnLine = {
    kind: 'line',
    route,
    stroke,
    startArrow: endOf(connector.start, points[0]!, points[1]!),
    endArrow: endOf(connector.end, points[last]!, points[last - 1]!),
  };
  const from = connector.start.shape === undefined ? undefined : drawn.get(connector.start.shape);
  const to = connector.end.shape === undefined ? undefined : drawn.get(connector.end.shape);
  if (from !== undefined) line.from = attach(points[0]!, points[1]!, from);
  if (to !== undefined) line.to = attach(points[last]!, points[last - 1]!, to);

  const labels = connector.labels.map(({ label, text, at, across, offset }) => {
    const p = pointOnRoute(route, at, across);
    const size = textSize(label, text.sizePx);
    const point = { x: p.x + offset.x, y: p.y + offset.y, width: 0, height: 0 };
    return textFrame(label, text, heldTo(point, { width: size.width * 1.1 + 4, height: size.height }, text), 100, 0, 'FFFFFF');
  });
  return { line, marks, labels };
}

/** The corners of what an element takes. */
function cornersOf(element: DrawnShape | DrawnLine): DrawioPoint[] {
  const half = element.stroke.colour === undefined ? 0 : element.stroke.widthPx / 2;
  const grown = (p: DrawioPoint): DrawioPoint[] => [{ x: p.x - half, y: p.y - half }, { x: p.x + half, y: p.y + half }];
  if (element.kind === 'line') return element.route.points.flatMap(grown);
  const { x, y, width, height } = element.box;
  const centre = { x: x + width / 2, y: y + height / 2 };
  return [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }].flatMap((p) => grown(rotate(p, centre, element.rotation)));
}

/**
 * Lay a page out for a document.
 *
 * @param hasArrow whether the writer's own lines can end this way; the other ends are drawn as small shapes.
 */
export function layOutPage(page: DrawioPage, hasArrow: (end: DrawioEnd) => boolean): Drawing {
  const elements: Drawing['elements'] = [];
  const terminals = new Map<string, Terminal>();
  const drawn = new Map<string, DrawnShape>();
  let smallestTextPx: number | undefined;
  for (const shape of page.shapes) {
    terminals.set(shape.id, terminalOf(shape));
    const line = ownLine(shape);
    if (line !== undefined) elements.push(line);
    for (const part of drawShape(shape)) {
      elements.push(part);
      // Lines meet a lifeline anywhere along it, not at its head: they are left on their own.
      if (part.id !== undefined && shape.figure !== 'lifeline') drawn.set(part.id, part);
    }
  }
  const labels: DrawnShape[] = [];
  for (const connector of page.connectors) {
    const parts = drawConnector(connector, terminals, drawn, hasArrow);
    elements.push(parts.line, ...parts.marks);
    labels.push(...parts.labels);
  }
  elements.push(...labels);

  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const element of elements) {
    if (element.kind === 'shape' && element.text !== undefined) smallestTextPx = Math.min(smallestTextPx ?? Infinity, element.text.style.sizePx);
    for (const p of cornersOf(element)) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  }
  const bounds = elements.length === 0 ? { x: 0, y: 0, width: 0, height: 0 } : { x: minX - MARGIN_PX, y: minY - MARGIN_PX, width: maxX - minX + 2 * MARGIN_PX, height: maxY - minY + 2 * MARGIN_PX };
  return { elements, bounds, smallestTextPx };
}
