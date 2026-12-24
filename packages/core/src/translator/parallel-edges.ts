/**
 * A second link between two nodes already joined (`B --> C` and `C -->|non| B`, or the same link twice),
 * shared by the OOXML and ODF translators.
 *
 * Each link is drawn between the middles of two sides, so every link between the same two nodes took the
 * same two sides and was drawn on the same line: `B --> C` and `C --> B` read as one double-headed arrow
 * carrying the second one's label (seen in Word 16.0.20625, 2026-12-06; 7 of the 41 flowcharts of the
 * test corpus have such a pair). The first link in the source keeps its route; each further one leaves and
 * enters by the same side of its two nodes and goes round along a lane beside them, as a person draws it in
 * Word: on the right or the left in a top-down chart, below or above in a left-right one. The lane is the
 * first, nearest one that crosses no node and runs along no other link; when every lane up to the third
 * is taken, the link keeps the shared line, as before.
 */

import type { BoxSide } from './facing-sides.js';
import type { Flowchart, LayoutBox, LayoutPoint } from '../types.js';
import { RANK_GAP } from '../layout/layout.js';

/** The route of a link drawn round its two nodes. */
export interface LateralRoute {
  /** The side it leaves its source by and enters its target by. */
  side: BoxSide;
  /** Its corners, start to end: the source's side, the two ends of the lane, the target's side. */
  points: [LayoutPoint, LayoutPoint, LayoutPoint, LayoutPoint];
  /** The lane's distance past the outer of the two sides, in layout px. */
  gap: number;
}

/** What {@link lateralRoutes} needs to know about a chart. */
export interface LateralInput {
  edges: ReadonlyArray<{ from: string; to: string }>;
  /** The box a link attaches to, for a node; `undefined` for a subgraph or an unknown id. */
  box: (id: string) => LayoutBox | undefined;
  /** Every node's box: a lane may cross none of them. */
  obstacles: ReadonlyArray<LayoutBox>;
  direction: Flowchart['direction'];
  /** The route already drawn for link `i`, for every link that keeps its own. */
  routeOf: (i: number) => ReadonlyArray<LayoutPoint>;
  /** Distance between two lanes, and from the outer side to the first, in layout px. */
  gap: number;
}

const OUTWARD: Readonly<Record<BoxSide, LayoutPoint>> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

/**
 * Distance between two lanes, and from the outer side to the first, in layout px: half the gap the layout
 * leaves between two nodes of a rank, so that the first lane runs between a node and its neighbour.
 */
export const LANE_GAP_PX = RANK_GAP / 2;

/** Lanes tried on each side before a link keeps the shared line. */
const MAX_LANES = 3;

/** How close two parallel segments may run, in layout px, before they read as one line. */
const SAME_LINE = 4;

/** The middle of a box's side. */
export function sideMiddle(box: LayoutBox, side: BoxSide): LayoutPoint {
  switch (side) {
    case 'right':
      return { x: box.x + box.width, y: box.y + box.height / 2 };
    case 'bottom':
      return { x: box.x + box.width / 2, y: box.y + box.height };
    case 'left':
      return { x: box.x, y: box.y + box.height / 2 };
    default:
      return { x: box.x + box.width / 2, y: box.y };
  }
}

/** Whether an axis-aligned segment enters a box's inside (running along its edge does not count). */
function crossesBox(a: LayoutPoint, b: LayoutPoint, box: LayoutBox): boolean {
  const inset = 1;
  const [x1, x2] = a.x <= b.x ? [a.x, b.x] : [b.x, a.x];
  const [y1, y2] = a.y <= b.y ? [a.y, b.y] : [b.y, a.y];
  return x1 < box.x + box.width - inset && x2 > box.x + inset && y1 < box.y + box.height - inset && y2 > box.y + inset;
}

/** Whether two segments run along the same line, or closer than `within`, for more than a point (a crossing is fine). */
export function runAlong(a1: LayoutPoint, a2: LayoutPoint, b1: LayoutPoint, b2: LayoutPoint, within = SAME_LINE): boolean {
  const overlap = (p: number, q: number, r: number, s: number): number =>
    Math.min(Math.max(p, q), Math.max(r, s)) - Math.max(Math.min(p, q), Math.min(r, s));
  const horizontal = (p: LayoutPoint, q: LayoutPoint): boolean => Math.abs(p.y - q.y) < 0.5;
  const vertical = (p: LayoutPoint, q: LayoutPoint): boolean => Math.abs(p.x - q.x) < 0.5;
  if (horizontal(a1, a2) && horizontal(b1, b2)) {
    return Math.abs(a1.y - b1.y) < within && overlap(a1.x, a2.x, b1.x, b2.x) > SAME_LINE;
  }
  if (vertical(a1, a2) && vertical(b1, b2)) {
    return Math.abs(a1.x - b1.x) < within && overlap(a1.y, a2.y, b1.y, b2.y) > SAME_LINE;
  }
  return false;
}

/** Whether two points are the same, give or take rounding. */
function samePoint(p: LayoutPoint, q: LayoutPoint): boolean {
  return Math.abs(p.x - q.x) < 0.5 && Math.abs(p.y - q.y) < 0.5;
}

/** One straight stretch of a route. */
type Segment = [LayoutPoint, LayoutPoint];

/** The segments of a polyline. */
export function segments(points: ReadonlyArray<LayoutPoint>): Segment[] {
  return points.slice(1).map((p, i) => [points[i]!, p]);
}

/** The U from `from`'s side to `to`'s, its lane `gap` past the outer of the two. */
function uRoute(from: LayoutBox, to: LayoutBox, side: BoxSide, gap: number): LateralRoute['points'] {
  const start = sideMiddle(from, side);
  const end = sideMiddle(to, side);
  const out = OUTWARD[side];
  const reach = Math.max(start.x * out.x + start.y * out.y, end.x * out.x + end.y * out.y) + gap;
  const onLane = (p: LayoutPoint): LayoutPoint => (out.x !== 0 ? { x: reach * out.x, y: p.y } : { x: p.x, y: reach * out.y });
  return [start, onLane(start), onLane(end), end];
}

/**
 * The lateral route of every link that joins two nodes already joined by an earlier link, keyed by its
 * index in `edges`. Links to a subgraph and self-loops are left alone.
 */
export function lateralRoutes(input: LateralInput): Map<number, LateralRoute> {
  const { edges, box, obstacles, direction, routeOf, gap } = input;
  const seen = new Set<string>();
  const extra: number[] = [];
  edges.forEach((edge, i) => {
    if (edge.from === edge.to || !box(edge.from) || !box(edge.to)) return;
    const key = JSON.stringify([edge.from, edge.to].sort());
    if (seen.has(key)) extra.push(i);
    else seen.add(key);
  });
  const routes = new Map<number, LateralRoute>();
  if (extra.length === 0) return routes;

  const extraSet = new Set(extra);
  const taken = edges.flatMap((_, i) => (extraSet.has(i) ? [] : segments(routeOf(i))));
  const sides: [BoxSide, BoxSide] = direction === 'LR' || direction === 'RL' ? ['bottom', 'top'] : ['right', 'left'];
  for (const i of extra) {
    const from = box(edges[i]!.from)!;
    const to = box(edges[i]!.to)!;
    // A lane clear of every other route first, on either side; failing that, one that only shares its stub
    // with a link glued to the same point of a box. Such links run along each other out of that point,
    // wherever they go: two links merging into one point always do, but one arriving where the other leaves
    // reads as one line through the box, so it is a last resort before the shared line (`bidirectional.mmd`,
    // 2026-12-07: D --> B arrives on the top of B where the only lane of B --> A leaves). The two must then
    // part clearly apart: turning off within SAME_LINE of each other, they read as one corner.
    for (const shareStubs of [false, true]) {
      for (let lane = 1; lane <= MAX_LANES && !routes.has(i); lane++) {
        for (const side of sides) {
          const points = uRoute(from, to, side, gap * lane);
          const glued = [points[0], points[3]];
          const touches = ([p, q]: Segment, g: LayoutPoint): boolean => samePoint(p, g) || samePoint(q, g);
          const length = ([p, q]: Segment): number => Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
          const sharedStub = (s: Segment, t: Segment): boolean =>
            shareStubs && glued.some((g) => touches(s, g) && touches(t, g)) && Math.abs(length(s) - length(t)) >= SAME_LINE;
          const clear = segments(points).every(
            (s) => !obstacles.some((o) => crossesBox(s[0], s[1], o)) && !taken.some((t) => runAlong(s[0], s[1], t[0], t[1]) && !sharedStub(s, t)),
          );
          if (!clear) continue;
          routes.set(i, { side, points, gap: gap * lane });
          taken.push(...segments(points));
          break;
        }
      }
      if (routes.has(i)) break;
    }
  }
  return routes;
}

/**
 * `layout` moved so that none of `routes` runs left of or above the origin, with each route in place of
 * the link's Dagre route (so that the drawing's extent includes it). Returns the routes moved too.
 */
export function withLateralRoutes<L extends { nodes: Record<string, LayoutBox>; subgraphs: Record<string, LayoutBox>; edges: LayoutPoint[][] }>(
  layout: L,
  routes: Map<number, LateralRoute>,
): { layout: L; routes: Map<number, LateralRoute> } {
  if (routes.size === 0) return { layout, routes };
  const all = [...routes.values()].flatMap((r) => r.points);
  const dx = Math.max(0, -Math.min(...all.map((p) => p.x)));
  const dy = Math.max(0, -Math.min(...all.map((p) => p.y)));
  const move = (p: LayoutPoint): LayoutPoint => ({ x: p.x + dx, y: p.y + dy });
  const moveBox = <B extends LayoutBox>(b: B): B => ({ ...b, x: b.x + dx, y: b.y + dy });
  const moved = new Map<number, LateralRoute>();
  for (const [i, r] of routes) moved.set(i, { ...r, points: r.points.map(move) as LateralRoute['points'] });
  const edges = layout.edges.map((points, i) => moved.get(i)?.points ?? points.map(move));
  return {
    layout: {
      ...layout,
      nodes: Object.fromEntries(Object.entries(layout.nodes).map(([id, b]) => [id, moveBox(b)])),
      subgraphs: Object.fromEntries(Object.entries(layout.subgraphs).map(([id, b]) => [id, moveBox(b)])),
      edges,
    },
    routes: moved,
  };
}
