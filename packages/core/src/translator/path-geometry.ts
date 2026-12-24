/**
 * Plane geometry on the polylines the graph translators draw: whether a straight line would cross a box,
 * and where a label goes along a route. Pure functions on layout coordinates (pixels), no XML.
 */

/** A point in layout coordinates. */
export interface PathPoint {
  x: number;
  y: number;
}

/** An axis-aligned box in layout coordinates, from its top-left corner. */
export interface PathBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Clearance a line keeps from a box it does not join, in pixels: a line closer than this runs along the
 * box's border and reads as touching it (an ER line half a pixel from an entity, 2026-12-01).
 */
const CLEARANCE_PX = 4;

/**
 * Whether the segment `a`-`b` passes through `box` or within {@link CLEARANCE_PX} of it. Any slope;
 * Liang-Barsky clipping. For a box the line does not join: its own ends sit on their boxes' borders.
 */
export function segmentCrossesBox(a: PathPoint, b: PathPoint, box: PathBox): boolean {
  const x0 = box.x - CLEARANCE_PX;
  const x1 = box.x + box.width + CLEARANCE_PX;
  const y0 = box.y - CLEARANCE_PX;
  const y1 = box.y + box.height + CLEARANCE_PX;
  if (x1 <= x0 || y1 <= y0) return false;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      t0 = Math.max(t0, r);
    } else {
      if (r < t0) return false;
      t1 = Math.min(t1, r);
    }
    return true;
  };
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return clip(-dx, a.x - x0) && clip(dx, x1 - a.x) && clip(-dy, a.y - y0) && clip(dy, y1 - a.y) && t0 < t1;
}

/**
 * The point at a given fraction (0..1) of the way along a polyline's total length: where an edge label goes
 * on a routed line, rather than the straight-line midpoint between its two ends, which could land on
 * whatever the line is routed around.
 */
export function pointAlongPath(points: readonly PathPoint[], fraction: number): PathPoint {
  const segments: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const length = Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y);
    segments.push(length);
    total += length;
  }
  if (total === 0) return points[0]!;

  let target = total * fraction;
  for (let i = 0; i < segments.length; i++) {
    const length = segments[i]!;
    if (target <= length || i === segments.length - 1) {
      const t = length === 0 ? 0 : target / length;
      const a = points[i]!;
      const b = points[i + 1]!;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    target -= length;
  }
  return points[points.length - 1]!;
}

/**
 * Where the line from `start` towards `to` leaves the box centred on `centre`: a point on its border. A start
 * outside the box (moved aside further than a thin box is high) is first brought back inside it.
 */
export function borderExit(centre: PathPoint, size: { width: number; height: number }, start: PathPoint, to: PathPoint): PathPoint | undefined {
  const hw = size.width / 2;
  const hh = size.height / 2;
  const from = { x: Math.min(centre.x + hw, Math.max(centre.x - hw, start.x)), y: Math.min(centre.y + hh, Math.max(centre.y - hh, start.y)) };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const tx = dx > 0 ? (centre.x + hw - from.x) / dx : dx < 0 ? (centre.x - hw - from.x) / dx : Infinity;
  const ty = dy > 0 ? (centre.y + hh - from.y) / dy : dy < 0 ? (centre.y - hh - from.y) / dy : Infinity;
  const t = Math.min(tx, ty);
  return Number.isFinite(t) ? { x: from.x + dx * t, y: from.y + dy * t } : undefined;
}

/** Where {@link labelCenterAlongPath} tries a label, by distance from the middle of the route. */
const LABEL_FRACTIONS = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82];

function boxesOverlap(a: PathBox, b: PathBox): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** The fraction of a route closest to `preferred` where a `width` x `height` label covers none of `obstacles`, if any. */
function clearLabelFraction(points: readonly PathPoint[], width: number, height: number, obstacles: readonly PathBox[], preferred: number): number | undefined {
  for (const tried of LABEL_FRACTIONS) {
    const fraction = preferred === 0.5 ? tried : preferred + tried - 0.5;
    if (fraction <= 0 || fraction >= 1) continue;
    const center = pointAlongPath(points, fraction);
    const label = { x: center.x - width / 2, y: center.y - height / 2, width, height };
    if (!obstacles.some((box) => boxesOverlap(label, box))) return fraction;
  }
  return undefined;
}

/** The point of a route closest to its middle where a `width` x `height` label covers none of `obstacles`, if any. */
export function clearLabelCenter(
  points: readonly PathPoint[],
  width: number,
  height: number,
  obstacles: readonly PathBox[],
): PathPoint | undefined {
  const fraction = clearLabelFraction(points, width, height, obstacles, 0.5);
  return fraction === undefined ? undefined : pointAlongPath(points, fraction);
}

/**
 * How far along a route (0 to 1) the centre of a `width` x `height` label goes: the place nearest to
 * `preferred` where it covers none of `obstacles`, else `preferred` itself.
 */
export function labelFractionAlongPath(points: readonly PathPoint[], width: number, height: number, obstacles: readonly PathBox[], preferred = 0.5): number {
  return clearLabelFraction(points, width, height, obstacles, preferred) ?? preferred;
}

/**
 * The centre of a `width` x `height` label on a route: {@link clearLabelCenter}, else the middle of the route.
 * A long edge crossing a cluster would otherwise put its label on a node it passes (seen 2026-12-01).
 */
export function labelCenterAlongPath(points: readonly PathPoint[], width: number, height: number, obstacles: readonly PathBox[]): PathPoint {
  return pointAlongPath(points, labelFractionAlongPath(points, width, height, obstacles));
}
