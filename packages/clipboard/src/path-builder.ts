/**
 * Builds a VML `path` string (ECMA-376 Part 4, §19.1.2.14 `v:shape` `path`) in a shape's own coordinate
 * space: whole numbers, `m` move, `l` line, `c` cubic Bézier, `x` close, `e` end.
 *
 * Elliptical arcs are written as cubic Béziers (at most a quarter turn each), so the result never relies on
 * VML's arc commands and their angle conventions.
 *
 * A sub-path drawn without fill (a cylinder's rim, a card's fold) is not marked `nf`: Word's paste reader
 * folds all sub-paths into one DrawingML path and lets `nf` take the fill off the whole shape (measured
 * 2026-12-02). When the shape has a filled sub-path, an unfilled one is instead traced out and back along
 * itself, which leaves it an outline with no area to fill. When no sub-path is filled, the paths are
 * written as they are: the shape itself carries `filled='f'`, and retracing would break a dash pattern.
 *
 * A sub-path drawn without outline (DrawingML `stroke="0"`, a background under outlined strokes) is not marked
 * `ns` either, for the same reason: a writer draws those apart, beneath the rest (`withStroke`).
 */

export interface Point {
  x: number;
  y: number;
}

/** Bézier handle length for a circular arc of `sweep` radians (exact at the ends, < 0.03 % error per quarter). */
function handle(sweep: number): number {
  return (4 / 3) * Math.tan(sweep / 4);
}

type Segment = { kind: 'l'; to: Point } | { kind: 'c'; c1: Point; c2: Point; to: Point } | { kind: 'x' };

interface SubPath {
  start: Point;
  fill: boolean;
  stroke: boolean;
  segments: Segment[];
}

export class PathBuilder {
  private readonly subPaths: SubPath[] = [];
  private current: Point = { x: 0, y: 0 };

  /**
   * Start a sub-path. `fill: false` draws it as an outline only, `stroke: false` as an area without outline (see
   * the module comment).
   */
  move(x: number, y: number, options: { fill?: boolean; stroke?: boolean } = {}): this {
    this.subPaths.push({ start: { x, y }, fill: options.fill !== false, stroke: options.stroke !== false, segments: [] });
    this.current = { x, y };
    return this;
  }

  line(...points: Point[]): this {
    for (const to of points) this.segments.push({ kind: 'l', to });
    if (points.length > 0) this.current = points[points.length - 1] as Point;
    return this;
  }

  curve(c1: Point, c2: Point, end: Point): this {
    this.segments.push({ kind: 'c', c1, c2, to: end });
    this.current = end;
    return this;
  }

  /** A quadratic Bézier, raised to a cubic. */
  quad(control: Point, end: Point): this {
    const start = this.current;
    return this.curve(
      { x: start.x + (2 / 3) * (control.x - start.x), y: start.y + (2 / 3) * (control.y - start.y) },
      { x: end.x + (2 / 3) * (control.x - end.x), y: end.y + (2 / 3) * (control.y - end.y) },
      end,
    );
  }

  /**
   * An arc of the ellipse centred on `centre` with radii `rx`, `ry`, from parametric angle `from` through
   * `sweep` radians (positive: clockwise on screen, y pointing down). Starts with a line to the arc's first
   * point when the pen is elsewhere.
   */
  ellipseArc(centre: Point, rx: number, ry: number, from: number, sweep: number): this {
    const at = (t: number): Point => ({ x: centre.x + rx * Math.cos(t), y: centre.y + ry * Math.sin(t) });
    const start = at(from);
    if (Math.abs(start.x - this.current.x) > 0.5 || Math.abs(start.y - this.current.y) > 0.5) this.line(start);
    const steps = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9));
    const step = sweep / steps;
    const k = handle(step);
    for (let i = 0; i < steps; i++) {
      const t0 = from + i * step;
      const t1 = t0 + step;
      const p0 = at(t0);
      const p1 = at(t1);
      this.curve(
        { x: p0.x - k * rx * Math.sin(t0), y: p0.y + k * ry * Math.cos(t0) },
        { x: p1.x + k * rx * Math.sin(t1), y: p1.y - k * ry * Math.cos(t1) },
        p1,
      );
    }
    return this;
  }

  close(): this {
    this.segments.push({ kind: 'x' });
    return this;
  }

  /** The sub-paths drawn with an outline (`true`) or without one (`false`), as a builder of their own. */
  withStroke(stroke: boolean): PathBuilder {
    const part = new PathBuilder();
    part.subPaths.push(...this.subPaths.filter((sp) => sp.stroke === stroke));
    return part;
  }

  /** Whether no sub-path was started. */
  get isEmpty(): boolean {
    return this.subPaths.length === 0;
  }

  /** Whether a sub-path has an area to fill. */
  get hasFill(): boolean {
    return this.subPaths.some((sp) => sp.fill);
  }

  /** Where the pen is. */
  get position(): Point {
    return this.current;
  }

  toString(): string {
    const retrace = this.subPaths.some((sp) => sp.fill);
    const out = this.subPaths.map((sp) => {
      const segments = !sp.fill && retrace ? [...sp.segments.filter((s) => s.kind !== 'x'), ...backwards(sp)] : sp.segments;
      return `m${xy(sp.start)}${segments.map(segmentText).join('')}`;
    });
    return `${out.join('')}e`;
  }

  /**
   * The same path as SVG path data: `fill` holds the filled sub-paths, `outline` those drawn as an outline only,
   * which SVG keeps apart instead of retracing them, and `bare` the filled ones drawn without outline (empty
   * strings when there are none). A sub-path with neither fill nor outline draws nothing and is left out.
   */
  toSvg(): { fill: string; outline: string; bare: string } {
    const data = (filled: boolean, stroked: boolean): string =>
      this.subPaths
        .filter((sp) => sp.fill === filled && sp.stroke === stroked)
        .map((sp) => `M${xy(sp.start)}${sp.segments.map(svgSegment).join('')}`)
        .join('');
    return { fill: data(true, true), outline: data(false, true), bare: data(true, false) };
  }

  /** The segments of the open sub-path, starting one at the origin when nothing was moved to. */
  private get segments(): Segment[] {
    if (this.subPaths.length === 0) this.move(0, 0);
    return (this.subPaths[this.subPaths.length - 1] as SubPath).segments;
  }
}

/** The sub-path's segments run in reverse, back to its start. */
function backwards(sp: SubPath): Segment[] {
  const drawn = sp.segments.filter((s): s is Exclude<Segment, { kind: 'x' }> => s.kind !== 'x');
  const out: Segment[] = [];
  for (let i = drawn.length - 1; i >= 0; i--) {
    const seg = drawn[i] as Exclude<Segment, { kind: 'x' }>;
    const from = i > 0 ? (drawn[i - 1] as Exclude<Segment, { kind: 'x' }>).to : sp.start;
    out.push(seg.kind === 'l' ? { kind: 'l', to: from } : { kind: 'c', c1: seg.c2, c2: seg.c1, to: from });
  }
  return out;
}

function segmentText(s: Segment): string {
  if (s.kind === 'x') return 'x';
  if (s.kind === 'l') return `l${xy(s.to)}`;
  return `c${xy(s.c1)},${xy(s.c2)},${xy(s.to)}`;
}

function svgSegment(s: Segment): string {
  if (s.kind === 'x') return 'Z';
  if (s.kind === 'l') return `L${xy(s.to)}`;
  return `C${xy(s.c1)} ${xy(s.c2)} ${xy(s.to)}`;
}

function xy(p: Point): string {
  return `${Math.round(p.x)},${Math.round(p.y)}`;
}
