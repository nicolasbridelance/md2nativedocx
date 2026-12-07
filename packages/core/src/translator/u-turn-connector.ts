/**
 * A connector that leaves one box and enters another by the same side (right to right, bottom to bottom),
 * drawn as Word's own elbow connector `bentConnector3`: out of the first box, along a lane past both, and
 * back into the second. It is how a person draws a second link between two shapes already joined by a
 * straight one, and it stays attached to both (`stCxn`/`endCxn`) when they move.
 *
 * `bentConnector3` draws, in its own box, `(0,0) -> (x1,0) -> (x1,h) -> (w,h)` with `x1 = w*adj1/100000`
 * (ECMA-376 `presetShapeDefinitions.xml`). For a U, the lane `x1` lies beyond `w`, or before 0 when the box
 * is mirrored. Office writes exactly that: measured on PowerPoint 16.0 (2026-12-06), two rectangles joined
 * right to right give `bentConnector3` with `adj1` 280000 (or -180000 when mirrored), the box running from
 * one connection site to the other; with the two sites level, a box 12700 EMU wide and `adj1` 1800000.
 *
 * Everything here works in a local frame: origin at the source's connection site, `u` along the direction
 * the connector leaves the source, `v` across it.
 */

import type { Direction, Point } from './elbow-connector.js';

/** The four corners of a U route, start to end: the site, the two ends of the lane, the other site. */
export type UTurnRoute = [Point, Point, Point, Point];

/** Narrowest box written, as Office does when the two sites are level (1 pt). */
export const MIN_U_TURN_WIDTH_EMU = 12700;

const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y;
const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });

/**
 * The U route from `start` to `end`, both left along `exit`, through the lane `lane` (its distance from
 * `start` along `exit`, beyond both sites).
 */
export function uTurnRoute(start: Point, end: Point, exit: Direction, lane: number): UTurnRoute {
  const at = (p: Point): Point => {
    const across = dot(sub(p, start), { x: -exit.y, y: exit.x });
    return {
      x: start.x + lane * exit.x - across * exit.y,
      y: start.y + lane * exit.y + across * exit.x,
    };
  };
  return [start, at(start), at(end), end];
}

/**
 * The `a:xfrm` and `a:prstGeom` drawing `route` (EMU) as a `bentConnector3` that leaves its source along
 * `exit` and enters its target against it.
 *
 * The box's `x` axis runs along the flow, from the source's site towards the target's (against `exit` when
 * the target's site is the nearer one, the box then mirrored); its `y` axis across, towards the target. As
 * in `elbowConnectorGeometry`, a vertical flow needs a quarter turn (`rot` of 90° clockwise maps the box's
 * `x` axis to screen `y` and its `y` axis to screen `-x`) and the flips pick the sense of each axis.
 */
export function uTurnConnectorGeometry(route: UTurnRoute, exit: Direction): string {
  const [start, laneStart, , end] = route;
  const toEnd = sub(end, start);
  const along = dot(toEnd, exit);
  const axis: Direction = along < 0 ? { x: (-exit.x || 0) as Direction['x'], y: (-exit.y || 0) as Direction['y'] } : exit;
  const cx = Math.max(MIN_U_TURN_WIDTH_EMU, Math.abs(along));
  let w: Point = { x: -exit.y, y: exit.x };
  if (dot(toEnd, w) < 0) w = { x: -w.x, y: -w.y };
  const cy = Math.max(1, dot(toEnd, w));

  const vertical = exit.x === 0;
  // rot 0: x axis = (sx, 0), y axis = (0, sy). rot 90°: x axis = (0, sx), y axis = (-sy, 0).
  const flipH = vertical ? axis.y < 0 : axis.x < 0;
  const flipV = vertical ? w.x > 0 : w.y < 0;
  const centre = { x: start.x + (axis.x * cx + w.x * cy) / 2, y: start.y + (axis.y * cx + w.y * cy) / 2 };
  const adj1 = Math.round((dot(sub(laneStart, start), axis) * 100000) / cx);

  const attrs = `${vertical ? ' rot="5400000"' : ''}${flipH ? ' flipH="1"' : ''}${flipV ? ' flipV="1"' : ''}`;
  return [
    `      <a:xfrm${attrs}>`,
    `        <a:off x="${Math.round(centre.x - cx / 2)}" y="${Math.round(centre.y - cy / 2)}"/>`,
    `        <a:ext cx="${cx}" cy="${cy}"/>`,
    '      </a:xfrm>',
    '      <a:prstGeom prst="bentConnector3">',
    '        <a:avLst>',
    `          <a:gd name="adj1" fmla="val ${adj1}"/>`,
    '        </a:avLst>',
    '      </a:prstGeom>',
  ].join('\n');
}
