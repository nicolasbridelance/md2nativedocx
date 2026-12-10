/**
 * The live preview's twin of `vml-converter.ts`: the `<w:p>` drawing fragment `@md2nativedocx/core` emits for
 * a diagram becomes inline SVG, read with the same helpers (`fragment-reading.ts`) and drawn with the same
 * preset outlines (`preset-shapes.ts`), so the preview shows the shapes Copy for Word pastes and the `.docx`
 * holds, not another renderer's idea of the diagram.
 *
 * Geometry stays in the fragment's units (hundredths of a point) inside a scaled group; text boxes are
 * `foreignObject` HTML in CSS pixels, so their font sizes in points render at their true size. The text is
 * the clipboard's own paragraph HTML (`text-html.ts`): inline `style` attributes, which the host page must
 * allow (the site shows the preview in a frame of its own, without scripts).
 *
 * Everything written comes from the fragment through checked values: colours match `[0-9A-F]{6}`, numbers
 * are numbers, text goes through `safeText`. Unknown constructs are dropped or simplified with a warning,
 * never passed through, as on the VML side.
 */

import { ClipboardConversionError } from './errors.js';
import { safeText } from './html-escape.js';
import { type Point } from './path-builder.js';
import { type Adjustments, presetDrawing } from './preset-shapes.js';
import { paragraphHtml } from './text-html.js';
import { type Frame, type Warn, EMU_PER_UNIT, adjustments, colourOf, connectorPoints, customPath, frameOf, int, placed } from './fragment-reading.js';
import { type XNode, attrsOf, child, childrenNamed, descendants, kids, parseFragment, tagOf } from './xml-tree.js';

/** CSS pixels per unit (hundredth of a point): 1 pt = 4/3 px. */
const PX_PER_UNIT = 4 / 300;
/** The same factor as an SVG `scale()`. */
const SCALE = `scale(${PX_PER_UNIT.toFixed(8)})`;
/** EMU per point, for text insets. */
const EMU_PER_PT = 12700;
/** An id prefix: becomes part of SVG ids (markers), so letters, digits, `_` and `-` only. */
const ID_PREFIX = /^[A-Za-z][\w-]{0,31}$/;

/** Result of converting one diagram fragment. */
export interface SvgDiagram {
  /** HTML for the body: the paragraphs around the drawing and the drawing's `<svg>`, in document order. */
  html: string;
  /** Deduplicated conversion warnings. */
  warnings: string[];
}

interface Context {
  prefix: string;
  warn: Warn;
  /** Arrowhead markers used by the drawing being written, by id. */
  markers: Map<string, string>;
}

/**
 * Convert one core-generated diagram fragment to HTML with inline SVG.
 *
 * @param fragmentXml - The fragment from `renderDiagram()`, rendered with `smartArt: false` and
 *   `nativeCharts: false` so that every diagram is shapes.
 * @param options - `idPrefix` makes marker ids unique when several diagrams share one page.
 */
export function fragmentToSvg(fragmentXml: string, options: { idPrefix?: string } = {}): SvgDiagram {
  const prefix = options.idPrefix ?? 'md2n';
  if (!ID_PREFIX.test(prefix)) throw new ClipboardConversionError(`idPrefix ${JSON.stringify(prefix)} must match ${ID_PREFIX}`);
  const warnings = new Set<string>();
  const warn: Warn = (msg) => void warnings.add(msg);

  const html: string[] = [];
  let canvases = 0;
  for (const root of parseFragment(fragmentXml)) {
    for (const node of tagOf(root) === 'root' ? kids(root) : [root]) {
      const tag = tagOf(node);
      if (tag === '#text') continue;
      if (tag !== 'w:p') {
        warn(`fragment element <${tag}> has no preview mapping and was dropped`);
        continue;
      }
      const canvas = descendants(node, 'wpc:wpc')[0];
      if (canvas) {
        canvases += 1;
        const ctx: Context = { prefix: canvases === 1 ? prefix : `${prefix}-${canvases}`, warn, markers: new Map() };
        html.push(`<p class=md2n-drawing>${canvasSvg(node, canvas, ctx)}</p>`);
      } else if (descendants(node, 'w:drawing').length > 0) warn('a drawing without a canvas has no preview mapping and was dropped');
      else html.push(paragraphHtml(node, warn));
    }
  }
  return { html: html.join('\n'), warnings: [...warnings] };
}

/** A number for an SVG attribute: rounded, never `NaN`. */
function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 100) / 100) : '0';
}

function canvasSvg(paragraph: XNode, canvas: XNode, ctx: Context): string {
  const extent = attrsOf(descendants(paragraph, 'wp:extent')[0] ?? { x: [] });
  const width = (Math.max(int(extent['cx']), EMU_PER_UNIT) / EMU_PER_UNIT) * PX_PER_UNIT;
  const height = (Math.max(int(extent['cy']), EMU_PER_UNIT) / EMU_PER_UNIT) * PX_PER_UNIT;
  const docPr = descendants(paragraph, 'wp:docPr')[0];
  const label = docPr ? (attrsOf(docPr)['descr'] ?? attrsOf(docPr)['title'] ?? '') : '';

  for (const k of kids(canvas)) {
    const tag = tagOf(k);
    if (!['wps:wsp', 'wpc:bg', 'wpc:whole', '#text'].includes(tag)) ctx.warn(`canvas element <${tag}> has no preview mapping and was dropped`);
  }
  const body = childrenNamed(canvas, 'wps:wsp')
    .map((wsp) => shapeSvg(wsp, ctx))
    .join('\n');
  const defs = ctx.markers.size > 0 ? `<defs>${[...ctx.markers.values()].join('')}</defs>\n` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="md2n-diagram" role="img"${label ? ` aria-label="${safeText(label)}"` : ''} ` +
    `width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}">\n${defs}${body}\n</svg>`
  );
}

// --- paint -------------------------------------------------------------------------------------

/** Dash patterns in multiples of the line width (the DrawingML presets' proportions). */
const DASH: Record<string, number[]> = {
  solid: [],
  dash: [4, 3],
  sysDash: [3, 1],
  dot: [1, 3],
  sysDot: [1, 1],
  dashDot: [4, 3, 1, 3],
  lgDash: [8, 3],
  lgDashDot: [8, 3, 1, 3],
  lgDashDotDot: [8, 3, 1, 3, 1, 3],
  sysDashDot: [3, 1, 1, 1],
  sysDashDotDot: [3, 1, 1, 1, 1, 1],
};
/** Arrowheads in a 10 × 10 box pointing right, and where the line's end sits in that box. */
const ARROW: Record<string, { path: string; filled: boolean; refX: number }> = {
  triangle: { path: 'M0 0L10 5L0 10Z', filled: true, refX: 10 },
  stealth: { path: 'M0 0L10 5L0 10L3 5Z', filled: true, refX: 10 },
  arrow: { path: 'M1 1L9 5L1 9', filled: false, refX: 9 },
  oval: { path: 'M0 5A5 5 0 1 0 10 5A5 5 0 1 0 0 5Z', filled: true, refX: 5 },
  diamond: { path: 'M0 5L5 0L10 5L5 10Z', filled: true, refX: 5 },
};
/** Arrowhead size in line widths: DrawingML's small, medium and large. */
const ARROW_SIZE: Record<string, number> = { sm: 2, med: 3, lg: 5 };
/**
 * The narrowest line width (units) Word sizes an arrowhead from: a medium head on a 1 pt line comes out about
 * 6 pt long, as on a 2 pt line (measured in Word's PDF export, 2026-12-10).
 */
const ARROW_MIN_WIDTH = 200;

interface Paint {
  fill: string;
  stroke: string;
  /** The stroke without its arrowheads, for an outline-only sub-path. */
  plainStroke: string;
}

function paint(spPr: XNode | undefined, ctx: Context, isLine: boolean): Paint {
  let fill = 'fill="none"';
  if (!isLine) {
    const colour = colourOf(spPr ? child(spPr, 'a:solidFill') : undefined, ctx.warn);
    if (colour) fill = `fill="#${colour.hex}"${colour.alpha !== undefined ? ` fill-opacity="${n(colour.alpha)}"` : ''}`;
    else if (spPr && !child(spPr, 'a:noFill')) {
      for (const k of kids(spPr)) if (/^a:(grad|patt|blip)Fill$/.test(tagOf(k))) ctx.warn(`<${tagOf(k)}> has no preview mapping; the shape is left unfilled`);
    }
  }

  const ln = spPr ? child(spPr, 'a:ln') : undefined;
  if (!ln || child(ln, 'a:noFill')) return { fill, stroke: 'stroke="none"', plainStroke: 'stroke="none"' };
  const colour = colourOf(child(ln, 'a:solidFill'), ctx.warn) ?? { hex: '000000' };
  const emuWidth = int(attrsOf(ln)['w']);
  const width = (emuWidth > 0 ? emuWidth : 9525) / EMU_PER_UNIT;
  const attrs = [`stroke="#${colour.hex}"`, `stroke-width="${n(width)}"`];
  if (colour.alpha !== undefined) attrs.push(`stroke-opacity="${n(colour.alpha)}"`);
  const dash = child(ln, 'a:prstDash');
  if (dash) {
    const val = attrsOf(dash)['val'] ?? 'solid';
    const pattern = DASH[val];
    if (pattern === undefined) ctx.warn(`dash style "${val}" has no preview mapping; drawn solid`);
    else if (pattern.length > 0) attrs.push(`stroke-dasharray="${pattern.map((k) => n(k * width)).join(' ')}"`);
  }
  const plainStroke = attrs.join(' ');
  for (const [end, name] of [
    ['a:headEnd', 'marker-start'],
    ['a:tailEnd', 'marker-end'],
  ] as const) {
    const node = child(ln, end);
    if (!node) continue;
    const a = attrsOf(node);
    const type = a['type'] ?? 'none';
    if (type === 'none') continue;
    const id = marker(ctx, ARROW[type] ? type : 'triangle', a['w'] ?? 'med', a['len'] ?? 'med', colour.hex, width);
    if (!ARROW[type]) ctx.warn(`arrowhead "${type}" has no preview mapping; drawn as a plain arrow`);
    attrs.push(`${name}="url(#${id})"`);
  }
  return { fill, stroke: attrs.join(' '), plainStroke };
}

/** The id of an arrowhead marker, defined once per drawing. Every part of the id is a checked value or a number. */
function marker(ctx: Context, type: string, w: string, len: string, hex: string, lineWidth: number): string {
  // In line widths (the marker's units), from the width Word sizes it from.
  const grow = Math.max(lineWidth, ARROW_MIN_WIDTH) / lineWidth;
  const width = n((ARROW_SIZE[w] ?? 3) * grow);
  const length = n((ARROW_SIZE[len] ?? 3) * grow);
  const id = `${ctx.prefix}-${type}-${width.replace(".", "_")}-${length.replace(".", "_")}-${hex}`;
  const shape = ARROW[type] as { path: string; filled: boolean; refX: number };
  if (!ctx.markers.has(id)) {
    const look = shape.filled ? `fill="#${hex}"` : `fill="none" stroke="#${hex}" stroke-width="1.5"`;
    ctx.markers.set(
      id,
      `<marker id="${id}" viewBox="0 0 10 10" refX="${shape.refX}" refY="5" markerUnits="strokeWidth" ` +
        `markerWidth="${length}" markerHeight="${width}" orient="auto-start-reverse" preserveAspectRatio="none"><path d="${shape.path}" ${look}/></marker>`,
    );
  }
  return id;
}

// --- shapes ------------------------------------------------------------------------------------

/** The transform placing a shape's own `w × h` box (units) on the canvas: flips inside the box, then `rot` about its centre. */
function boxTransform(f: Frame): string {
  const parts = [`translate(${n(f.emu.x / EMU_PER_UNIT)} ${n(f.emu.y / EMU_PER_UNIT)})`];
  const w = f.emu.w / EMU_PER_UNIT;
  const h = f.emu.h / EMU_PER_UNIT;
  if (f.rot !== 0) parts.push(`rotate(${n(f.rot)} ${n(w / 2)} ${n(h / 2)})`);
  if (f.flipH || f.flipV) parts.push(`translate(${f.flipH ? n(w) : 0} ${f.flipV ? n(h) : 0}) scale(${f.flipH ? -1 : 1} ${f.flipV ? -1 : 1})`);
  return parts.join(' ');
}

/** The geometry group: units to CSS pixels, then the shape's own box. */
function geometry(f: Frame, inner: string): string {
  return `<g transform="${SCALE} ${boxTransform(f)}">${inner}</g>`;
}

/** Filled and outline-only path data drawn with the shape's paint. */
function paths(svg: { fill: string; outline: string }, p: Paint): string {
  return (svg.fill ? `<path d="${svg.fill}" ${p.fill} ${p.stroke}/>` : '') + (svg.outline ? `<path d="${svg.outline}" fill="none" ${p.plainStroke}/>` : '');
}

function shapeSvg(wsp: XNode, ctx: Context): string {
  const spPr = child(wsp, 'wps:spPr');
  const frame = frameOf(spPr);
  const prstGeom = spPr ? child(spPr, 'a:prstGeom') : undefined;
  const custGeom = spPr ? child(spPr, 'a:custGeom') : undefined;
  const prst = prstGeom ? (attrsOf(prstGeom)['prst'] ?? 'rect') : undefined;
  const cnv = child(wsp, 'wps:cNvCnPr');
  if (cnv || prst === 'line' || prst === 'straightConnector1' || prst?.startsWith('bentConnector') || prst?.startsWith('curvedConnector')) {
    return connectorSvg(wsp, frame, prst, prstGeom, custGeom, spPr, ctx);
  }

  const p = paint(spPr, ctx, false);
  const w = frame.emu.w / EMU_PER_UNIT;
  const h = frame.emu.h / EMU_PER_UNIT;
  let drawing: string;
  /** Where the text goes in the shape's own box, when not the whole box. */
  let box: [number, number, number, number] | undefined;
  if (custGeom) drawing = paths(customPath(custGeom, frame, ctx.warn).toSvg(), p);
  else {
    switch (prst) {
      case undefined:
      case 'rect':
      case 'flowChartProcess':
        drawing = `<rect width="${n(w)}" height="${n(h)}" ${p.fill} ${p.stroke}/>`;
        break;
      case 'roundRect': {
        const adj = Math.min(Math.max(adjustments(prstGeom)['adj'] ?? 16667, 0), 50000);
        const r = (Math.min(w, h) * adj) / 100000;
        drawing = `<rect width="${n(w)}" height="${n(h)}" rx="${n(r)}" ${p.fill} ${p.stroke}/>`;
        break;
      }
      case 'ellipse':
      case 'flowChartConnector':
        drawing = `<ellipse cx="${n(w / 2)}" cy="${n(h / 2)}" rx="${n(w / 2)}" ry="${n(h / 2)}" ${p.fill} ${p.stroke}/>`;
        break;
      case 'diamond':
      case 'flowChartDecision':
        drawing = `<path d="M${n(w / 2)} 0L${n(w)} ${n(h / 2)}L${n(w / 2)} ${n(h)}L0 ${n(h / 2)}Z" ${p.fill} ${p.stroke}/>`;
        box = [w / 4, h / 4, (w * 3) / 4, (h * 3) / 4];
        break;
      case 'textNoShape':
        drawing = '';
        break;
      default: {
        const preset = presetDrawing(prst, frame.w, frame.h, adjustments(prstGeom) as Adjustments);
        if (!preset) {
          ctx.warn(`shape "${prst}" has no preview drawing; shown as a rectangle`);
          drawing = `<rect width="${n(w)}" height="${n(h)}" ${p.fill} ${p.stroke}/>`;
        } else {
          drawing = paths(preset.svg, p);
          box = preset.textbox;
        }
      }
    }
  }
  return `<g>${drawing ? geometry(frame, drawing) : ''}${textSvg(wsp, frame, box, ctx)}</g>`;
}

/**
 * The shape's text as a `foreignObject` over its text area, in CSS pixels, turned with the shape (Word turns
 * text with its shape, and does not mirror it).
 */
function textSvg(wsp: XNode, f: Frame, box: [number, number, number, number] | undefined, ctx: Context): string {
  const content = descendants(wsp, 'w:txbxContent')[0];
  const paragraphs = content ? childrenNamed(content, 'w:p') : [];
  if (paragraphs.length === 0) return '';
  const bodyPr = child(wsp, 'wps:bodyPr');
  const a = bodyPr ? attrsOf(bodyPr) : {};
  const inset = (key: string, fallback: number): string => `${n((a[key] !== undefined ? int(a[key]) : fallback) / EMU_PER_PT)}pt`;
  const anchor = { t: 'flex-start', ctr: 'center', b: 'flex-end' }[a['anchor'] ?? 't'] ?? 'flex-start';
  if (a['vert'] && a['vert'] !== 'horz') ctx.warn(`vertical text ("${a['vert']}") has no preview mapping; written horizontally`);

  // The text area in the shape's own box (units, as `frame.w`/`frame.h`), then on the canvas in pixels.
  const [l, t, r, b] = box ?? [0, 0, f.w, f.h];
  const k = PX_PER_UNIT;
  const x = (f.emu.x / EMU_PER_UNIT + l) * k;
  const y = (f.emu.y / EMU_PER_UNIT + t) * k;
  const width = Math.max(r - l, 1) * k;
  const height = Math.max(b - t, 1) * k;
  const cx = ((f.emu.x + f.emu.w / 2) / EMU_PER_UNIT) * k;
  const cy = ((f.emu.y + f.emu.h / 2) / EMU_PER_UNIT) * k;
  const style = [
    'box-sizing:border-box',
    'width:100%',
    'height:100%',
    'display:flex',
    'flex-direction:column',
    `justify-content:${anchor}`,
    `padding:${inset('tIns', 45720)} ${inset('rIns', 91440)} ${inset('bIns', 45720)} ${inset('lIns', 91440)}`,
    // Word lets text spill out of its box rather than cut it.
    'overflow:visible',
  ];
  if (a['wrap'] === 'none') style.push('white-space:nowrap', 'align-items:center');
  const html = paragraphs.map((p) => paragraphHtml(p, ctx.warn, { inBox: true })).join('');
  const turn = f.rot !== 0 ? ` transform="rotate(${n(f.rot)} ${n(cx)} ${n(cy)})"` : '';
  return (
    `<foreignObject x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}"${turn} overflow="visible">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" class="md2n-text" style='${style.join(';')}'>${html}</div></foreignObject>`
  );
}

// --- connectors --------------------------------------------------------------------------------

function connectorSvg(wsp: XNode, f: Frame, prst: string | undefined, prstGeom: XNode | undefined, custGeom: XNode | undefined, spPr: XNode | undefined, ctx: Context): string {
  const p = paint(spPr, ctx, true);
  if (descendants(wsp, 'w:txbxContent').length > 0) ctx.warn('text on a connector has no preview mapping and was dropped');
  if (custGeom) {
    const svg = customPath(custGeom, f, ctx.warn).toSvg();
    return geometry(f, `<path d="${svg.fill}${svg.outline}" fill="none" ${p.stroke}/>`);
  }
  let corners: Point[] | undefined;
  if (prst === 'line' || prst === 'straightConnector1') corners = [{ x: 0, y: 0 }, { x: f.emu.w, y: f.emu.h }];
  else {
    const adj = adjustments(prstGeom);
    if (prst === 'bentConnector3') {
      const x = ((adj['adj1'] ?? 50000) / 100000) * f.emu.w;
      corners = [{ x: 0, y: 0 }, { x, y: 0 }, { x, y: f.emu.h }, { x: f.emu.w, y: f.emu.h }];
    } else corners = connectorPoints(prst, adj, f.emu.w, f.emu.h);
    if (!corners) ctx.warn(`connector "${prst}" has no preview mapping; drawn straight`);
  }
  // `placed` turns and mirrors the corners onto the canvas, in units: no transform left to apply.
  const [first, ...rest] = placed(corners ?? [{ x: 0, y: 0 }, { x: f.emu.w, y: f.emu.h }], f);
  const d = `M${n((first as Point).x)} ${n((first as Point).y)}${rest.map((q) => `L${n(q.x)} ${n(q.y)}`).join('')}`;
  return `<g transform="${SCALE}"><path d="${d}" fill="none" stroke-linejoin="round" ${p.stroke}/></g>`;
}
