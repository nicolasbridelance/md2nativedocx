/**
 * The number (`a:stCxn/@idx`, `a:endCxn/@idx`) of the connection site a connector attaches to, by node shape.
 * Each DrawingML preset has its own list of sites, in its own order. A wrong number changes nothing on opening
 * (Word keeps the path as written) but sends the connector to another side as soon as a shape is moved.
 * Every row was measured in Word 16 (2026-12-14): one connector per number, the shape moved, and the point
 * where Word redrew each one read back.
 */

import type { NodeShape } from '../types.js';

/** Sites of one shape, in the order of the translator's sides: top, left, bottom, right. */
type Sites = readonly [number, number, number, number];

/** `rect` and most presets, and the figure shapes (`labelled-figure.ts` lists its own sites in this order). */
const FOUR_SITES: Sites = [0, 1, 2, 3];
/** `can` and the upright magnetic disk: site 0 is inside the lid. */
const CYLINDER: Sites = [1, 2, 3, 4];
/** `ellipse` and the round flowchart presets: eight sites, counter-clockwise from the top. */
const ROUND: Sites = [0, 2, 4, 6];

const SITES_BY_SHAPE: Partial<Record<NodeShape, Sites>> = {
  cylinder: CYLINDER,
  linedCylinder: CYLINDER,
  ellipse: ROUND,
  doubleCircle: ROUND,
  crossedCircle: ROUND,
  filledCircle: ROUND,
  // Site 3 is the drum's inner arc.
  horizontalCylinder: [0, 1, 2, 4],
  parallelogram: [0, 5, 4, 2],
  // The same preset mirrored: its left and right sites trade places.
  parallelogramAlt: [0, 2, 4, 5],
  cloud: [3, 2, 1, 0],
  bolt: [0, 2, 4, 5],
  // No side sites: the middle one.
  hourglass: [0, 1, 2, 1],
  // A brace has no site on its open side: the top one.
  braceLeft: [0, 1, 2, 0],
  braceRight: [0, 0, 2, 1],
};

/**
 * The site number of `shape` for the side `side` (0 top, 1 left, 2 bottom, 3 right). `undefined` is a
 * subgraph's container, a rectangle. `towardsLeft` says the other end of the link is to the left: a hexagon
 * has no site in the middle of its top and bottom edges, only one at each corner.
 */
export function connectionIndex(shape: NodeShape | undefined, side: number, towardsLeft: boolean): number {
  if (shape === 'hexagon') return [towardsLeft ? 4 : 5, 3, towardsLeft ? 2 : 1, 0][side]!;
  return ((shape && SITES_BY_SHAPE[shape]) || FOUR_SITES)[side]!;
}
