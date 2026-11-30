/**
 * Which side of each of two boxes a link between them should leave and arrive by, shared by the OOXML and
 * ODF translators (each numbers a shape's connection sites its own way).
 */

import type { Flowchart, LayoutBox } from '../types.js';

/** A side of a box. */
export type BoxSide = 'top' | 'right' | 'bottom' | 'left';

/** How far apart two spans are along one axis; zero or negative when they overlap. */
function edgeGap(aStart: number, aSize: number, bStart: number, bSize: number): number {
  return Math.max(bStart - (aStart + aSize), aStart - (bStart + bSize));
}

/**
 * The two sides facing each other along the flowchart's flow when the boxes are apart on that axis (bottom
 * to top between two ranks of a `TD` chart, however far to the side the target is), else the two facing
 * each other across it.
 *
 * Judged on the boxes' edges, not their centers (2026-11-30): between two wide boxes on close ranks the
 * centers are further apart sideways than down, and the link then left and entered by the sides, running
 * through both boxes. On the 7339 links of 677 real-world flowcharts drawn for Word, those running through
 * a box fell from 529 to none (with the waypoint trimming of `ooxml-translator.ts`, and closer boxes).
 */
export function facingSides(
  from: LayoutBox,
  to: LayoutBox,
  direction: Flowchart['direction'],
): { start: BoxSide; end: BoxSide } {
  const dx = to.x + to.width / 2 - (from.x + from.width / 2);
  const dy = to.y + to.height / 2 - (from.y + from.height / 2);
  const vertical: { start: BoxSide; end: BoxSide } =
    dy > 0 ? { start: 'bottom', end: 'top' } : { start: 'top', end: 'bottom' };
  const horizontal: { start: BoxSide; end: BoxSide } =
    dx > 0 ? { start: 'right', end: 'left' } : { start: 'left', end: 'right' };
  const apartVertically = edgeGap(from.y, from.height, to.y, to.height) > 0;
  const apartHorizontally = edgeGap(from.x, from.width, to.x, to.width) > 0;
  if (direction === 'TD' || direction === 'BT') {
    if (apartVertically) return vertical;
    if (apartHorizontally) return horizontal;
  } else {
    if (apartHorizontally) return horizontal;
    if (apartVertically) return vertical;
  }
  // Overlapping boxes (not something the layout produces for two nodes): the longer way between the centers.
  return Math.abs(dy) >= Math.abs(dx) ? vertical : horizontal;
}
