/**
 * The figures of a `.drawio` page as paths in px, for both outputs: what is drawn when neither Word's nor
 * LibreOffice's own shape gives the same picture (a turned figure, a header band, a text the preset has no room
 * for), and the outline every connector stops at. Drawn by this project, with draw.io's proportions.
 */

import type { DrawioBox, DrawioFigure, DrawioPoint, DrawioShape } from '../types.js';

/** One step of a path, in px from the top left of the figure's box. */
export type PathStep =
  | { to: 'move' | 'line'; x: number; y: number }
  | { to: 'curve'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { to: 'close' };

export interface FigurePath {
  steps: PathStep[];
  /** Painted with the shape's fill; only its line otherwise. */
  filled: boolean;
  /** Not outlined: only its fill shows. */
  unlined?: true;
}

export interface Figure {
  paths: FigurePath[];
  /** Where the text goes, in px from the top left of the box. */
  textBox: DrawioBox;
}

/** Bézier handle length for a quarter of a circle of radius 1. */
const ROUND = 0.5523;

const poly = (points: ReadonlyArray<readonly [number, number]>, closed = true): PathStep[] => [
  ...points.map(([x, y], i): PathStep => ({ to: i === 0 ? 'move' : 'line', x, y })),
  ...(closed ? [{ to: 'close' } as const] : []),
];
const curve = (x1: number, y1: number, x2: number, y2: number, x: number, y: number): PathStep => ({ to: 'curve', x1, y1, x2, y2, x, y });
const filled = (...steps: PathStep[]): FigurePath => ({ steps, filled: true });
const open = (...steps: PathStep[]): FigurePath => ({ steps, filled: false });

function oval(cx: number, cy: number, rx: number, ry: number): PathStep[] {
  const kx = rx * ROUND;
  const ky = ry * ROUND;
  return [
    { to: 'move', x: cx, y: cy - ry },
    curve(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy),
    curve(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry),
    curve(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy),
    curve(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry),
    { to: 'close' },
  ];
}

function roundedBox(w: number, h: number, r: number): PathStep[] {
  const k = r * (1 - ROUND);
  return [
    { to: 'move', x: r, y: 0 },
    { to: 'line', x: w - r, y: 0 },
    curve(w - k, 0, w, k, w, r),
    { to: 'line', x: w, y: h - r },
    curve(w, h - k, w - k, h, w - r, h),
    { to: 'line', x: r, y: h },
    curve(k, h, 0, h - k, 0, h - r),
    { to: 'line', x: 0, y: r },
    curve(0, k, k, 0, r, 0),
    { to: 'close' },
  ];
}

const rectangle = (w: number, h: number): PathStep[] => poly([[0, 0], [w, 0], [w, h], [0, h]]);

/** Paths of a figure in a box of `w` x `h` px, before it is turned or mirrored. */
const PATHS: Readonly<Record<Exclude<DrawioFigure, 'swimlane' | 'frame'>, (w: number, h: number) => FigurePath[]>> = {
  rect: (w, h) => [filled(...rectangle(w, h))],
  text: (w, h) => [filled(...rectangle(w, h))],
  picture: (w, h) => [filled(...rectangle(w, h))],
  // Only its head: the line below is drawn apart, being dashed.
  lifeline: (w, h) => [filled(...rectangle(w, h))],
  roundRect: (w, h) => [filled(...roundedBox(w, h, Math.min(w, h) * 0.15))],
  stadium: (w, h) => [filled(...roundedBox(w, h, Math.min(w, h) / 2))],
  ellipse: (w, h) => [filled(...oval(w / 2, h / 2, w / 2, h / 2))],
  interface: (w, h) => [filled(...oval(w / 2, h / 2, w / 2, h / 2))],
  doubleCircle: (w, h) => {
    const gap = Math.min(4, w / 6, h / 6);
    return [filled(...oval(w / 2, h / 2, w / 2, h / 2)), open(...oval(w / 2, h / 2, w / 2 - gap, h / 2 - gap))];
  },
  endState: (w, h) => {
    const gap = Math.min(4, w / 5, h / 5);
    return [open(...oval(w / 2, h / 2, w / 2, h / 2)), filled(...oval(w / 2, h / 2, w / 2 - gap, h / 2 - gap))];
  },
  crossedCircle: (w, h) => {
    const dx = (w / 2) * Math.SQRT1_2;
    const dy = (h / 2) * Math.SQRT1_2;
    return [
      filled(...oval(w / 2, h / 2, w / 2, h / 2)),
      open(...poly([[w / 2 - dx, h / 2 - dy], [w / 2 + dx, h / 2 + dy]], false), ...poly([[w / 2 + dx, h / 2 - dy], [w / 2 - dx, h / 2 + dy]], false)),
    ];
  },
  diamond: (w, h) => [filled(...poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]))],
  triangle: (w, h) => [filled(...poly([[w / 2, 0], [w, h], [0, h]]))],
  triangleRight: (w, h) => [filled(...poly([[0, 0], [w, h / 2], [0, h]]))],
  triangleInverted: (w, h) => [filled(...poly([[0, 0], [w, 0], [w / 2, h]]))],
  hexagon: (w, h) => [filled(...poly([[w / 4, 0], [w * 0.75, 0], [w, h / 2], [w * 0.75, h], [w / 4, h], [0, h / 2]]))],
  parallelogram: (w, h) => [filled(...poly([[w * 0.2, 0], [w, 0], [w * 0.8, h], [0, h]]))],
  parallelogramAlt: (w, h) => [filled(...poly([[0, 0], [w * 0.8, 0], [w, h], [w * 0.2, h]]))],
  trapezoid: (w, h) => [filled(...poly([[w * 0.2, 0], [w * 0.8, 0], [w, h], [0, h]]))],
  trapezoidAlt: (w, h) => [filled(...poly([[0, 0], [w, 0], [w * 0.8, h], [w * 0.2, h]]))],
  cylinder: (w, h) => {
    const lid = Math.min(15, h / 4);
    const k = lid * ROUND;
    const side = (w / 2) * (1 - ROUND);
    return [
      filled(
        { to: 'move', x: 0, y: lid },
        curve(0, lid - k, side, 0, w / 2, 0),
        curve(w - side, 0, w, lid - k, w, lid),
        { to: 'line', x: w, y: h - lid },
        curve(w, h - lid + k, w - side, h, w / 2, h),
        curve(side, h, 0, h - lid + k, 0, h - lid),
        { to: 'close' },
      ),
      open({ to: 'move', x: 0, y: lid }, curve(0, lid + k, side, 2 * lid, w / 2, 2 * lid), curve(w - side, 2 * lid, w, lid + k, w, lid)),
    ];
  },
  linedCylinder: (w, h) => PATHS.cylinder(w, h),
  horizontalCylinder: (w, h) =>
    // The upright one laid on its side, its lid to the right.
    PATHS.cylinder(h, w).map((path) => ({ ...path, steps: mapSteps(path.steps, ({ x, y }) => ({ x: w - y, y: x })) })),
  subroutine: (w, h) => [filled(...rectangle(w, h)), open(...poly([[w * 0.1, 0], [w * 0.1, h]], false), ...poly([[w * 0.9, 0], [w * 0.9, h]], false))],
  windowPane: (w, h) => {
    const at = Math.min(20, w / 4, h / 4);
    return [filled(...rectangle(w, h)), open(...poly([[at, 0], [at, h]], false), ...poly([[0, at], [w, at]], false))];
  },
  document: (w, h) => {
    const base = h * 0.85;
    const swing = h * 0.3;
    return [filled({ to: 'move', x: 0, y: 0 }, { to: 'line', x: w, y: 0 }, { to: 'line', x: w, y: base }, curve(w * 0.65, base - swing, w * 0.35, base + swing, 0, base), { to: 'close' })];
  },
  paperTape: (w, h) => {
    const high = h * 0.12;
    const swing = h * 0.24;
    return [
      filled(
        { to: 'move', x: 0, y: high },
        curve(w * 0.35, high + swing, w * 0.65, high - swing, w, high),
        { to: 'line', x: w, y: h - high },
        curve(w * 0.65, h - high - swing, w * 0.35, h - high + swing, 0, h - high),
        { to: 'close' },
      ),
    ];
  },
  card: (w, h) => {
    const cut = Math.min(30, w / 3, h / 3);
    return [filled(...poly([[cut, 0], [w, 0], [w, h], [0, h], [0, cut]]))];
  },
  note: (w, h) => {
    const fold = Math.min(30, w / 3, h / 3);
    return [filled(...poly([[0, 0], [w - fold, 0], [w, fold], [w, h], [0, h]])), open(...poly([[w - fold, 0], [w - fold, fold], [w, fold]], false))];
  },
  manualInput: (w, h) => [filled(...poly([[0, Math.min(30, h / 3)], [w, 0], [w, h], [0, h]]))],
  asymmetric: (w, h) => {
    const tip = Math.min(h / 2, w / 3);
    return [filled(...poly([[0, 0], [w - tip, 0], [w, h / 2], [w - tip, h], [0, h]]))];
  },
  delay: (w, h) => {
    const r = Math.min(w / 2, h / 2);
    const k = (h / 2) * (1 - ROUND);
    return [
      filled(
        { to: 'move', x: 0, y: 0 },
        { to: 'line', x: w - r, y: 0 },
        curve(w - r * (1 - ROUND), 0, w, k, w, h / 2),
        curve(w, h - k, w - r * (1 - ROUND), h, w - r, h),
        { to: 'line', x: 0, y: h },
        { to: 'close' },
      ),
    ];
  },
  curvedTrapezoid: (w, h) => {
    const s = Math.min(w / 4, h / 2);
    return [
      filled(
        { to: 'move', x: 0, y: h / 2 },
        { to: 'line', x: s, y: 0 },
        { to: 'line', x: w - s, y: 0 },
        curve(w - s * 0.3, h * 0.1, w, h * 0.3, w, h / 2),
        curve(w, h * 0.7, w - s * 0.3, h * 0.9, w - s, h),
        { to: 'line', x: s, y: h },
        { to: 'close' },
      ),
    ];
  },
  hourglass: (w, h) => [filled(...poly([[0, 0], [w, 0], [0, h], [w, h]]))],
  bolt: (w, h) => [filled(...poly([[w * 0.6, 0], [w * 0.15, h * 0.55], [w * 0.45, h * 0.5], [w * 0.3, h], [w * 0.9, h * 0.38], [w * 0.55, h * 0.42]]))],
  cloud: (w, h) => {
    const lobes = [[0.2, 0.75], [0.04, 0.5], [0.22, 0.24], [0.52, 0.12], [0.8, 0.27], [0.96, 0.52], [0.8, 0.8], [0.5, 0.88]] as const;
    const steps: PathStep[] = [{ to: 'move', x: lobes[0][0] * w, y: lobes[0][1] * h }];
    lobes.forEach(([x, y], i) => {
      const [nx, ny] = lobes[(i + 1) % lobes.length]!;
      // Each lobe bulges away from the middle.
      const out = (px: number, py: number): [number, number] => [(px + (px - 0.5) * 0.3) * w, (py + (py - 0.5) * 0.36) * h];
      steps.push(curve(...out(x, y), ...out(nx, ny), nx * w, ny * h));
    });
    return [filled(...steps, { to: 'close' })];
  },
  brace: (w, h) => {
    const m = w / 2;
    const r = Math.min(m, h / 4);
    return [
      open(
        { to: 'move', x: w, y: 0 },
        curve(m, 0, m, 0, m, r),
        { to: 'line', x: m, y: h / 2 - r },
        curve(m, h / 2, m, h / 2, 0, h / 2),
        curve(m, h / 2, m, h / 2, m, h / 2 + r),
        { to: 'line', x: m, y: h - r },
        curve(m, h, m, h, w, h),
      ),
    ];
  },
  line: (w, h) => [open(...poly([[0, h / 2], [w, h / 2]], false))],
  cross: (w, h) => [open(...poly([[0, 0], [w, h]], false), ...poly([[w, 0], [0, h]], false))],
  actor: (w, h) => {
    const neck = h * 0.25;
    const hip = h * 0.65;
    return [
      filled(...oval(w / 2, neck / 2, Math.min(w / 4, neck / 2), neck / 2)),
      open(...poly([[w / 2, neck], [w / 2, hip]], false), ...poly([[0, h * 0.35], [w, h * 0.35]], false), ...poly([[0, h], [w / 2, hip], [w, h]], false)),
    ];
  },
};

/** The same steps with every point moved by `map`. */
export function mapSteps(steps: readonly PathStep[], map: (p: DrawioPoint) => DrawioPoint): PathStep[] {
  return steps.map((step) => {
    if (step.to === 'close') return step;
    const { x, y } = map(step);
    if (step.to !== 'curve') return { to: step.to, x, y };
    const a = map({ x: step.x1, y: step.y1 });
    const b = map({ x: step.x2, y: step.y2 });
    return curve(a.x, a.y, b.x, b.y, x, y);
  });
}

/** Figures that look the same whichever way they point, or that draw.io does not turn. */
const UNTURNED: ReadonlySet<DrawioFigure> = new Set(['rect', 'roundRect', 'stadium', 'ellipse', 'interface', 'doubleCircle', 'endState', 'crossedCircle', 'diamond', 'text', 'picture', 'cross', 'swimlane', 'frame', 'lifeline']);
const QUARTER_TURNS = { east: 0, south: 1, west: 2, north: 3 } as const;

/** Whether the figure is drawn turned or mirrored, `rotation` apart (it turns the text too). */
export function isTurned(shape: DrawioShape): boolean {
  return !UNTURNED.has(shape.figure) && (shape.direction !== 'east' || shape.flipH || shape.flipV);
}

/**
 * Where a point of the figure as draw.io describes it, given from 0 to 1 of its width and height, is in its box
 * (px from the top left) once turned by `direction`, then mirrored.
 */
export function placeInBox(shape: DrawioShape, at: DrawioPoint): DrawioPoint {
  const turned = [at, { x: 1 - at.y, y: at.x }, { x: 1 - at.x, y: 1 - at.y }, { x: at.y, y: 1 - at.x }][QUARTER_TURNS[shape.direction]]!;
  return { x: (shape.flipH ? 1 - turned.x : turned.x) * shape.box.width, y: (shape.flipV ? 1 - turned.y : turned.y) * shape.box.height };
}

/** The figure of a shape, as drawn in its box before `rotation`. */
export function figureOfShape(shape: DrawioShape): Figure {
  const { width: w, height: h } = shape.box;
  const whole: DrawioBox = { x: 0, y: 0, width: w, height: h };
  if (shape.figure === 'swimlane') {
    const left = shape.headerOnLeft === true;
    const size = Math.min(shape.headerSize ?? 0, left ? w : h);
    const header: DrawioBox = left ? { ...whole, width: size } : { ...whole, height: size };
    return { paths: [filled(...rectangle(header.width, header.height)), open(...rectangle(w, h))], textBox: header };
  }
  if (shape.figure === 'frame') {
    const tw = Math.min(shape.tab?.width ?? 0, w);
    const th = Math.min(shape.tab?.height ?? 0, h);
    const cut = Math.min(10, tw / 3, th / 3);
    return { paths: [filled(...poly([[0, 0], [tw, 0], [tw, th - cut], [tw - cut, th], [0, th]])), open(...rectangle(w, h))], textBox: { ...whole, width: tw, height: th } };
  }
  if (shape.figure === 'rect' && shape.linedSides !== undefined) {
    const { top, right, bottom, left } = shape.linedSides;
    const sides = ([[top, [0, 0], [w, 0]], [right, [w, 0], [w, h]], [bottom, [w, h], [0, h]], [left, [0, h], [0, 0]]] as const).filter(([on]) => on);
    return { paths: [{ ...filled(...rectangle(w, h)), unlined: true }, open(...sides.flatMap(([, from, to]) => poly([from, to], false)))], textBox: whole };
  }
  const draw = PATHS[shape.figure === 'lifeline' ? (shape.head ?? 'lifeline') : shape.figure];
  if (!isTurned(shape)) {
    // Below the lid: draw.io keeps a cylinder's text out of it.
    const lid = shape.figure === 'cylinder' ? Math.min(15, h / 4) : 0;
    return { paths: draw(w, h), textBox: { ...whole, y: lid, height: h - lid } };
  }
  const onSide = shape.direction === 'north' || shape.direction === 'south';
  const [ow, oh] = onSide ? [h, w] : [w, h];
  const paths = draw(ow, oh).map((path) => ({
    ...path,
    steps: mapSteps(path.steps, ({ x, y }) => placeInBox(shape, { x: ow === 0 ? 0 : x / ow, y: oh === 0 ? 0 : y / oh })),
  }));
  return { paths, textBox: whole };
}

/** Straight pieces a curve is cut into to find where a connector meets it. */
const CURVE_PIECES = 12;

/** The outline connectors stop at, as a polygon in px from the top left of the box. */
export function outlineOf(shape: DrawioShape): DrawioPoint[] {
  const { width: w, height: h } = shape.box;
  const box = [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
  if (['swimlane', 'frame', 'lifeline', 'actor', 'cloud', 'brace', 'line', 'cross', 'hourglass', 'bolt'].includes(shape.figure)) return box;
  const points: DrawioPoint[] = [];
  let from: DrawioPoint = { x: 0, y: 0 };
  for (const step of figureOfShape(shape).paths[0]!.steps) {
    if (step.to === 'close') continue;
    if (step.to === 'curve') {
      for (let i = 1; i < CURVE_PIECES; i++) {
        const t = i / CURVE_PIECES;
        const u = 1 - t;
        const at = (a: number, b: number, c: number, d: number): number => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
        points.push({ x: at(from.x, step.x1, step.x2, step.x), y: at(from.y, step.y1, step.y2, step.y) });
      }
    }
    from = { x: step.x, y: step.y };
    points.push(from);
  }
  return points;
}
