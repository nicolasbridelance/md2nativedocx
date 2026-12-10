/**
 * The preset shapes the core emits, drawn as VML paths, for those Word does not rebuild as presets from a
 * pasted VML definition (a `v:shapetype` is only recognised when it matches Word's own, which this project
 * does not copy). Word turns these into free-form shapes that look the same and keep their text; they lose
 * the preset's name and adjustment handles.
 *
 * The drawings are this project's own, in the spirit of each preset (ECMA-376 Part 1 §20.1.10.56): not
 * Microsoft's or the standard's geometry definitions. `adj` values follow DrawingML (`adj` in 1/100 000).
 *
 * Every path is in the shape's own coordinate space: `w` × `h`, origin top-left.
 */

import { PathBuilder, type Point } from './path-builder.js';

/** Adjustment values of the shape's `a:avLst`, by guide name (`adj`, `adj1`…), in DrawingML units. */
export type Adjustments = Readonly<Record<string, number>>;

export interface PresetDrawing {
  /** As a VML path. */
  path: string;
  /** As SVG path data, filled sub-paths and outline-only ones apart (`PathBuilder.toSvg`). */
  svg: { fill: string; outline: string };
  /** Where the text goes, `[left, top, right, bottom]` in the same space, when not the whole box. */
  textbox?: [number, number, number, number];
}

/** A preset's drawing before it is written out. */
interface Drawn {
  shape: PathBuilder;
  textbox?: [number, number, number, number];
}

type Draw = (w: number, h: number, adj: Adjustments) => Drawn;

const DEG = Math.PI / 180;
/** DrawingML angles are in 1/60 000 of a degree. */
const ANGLE = 60000;

function polygon(...points: Point[]): PathBuilder {
  const [first, ...rest] = points;
  if (!first) return new PathBuilder();
  return new PathBuilder().move(first.x, first.y).line(...rest).close();
}

/** A ratio from an adjustment, with its DrawingML default, kept within `[0, max]`. */
function ratio(adj: Adjustments, name: string, fallback: number, max = 100000): number {
  const value = adj[name] ?? fallback;
  return Math.min(Math.max(value, 0), max) / 100000;
}

/** Point at a visual angle `a` on the ellipse inscribed in the box. */
function parametric(a: number, rx: number, ry: number): number {
  return Math.atan2(rx * Math.sin(a), ry * Math.cos(a));
}

/** A vertical cylinder whose top and bottom ellipses are `ry` high (half-height). */
function cylinder(w: number, h: number, ry: number): Drawn {
  const rx = w / 2;
  const p = new PathBuilder()
    .move(0, ry)
    .line({ x: 0, y: h - ry })
    .ellipseArc({ x: rx, y: h - ry }, rx, ry, Math.PI, -Math.PI)
    .line({ x: w, y: ry })
    .ellipseArc({ x: rx, y: ry }, rx, ry, 0, -Math.PI)
    .close();
  // The front half of the top ellipse, outline only.
  p.move(0, ry, { fill: false }).ellipseArc({ x: rx, y: ry }, rx, ry, Math.PI, -Math.PI);
  return { shape: p, textbox: [0, 2 * ry, w, h - ry] };
}

/** A horizontal cylinder (drum), its ellipses `rx` wide (half-width) on the left and right. */
function drum(w: number, h: number, rx: number): Drawn {
  const ry = h / 2;
  const p = new PathBuilder()
    .move(rx, 0)
    .line({ x: w - rx, y: 0 })
    .ellipseArc({ x: w - rx, y: ry }, rx, ry, -Math.PI / 2, Math.PI)
    .line({ x: rx, y: h })
    .ellipseArc({ x: rx, y: ry }, rx, ry, Math.PI / 2, Math.PI)
    .close();
  p.move(w - rx, 0, { fill: false }).ellipseArc({ x: w - rx, y: ry }, rx, ry, -Math.PI / 2, -Math.PI);
  return { shape: p, textbox: [rx, 0, w - 2 * rx, h] };
}

/** One curly brace in the box, opening to the right (`{`) or the left (`}`). */
function brace(p: PathBuilder, x0: number, x1: number, h: number): void {
  const mid = (x0 + x1) / 2;
  const q = h / 4;
  p.move(x1, 0, { fill: false })
    .curve({ x: mid, y: 0 }, { x: mid, y: 0 }, { x: mid, y: q })
    .line({ x: mid, y: h / 2 - q / 3 })
    .curve({ x: mid, y: h / 2 }, { x: mid, y: h / 2 }, { x: x0, y: h / 2 })
    .curve({ x: mid, y: h / 2 }, { x: mid, y: h / 2 }, { x: mid, y: h / 2 + q / 3 })
    .line({ x: mid, y: h - q })
    .curve({ x: mid, y: h }, { x: mid, y: h }, { x: x1, y: h });
}

function star(w: number, h: number, points: number, inner: number): PathBuilder {
  const p: Point[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const k = i % 2 === 0 ? 1 : inner;
    p.push({ x: w / 2 + (w / 2) * k * Math.cos(a), y: h / 2 + (h / 2) * k * Math.sin(a) });
  }
  return polygon(...p);
}

const PRESETS: Record<string, Draw> = {
  can(w, h, adj) {
    return cylinder(w, h, (Math.min(w, h) * ratio(adj, 'adj', 25000)) / 2);
  },
  flowChartMagneticDisk(w, h) {
    return cylinder(w, h, h / 6);
  },
  flowChartMagneticDrum(w, h) {
    return drum(w, h, w / 6);
  },
  hexagon(w, h, adj) {
    const x = Math.min(w, h) * ratio(adj, 'adj', 25000, 50000);
    return { shape: polygon({ x, y: 0 }, { x: w - x, y: 0 }, { x: w, y: h / 2 }, { x: w - x, y: h }, { x, y: h }, { x: 0, y: h / 2 }) };
  },
  parallelogram(w, h, adj) {
    const x = Math.min(w, h) * ratio(adj, 'adj', 25000);
    return { shape: polygon({ x, y: 0 }, { x: w, y: 0 }, { x: w - x, y: h }, { x: 0, y: h }), textbox: [x / 2, 0, w - x / 2, h] };
  },
  trapezoid(w, h, adj) {
    const x = Math.min(w, h) * ratio(adj, 'adj', 25000, 50000);
    return { shape: polygon({ x, y: 0 }, { x: w - x, y: 0 }, { x: w, y: h }, { x: 0, y: h }), textbox: [x / 2, 0, w - x / 2, h] };
  },
  homePlate(w, h, adj) {
    const x = Math.min(w, h) * ratio(adj, 'adj', 50000);
    return { shape: polygon({ x: 0, y: 0 }, { x: w - x, y: 0 }, { x: w, y: h / 2 }, { x: w - x, y: h }, { x: 0, y: h }), textbox: [0, 0, w - x / 2, h] };
  },
  rightArrow(w, h, adj) {
    const half = (h * ratio(adj, 'adj1', 50000)) / 2;
    const head = Math.min(w, Math.min(w, h) * ratio(adj, 'adj2', 50000, 200000));
    return {
      shape: polygon(
        { x: 0, y: h / 2 - half },
        { x: w - head, y: h / 2 - half },
        { x: w - head, y: 0 },
        { x: w, y: h / 2 },
        { x: w - head, y: h },
        { x: w - head, y: h / 2 + half },
        { x: 0, y: h / 2 + half },
      ),
    };
  },
  foldedCorner(w, h, adj) {
    const d = Math.min(w, h) * ratio(adj, 'adj', 16667, 50000);
    const p = new PathBuilder().move(0, 0).line({ x: w, y: 0 }, { x: w, y: h - d }, { x: w - d, y: h }, { x: 0, y: h }).close();
    p.move(w - d, h, { fill: false }).line({ x: w - d * 0.8, y: h - d * 0.8 }, { x: w, y: h - d });
    return { shape: p };
  },
  pie(w, h, adj) {
    const rx = w / 2;
    const ry = h / 2;
    const a1 = ((adj['adj1'] ?? 0) / ANGLE) * DEG;
    const a2 = ((adj['adj2'] ?? 16200000) / ANGLE) * DEG;
    const t1 = parametric(a1, rx, ry);
    let sweep = parametric(a2, rx, ry) - t1;
    while (sweep <= 0) sweep += 2 * Math.PI;
    const p = new PathBuilder().move(rx, ry).ellipseArc({ x: rx, y: ry }, rx, ry, t1, sweep).close();
    return { shape: p };
  },
  flowChartDocument(w, h) {
    const p = new PathBuilder()
      .move(0, 0)
      .line({ x: w, y: 0 }, { x: w, y: h * 0.8 })
      .curve({ x: w * 0.7, y: h * 0.66 }, { x: w * 0.35, y: h * 1.02 }, { x: 0, y: h * 0.88 })
      .close();
    return { shape: p, textbox: [0, 0, w, h * 0.78] };
  },
  flowChartPredefinedProcess(w, h) {
    const p = new PathBuilder().move(0, 0).line({ x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }).close();
    p.move(w / 8, 0, { fill: false }).line({ x: w / 8, y: h });
    p.move((w * 7) / 8, 0, { fill: false }).line({ x: (w * 7) / 8, y: h });
    return { shape: p, textbox: [w / 8, 0, (w * 7) / 8, h] };
  },
  flowChartInternalStorage(w, h) {
    const p = new PathBuilder().move(0, 0).line({ x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }).close();
    p.move(w / 8, 0, { fill: false }).line({ x: w / 8, y: h });
    p.move(0, h / 8, { fill: false }).line({ x: w, y: h / 8 });
    return { shape: p, textbox: [w / 8, h / 8, w, h] };
  },
  flowChartDelay(w, h) {
    const p = new PathBuilder().move(0, 0).line({ x: w / 2, y: 0 }).ellipseArc({ x: w / 2, y: h / 2 }, w / 2, h / 2, -Math.PI / 2, Math.PI).line({ x: 0, y: h }).close();
    return { shape: p };
  },
  flowChartDisplay(w, h) {
    const p = new PathBuilder()
      .move(0, h / 2)
      .line({ x: w / 6, y: 0 }, { x: (w * 5) / 6, y: 0 })
      .ellipseArc({ x: (w * 5) / 6, y: h / 2 }, w / 6, h / 2, -Math.PI / 2, Math.PI)
      .line({ x: w / 6, y: h })
      .close();
    return { shape: p, textbox: [w / 6, 0, (w * 5) / 6, h] };
  },
  flowChartExtract(w, h) {
    return { shape: polygon({ x: w / 2, y: 0 }, { x: w, y: h }, { x: 0, y: h }), textbox: [w / 4, h / 2, (w * 3) / 4, h] };
  },
  flowChartMerge(w, h) {
    return { shape: polygon({ x: 0, y: 0 }, { x: w, y: 0 }, { x: w / 2, y: h }), textbox: [w / 4, 0, (w * 3) / 4, h / 2] };
  },
  flowChartCollate(w, h) {
    return { shape: polygon({ x: 0, y: 0 }, { x: w, y: 0 }, { x: 0, y: h }, { x: w, y: h }) };
  },
  flowChartManualInput(w, h) {
    return { shape: polygon({ x: 0, y: h / 5 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }), textbox: [0, h / 5, w, h] };
  },
  flowChartManualOperation(w, h) {
    return { shape: polygon({ x: 0, y: 0 }, { x: w, y: 0 }, { x: (w * 4) / 5, y: h }, { x: w / 5, y: h }), textbox: [w / 5, 0, (w * 4) / 5, h] };
  },
  flowChartPunchedCard(w, h) {
    return { shape: polygon({ x: w / 5, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }, { x: 0, y: h / 5 }), textbox: [0, h / 5, w, h] };
  },
  flowChartPunchedTape(w, h) {
    const a = h / 10;
    const p = new PathBuilder()
      .move(0, a)
      .curve({ x: w / 4, y: -a }, { x: w / 4, y: 3 * a }, { x: w / 2, y: a })
      .curve({ x: (w * 3) / 4, y: -a }, { x: (w * 3) / 4, y: 3 * a }, { x: w, y: a })
      .line({ x: w, y: h - a })
      .curve({ x: (w * 3) / 4, y: h + a }, { x: (w * 3) / 4, y: h - 3 * a }, { x: w / 2, y: h - a })
      .curve({ x: w / 4, y: h + a }, { x: w / 4, y: h - 3 * a }, { x: 0, y: h - a })
      .close();
    return { shape: p, textbox: [0, 2 * a, w, h - 2 * a] };
  },
  flowChartOr(w, h) {
    const p = new PathBuilder().move(w, h / 2).ellipseArc({ x: w / 2, y: h / 2 }, w / 2, h / 2, 0, 2 * Math.PI).close();
    p.move(w / 2, 0, { fill: false }).line({ x: w / 2, y: h });
    p.move(0, h / 2, { fill: false }).line({ x: w, y: h / 2 });
    return { shape: p };
  },
  flowChartSummingJunction(w, h) {
    const p = new PathBuilder().move(w, h / 2).ellipseArc({ x: w / 2, y: h / 2 }, w / 2, h / 2, 0, 2 * Math.PI).close();
    const d = Math.SQRT1_2 / 2;
    p.move(w * (0.5 - d), h * (0.5 - d), { fill: false }).line({ x: w * (0.5 + d), y: h * (0.5 + d) });
    p.move(w * (0.5 + d), h * (0.5 - d), { fill: false }).line({ x: w * (0.5 - d), y: h * (0.5 + d) });
    return { shape: p };
  },
  leftBrace(w, h) {
    const p = new PathBuilder();
    brace(p, 0, w, h);
    return { shape: p };
  },
  rightBrace(w, h) {
    const p = new PathBuilder();
    brace(p, w, 0, h);
    return { shape: p };
  },
  bracePair(w, h) {
    const p = new PathBuilder();
    const d = Math.min(w / 8, h / 6);
    brace(p, 0, d, h);
    brace(p, w, w - d, h);
    return { shape: p, textbox: [d, 0, w - d, h] };
  },
  cloud(w, h) {
    // Nine bumps around the inscribed ellipse.
    const p = new PathBuilder();
    const n = 9;
    const at = (i: number): Point => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return { x: w / 2 + (w / 2) * 0.82 * Math.cos(a), y: h / 2 + (h / 2) * 0.82 * Math.sin(a) };
    };
    const start = at(0);
    p.move(start.x, start.y);
    for (let i = 0; i < n; i++) {
      const a = at(i);
      const b = at(i + 1);
      const mid = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / n;
      const out = { x: w / 2 + (w / 2) * 1.12 * Math.cos(mid), y: h / 2 + (h / 2) * 1.12 * Math.sin(mid) };
      p.curve({ x: a.x + (out.x - a.x) * 0.9, y: a.y + (out.y - a.y) * 0.9 }, { x: b.x + (out.x - b.x) * 0.9, y: b.y + (out.y - b.y) * 0.9 }, b);
    }
    p.close();
    return { shape: p, textbox: [w * 0.15, h * 0.2, w * 0.85, h * 0.8] };
  },
  irregularSeal2(w, h) {
    return { shape: star(w, h, 12, 0.7), textbox: [w * 0.25, h * 0.25, w * 0.75, h * 0.75] };
  },
  lightningBolt(w, h) {
    return {
      shape: polygon(
        { x: w * 0.39, y: 0 },
        { x: w * 0.62, y: h * 0.32 },
        { x: w * 0.54, y: h * 0.36 },
        { x: w * 0.79, y: h * 0.63 },
        { x: w * 0.71, y: h * 0.67 },
        { x: w, y: h },
        { x: w * 0.44, y: h * 0.71 },
        { x: w * 0.53, y: h * 0.66 },
        { x: w * 0.2, y: h * 0.43 },
        { x: w * 0.32, y: h * 0.38 },
        { x: 0, y: h * 0.18 },
      ),
    };
  },
};

/** The drawing of a preset this module knows, or `undefined`. */
export function presetDrawing(prst: string, w: number, h: number, adj: Adjustments): PresetDrawing | undefined {
  const draw = PRESETS[prst];
  if (!draw) return undefined;
  const { shape, textbox } = draw(Math.max(w, 1), Math.max(h, 1), adj);
  return { path: shape.toString(), svg: shape.toSvg(), ...(textbox ? { textbox } : {}) };
}

/** Every preset drawn here (for tests). */
export const DRAWN_PRESETS: readonly string[] = Object.keys(PRESETS);
