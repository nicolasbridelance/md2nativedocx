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
 * Whether the segment `a`-`b` passes through the inside of `box` (shrunk by a pixel, so a line that only
 * grazes a box does not count). Any slope; Liang-Barsky clipping.
 */
export function segmentCrossesBox(a: PathPoint, b: PathPoint, box: PathBox): boolean {
  const x0 = box.x + 1;
  const x1 = box.x + box.width - 1;
  const y0 = box.y + 1;
  const y1 = box.y + box.height - 1;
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
