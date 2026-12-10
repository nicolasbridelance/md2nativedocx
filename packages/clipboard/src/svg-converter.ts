/**
 * The live preview's twin of `vml-converter.ts`: a diagram from `@md2nativedocx/core` as inline SVG, read with
 * the same helpers (`fragment-reading.ts`) and drawn with the same preset outlines (`preset-shapes.ts`), so the
 * preview shows the shapes the `.docx` holds and Copy for Word pastes, not another renderer's idea of them.
 *
 * Two inputs: the `<w:p>` drawing fragment of a diagram drawn as shapes (`wps:wsp` in a `wpc:wpc` canvas,
 * {@link fragmentToSvg}), and the pre-rendered drawing of a SmartArt (`dsp:drawing`, the part Word shows until
 * the graphic is edited, {@link smartArtToSvg}), whose theme colours are those of the bundled `reference.docx`.
 *
 * Geometry stays in the fragment's units (hundredths of a point) inside a scaled group; text boxes are
 * `foreignObject` HTML in CSS pixels, so their font sizes in points render at their true size. The text carries
 * inline `style` attributes, which the host page must allow (the site shows the preview in a frame of its own,
 * without scripts).
 *
 * Everything written comes from the fragment through checked values: colours are six hex digits, numbers are
 * numbers, text goes through `safeText`. Unknown constructs are dropped or simplified with a warning, never
 * passed through, as on the VML side.
 */

import { REFERENCE_THEME, type Theme, resolveColour } from './drawingml-colour.js';
import { ClipboardConversionError } from './errors.js';
import { safeText } from './html-escape.js';
import { type Point } from './path-builder.js';
import { type Adjustments, presetDrawing } from './preset-shapes.js';
import { paragraphHtml } from './text-html.js';
import { type Frame, type Warn, EMU_PER_UNIT, adjustments, connectorPoints, customPath, frameOf, int, placed } from './fragment-reading.js';
import { type XNode, attrsOf, child, childrenNamed, descendants, kids, parseFragment, rawText, tagOf } from './xml-tree.js';

/** CSS pixels per unit (hundredth of a point): 1 pt = 4/3 px. */
const PX_PER_UNIT = 4 / 300;
/** The same factor as an SVG `scale()`. */
const SCALE = `scale(${PX_PER_UNIT.toFixed(8)})`;
/** EMU per point, for text insets. */
const EMU_PER_PT = 12700;
/** An id prefix: becomes part of SVG ids (markers, gradients), so letters, digits, `_` and `-` only. */
const ID_PREFIX = /^[A-Za-z][\w-]{0,31}$/;
const FONT_NAME = /^[\w .-]{1,64}$/;

/** Result of converting one diagram. */
export interface SvgDiagram {
  /** HTML for the body: the paragraphs around the drawing and the drawing's `<svg>`, in document order. */
  html: string;
  /** Deduplicated conversion warnings. */
  warnings: string[];
}

/** Options of {@link fragmentToSvg} and {@link smartArtToSvg}. */
export interface SvgOptions {
  /** Makes the drawing's ids (markers, gradients, shadows) unique when several diagrams share one page. */
  idPrefix?: string;
  /** The document theme scheme colours resolve against (default: the bundled `reference.docx`'s). */
  theme?: Theme;
}

interface Context {
  prefix: string;
  warn: Warn;
  theme: Theme;
  /** Definitions (arrowhead markers, gradients, shadows) used by the drawing being written, by id. */
  defs: Map<string, string>;
}

/**
 * A core-generated fragment of a diagram drawn as shapes, as HTML with inline SVG.
 *
 * @param fragmentXml - The fragment from `renderDiagram()`, rendered with `smartArt: false` and
 *   `nativeCharts: false` so that every diagram is shapes.
 */
export function fragmentToSvg(fragmentXml: string, options: SvgOptions = {}): SvgDiagram {
  return convert(fragmentXml, options, (paragraph, ctx) => {
    const canvas = descendants(paragraph, 'wpc:wpc')[0];
    if (!canvas) return undefined;
    for (const k of kids(canvas)) {
      const tag = tagOf(k);
      if (!['wps:wsp', 'wpc:bg', 'wpc:whole', '#text'].includes(tag)) ctx.warn(`canvas element <${tag}> has no preview mapping and was dropped`);
    }
    return childrenNamed(canvas, 'wps:wsp').map((wsp) => wpsSvg(wsp, ctx));
  });
}

/**
 * A SmartArt, as Word shows it before it is edited: the fragment's paragraphs (a title, if any) and, in place of
 * its graphic frame, the shapes of the pre-rendered drawing, at the frame's size.
 *
 * @param fragmentXml - The fragment of a `renderDiagram()` result of kind `smartart`.
 * @param drawingXml - That result's `SmartArtPart.drawingXml`.
 */
export function smartArtToSvg(fragmentXml: string, drawingXml: string, options: SvgOptions = {}): SvgDiagram {
  const tree = descendants({ root: parseFragment(drawingXml.replace(/^<\?xml[^>]*\?>/, '')) }, 'dsp:spTree')[0];
  return convert(fragmentXml, options, (paragraph, ctx) => {
    if (descendants(paragraph, 'w:drawing').length === 0) return undefined;
    if (!tree) {
      ctx.warn('a SmartArt without its drawing has no preview mapping and was dropped');
      return [];
    }
    return childrenNamed(tree, 'dsp:sp').map((sp) => dspSvg(sp, ctx));
  });
}

/** The paragraphs of a fragment, each drawing replaced by an `<svg>` of the shapes `draw` returns for it. */
function convert(fragmentXml: string, options: SvgOptions, draw: (paragraph: XNode, ctx: Context) => string[] | undefined): SvgDiagram {
  const prefix = options.idPrefix ?? 'md2n';
  if (!ID_PREFIX.test(prefix)) throw new ClipboardConversionError(`idPrefix ${JSON.stringify(prefix)} must match ${ID_PREFIX}`);
  const warnings = new Set<string>();
  const warn: Warn = (msg) => void warnings.add(msg);
  const html: string[] = [];
  let drawings = 0;
  for (const root of parseFragment(fragmentXml)) {
    for (const node of tagOf(root) === 'root' ? kids(root) : [root]) {
      const tag = tagOf(node);
      if (tag === '#text') continue;
      if (tag !== 'w:p') {
        warn(`fragment element <${tag}> has no preview mapping and was dropped`);
        continue;
      }
      const ctx: Context = { prefix: drawings === 0 ? prefix : `${prefix}-${drawings + 1}`, warn, theme: options.theme ?? REFERENCE_THEME, defs: new Map() };
      const shapes = draw(node, ctx);
      if (shapes) {
        drawings += 1;
        html.push(`<p class=md2n-drawing>${svgOf(node, shapes, ctx)}</p>`);
      } else if (descendants(node, 'w:drawing').length > 0) warn('a drawing of an unknown kind has no preview mapping and was dropped');
      else html.push(paragraphHtml(node, warn));
    }
  }
  return { html: html.join('\n'), warnings: [...warnings] };
}

/** A number for an SVG attribute: rounded, never `NaN`. */
function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 100) / 100) : '0';
}

/** The `<svg>` of a drawing paragraph, sized by its extent, labelled by its alternative text. */
function svgOf(paragraph: XNode, shapes: string[], ctx: Context): string {
  const extent = attrsOf(descendants(paragraph, 'wp:extent')[0] ?? { x: [] });
  const width = (Math.max(int(extent['cx']), EMU_PER_UNIT) / EMU_PER_UNIT) * PX_PER_UNIT;
  const height = (Math.max(int(extent['cy']), EMU_PER_UNIT) / EMU_PER_UNIT) * PX_PER_UNIT;
  const docPr = descendants(paragraph, 'wp:docPr')[0];
  const label = docPr ? (attrsOf(docPr)['descr'] ?? attrsOf(docPr)['title'] ?? '') : '';
  const defs = ctx.defs.size > 0 ? `<defs>${[...ctx.defs.values()].join('')}</defs>\n` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="md2n-diagram" role="img"${label ? ` aria-label="${safeText(label)}"` : ''} ` +
    `width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}">\n${defs}${shapes.join('\n')}\n</svg>`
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
  /** A shadow filter, or nothing. */
  effect: string;
}

/** `fill="#RRGGBB"` and its opacity, for a resolved colour. */
function fillAttrs(colour: { hex: string; alpha?: number }, name: 'fill' | 'stroke'): string {
  return `${name}="#${colour.hex}"${colour.alpha !== undefined ? ` ${name}-opacity="${n(colour.alpha)}"` : ''}`;
}

function paint(spPr: XNode | undefined, ctx: Context, isLine: boolean): Paint {
  let fill = 'fill="none"';
  if (!isLine && spPr) {
    const solid = child(spPr, 'a:solidFill');
    const gradient = child(spPr, 'a:gradFill');
    const colour = solid ? resolveColour(solid, ctx.theme, ctx.warn) : undefined;
    if (colour) fill = fillAttrs(colour, 'fill');
    else if (gradient) fill = `fill="url(#${gradientDef(gradient, ctx)})"`;
    else if (!child(spPr, 'a:noFill')) {
      for (const k of kids(spPr)) if (/^a:(patt|blip)Fill$/.test(tagOf(k))) ctx.warn(`<${tagOf(k)}> has no preview mapping; the shape is left unfilled`);
    }
  }
  const shadow = spPr ? descendants(spPr, 'a:outerShdw')[0] : undefined;
  const effect = shadow ? ` filter="url(#${shadowDef(shadow, ctx)})"` : '';

  const ln = spPr ? child(spPr, 'a:ln') : undefined;
  if (!ln || child(ln, 'a:noFill')) return { fill, stroke: 'stroke="none"', plainStroke: 'stroke="none"', effect };
  const colour = resolveColour(child(ln, 'a:solidFill'), ctx.theme, ctx.warn) ?? { hex: '000000' };
  const emuWidth = int(attrsOf(ln)['w']);
  const width = (emuWidth > 0 ? emuWidth : 9525) / EMU_PER_UNIT;
  const attrs = [fillAttrs(colour, 'stroke'), `stroke-width="${n(width)}"`];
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
    if (!ARROW[type]) ctx.warn(`arrowhead "${type}" has no preview mapping; drawn as a plain arrow`);
    attrs.push(`${name}="url(#${markerDef(ctx, ARROW[type] ? type : 'triangle', a['w'] ?? 'med', a['len'] ?? 'med', colour.hex, width)})"`);
  }
  return { fill, stroke: attrs.join(' '), plainStroke, effect };
}

/** An id made of the prefix and checked values only, with what is not a letter or digit as `_`. */
function defId(ctx: Context, ...parts: (string | number)[]): string {
  return [ctx.prefix, ...parts.map((p) => String(p).replace(/[^\w-]/g, '_'))].join('-');
}

/** The id of an arrowhead marker, defined once per drawing. */
function markerDef(ctx: Context, type: string, w: string, len: string, hex: string, lineWidth: number): string {
  // In line widths (the marker's units), from the width Word sizes it from.
  const grow = Math.max(lineWidth, ARROW_MIN_WIDTH) / lineWidth;
  const width = n((ARROW_SIZE[w] ?? 3) * grow);
  const length = n((ARROW_SIZE[len] ?? 3) * grow);
  const id = defId(ctx, type, width, length, hex);
  const shape = ARROW[type] as { path: string; filled: boolean; refX: number };
  if (!ctx.defs.has(id)) {
    const look = shape.filled ? `fill="#${hex}"` : `fill="none" stroke="#${hex}" stroke-width="1.5"`;
    ctx.defs.set(
      id,
      `<marker id="${id}" viewBox="0 0 10 10" refX="${shape.refX}" refY="5" markerUnits="strokeWidth" ` +
        `markerWidth="${length}" markerHeight="${width}" orient="auto-start-reverse" preserveAspectRatio="none"><path d="${shape.path}" ${look}/></marker>`,
    );
  }
  return id;
}

/** A linear gradient (`a:gradFill` with `a:lin`), its stops resolved; drawn along the shape's own box. */
function gradientDef(gradFill: XNode, ctx: Context): string {
  const stops: string[] = [];
  const gsLst = child(gradFill, 'a:gsLst');
  for (const gs of gsLst ? childrenNamed(gsLst, 'a:gs') : []) {
    const colour = resolveColour(gs, ctx.theme, ctx.warn) ?? { hex: '000000' };
    const offset = Math.min(Math.max(int(attrsOf(gs)['pos']) / 100000, 0), 1);
    stops.push(`<stop offset="${n(offset)}" stop-color="#${colour.hex}"${colour.alpha !== undefined ? ` stop-opacity="${n(colour.alpha)}"` : ''}/>`);
  }
  const lin = child(gradFill, 'a:lin');
  if (!lin) ctx.warn('a gradient that is not linear has no preview mapping; drawn linear');
  // DrawingML angles run clockwise from the x axis, in 1/60 000 of a degree.
  const angle = ((lin ? int(attrsOf(lin)['ang']) : 0) / 60000) * (Math.PI / 180);
  const [dx, dy] = [Math.cos(angle) / 2, Math.sin(angle) / 2];
  const id = defId(ctx, 'grad', ctx.defs.size);
  ctx.defs.set(
    id,
    `<linearGradient id="${id}" x1="${n(0.5 - dx)}" y1="${n(0.5 - dy)}" x2="${n(0.5 + dx)}" y2="${n(0.5 + dy)}">${stops.join('')}</linearGradient>`,
  );
  return id;
}

/** A drop shadow (`a:outerShdw`): offset `dist` towards `dir`, blurred by `blurRad`, in the drawing's units. */
function shadowDef(shadow: XNode, ctx: Context): string {
  const a = attrsOf(shadow);
  const colour = resolveColour(shadow, ctx.theme, ctx.warn) ?? { hex: '000000', alpha: 0.35 };
  const dist = int(a['dist']) / EMU_PER_UNIT;
  const dir = (int(a['dir']) / 60000) * (Math.PI / 180);
  const blur = int(a['blurRad']) / EMU_PER_UNIT / 2;
  const id = defId(ctx, 'shadow', n(dist), n(blur), int(a['dir']), colour.hex, n(colour.alpha ?? 1));
  if (!ctx.defs.has(id)) {
    ctx.defs.set(
      id,
      `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="${n(dist * Math.cos(dir))}" dy="${n(dist * Math.sin(dir))}" ` +
        `stdDeviation="${n(blur)}" flood-color="#${colour.hex}" flood-opacity="${n(colour.alpha ?? 1)}"/></filter>`,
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
function geometry(f: Frame, inner: string, effect = ''): string {
  return `<g transform="${SCALE} ${boxTransform(f)}"${effect}>${inner}</g>`;
}

/** Filled and outline-only path data drawn with the shape's paint. */
function paths(svg: { fill: string; outline: string }, p: Paint): string {
  return (svg.fill ? `<path d="${svg.fill}" ${p.fill} ${p.stroke}/>` : '') + (svg.outline ? `<path d="${svg.outline}" fill="none" ${p.plainStroke}/>` : '');
}

/** Whether a shape's geometry is a line (drawn through its corners, with arrowheads) rather than an area. */
function isConnector(prst: string | undefined): boolean {
  return prst === 'line' || prst === 'straightConnector1' || Boolean(prst?.startsWith('bentConnector') || prst?.startsWith('curvedConnector'));
}

/**
 * A shape's outline: its geometry in its own box, painted, and where its text goes in that box when not the
 * whole box. `undefined` drawing for a shape with none (`textNoShape`).
 */
function body(spPr: XNode | undefined, frame: Frame, ctx: Context): { drawing: string; box?: [number, number, number, number] } {
  const prstGeom = spPr ? child(spPr, 'a:prstGeom') : undefined;
  const custGeom = spPr ? child(spPr, 'a:custGeom') : undefined;
  const prst = prstGeom ? (attrsOf(prstGeom)['prst'] ?? 'rect') : undefined;
  const p = paint(spPr, ctx, false);
  const w = frame.emu.w / EMU_PER_UNIT;
  const h = frame.emu.h / EMU_PER_UNIT;
  const rect = (more = ''): string => `<rect width="${n(w)}" height="${n(h)}"${more} ${p.fill} ${p.stroke}/>`;
  if (custGeom) return { drawing: geometry(frame, paths(customPath(custGeom, frame, ctx.warn).toSvg(), p), p.effect) };
  switch (prst) {
    case undefined:
    case 'rect':
    case 'flowChartProcess':
      return { drawing: geometry(frame, rect(), p.effect) };
    case 'roundRect': {
      const adj = Math.min(Math.max(adjustments(prstGeom)['adj'] ?? 16667, 0), 50000);
      return { drawing: geometry(frame, rect(` rx="${n((Math.min(w, h) * adj) / 100000)}"`), p.effect) };
    }
    case 'ellipse':
    case 'flowChartConnector':
      return { drawing: geometry(frame, `<ellipse cx="${n(w / 2)}" cy="${n(h / 2)}" rx="${n(w / 2)}" ry="${n(h / 2)}" ${p.fill} ${p.stroke}/>`, p.effect) };
    case 'diamond':
    case 'flowChartDecision':
      return {
        drawing: geometry(frame, `<path d="M${n(w / 2)} 0L${n(w)} ${n(h / 2)}L${n(w / 2)} ${n(h)}L0 ${n(h / 2)}Z" ${p.fill} ${p.stroke}/>`, p.effect),
        box: [w / 4, h / 4, (w * 3) / 4, (h * 3) / 4],
      };
    case 'textNoShape':
      return { drawing: '' };
    default: {
      const preset = presetDrawing(prst, frame.w, frame.h, adjustments(prstGeom) as Adjustments);
      if (!preset) {
        ctx.warn(`shape "${prst}" has no preview drawing; shown as a rectangle`);
        return { drawing: geometry(frame, rect(), p.effect) };
      }
      return { drawing: geometry(frame, paths(preset.svg, p), p.effect), ...(preset.textbox ? { box: preset.textbox } : {}) };
    }
  }
}

/** One `wps:wsp` of a canvas. */
function wpsSvg(wsp: XNode, ctx: Context): string {
  const spPr = child(wsp, 'wps:spPr');
  const frame = frameOf(spPr);
  const prstGeom = spPr ? child(spPr, 'a:prstGeom') : undefined;
  const prst = prstGeom ? (attrsOf(prstGeom)['prst'] ?? 'rect') : undefined;
  if (child(wsp, 'wps:cNvCnPr') || isConnector(prst)) {
    if (descendants(wsp, 'w:txbxContent').length > 0) ctx.warn('text on a connector has no preview mapping and was dropped');
    return connectorSvg(frame, prst, prstGeom, spPr ? child(spPr, 'a:custGeom') : undefined, spPr, ctx);
  }
  const { drawing, box } = body(spPr, frame, ctx);
  const content = descendants(wsp, 'w:txbxContent')[0];
  const paragraphs = content ? childrenNamed(content, 'w:p') : [];
  const html = paragraphs.map((p) => paragraphHtml(p, ctx.warn, { inBox: true })).join('');
  const area = box ? { x: frame.emu.x / EMU_PER_UNIT + box[0], y: frame.emu.y / EMU_PER_UNIT + box[1], w: box[2] - box[0], h: box[3] - box[1] } : undefined;
  return `<g>${drawing}${html ? textSvg(html, child(wsp, 'wps:bodyPr'), frame, area, [], ctx) : ''}</g>`;
}

/** One `dsp:sp` of a SmartArt's drawing: its outline, and its text in its text rectangle (`dsp:txXfrm`). */
function dspSvg(sp: XNode, ctx: Context): string {
  const spPr = child(sp, 'dsp:spPr');
  const frame = frameOf(spPr);
  const prstGeom = spPr ? child(spPr, 'a:prstGeom') : undefined;
  const prst = prstGeom ? (attrsOf(prstGeom)['prst'] ?? 'rect') : undefined;
  if (isConnector(prst)) return connectorSvg(frame, prst, prstGeom, undefined, spPr, ctx);
  const { drawing } = body(spPr, frame, ctx);
  const txBody = child(sp, 'dsp:txBody');
  const paragraphs = txBody ? childrenNamed(txBody, 'a:p') : [];
  // The text's colour: the style's font colour (`fontRef`), unless a run sets its own.
  const fontRef = descendants(child(sp, 'dsp:style') ?? { x: [] }, 'a:fontRef')[0];
  const textColour = resolveColour(fontRef, ctx.theme, ctx.warn)?.hex ?? '000000';
  const html = paragraphs.map((p) => drawingParagraphHtml(p, textColour, ctx)).join('');
  const txXfrm = child(sp, 'dsp:txXfrm');
  // `dsp:txXfrm` holds an offset and an extent, as an `a:xfrm` does.
  const textFrame = txXfrm ? frameOf({ 'dsp:spPr': [{ 'a:xfrm': kids(txXfrm) }] }) : undefined;
  const area = textFrame ? { x: textFrame.emu.x / EMU_PER_UNIT, y: textFrame.emu.y / EMU_PER_UNIT, w: textFrame.emu.w / EMU_PER_UNIT, h: textFrame.emu.h / EMU_PER_UNIT } : undefined;
  // The theme's font, then close ones where this machine does not have it (Aptos comes with recent Office only).
  const font = FONT_NAME.test(ctx.theme.minorFont) ? [`font-family:"${ctx.theme.minorFont}",Calibri,Arial,sans-serif`] : [];
  const bodyPr = txBody ? child(txBody, 'a:bodyPr') : undefined;
  const hasText = paragraphs.some((p) => descendants(p, 'a:t').some((t) => rawText(t) !== ''));
  return `<g>${drawing}${hasText ? textSvg(html, bodyPr, frame, area, font, ctx) : ''}</g>`;
}

const ALIGN: Record<string, string> = { l: 'left', ctr: 'center', r: 'right', just: 'justify' };

/** One DrawingML paragraph (`a:p`, as the core writes a SmartArt's text) as HTML. */
function drawingParagraphHtml(p: XNode, textColour: string, ctx: Context): string {
  const pPr = child(p, 'a:pPr');
  const css: string[] = ['margin:0'];
  const align = pPr ? ALIGN[attrsOf(pPr)['algn'] ?? ''] : undefined;
  if (align) css.push(`text-align:${align}`);
  const lnSpc = pPr ? descendants(child(pPr, 'a:lnSpc') ?? { x: [] }, 'a:spcPct')[0] : undefined;
  if (lnSpc) css.push(`line-height:${n(int(attrsOf(lnSpc)['val']) / 100000)}`);
  const runs: string[] = [];
  for (const k of kids(p)) {
    const tag = tagOf(k);
    if (tag === 'a:br') runs.push('<br>');
    else if (tag === 'a:r') {
      const rPr = child(k, 'a:rPr');
      const a = rPr ? attrsOf(rPr) : {};
      const style = [`color:#${resolveColour(rPr ? child(rPr, 'a:solidFill') : undefined, ctx.theme, ctx.warn)?.hex ?? textColour}`];
      const sz = int(a['sz']);
      if (sz > 0 && sz < 400000) style.push(`font-size:${n(sz / 100)}pt`);
      if (a['b'] === '1') style.push('font-weight:bold');
      if (a['i'] === '1') style.push('font-style:italic');
      const t = child(k, 'a:t');
      runs.push(`<span style='${style.join(';')}'>${safeText(t ? rawText(t) : '')}</span>`);
    } else if (!['a:pPr', 'a:endParaRPr', '#text'].includes(tag)) ctx.warn(`paragraph content <${tag}> has no preview mapping and was dropped`);
  }
  return `<p style='${css.join(';')}'>${runs.join('') || '&nbsp;'}</p>`;
}

/**
 * A shape's text as a `foreignObject` over its text area (units; the whole shape by default), in CSS pixels,
 * turned with the shape (Word turns text with its shape, and does not mirror it). `html` is already safe.
 */
function textSvg(
  html: string,
  bodyPr: XNode | undefined,
  f: Frame,
  area: { x: number; y: number; w: number; h: number } | undefined,
  extraStyle: string[],
  ctx: Context,
): string {
  const a = bodyPr ? attrsOf(bodyPr) : {};
  const inset = (key: string, fallback: number): string => `${n((a[key] !== undefined ? int(a[key]) : fallback) / EMU_PER_PT)}pt`;
  const anchor = { t: 'flex-start', ctr: 'center', b: 'flex-end' }[a['anchor'] ?? 't'] ?? 'flex-start';
  if (a['vert'] && a['vert'] !== 'horz') ctx.warn(`vertical text ("${a['vert']}") has no preview mapping; written horizontally`);
  const box = area ?? { x: f.emu.x / EMU_PER_UNIT, y: f.emu.y / EMU_PER_UNIT, w: f.emu.w / EMU_PER_UNIT, h: f.emu.h / EMU_PER_UNIT };
  const k = PX_PER_UNIT;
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
    ...extraStyle,
  ];
  if (a['wrap'] === 'none') style.push('white-space:nowrap', 'align-items:center');
  const turn = f.rot !== 0 ? ` transform="rotate(${n(f.rot)} ${n(cx)} ${n(cy)})"` : '';
  return (
    `<foreignObject x="${n(box.x * k)}" y="${n(box.y * k)}" width="${n(Math.max(box.w, 1) * k)}" height="${n(Math.max(box.h, 1) * k)}"${turn} overflow="visible">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" class="md2n-text" style='${style.join(';')}'>${html}</div></foreignObject>`
  );
}

// --- connectors --------------------------------------------------------------------------------

function connectorSvg(f: Frame, prst: string | undefined, prstGeom: XNode | undefined, custGeom: XNode | undefined, spPr: XNode | undefined, ctx: Context): string {
  const p = paint(spPr, ctx, true);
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
