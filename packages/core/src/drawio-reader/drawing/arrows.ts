/** The line ends of draw.io that a Word or LibreOffice line cannot end with, as small figures of their own. */

import type { DrawioArrow, DrawioPoint } from '../types.js';
import type { FigurePath, PathStep } from './figures.js';

/** A line end: `along` px back from the tip, `across` px to one side. */
type Mark = { points: ReadonlyArray<readonly [along: number, across: number]>; closed?: true } | { ring: number; at: number };

/** Marks of each arrow, for a line 1 px wide. */
const MARKS: Readonly<Record<Exclude<DrawioArrow, 'none'>, readonly Mark[]>> = {
  triangle: [{ points: [[0, 0], [12, 6], [12, -6]], closed: true }],
  open: [{ points: [[9, 5], [0, 0], [9, -5]] }],
  oval: [{ ring: 4, at: 4 }],
  diamond: [{ points: [[0, 0], [9, 5], [18, 0], [9, -5]], closed: true }],
  cross: [{ points: [[4, 5], [14, -5]] }, { points: [[4, -5], [14, 5]] }],
  one: [{ points: [[8, 6], [8, -6]] }],
  exactlyOne: [{ points: [[6, 6], [6, -6]] }, { points: [[11, 6], [11, -6]] }],
  many: [{ points: [[0, 6], [11, 0], [0, -6]] }],
  oneOrMany: [{ points: [[0, 6], [11, 0], [0, -6]] }, { points: [[14, 6], [14, -6]] }],
  zeroOrOne: [{ points: [[6, 6], [6, -6]] }, { ring: 4, at: 14 }],
  zeroOrMany: [{ points: [[0, 6], [11, 0], [0, -6]] }, { ring: 4, at: 15 }],
};

const CIRCLE = 0.5523;

/** The marks of an arrow whose tip is at `tip` on a line coming from `from`, in the same px. */
export function arrowMarks(arrow: Exclude<DrawioArrow, 'none'>, tip: DrawioPoint, from: DrawioPoint, lineWidthPx: number): FigurePath[] {
  const length = Math.hypot(from.x - tip.x, from.y - tip.y);
  const [ux, uy] = length === 0 ? [1, 0] : [(from.x - tip.x) / length, (from.y - tip.y) / length];
  // As draw.io, a thick line gets a larger end.
  const size = 1 + (Math.min(lineWidthPx, 10) - 1) / 4;
  const at = (along: number, across: number): DrawioPoint => ({ x: tip.x + (ux * along - uy * across) * size, y: tip.y + (uy * along + ux * across) * size });
  return MARKS[arrow].map((mark): FigurePath => {
    if ('ring' in mark) {
      const { ring: r, at: c } = mark;
      const k = r * CIRCLE;
      const bend = (a: [number, number], b: [number, number], end: [number, number]): PathStep => {
        const [p, q, e] = [at(...a), at(...b), at(...end)];
        return { to: 'curve', x1: p.x, y1: p.y, x2: q.x, y2: q.y, x: e.x, y: e.y };
      };
      return {
        filled: true,
        steps: [
          { to: 'move', ...at(c - r, 0) },
          bend([c - r, k], [c - k, r], [c, r]),
          bend([c + k, r], [c + r, k], [c + r, 0]),
          bend([c + r, -k], [c + k, -r], [c, -r]),
          bend([c - k, -r], [c - r, -k], [c - r, 0]),
          { to: 'close' },
        ],
      };
    }
    const steps = mark.points.map(([along, across], i): PathStep => ({ to: i === 0 ? 'move' : 'line', ...at(along, across) }));
    return { filled: mark.closed === true, steps: mark.closed ? [...steps, { to: 'close' }] : steps };
  });
}
