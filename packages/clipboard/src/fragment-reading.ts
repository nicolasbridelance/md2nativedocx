/**
 * Reading the drawing fragments `@md2nativedocx/core` emits (`wps:wsp` shapes in a `wpc:wpc` canvas): frames,
 * adjustments, colours, connector corners and custom paths, in hundredths of a point. Shared by the two writers
 * of the same drawing: VML for Copy for Word (`vml-converter.ts`) and SVG for the live preview
 * (`svg-converter.ts`), so the preview shows the shapes Word pastes.
 */

import { PathBuilder, type Point } from './path-builder.js';
import { type XNode, attrsOf, child, childrenNamed, kids, tagOf } from './xml-tree.js';

/** Coordinates in this module: hundredths of a point (1 pt = 12 700 EMU). */
export const EMU_PER_UNIT = 127;
const HEX6 = /^[0-9A-Fa-f]{6}$/;

/** Receives a conversion warning. */
export type Warn = (msg: string) => void;

export function int(value: string | undefined): number {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) ? n : 0;
}

/** EMU to this module's units. */
export function u(emu: number): number {
  return Math.round(emu / EMU_PER_UNIT);
}

export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  flipH: boolean;
  flipV: boolean;
  /** The same box in EMU, unrounded: a connector's thin box can be under one unit high. */
  emu: { x: number; y: number; w: number; h: number };
}

export function frameOf(spPr: XNode | undefined): Frame {
  const xfrm = spPr ? child(spPr, 'a:xfrm') : undefined;
  const a = xfrm ? attrsOf(xfrm) : {};
  const off = xfrm ? attrsOf(child(xfrm, 'a:off') ?? { x: [] }) : {};
  const ext = xfrm ? attrsOf(child(xfrm, 'a:ext') ?? { x: [] }) : {};
  const emu = { x: int(off['x']), y: int(off['y']), w: Math.max(int(ext['cx']), 0), h: Math.max(int(ext['cy']), 0) };
  return {
    emu,
    x: u(int(off['x'])),
    y: u(int(off['y'])),
    w: Math.max(u(int(ext['cx'])), 0),
    h: Math.max(u(int(ext['cy'])), 0),
    rot: int(a['rot']) / 60000,
    flipH: a['flipH'] === '1' || a['flipH'] === 'true',
    flipV: a['flipV'] === '1' || a['flipV'] === 'true',
  };
}

export function adjustments(geom: XNode | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  const avLst = geom ? child(geom, 'a:avLst') : undefined;
  for (const gd of avLst ? childrenNamed(avLst, 'a:gd') : []) {
    const a = attrsOf(gd);
    const m = /^val (-?\d+)$/.exec(a['fmla'] ?? '');
    if (a['name'] && m) out[a['name']] = Number(m[1]);
  }
  return out;
}

/** A colour from a DrawingML colour element: `srgbClr`, or the few preset and scheme colours the core uses. */
export function colourOf(parent: XNode | undefined, warn: Warn): { hex: string; alpha?: number } | undefined {
  if (!parent) return undefined;
  for (const node of kids(parent)) {
    const tag = tagOf(node);
    const val = attrsOf(node)['val'] ?? '';
    let hex: string | undefined;
    if (tag === 'a:srgbClr' && HEX6.test(val)) hex = val;
    else if (tag === 'a:prstClr') hex = { white: 'FFFFFF', black: '000000' }[val];
    else if (tag === 'a:schemeClr') hex = { bg1: 'FFFFFF', lt1: 'FFFFFF', tx1: '000000', dk1: '000000' }[val];
    if (tag === '#text') continue;
    if (!hex) {
      warn(`colour <${tag} val="${val}"> has no clipboard mapping; drawn black`);
      hex = '000000';
    }
    const alphaNode = child(node, 'a:alpha');
    const alpha = alphaNode ? int(attrsOf(alphaNode)['val']) / 100000 : undefined;
    return alpha !== undefined && alpha < 1 ? { hex, alpha } : { hex };
  }
  return undefined;
}

/**
 * Points given in a shape's own unrotated box (EMU), placed on the canvas in this module's units the way
 * DrawingML places them: mirrored by the flips inside the box, then turned by `rot` (clockwise) about the
 * box's centre.
 */
export function placed(points: Point[], f: Frame): Point[] {
  const { x, y, w, h } = f.emu;
  const angle = (f.rot * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return points.map((p) => {
    const dx = (f.flipH ? w - p.x : p.x) - w / 2;
    const dy = (f.flipV ? h - p.y : p.y) - h / 2;
    return { x: u(x + w / 2 + dx * cos - dy * sin), y: u(y + h / 2 + dx * sin + dy * cos) };
  });
}

/** The corner points of a DrawingML bent connector in its unflipped `w × h` box. */
export function connectorPoints(prst: string | undefined, adj: Record<string, number>, w: number, h: number): Point[] | undefined {
  const x = (name: string, fallback: number): number => ((adj[name] ?? fallback) / 100000) * w;
  const y = (name: string, fallback: number): number => ((adj[name] ?? fallback) / 100000) * h;
  switch (prst) {
    case 'bentConnector3':
      return [
        { x: 0, y: 0 },
        { x: x('adj1', 50000), y: 0 },
        { x: x('adj1', 50000), y: h },
        { x: w, y: h },
      ];
    case 'bentConnector2':
      return [
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h },
      ];
    case 'bentConnector4':
      return [
        { x: 0, y: 0 },
        { x: x('adj1', 50000), y: 0 },
        { x: x('adj1', 50000), y: y('adj2', 50000) },
        { x: w, y: y('adj2', 50000) },
        { x: w, y: h },
      ];
    case 'bentConnector5':
      return [
        { x: 0, y: 0 },
        { x: x('adj1', 50000), y: 0 },
        { x: x('adj1', 50000), y: y('adj2', 50000) },
        { x: x('adj3', 50000), y: y('adj2', 50000) },
        { x: x('adj3', 50000), y: h },
        { x: w, y: h },
      ];
    default:
      return undefined;
  }
}

// --- custom geometry ---------------------------------------------------------------------------

/**
 * An `a:custGeom` as a VML path in the shape's own space. Each `a:path` has its own `w`/`h` scale; one
 * with `fill="none"` is drawn as an outline (`PathBuilder`). Only literal coordinates are read (the core writes no
 * guide formula in a path).
 */
export function customPath(custGeom: XNode, f: Frame, warn: Warn): PathBuilder {
  const builder = new PathBuilder();
  const pathLst = child(custGeom, 'a:pathLst');
  for (const path of pathLst ? childrenNamed(pathLst, 'a:path') : []) {
    const a = attrsOf(path);
    const pw = int(a['w']) || 0;
    const ph = int(a['h']) || 0;
    const sx = pw > 0 ? f.w / pw : 1 / EMU_PER_UNIT;
    const sy = ph > 0 ? f.h / ph : 1 / EMU_PER_UNIT;
    const pointOf = (node: XNode | undefined): Point => {
      const p = attrsOf(node ?? { x: [] });
      if (!/^-?\d+$/.test(p['x'] ?? '') || !/^-?\d+$/.test(p['y'] ?? '')) warn('a path point given by a formula has no clipboard mapping; drawn at 0');
      return { x: int(p['x']) * sx, y: int(p['y']) * sy };
    };
    const noFill = a['fill'] === 'none';
    const stroke = a['stroke'] !== '0' && a['stroke'] !== 'false';
    let started = false;
    for (const cmd of kids(path)) {
      const tag = tagOf(cmd);
      const pts = childrenNamed(cmd, 'a:pt');
      if (tag === 'a:moveTo') {
        const p = pointOf(pts[0]);
        builder.move(p.x, p.y, { fill: !noFill, stroke });
        started = true;
      } else if (!started && tag !== '#text') {
        builder.move(0, 0, { fill: !noFill, stroke });
        started = true;
      }
      if (tag === 'a:lnTo') builder.line(pointOf(pts[0]));
      else if (tag === 'a:cubicBezTo') builder.curve(pointOf(pts[0]), pointOf(pts[1]), pointOf(pts[2]));
      else if (tag === 'a:quadBezTo') builder.quad(pointOf(pts[0]), pointOf(pts[1]));
      else if (tag === 'a:arcTo') arcTo(builder, attrsOf(cmd), sx, sy);
      else if (tag === 'a:close') builder.close();
      else if (tag !== 'a:moveTo' && tag !== '#text') warn(`path command <${tag}> has no clipboard mapping and was dropped`);
    }
  }
  return builder;
}

/**
 * DrawingML `arcTo`: an arc of the ellipse with radii `wR`, `hR` through which the pen currently passes at
 * angle `stAng`, swept by `swAng` (1/60 000 degree, clockwise). Angles are visual: measured from the
 * ellipse's centre, not parametric.
 */
export function arcTo(builder: PathBuilder, a: Record<string, string>, sx: number, sy: number): void {
  const rx = int(a['wR']) * sx;
  const ry = int(a['hR']) * sy;
  const st = (int(a['stAng']) / 60000) * (Math.PI / 180);
  const sw = (int(a['swAng']) / 60000) * (Math.PI / 180);
  if (rx <= 0 || ry <= 0 || sw === 0) return;
  const param = (angle: number): number => Math.atan2(rx * Math.sin(angle), ry * Math.cos(angle));
  const t1 = param(st);
  let delta = param(st + sw) - t1;
  if (Math.abs(sw) >= 2 * Math.PI - 1e-9) delta = Math.sign(sw) * 2 * Math.PI;
  else {
    while (sw > 0 && delta <= 0) delta += 2 * Math.PI;
    while (sw < 0 && delta >= 0) delta -= 2 * Math.PI;
  }
  const pen = builder.position;
  const centre = { x: pen.x - rx * Math.cos(t1), y: pen.y - ry * Math.sin(t1) };
  builder.ellipseArc(centre, rx, ry, t1, delta);
}

