/**
 * Where LibreOffice draws a connector of the `.odt` output (ADR 0013), estimated: LibreOffice routes a standard
 * connector itself between the two glue points it is given, so the translator only chooses those points and
 * where the label goes, from this estimate. Pure geometry, no XML.
 */

import type { LayoutBox, LayoutPoint } from '../types.js';

/** LibreOffice's four default glue points of every shape. Not the OOXML numbering. */
export const GLUE = { top: 0, right: 1, bottom: 2, left: 3 } as const;

/**
 * How far Writer draws a connector's line spacing (`draw:*-line-spacing-*`, how far it runs straight out of a
 * shape before it may turn) for each unit written. Writer reads that length as twips where ODF gives
 * hundredths of a millimetre, so it draws it 2540/1440 times longer. Measured on 2026-12-07 with LibreOffice
 * on Windows, a U written at 0.1, 0.5, 1 and 2 cm: drawn at 1.764 times that, plus half the line. LibreOffice
 * writes the same number back when it saves, so its own documents behave the same way.
 */
export const WRITER_LINE_SPACING_DRAWN = 2540 / 1440;

/** Outward direction of each glue point. */
export const OUTWARD: Readonly<Record<number, LayoutPoint>> = {
  [GLUE.top]: { x: 0, y: -1 },
  [GLUE.right]: { x: 1, y: 0 },
  [GLUE.bottom]: { x: 0, y: 1 },
  [GLUE.left]: { x: -1, y: 0 },
};

/** The glue point `glue` of a box: the middle of that side. */
export function gluePoint(box: LayoutBox, glue: number): LayoutPoint {
  switch (glue) {
    case GLUE.right:
      return { x: box.x + box.width, y: box.y + box.height / 2 };
    case GLUE.bottom:
      return { x: box.x + box.width / 2, y: box.y + box.height };
    case GLUE.left:
      return { x: box.x, y: box.y + box.height / 2 };
    default:
      return { x: box.x + box.width / 2, y: box.y };
  }
}

/**
 * The route LibreOffice's standard connector takes from `from`'s glue point `start` to `to`'s `end`,
 * approximately, `escape` being how far it runs straight out of a shape before it may turn (as drawn, see
 * {@link WRITER_LINE_SPACING_DRAWN}). Compared with LibreOffice's own routes (`svg:d` once it has saved the
 * document, 2026-12-07):
 * - both ends on one side: a U, `escape` past the outer of the two;
 * - one end leaving vertically and the other horizontally, each leg running away from its own shape: one bend;
 * - two facing ends with room between them: two bends, through the middle;
 * - otherwise (an end would have to turn back across its own shape): out of each end by `escape`, then
 *   across through the middle of the gap between the two boxes (the "cancelled" link of
 *   `test-corpus/word-verification/odt-connector-labels.md`, from Order's bottom to Deliver's left, higher up:
 *   down, along under Pack, up, into Deliver).
 * `at` gives the ends that are not in the middle of their side.
 */
export function elbowRoute(from: LayoutBox, start: number, to: LayoutBox, end: number, escape: number, at: { start?: LayoutPoint; end?: LayoutPoint } = {}): LayoutPoint[] {
  const p1 = at.start ?? gluePoint(from, start);
  const p2 = at.end ?? gluePoint(to, end);
  const out1 = OUTWARD[start]!;
  const out2 = OUTWARD[end]!;
  const vertical = (glue: number): boolean => glue === GLUE.top || glue === GLUE.bottom;
  /** Whether `q` lies strictly ahead of `p` in direction `out`. */
  const ahead = (p: LayoutPoint, out: LayoutPoint, q: LayoutPoint): boolean => (q.x - p.x) * out.x + (q.y - p.y) * out.y > 0;
  if (start === end) {
    // Past the boxes themselves, wherever on them the ends are.
    const reach = Math.max(...[gluePoint(from, start), gluePoint(to, end)].map((p) => p.x * out1.x + p.y * out1.y)) + escape;
    return vertical(start)
      ? [p1, { x: p1.x, y: reach * out1.y }, { x: p2.x, y: reach * out1.y }, p2]
      : [p1, { x: reach * out1.x, y: p1.y }, { x: reach * out1.x, y: p2.y }, p2];
  }
  if (vertical(start) !== vertical(end)) {
    const corner = vertical(start) ? { x: p1.x, y: p2.y } : { x: p2.x, y: p1.y };
    if (ahead(p1, out1, corner) && ahead(p2, out2, corner)) return [p1, corner, p2];
  } else if (out1.x === -out2.x && out1.y === -out2.y && ahead(p1, out1, p2)) {
    if (vertical(start)) {
      const midY = (p1.y + p2.y) / 2;
      return [p1, { x: p1.x, y: midY }, { x: p2.x, y: midY }, p2];
    }
    const midX = (p1.x + p2.x) / 2;
    return [p1, { x: midX, y: p1.y }, { x: midX, y: p2.y }, p2];
  }
  const a = { x: p1.x + out1.x * escape, y: p1.y + out1.y * escape };
  const b = { x: p2.x + out2.x * escape, y: p2.y + out2.y * escape };
  // The middle of the gap between the boxes, on the axis where it is wider; boxes overlapping on both axes
  // leave none, and the two runs then simply meet.
  const gapX = Math.max(to.x - (from.x + from.width), from.x - (to.x + to.width));
  const gapY = Math.max(to.y - (from.y + from.height), from.y - (to.y + to.height));
  if (gapX <= 0 && gapY <= 0) return [p1, a, { x: b.x, y: a.y }, b, p2];
  if (gapX >= gapY) {
    const midX = to.x > from.x ? (from.x + from.width + to.x) / 2 : (to.x + to.width + from.x) / 2;
    return [p1, a, { x: midX, y: a.y }, { x: midX, y: b.y }, b, p2];
  }
  const midY = to.y > from.y ? (from.y + from.height + to.y) / 2 : (to.y + to.height + from.y) / 2;
  return [p1, a, { x: a.x, y: midY }, { x: b.x, y: midY }, b, p2];
}

/** Where a connector's label goes in the box around its route (`draw:textarea-*-align`). */
export interface LabelAnchor {
  horizontal: 'left' | 'center' | 'right';
  vertical: 'top' | 'middle' | 'bottom';
}

/**
 * Where to put a connector's label so that it lands on the line, given its estimated route
 * ({@link elbowRoute}). LibreOffice lays a connector's text out in the box around its route; centred, it sits
 * on the line only when the route crosses the middle of that box (a straight line, or a Z whose middle stretch
 * is there). Otherwise the label goes to the edge of the box that the longest stretch of the route runs along:
 * a U's outer side (the decision's "no" branch going round), an L's longer leg, the run under or beside the
 * boxes of a route that first turns back.
 */
export function connectorLabelAnchor(route: ReadonlyArray<LayoutPoint>): LabelAnchor {
  const centre: LabelAnchor = { horizontal: 'center', vertical: 'middle' };
  if (route.length < 2) return centre;
  const xs = route.map((p) => p.x);
  const ys = route.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // Rounding only: the route's points are computed, never measured, whatever unit they are in.
  const tolerance = 1e-6 * Math.max(1, maxX - minX, maxY - minY);
  const middle = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
  const segments = route.slice(1).map((b, i) => [route[i]!, b] as const);
  const throughMiddle = segments.some(
    ([a, b]) =>
      Math.min(a.x, b.x) - tolerance <= middle.x &&
      middle.x <= Math.max(a.x, b.x) + tolerance &&
      Math.min(a.y, b.y) - tolerance <= middle.y &&
      middle.y <= Math.max(a.y, b.y) + tolerance,
  );
  if (throughMiddle) return centre;
  // The longest stretch, a vertical one on a tie.
  let [a, b] = segments[0]!;
  let longest = -1;
  for (const [p, q] of segments) {
    const length = Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
    if (length > longest || (length === longest && p.x === q.x)) [a, b, longest] = [p, q, length];
  }
  if (a.x === b.x) {
    const horizontal = a.x <= minX + tolerance ? 'left' : a.x >= maxX - tolerance ? 'right' : 'center';
    return { horizontal, vertical: 'middle' };
  }
  const vertical = a.y <= minY + tolerance ? 'top' : a.y >= maxY - tolerance ? 'bottom' : 'middle';
  return { horizontal: 'center', vertical };
}
