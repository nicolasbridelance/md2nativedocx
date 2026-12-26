/**
 * The way each connector of a `.drawio` page goes. A file gives its ends and the bends a person moved; draw.io
 * works out the rest each time it draws. So does this module, from its own reading of what draw.io shows: ends on
 * the outline of the shapes, squared-off lines leaving by the sides that give the shortest way round.
 */

import { GLUE, elbowRoute } from '../../translator/odf-connector-route.js';
import type { DrawioBox, DrawioConnector, DrawioEnd, DrawioPoint, DrawioShape } from '../types.js';
import { outlineOf, placeInBox, type PathStep } from './figures.js';

/** A shape as connectors meet it, in absolute px. */
export interface Terminal {
  shape: DrawioShape;
  centre: DrawioPoint;
  /** Its outline, turned with it. */
  outline: DrawioPoint[];
  /** The box around the outline. */
  bounds: DrawioBox;
}

/** A connector's way. */
export interface Route {
  points: DrawioPoint[];
  /** The points are the handles of a smooth line, which touches only the first and last. */
  curved: boolean;
}

/** How far a squared-off line runs out of a shape before it turns, in px: draw.io's own `jettySize`. */
export const JETTY_PX = 20;
/** What a bend weighs against length, in px, when choosing the sides. */
const BEND_COST_PX = 25;
/** What using a side of one shape and the top or bottom of the other weighs: a little more than one bend. */
const SIDE_ENTRY_COST_PX = 30;
/** Weighs more than any detour: a line that runs through the shapes it joins. */
const THROUGH_COST_PX = 1e7;
const SAME_PX = 0.01;

/** `p` turned by `degrees` clockwise about `centre`. */
export function rotate(p: DrawioPoint, centre: DrawioPoint, degrees: number): DrawioPoint {
  if (degrees === 0) return p;
  const a = (degrees * Math.PI) / 180;
  const dx = p.x - centre.x;
  const dy = p.y - centre.y;
  return { x: centre.x + dx * Math.cos(a) - dy * Math.sin(a), y: centre.y + dx * Math.sin(a) + dy * Math.cos(a) };
}

export function terminalOf(shape: DrawioShape): Terminal {
  const { box } = shape;
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const outline = outlineOf(shape).map((p) => rotate({ x: box.x + p.x, y: box.y + p.y }, centre, shape.rotation));
  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { shape, centre, outline, bounds: { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y } };
}

/** Where the half-line from `from` through `to` last crosses the outline. */
function crossing(outline: readonly DrawioPoint[], from: DrawioPoint, to: DrawioPoint): DrawioPoint | undefined {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let farthest = -1;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const cross = dx * ey - dy * ex;
    if (cross === 0) return;
    const t = ((a.x - from.x) * ey - (a.y - from.y) * ex) / cross;
    const s = ((a.x - from.x) * dy - (a.y - from.y) * dx) / cross;
    if (t >= 0 && s >= -1e-9 && s <= 1 + 1e-9) farthest = Math.max(farthest, t);
  });
  return farthest < 0 ? undefined : { x: from.x + dx * farthest, y: from.y + dy * farthest };
}

/** Where a line from the shape towards `to` leaves it. */
function exitTowards(terminal: Terminal, to: DrawioPoint): DrawioPoint {
  if (terminal.shape.figure === 'lifeline') {
    const { x, y, width, height } = terminal.bounds;
    return { x: x + width / 2, y: Math.min(y + height, Math.max(y, to.y)) };
  }
  if (terminal.shape.meets === 'level') return levelWith(terminal.bounds, to);
  if (terminal.shape.meets === 'middle') return terminal.centre;
  return crossing(terminal.outline, terminal.centre, to) ?? terminal.centre;
}

/** The point of a box's edge straight across from `to`; its nearest corner when `to` is level with no side. */
function levelWith({ x, y, width, height }: DrawioBox, to: DrawioPoint): DrawioPoint {
  const px = Math.min(x + width, Math.max(x, to.x));
  const py = Math.min(y + height, Math.max(y, to.y));
  // `to` is inside the box: straight up or down from it, by the nearer side.
  return px === to.x && py === to.y ? { x: px, y: to.y < y + height / 2 ? y : y + height } : { x: px, y: py };
}

/** The point the drawing fixes for this end, if it does. */
function fixedPoint(end: DrawioEnd, terminal: Terminal | undefined): DrawioPoint | undefined {
  if (terminal === undefined) return end.point;
  if (end.at === undefined) return undefined;
  const { shape, centre } = terminal;
  const local = placeInBox(shape, end.at);
  const given = rotate({ x: shape.box.x + local.x, y: shape.box.y + local.y }, centre, shape.rotation);
  const on = end.exact === true || shape.figure === 'lifeline' ? given : (crossing(terminal.outline, centre, given) ?? given);
  return { x: on.x + (end.atOffset?.x ?? 0), y: on.y + (end.atOffset?.y ?? 0) };
}

/** The side of `box` a point is nearest to. */
function nearestSide(box: DrawioBox, p: DrawioPoint): number {
  const distances: Array<[number, number]> = [
    [GLUE.left, Math.abs(p.x - box.x)],
    [GLUE.right, Math.abs(p.x - box.x - box.width)],
    [GLUE.top, Math.abs(p.y - box.y)],
    [GLUE.bottom, Math.abs(p.y - box.y - box.height)],
  ];
  return distances.reduce((best, d) => (d[1] < best[1] ? d : best))[0];
}

const isVertical = (side: number): boolean => side === GLUE.top || side === GLUE.bottom;

/** `box` grown on one side until `p` is level with its middle, so that a line may leave it from `p`. */
function centredOn(box: DrawioBox, p: DrawioPoint, side: number): DrawioBox {
  if (isVertical(side)) {
    const half = Math.max(p.x - box.x, box.x + box.width - p.x, 0);
    return { x: p.x - half, y: side === GLUE.top ? p.y : box.y, width: 2 * half, height: side === GLUE.top ? Math.max(0, box.y + box.height - p.y) : Math.max(0, p.y - box.y) };
  }
  const half = Math.max(p.y - box.y, box.y + box.height - p.y, 0);
  return { x: side === GLUE.left ? p.x : box.x, y: p.y - half, width: side === GLUE.left ? Math.max(0, box.x + box.width - p.x) : Math.max(0, p.x - box.x), height: 2 * half };
}

/** Whether a horizontal or vertical segment goes through the inside of a box. */
function runsThrough(a: DrawioPoint, b: DrawioPoint, box: DrawioBox): boolean {
  return (
    Math.max(a.x, b.x) > box.x + 1 &&
    Math.min(a.x, b.x) < box.x + box.width - 1 &&
    Math.max(a.y, b.y) > box.y + 1 &&
    Math.min(a.y, b.y) < box.y + box.height - 1
  );
}

/** Points without repeats, nor those a straight run goes through. A run that comes back on itself is cut short. */
export function simplified(points: readonly DrawioPoint[]): DrawioPoint[] {
  const out: DrawioPoint[] = [];
  for (const p of points) {
    for (;;) {
      const last = out[out.length - 1];
      const before = out[out.length - 2];
      if (last !== undefined && Math.abs(last.x - p.x) < SAME_PX && Math.abs(last.y - p.y) < SAME_PX) out.pop();
      else if (before !== undefined && ((Math.abs(before.x - last!.x) < SAME_PX && Math.abs(last!.x - p.x) < SAME_PX) || (Math.abs(before.y - last!.y) < SAME_PX && Math.abs(last!.y - p.y) < SAME_PX))) out.pop();
      else break;
    }
    out.push(p);
  }
  return out;
}

/** One end of a squared-off line: what it holds to, and the sides it may leave by. */
interface Port {
  terminal: Terminal | undefined;
  fixed: DrawioPoint | undefined;
  box: DrawioBox;
  sides: number[];
}

function portOf(end: DrawioEnd, terminal: Terminal | undefined, sideways: boolean): Port {
  const fixed = fixedPoint(end, terminal);
  // Sideways first: draw.io leaves by a side and arrives from above or below when both ways are as short.
  if (terminal === undefined) return { terminal, fixed, box: { ...fixed!, width: 0, height: 0 }, sides: [GLUE.right, GLUE.left, GLUE.bottom, GLUE.top] };
  if ((sideways || terminal.shape.figure === 'lifeline') && fixed === undefined) return { terminal, fixed, box: terminal.bounds, sides: [GLUE.right, GLUE.left] };
  return { terminal, fixed, box: terminal.bounds, sides: fixed === undefined ? [GLUE.right, GLUE.left, GLUE.bottom, GLUE.top] : [nearestSide(terminal.bounds, fixed)] };
}

/**
 * draw.io's elbow: out of each end along one axis (`down`: up or down), and one run across at the bend the drawing
 * gives, else midway between the two shapes. A corner inside a shape is no corner: the line then meets that shape
 * from the next one, straight across.
 */
function elbow(a: Port, b: Port, down: boolean, bend: DrawioPoint | undefined): DrawioPoint[] {
  // Worked out as if it went down; across is the same with the axes exchanged.
  const flip = (p: DrawioPoint): DrawioPoint => (down ? p : { x: p.y, y: p.x });
  const flipBox = (box: DrawioBox): DrawioBox => (down ? box : { x: box.y, y: box.x, width: box.height, height: box.width });
  const [boxA, boxB] = [flipBox(a.box), flipBox(b.box)];
  const pt = bend === undefined ? undefined : flip(bend);
  const between = (from: number, size: number, from2: number, size2: number): number => (Math.max(from, from2) + Math.min(from + size, from2 + size2)) / 2;
  const across = pt?.y ?? between(boxA.y, boxA.height, boxB.y, boxB.height);
  const isIn = (p: DrawioPoint, box: DrawioBox): boolean => within(p.x, box.x, box.width) && within(p.y, box.y, box.height);
  const corner = (port: Port, box: DrawioBox): DrawioPoint => {
    if (port.fixed !== undefined) return { x: flip(port.fixed).x, y: across };
    return { x: pt !== undefined && within(pt.x, box.x, box.width) ? pt.x : box.x + box.width / 2, y: across };
  };
  const corners = [corner(a, boxA), corner(b, boxB)].filter((p) => !isIn(p, boxA) && !isIn(p, boxB));
  if (corners.length === 0) corners.push({ x: pt?.x ?? between(boxA.x, boxA.width, boxB.x, boxB.width), y: across });
  const end = (port: Port, box: DrawioBox, next: DrawioPoint): DrawioPoint => (port.fixed === undefined ? levelWith(box, next) : flip(port.fixed));
  const points = [end(a, boxA, corners[0]!), ...corners, end(b, boxB, corners[corners.length - 1]!)];
  return onOutlines(simplified(points.map(flip)), a, b);
}

/** The way between two shapes with no bend fixed. */
function freeOrthogonal(a: Port, b: Port): DrawioPoint[] {
  let best: DrawioPoint[] = [];
  let lowest = Infinity;
  for (const start of a.sides) {
    for (const end of b.sides) {
      const from = a.fixed === undefined ? a.box : centredOn(a.box, a.fixed, start);
      const to = b.fixed === undefined ? b.box : centredOn(b.box, b.fixed, end);
      const points = simplified(elbowRoute(from, start, to, end, JETTY_PX));
      // Measured from the middle of each shape: which side of a wide or a tall one is used is no gain.
      const half = (port: Port, side: number): number => (port.fixed !== undefined ? 0 : (isVertical(side) ? port.box.height : port.box.width) / 2);
      let cost = (points.length - 2) * BEND_COST_PX + half(a, start) + half(b, end);
      // Held at the top or the bottom of one shape, draw.io takes the other the same way rather than by a side.
      const sideways = (isVertical(start) && b.fixed === undefined) || (isVertical(end) && b.fixed !== undefined && a.fixed === undefined);
      if (points.length === 3 && sideways) cost += SIDE_ENTRY_COST_PX;
      for (let i = 1; i < points.length; i++) {
        const [p, q] = [points[i - 1]!, points[i]!];
        cost += Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
        if (runsThrough(p, q, a.box) || runsThrough(p, q, b.box)) cost += THROUGH_COST_PX;
      }
      if (cost < lowest - 1e-6) [best, lowest] = [points, cost];
    }
  }
  return onOutlines(best, a, b);
}

/** The ends of a squared-off way moved from the shape's box to its outline, along the first and last run. */
function onOutlines(points: DrawioPoint[], a: Port, b: Port): DrawioPoint[] {
  if (points.length < 2) return points;
  const out = [...points];
  const settle = (port: Port, at: number, next: number): void => {
    if (port.terminal === undefined || port.fixed !== undefined) return;
    if (port.terminal.shape.meets === 'middle') {
      out[at] = out[at]!.x === out[next]!.x ? { x: out[at]!.x, y: port.terminal.centre.y } : { x: port.terminal.centre.x, y: out[at]!.y };
      return;
    }
    if (port.terminal.shape.figure === 'lifeline') {
      if (out[at]!.y === out[next]!.y) out[at] = { x: port.terminal.centre.x, y: out[at]!.y };
      return;
    }
    const [p, q] = [out[at]!, out[next]!];
    // From level with the middle of the shape, outwards.
    const inside = p.x === q.x ? { x: p.x, y: port.terminal.centre.y } : { x: port.terminal.centre.x, y: p.y };
    const met = crossing(port.terminal.outline, inside, p.x === inside.x && p.y === inside.y ? q : p);
    if (met !== undefined) out[at] = p.x === q.x ? { x: p.x, y: met.y } : { x: met.x, y: p.y };
  };
  settle(a, 0, 1);
  settle(b, out.length - 1, out.length - 2);
  return out;
}

const within = (value: number, start: number, size: number): boolean => value > start + SAME_PX && value < start + size - SAME_PX;

/** Where a line coming from a bend at `p` meets a shape it is not fixed to: straight on when level with it. */
function meets(port: Port, p: DrawioPoint): { point: DrawioPoint; vertical: boolean } | undefined {
  const { box } = port;
  if (within(p.x, box.x, box.width)) return { point: { x: p.x, y: p.y < box.y + box.height / 2 ? box.y : box.y + box.height }, vertical: true };
  if (within(p.y, box.y, box.height)) return { point: { x: p.x < box.x + box.width / 2 ? box.x : box.x + box.width, y: p.y }, vertical: false };
  return undefined;
}

/** The way through the bends the drawing fixes. */
function orthogonalThrough(a: Port, b: Port, bends: readonly DrawioPoint[]): DrawioPoint[] {
  const middle = (port: Port, side: number): DrawioPoint => ({
    x: port.box.x + (side === GLUE.left ? 0 : side === GLUE.right ? port.box.width : port.box.width / 2),
    y: port.box.y + (side === GLUE.top ? 0 : side === GLUE.bottom ? port.box.height : port.box.height / 2),
  });
  const first = bends[0]!;
  let start: DrawioPoint;
  /** Whether the run now under way is a vertical one. */
  let vertical: boolean;
  const met = a.fixed === undefined ? meets(a, first) : undefined;
  if (a.fixed !== undefined) {
    start = a.fixed;
    vertical = a.terminal === undefined ? Math.abs(first.x - start.x) < Math.abs(first.y - start.y) : isVertical(a.sides[0]!);
  } else if (met !== undefined) {
    start = met.point;
    vertical = met.vertical;
  } else {
    const side = first.x > a.box.x ? GLUE.right : GLUE.left;
    start = middle(a, side);
    vertical = false;
  }
  const points = [start];
  const goTo = (q: DrawioPoint, verticalFirst: boolean): void => {
    const p = points[points.length - 1]!;
    if (Math.abs(p.x - q.x) >= SAME_PX && Math.abs(p.y - q.y) >= SAME_PX) {
      points.push(verticalFirst ? { x: p.x, y: q.y } : { x: q.x, y: p.y });
      vertical = !verticalFirst;
    } else if (Math.abs(p.x - q.x) >= SAME_PX || Math.abs(p.y - q.y) >= SAME_PX) {
      vertical = Math.abs(p.x - q.x) < SAME_PX;
    }
    points.push(q);
  };
  for (const bend of bends) goTo(bend, vertical);
  const last = points[points.length - 1]!;
  if (b.fixed !== undefined) {
    goTo(b.fixed, b.terminal === undefined ? vertical : !isVertical(b.sides[0]!));
  } else {
    const straightOn = meets(b, last);
    if (straightOn !== undefined) points.push(straightOn.point);
    else if (vertical) goTo(middle(b, last.x < b.box.x ? GLUE.left : GLUE.right), true);
    else goTo(middle(b, last.y < b.box.y ? GLUE.top : GLUE.bottom), false);
  }
  return onOutlines(simplified(points), a, b);
}

/** A connector from a shape to itself with nothing fixed: a small loop on its right. */
function loop(terminal: Terminal): DrawioPoint[] {
  const { x, y, width, height } = terminal.bounds;
  const reach = x + width + JETTY_PX;
  const half = Math.min(JETTY_PX, height / 2) / 2;
  const cy = y + height / 2;
  const on = (py: number): DrawioPoint => ({ x: crossing(terminal.outline, { x: x + width / 2, y: py }, { x: reach, y: py })?.x ?? x + width, y: py });
  return [on(cy - half), { x: reach, y: cy - half }, { x: reach, y: cy + half }, on(cy + half)];
}

/** The way of a connector. `terminals` holds every shape of the page by id. */
export function routeOf(connector: DrawioConnector, terminals: ReadonlyMap<string, Terminal>): Route {
  const from = connector.start.shape === undefined ? undefined : terminals.get(connector.start.shape);
  const to = connector.end.shape === undefined ? undefined : terminals.get(connector.end.shape);
  const bends = connector.points;
  let points: DrawioPoint[];
  if (connector.route === 'straight') {
    const start = fixedPoint(connector.start, from);
    const end = fixedPoint(connector.end, to);
    if (from !== undefined && from === to && bends.length === 0 && (start === undefined || end === undefined)) points = loop(from);
    else {
      // The end first, towards the middle of the other shape, then the start towards that end: draw.io's order,
      // which shows when an end stands level with the other.
      const last = end ?? exitTowards(to!, bends[bends.length - 1] ?? start ?? from!.centre);
      points = [start ?? exitTowards(from!, bends[0] ?? last), ...bends, last];
    }
  } else {
    const a = portOf(connector.start, from, connector.route === 'sideways');
    const b = portOf(connector.end, to, connector.route === 'sideways');
    if (from !== undefined && from === to && bends.length === 0 && (a.fixed === undefined || b.fixed === undefined)) points = loop(from);
    else if (connector.route === 'elbowDown' || connector.route === 'elbowAcross') points = elbow(a, b, connector.route === 'elbowDown', bends[0]);
    else points = bends.length === 0 ? freeOrthogonal(a, b) : orthogonalThrough(a, b, bends);
  }
  // A line of no length still has two ends.
  if (points.length === 1) points = [points[0]!, points[0]!];
  return { points, curved: connector.curved && points.length > 2 };
}

const middleOf = (a: DrawioPoint, b: DrawioPoint): DrawioPoint => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** The path of a way: straight runs, or a smooth line drawn towards each bend and past it. */
export function routeSteps({ points, curved }: Route): PathStep[] {
  const steps: PathStep[] = [{ to: 'move', ...points[0]! }];
  if (!curved) return [...steps, ...points.slice(1).map((p): PathStep => ({ to: 'line', ...p }))];
  let from = points[0]!;
  for (let i = 1; i < points.length - 1; i++) {
    const bend = points[i]!;
    const end = i === points.length - 2 ? points[i + 1]! : middleOf(bend, points[i + 1]!);
    steps.push({ to: 'curve', x1: from.x + (2 / 3) * (bend.x - from.x), y1: from.y + (2 / 3) * (bend.y - from.y), x2: end.x + (2 / 3) * (bend.x - end.x), y2: end.y + (2 / 3) * (bend.y - end.y), ...end });
    from = end;
  }
  return steps;
}

/** The way as straight pieces, a smooth one cut fine enough to measure along. */
function traced(route: Route): DrawioPoint[] {
  if (!route.curved) return route.points;
  const { points } = route;
  const out = [points[0]!];
  let from = points[0]!;
  for (let i = 1; i < points.length - 1; i++) {
    const bend = points[i]!;
    const end = i === points.length - 2 ? points[i + 1]! : middleOf(bend, points[i + 1]!);
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      const u = 1 - t;
      out.push({ x: u * u * from.x + 2 * u * t * bend.x + t * t * end.x, y: u * u * from.y + 2 * u * t * bend.y + t * t * end.y });
    }
    from = end;
  }
  return out;
}

/** The point `at` (-1 to 1) along a way, moved `across` px to the left of someone walking it. */
export function pointOnRoute(route: Route, at: number, across: number): DrawioPoint {
  const points = traced(route);
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y));
  let left = (lengths.reduce((sum, l) => sum + l, 0) * (at + 1)) / 2;
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i]!;
    if (left > length && i < lengths.length - 1) {
      left -= length;
      continue;
    }
    if (length === 0) continue;
    const [p, q] = [points[i]!, points[i + 1]!];
    const [ux, uy] = [(q.x - p.x) / length, (q.y - p.y) / length];
    return { x: p.x + ux * left + uy * across, y: p.y + uy * left - ux * across };
  }
  return points[0]!;
}
