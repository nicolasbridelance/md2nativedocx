/**
 * Any squared-off way of two to five runs as Word's own connector (`bentConnector2` to `bentConnector5`), or its
 * smooth counterpart (`curvedConnector2`…). A preset connector stays attached to its shapes; a free-form path does
 * not (`elbow-connector.ts`, which draws the six-point detours of the flowcharts, and `u-turn-connector.ts`, for
 * lines leaving and entering by the same side, hold the measurements; both are cases of this one).
 *
 * In its own box a preset runs `(0,0) -> (x1,0) -> (x1,y2) -> (x3,y2) -> …` up to `(w,h)`, as many of those corners
 * as it has bends: `x1`, `y2` and `x3` are its adjustments, in 1/100000 of the box's width or height (ECMA-376,
 * `presetShapeDefinitions.xml`), below 0 or above 100000 when a corner lies outside the box.
 */

import type { Point } from './elbow-connector.js';

/** Largest adjustment written: a guide formula's `val` is read as a 32-bit integer. */
const MAX_ADJ = 2 ** 31 - 1;

/** Whether `points` is a way {@link bentConnectorGeometry} draws: 3 to 6 points, each run at a right angle to the last. */
export function isBentRoute(points: readonly Point[]): boolean {
  if (points.length < 3 || points.length > 6) return false;
  return points.every((p, i) => {
    if (i === 0) return true;
    const before = points[i - 1]!;
    const horizontal = p.y === before.y && p.x !== before.x;
    if (!horizontal && !(p.x === before.x && p.y !== before.y)) return false;
    if (i === 1) return true;
    const two = points[i - 2]!;
    return horizontal !== (before.y === two.y);
  });
}

/** The `a:xfrm` and `a:prstGeom` drawing `points` (whole EMU, {@link isBentRoute}). */
export function bentConnectorGeometry(points: readonly Point[], curved = false): string {
  const start = points[0]!;
  const end = points[points.length - 1]!;
  // The box's x axis is that of the first run, both axes pointing from the start to the end.
  const vertical = points[1]!.x === start.x;
  const along = (p: Point): number => (vertical ? p.y - start.y : p.x - start.x);
  const across = (p: Point): number => (vertical ? p.x - start.x : p.y - start.y);
  const signAlong = along(end) < 0 ? -1 : 1;
  const signAcross = across(end) < 0 ? -1 : 1;
  const corners = points.slice(1, -1).map((p) => ({ u: along(p) * signAlong, v: across(p) * signAcross }));
  // A box with no width or height cannot scale an adjustment: the thinnest that keeps it a 32-bit integer.
  const thinnest = (values: number[]): number => Math.max(1, ...values.map((v) => Math.ceil((Math.abs(v) * 100000) / MAX_ADJ)));
  const cx = Math.max(Math.abs(along(end)), thinnest(corners.map((c) => c.u)));
  const cy = Math.max(Math.abs(across(end)), thinnest(corners.map((c) => c.v)));

  const bends = points.length - 2;
  const adjustments = bends === 1 ? [] : [corners[0]!.u / cx, ...(bends > 2 ? [corners[1]!.v / cy] : []), ...(bends > 3 ? [corners[2]!.u / cx] : [])];

  // Unturned, the axes are (right, down). Turned by 90° clockwise they are (down, left); the flips come first.
  const flipH = signAlong < 0;
  const flipV = vertical ? signAcross > 0 : signAcross < 0;
  const centre = vertical
    ? { x: start.x + (signAcross * cy) / 2, y: start.y + (signAlong * cx) / 2 }
    : { x: start.x + (signAlong * cx) / 2, y: start.y + (signAcross * cy) / 2 };
  return [
    `      <a:xfrm${vertical ? ' rot="5400000"' : ''}${flipH ? ' flipH="1"' : ''}${flipV ? ' flipV="1"' : ''}>`,
    `        <a:off x="${Math.round(centre.x - cx / 2)}" y="${Math.round(centre.y - cy / 2)}"/>`,
    `        <a:ext cx="${cx}" cy="${cy}"/>`,
    '      </a:xfrm>',
    `      <a:prstGeom prst="${curved ? 'curved' : 'bent'}Connector${bends + 1}">`,
    '        <a:avLst>',
    ...adjustments.map((value, i) => `          <a:gd name="adj${bends === 2 ? 1 : i + 1}" fmla="val ${Math.round(value * 100000)}"/>`),
    '        </a:avLst>',
    '      </a:prstGeom>',
  ].join('\n');
}
