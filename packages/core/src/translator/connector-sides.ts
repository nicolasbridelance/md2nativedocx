/**
 * Which side of each shape a connector leaves and enters by, for the outputs whose application routes the
 * connector itself between two attachment points: `.odt` (LibreOffice's standard connector) and `.drawio`
 * (draw.io's orthogonal edge). Both only steer clear of the two shapes they join, so the sides are chosen
 * here, on an estimate of the route, to keep it off every other node.
 *
 * Moved out of `odf-translator.ts` when the `.drawio` output became its second user (ADR 0012, ADR 0020);
 * behaviour unchanged.
 */

import type { Flowchart, LayoutPoint, LayoutResult } from '../types.js';
import { facingSides } from './facing-sides.js';
import { LANE_GAP_PX, lateralRoutes, runAlong, segments, type LateralRoute } from './parallel-edges.js';
import { segmentCrossesBox as lineCrossesBox } from './path-geometry.js';
import { GLUE, OUTWARD, elbowRoute, gluePoint } from './odf-connector-route.js';
import { attachBoxResolver } from './labelled-figure.js';

/** A box in layout px. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Whether an axis-aligned segment passes through the inside of a box (touching its edge does not count). */
function segmentCrossesBox(a: LayoutPoint, b: LayoutPoint, box: Box): boolean {
  const inset = 1;
  const left = box.x + inset;
  const right = box.x + box.width - inset;
  const top = box.y + inset;
  const bottom = box.y + box.height - inset;
  const [x1, x2] = a.x <= b.x ? [a.x, b.x] : [b.x, a.x];
  const [y1, y2] = a.y <= b.y ? [a.y, b.y] : [b.y, a.y];
  return x1 < right && x2 > left && y1 < bottom && y2 > top;
}

/**
 * Glue points for a connector between `from` and `to`. LibreOffice routes a standard connector itself
 * and only steers clear of the two shapes it joins, so the sides picked from the boxes' relative
 * position alone ({@link facingSides}) can send it straight through a third node (seen in a render, 2026-10-08: a decision's
 * "no" branch crossing the "yes" branch's first box). Every pair of sides is scored on its estimated
 * route ({@link elbowRoute}): crossings first, then a route leaving or reaching a box from the wrong side; the
 * position-based choice wins any tie on those two (a merely shorter route that enters a box from the
 * side reads worse in a top-down flow); then the boxes the route passes closer than `escape` (how far a
 * connector runs out of its own shapes: a label centred on such a stretch covers the box's edge, the
 * decision's "non" branch beside Action in `odt-connector-labels.md`, 2026-12-07), then length.
 */
export function chooseGluePoints(
  from: Box,
  to: Box,
  obstacles: Box[],
  direction: Flowchart['direction'],
  escape: number,
): { start: number; end: number } {
  const facing = facingSides(from, to, direction);
  const preferred = { start: GLUE[facing.start], end: GLUE[facing.end] };
  const near = obstacles.map((box) => ({
    x: box.x - escape,
    y: box.y - escape,
    width: box.width + 2 * escape,
    height: box.height + 2 * escape,
  }));
  let best: { start: number; end: number } = preferred;
  let bestScore: number[] | undefined;
  for (let start = 0; start < 4; start++) {
    for (let end = 0; end < 4; end++) {
      const p1 = gluePoint(from, start);
      const p2 = gluePoint(to, end);
      const route = elbowRoute(from, start, to, end, escape);
      const crossed = new Set<number>();
      const passed = new Set<number>();
      let crossings = 0;
      let length = 0;
      for (let i = 1; i < route.length; i++) {
        const a = route[i - 1]!;
        const b = route[i]!;
        length += Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
        obstacles.forEach((box, k) => {
          if (segmentCrossesBox(a, b, box)) {
            crossings += 1;
            crossed.add(k);
          } else if (segmentCrossesBox(a, b, near[k]!)) passed.add(k);
        });
      }
      const out = OUTWARD[start]!;
      const back = OUTWARD[end]!;
      const wrongSide = (p2.x - p1.x) * out.x + (p2.y - p1.y) * out.y < 0 || (p1.x - p2.x) * back.x + (p1.y - p2.y) * back.y < 0;
      const isPreferred = start === preferred.start && end === preferred.end;
      const closeBy = [...passed].filter((k) => !crossed.has(k)).length;
      const score = [crossings, wrongSide ? 1 : 0, isPreferred ? 0 : 1, closeBy, length];
      if (!bestScore || isLess(score, bestScore)) {
        bestScore = score;
        best = { start, end };
      }
    }
  }
  return best;
}

/** Whether score `a` comes before score `b`, compared criterion by criterion. */
function isLess(a: ReadonlyArray<number>, b: ReadonlyArray<number>): boolean {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i]! < b[i]!;
  }
  return false;
}

/** Every node's box but the link's own two: what its connector must not be drawn through. */
export function otherBoxesOf(layout: LayoutResult, edge: { from: string; to: string }): Box[] {
  return Object.entries(layout.nodes)
    .filter(([id]) => id !== edge.from && id !== edge.to)
    .map(([, box]) => box);
}

/**
 * The links drawn round their two nodes because an earlier link already joins them (`parallel-edges.ts`),
 * the others' routes estimated as the target application draws them ({@link elbowRoute} between the glue
 * points {@link chooseGluePoints} picks). `escape` is how far that application runs a connector straight out
 * of its shapes, in layout px: with it scaled together with the layout, the scores do not change with a
 * uniform scale applied afterwards.
 */
export function lateralRoutesOf(flowchart: Flowchart, layout: LayoutResult, escape: number): Map<number, LateralRoute> {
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
      if (!from || !to || edge.from === edge.to) return [];
      const { start, end } = chooseGluePoints(from, to, otherBoxesOf(layout, edge), flowchart.direction, escape);
      return elbowRoute(from, start, to, end, escape);
    },
    gap: LANE_GAP_PX,
  });
}

/**
 * How close the elbows of two unrelated links may run, in layout px, before they read as one: about an
 * arrowhead's width. In a left-right chart, nodes of unequal width shift each elbow by a few px only.
 */
const SAME_CORRIDOR_PX = 12;

/**
 * The links to draw as one straight line instead of an elbow, by index in `flowchart.edges`: two links with no
 * node in common whose elbows run along one another. `A --> D` and `B --> C` between the same two ranks both
 * turn halfway, on one line, so A seems to lead to C as well (seen in draw.io 2026-12-16, in `.odt` too).
 * Moving one elbow is not enough: with the boxes in columns, the two still share their upright runs. A straight
 * line says which leads where, and is what Word's output draws. Links that share a node keep their common run:
 * it reads as a fork or a merge, which it is. A link whose straight line would cross a node keeps its elbow.
 *
 * `layout` and `lateral` are the drawing's own ({@link lateralRoutesOf}, `withLateralRoutes`), `escape` as there.
 */
export function straightenedLinks(
  flowchart: Flowchart,
  layout: LayoutResult,
  lateral: ReadonlyMap<number, LateralRoute>,
  escape: number,
): Set<number> {
  const attachBox = attachBoxResolver(flowchart, layout);
  const links = flowchart.edges.flatMap((edge, index) => {
    const from = attachBox(edge.from);
    const to = attachBox(edge.to);
    if (edge.type === 'invisible' || edge.from === edge.to || lateral.has(index) || !from || !to) return [];
    const obstacles = otherBoxesOf(layout, edge);
    const { start, end } = chooseGluePoints(from, to, obstacles, flowchart.direction, escape);
    const runs = segments(elbowRoute(from, start, to, end, escape));
    const [a, b] = [gluePoint(from, start), gluePoint(to, end)];
    return [{ index, edge, runs, straight: () => !obstacles.some((box) => lineCrossesBox(a, b, box)) }];
  });
  const straightened = new Set<number>();
  links.forEach((one, i) => {
    for (const other of links.slice(i + 1)) {
      const ends = [other.edge.from, other.edge.to];
      if (ends.includes(one.edge.from) || ends.includes(one.edge.to)) continue;
      if (!one.runs.some((s) => other.runs.some((t) => runAlong(s[0], s[1], t[0], t[1], SAME_CORRIDOR_PX)))) continue;
      for (const link of [one, other]) if (link.straight()) straightened.add(link.index);
    }
  });
  return straightened;
}
