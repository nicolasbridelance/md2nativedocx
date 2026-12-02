/**
 * Rewrites the `<w:p>` drawing fragment that `@md2nativedocx/core` emits for a diagram (flat `wps:wsp`
 * shapes at absolute EMU coordinates inside a `wpc:wpc` canvas) into VML inside HTML, the form Word reads
 * when it pastes HTML: a drawing canvas (`v:group editas="canvas"`), one VML shape per shape, and one
 * connection rule (`o:r`) per connector attached to its boxes.
 *
 * What Word rebuilds from it, measured by pasting into Word 365 (Windows) on 2026-12-02
 * (docs/history/spike-copy-as-word-2026-12.md):
 * - a canvas, shapes with their text, colours, outlines, arrowheads and dashes;
 * - rectangles, rounded rectangles, ellipses, diamonds and lines as those presets, straight and
 *   single-elbow connectors as connectors attached to their boxes;
 * - every other shape as a free-form shape of the same outline (see `preset-shapes.ts`), and a connector
 *   with more bends as a free-form line, not attached.
 *
 * One rewrite serves every diagram type: the vocabulary below is all the translators emit. Unknown
 * constructs are dropped or simplified with a warning, never passed through.
 */

import { ClipboardConversionError } from './errors.js';
import { safeText } from './html-escape.js';
import { PathBuilder, type Point } from './path-builder.js';
import { type Adjustments, presetDrawing } from './preset-shapes.js';
import { paragraphHtml } from './text-html.js';
import { type XNode, attrsOf, child, childrenNamed, descendants, kids, parseFragment, rawText, tagOf } from './xml-tree.js';

/** VML coordinates in this module: hundredths of a point (1 pt = 12 700 EMU). */
const EMU_PER_UNIT = 127;
const EMU_PER_PT = 12700;
/** VML shapes' own coordinate space for elbow connectors (the VML convention). */
const VML_SPACE = 21600;

/** An id prefix: becomes part of VML ids, so letters, digits, `_` and `-` only. */
const ID_PREFIX = /^[A-Za-z][\w-]{0,31}$/;
const HEX6 = /^[0-9A-Fa-f]{6}$/;

/** Result of converting one diagram fragment. */
export interface VmlDiagram {
  /** HTML for the body: the paragraphs around the drawing and the drawing's VML, in document order. */
  html: string;
  /** Connection rules (`<o:r>`), to go in the document head's `o:shapelayout` (`clipboardHtml()`). */
  rules: string[];
  /** Deduplicated conversion warnings. */
  warnings: string[];
}

interface Context {
  prefix: string;
  warn: (msg: string) => void;
  rules: string[];
  /** Shape ids of the source (`wps:cNvPr id`) whose VML shape exists, for connection rules. */
  ids: Set<string>;
}

/**
 * Convert one core-generated diagram fragment.
 *
 * @param fragmentXml - The fragment from `renderDiagram()`, rendered with `smartArt: false` and
 *   `nativeCharts: false` so that every diagram is shapes.
 * @param options - `idPrefix` makes the VML ids unique when several diagrams go into one document.
 */
export function fragmentToVml(fragmentXml: string, options: { idPrefix?: string } = {}): VmlDiagram {
  const prefix = options.idPrefix ?? 'md2n';
  if (!ID_PREFIX.test(prefix)) throw new ClipboardConversionError(`idPrefix ${JSON.stringify(prefix)} must match ${ID_PREFIX}`);
  const warnings = new Set<string>();
  const ctx: Context = { prefix, warn: (msg) => void warnings.add(msg), rules: [], ids: new Set() };

  const html: string[] = [];
  for (const root of parseFragment(fragmentXml)) {
    for (const node of tagOf(root) === 'root' ? kids(root) : [root]) {
      const tag = tagOf(node);
      if (tag === '#text') continue;
      if (tag !== 'w:p') {
        ctx.warn(`fragment element <${tag}> has no clipboard mapping and was dropped`);
        continue;
      }
      const canvas = descendants(node, 'wpc:wpc')[0];
      if (canvas) html.push(`<p class=MsoNormal style='margin:0;line-height:normal'>${canvasVml(node, canvas, ctx)}</p>`);
      else if (descendants(node, 'w:drawing').length > 0) ctx.warn('a drawing without a canvas has no clipboard mapping and was dropped');
      else html.push(paragraphHtml(node, ctx.warn));
    }
  }
  return { html: html.join('\n'), rules: ctx.rules, warnings: [...warnings] };
}

function int(value: string | undefined): number {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) ? n : 0;
}

/** EMU to this module's units. */
function u(emu: number): number {
  return Math.round(emu / EMU_PER_UNIT);
}

function pt(emu: number): string {
  return `${Math.round((emu / EMU_PER_PT) * 100) / 100}pt`;
}

function canvasVml(paragraph: XNode, canvas: XNode, ctx: Context): string {
  const extent = attrsOf(descendants(paragraph, 'wp:extent')[0] ?? { x: [] });
  const cx = Math.max(int(extent['cx']), EMU_PER_UNIT);
  const cy = Math.max(int(extent['cy']), EMU_PER_UNIT);
  const id = `${ctx.prefix}`;

  const shapes = childrenNamed(canvas, 'wps:wsp');
  for (const k of kids(canvas)) {
    const tag = tagOf(k);
    if (!['wps:wsp', 'wpc:bg', 'wpc:whole', '#text'].includes(tag)) ctx.warn(`canvas element <${tag}> has no clipboard mapping and was dropped`);
  }
  // Ids first: a connector may name a shape drawn after it.
  for (const wsp of shapes) {
    const cNvPr = child(wsp, 'wps:cNvPr');
    if (cNvPr) ctx.ids.add(attrsOf(cNvPr)['id'] ?? '');
  }

  const body = shapes.map((wsp) => shapeVml(wsp, ctx)).join('\n');
  const needsDiamond = body.includes(`type="#_x0000_t4"`);
  return (
    `<!--[if gte vml 1]><v:group id="${id}" editas="canvas" style='width:${pt(cx)};height:${pt(cy)};` +
    `mso-position-horizontal-relative:char;mso-position-vertical-relative:line' coordsize="${u(cx)},${u(cy)}">\n` +
    // The canvas's own background, first: Word recognises a canvas by it. Shape types keep Word's own id
    // form (`_x0000_t` and the type number): with any other id Word pastes the definition as a hidden shape.
    `<v:shapetype id="_x0000_t75" coordsize="21600,21600" o:spt="75" o:preferrelative="t" path="m@4@5l@4@11@9@11@9@5xe" filled="f" stroked="f">` +
    `<v:stroke joinstyle="miter"/><v:formulas><v:f eqn="if lineDrawn pixelLineWidth 0"/><v:f eqn="sum @0 1 0"/><v:f eqn="sum 0 0 @1"/>` +
    `<v:f eqn="prod @2 1 2"/><v:f eqn="prod @3 21600 pixelWidth"/><v:f eqn="prod @3 21600 pixelHeight"/><v:f eqn="sum @0 0 1"/>` +
    `<v:f eqn="prod @6 1 2"/><v:f eqn="prod @7 21600 pixelWidth"/><v:f eqn="sum @8 21600 0"/><v:f eqn="prod @7 21600 pixelHeight"/>` +
    `<v:f eqn="sum @10 21600 0"/></v:formulas><v:path o:extrusionok="f" gradientshapeok="t" o:connecttype="rect"/>` +
    `<o:lock v:ext="edit" aspectratio="t"/></v:shapetype>` +
    `<v:shape id="${id}_bg" type="#_x0000_t75" style='position:absolute;width:${u(cx)};height:${u(cy)};visibility:visible' filled="t">` +
    `<v:fill o:detectmouseclick="t"/><v:path o:connecttype="none"/></v:shape>\n` +
    (needsDiamond
      ? `<v:shapetype id="_x0000_t4" coordsize="21600,21600" o:spt="4" path="m10800,0l0,10800l10800,21600l21600,10800xe">` +
        `<v:stroke joinstyle="miter"/><v:path gradientshapeok="t" o:connecttype="rect" textboxrect="5400,5400,16200,16200"/></v:shapetype>\n`
      : '') +
    `${body}\n<w:wrap type="none"/><w:anchorlock/></v:group><![endif]-->`
  );
}

// --- shapes ------------------------------------------------------------------------------------

interface Frame {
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

function frameOf(spPr: XNode | undefined): Frame {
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

function positionStyle(f: Frame, extra: string[] = []): string {
  const css = [`position:absolute`, `left:${f.x}`, `top:${f.y}`, `width:${Math.max(f.w, 1)}`, `height:${Math.max(f.h, 1)}`];
  if (f.rot !== 0) css.push(`rotation:${Math.round(f.rot * 100) / 100}`);
  const flips = [f.flipH ? 'x' : '', f.flipV ? 'y' : ''].filter(Boolean).join(' ');
  if (flips) css.push(`flip:${flips}`);
  css.push('visibility:visible', ...extra);
  return css.join(';');
}

function adjustments(geom: XNode | undefined): Record<string, number> {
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
function colourOf(parent: XNode | undefined, ctx: Context): { hex: string; alpha?: number } | undefined {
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
      ctx.warn(`colour <${tag} val="${val}"> has no clipboard mapping; drawn black`);
      hex = '000000';
    }
    const alphaNode = child(node, 'a:alpha');
    const alpha = alphaNode ? int(attrsOf(alphaNode)['val']) / 100000 : undefined;
    return alpha !== undefined && alpha < 1 ? { hex, alpha } : { hex };
  }
  return undefined;
}

const DASH: Record<string, string> = {
  solid: '',
  dash: 'dash',
  sysDash: 'shortdash',
  dot: 'dot',
  sysDot: 'shortdot',
  dashDot: 'dashdot',
  lgDash: 'longdash',
  lgDashDot: 'longdashdot',
  sysDashDot: 'shortdashdot',
  lgDashDotDot: 'longdashdotdot',
  sysDashDotDot: 'shortdashdotdot',
};
const ARROW: Record<string, string> = { triangle: 'block', arrow: 'open', stealth: 'classic', oval: 'oval', diamond: 'diamond', none: '' };
const ARROW_WIDTH: Record<string, string> = { sm: 'narrow', med: 'medium', lg: 'wide' };
const ARROW_LENGTH: Record<string, string> = { sm: 'short', med: 'medium', lg: 'long' };

/** Fill and outline attributes, and the `v:fill`/`v:stroke` children they need. */
function paint(spPr: XNode | undefined, ctx: Context, isLine: boolean): { attrs: string; children: string } {
  const attrs: string[] = [];
  const children: string[] = [];
  if (!isLine) {
    const solid = spPr ? child(spPr, 'a:solidFill') : undefined;
    const colour = colourOf(solid, ctx);
    if (colour) {
      attrs.push(`fillcolor="#${colour.hex.toLowerCase()}"`);
      if (colour.alpha !== undefined) children.push(`<v:fill opacity="${Math.round(colour.alpha * 100) / 100}"/>`);
    } else {
      if (spPr && !child(spPr, 'a:noFill')) {
        for (const k of kids(spPr)) if (/^a:(grad|patt|blip)Fill$/.test(tagOf(k))) ctx.warn(`<${tagOf(k)}> has no clipboard mapping; the shape is left unfilled`);
      }
      attrs.push('filled="f"');
    }
  }

  const ln = spPr ? child(spPr, 'a:ln') : undefined;
  if (!ln || child(ln, 'a:noFill')) {
    attrs.push('stroked="f"');
    return { attrs: attrs.join(' '), children: children.join('') };
  }
  const lineColour = colourOf(child(ln, 'a:solidFill'), ctx) ?? { hex: '000000' };
  attrs.push(`strokecolor="#${lineColour.hex.toLowerCase()}"`);
  const w = int(attrsOf(ln)['w']);
  attrs.push(`strokeweight="${w > 0 ? pt(w) : '0.75pt'}"`);

  const stroke: string[] = [];
  const dash = child(ln, 'a:prstDash');
  if (dash) {
    const val = attrsOf(dash)['val'] ?? 'solid';
    const mapped = DASH[val];
    if (mapped === undefined) ctx.warn(`dash style "${val}" has no clipboard mapping; drawn solid`);
    else if (mapped) stroke.push(`dashstyle="${mapped}"`);
  }
  for (const [end, name] of [
    ['a:headEnd', 'start'],
    ['a:tailEnd', 'end'],
  ] as const) {
    const node = child(ln, end);
    if (!node) continue;
    const a = attrsOf(node);
    const kind = ARROW[a['type'] ?? 'none'];
    if (kind === undefined) {
      ctx.warn(`arrowhead "${a['type']}" has no clipboard mapping; drawn as a plain arrow`);
      stroke.push(`${name}arrow="block"`);
    } else if (kind) {
      stroke.push(`${name}arrow="${kind}"`);
      if (a['w'] && ARROW_WIDTH[a['w']]) stroke.push(`${name}arrowwidth="${ARROW_WIDTH[a['w']]}"`);
      if (a['len'] && ARROW_LENGTH[a['len']]) stroke.push(`${name}arrowlength="${ARROW_LENGTH[a['len']]}"`);
    }
  }
  if (lineColour.alpha !== undefined) stroke.push(`opacity="${Math.round(lineColour.alpha * 100) / 100}"`);
  if (stroke.length > 0) children.push(`<v:stroke ${stroke.join(' ')}/>`);
  return { attrs: attrs.join(' '), children: children.join('') };
}

/** The shape's text box, if it has text. */
function textbox(wsp: XNode, ctx: Context): { style: string[]; html: string } {
  const content = descendants(wsp, 'w:txbxContent')[0];
  const paragraphs = content ? childrenNamed(content, 'w:p') : [];
  if (paragraphs.length === 0) return { style: [], html: '' };
  const bodyPr = child(wsp, 'wps:bodyPr');
  const a = bodyPr ? attrsOf(bodyPr) : {};
  const inset = (key: string, fallback: number): string => pt(a[key] !== undefined ? int(a[key]) : fallback);
  const anchor = { t: 'top', ctr: 'middle', b: 'bottom' }[a['anchor'] ?? 't'] ?? 'top';
  const style = [`v-text-anchor:${anchor}`];
  if (a['wrap'] === 'none') style.push('mso-wrap-style:none');
  if (a['vert'] && a['vert'] !== 'horz') ctx.warn(`vertical text ("${a['vert']}") has no clipboard mapping; written horizontally`);
  const html = paragraphs.map((p) => paragraphHtml(p, ctx.warn, { inBox: true })).join('');
  return {
    style,
    html: `<v:textbox inset="${inset('lIns', 91440)},${inset('tIns', 45720)},${inset('rIns', 91440)},${inset('bIns', 45720)}"><div>${html}</div></v:textbox>`,
  };
}

function shapeVml(wsp: XNode, ctx: Context): string {
  const cNvPr = child(wsp, 'wps:cNvPr');
  const props = cNvPr ? attrsOf(cNvPr) : {};
  const sourceId = props['id'] ?? '';
  const id = vmlId(ctx, sourceId);
  // The node's name (its label) helps in Word's selection pane: Word reads it from `alt`.
  const alt = props['descr'] ?? props['name'];
  const altAttr = alt ? ` alt="${safeText(alt)}"` : '';
  const spPr = child(wsp, 'wps:spPr');
  const frame = frameOf(spPr);
  const prstGeom = spPr ? child(spPr, 'a:prstGeom') : undefined;
  const custGeom = spPr ? child(spPr, 'a:custGeom') : undefined;
  const prst = prstGeom ? (attrsOf(prstGeom)['prst'] ?? 'rect') : undefined;
  const cnv = child(wsp, 'wps:cNvCnPr');

  if (cnv || prst === 'line' || prst === 'straightConnector1' || prst?.startsWith('bentConnector') || prst?.startsWith('curvedConnector')) {
    return connectorVml(wsp, id, altAttr, frame, prst, prstGeom, custGeom, cnv, spPr, ctx);
  }

  const { attrs: paintAttrs, children: paintChildren } = paint(spPr, ctx, false);
  const text = textbox(wsp, ctx);
  const style = positionStyle(frame, text.style);
  const inner = `${paintChildren}${text.html}`;
  const open = (tag: string, more = ''): string => `<v:${tag} id="${id}"${altAttr} style='${style}'${more} ${paintAttrs}>${inner}</v:${tag}>`;

  if (custGeom) return freeform(id, altAttr, style, paintAttrs, inner, customPath(custGeom, frame, ctx), frame);
  switch (prst) {
    case undefined:
    case 'rect':
    case 'flowChartProcess':
      return open('rect');
    case 'roundRect': {
      const adj = adjustments(prstGeom)['adj'] ?? 16667;
      return open('roundrect', ` arcsize="${Math.round((Math.min(Math.max(adj, 0), 50000) / 100000) * 65536)}f"`);
    }
    case 'ellipse':
    case 'flowChartConnector':
      return open('oval');
    case 'diamond':
    case 'flowChartDecision':
      return `<v:shape id="${id}"${altAttr} type="#_x0000_t4" style='${style}' ${paintAttrs}>${inner}</v:shape>`;
    case 'textNoShape':
      return open('rect');
    default: {
      const drawing = presetDrawing(prst, frame.w, frame.h, adjustments(prstGeom) as Adjustments);
      if (!drawing) {
        ctx.warn(`shape "${prst}" has no clipboard drawing; pasted as a rectangle`);
        return open('rect');
      }
      return freeform(id, altAttr, style, paintAttrs, inner, drawing.path, frame, drawing.textbox);
    }
  }
}

/** A free-form shape: its path in its own `w × h` space, connection points top, left, bottom, right (the core's 0-3). */
function freeform(id: string, altAttr: string, style: string, paintAttrs: string, inner: string, path: string, f: Frame, box?: [number, number, number, number]): string {
  const w = Math.max(f.w, 1);
  const h = Math.max(f.h, 1);
  const textboxRect = box ? ` textboxrect="${box.map((n) => Math.round(n)).join(',')}"` : '';
  return (
    `<v:shape id="${id}"${altAttr} coordsize="${w},${h}" path="${path}" style='${style}' ${paintAttrs}>` +
    `<v:path o:connecttype="custom" o:connectlocs="${Math.round(w / 2)},0;0,${Math.round(h / 2)};${Math.round(w / 2)},${h};${w},${Math.round(h / 2)}"${textboxRect}/>` +
    `${inner}</v:shape>`
  );
}

function vmlId(ctx: Context, sourceId: string): string {
  return `${ctx.prefix}_s${/^\d+$/.test(sourceId) ? sourceId : 'x'}`;
}

// --- connectors --------------------------------------------------------------------------------

function connectorVml(
  wsp: XNode,
  id: string,
  altAttr: string,
  f: Frame,
  prst: string | undefined,
  prstGeom: XNode | undefined,
  custGeom: XNode | undefined,
  cnv: XNode | undefined,
  spPr: XNode | undefined,
  ctx: Context,
): string {
  const { attrs: paintAttrs, children: paintChildren } = paint(spPr, ctx, true);
  // A connector carries no text in the core's output; a label is its own shape.
  if (descendants(wsp, 'w:txbxContent').length > 0) ctx.warn('text on a connector has no clipboard mapping and was dropped');

  if (custGeom) {
    // A routed edge: a free-form line, as Word itself loads it from the .docx (not attached).
    return `<v:shape id="${id}"${altAttr} coordsize="${Math.max(f.w, 1)},${Math.max(f.h, 1)}" path="${customPath(custGeom, f, ctx)}" style='${positionStyle(f)}' filled="f" ${paintAttrs}>${paintChildren}</v:shape>`;
  }
  if (prst === 'line' || prst === 'straightConnector1') {
    // Word's paste reader clamps `to` to at least `from` on each axis (a right-to-left line comes out
    // zero-length, checked 2026-12-02), so the ends stay in box order and the direction goes in `flip`.
    const [a, b] = placed([{ x: 0, y: 0 }, { x: f.emu.w, y: f.emu.h }], f) as [Point, Point];
    attach(cnv, id, ctx);
    const kind = cnv ? ` o:connectortype="straight"` : '';
    const flips = [b.x < a.x ? 'x' : '', b.y < a.y ? 'y' : ''].filter(Boolean).join(' ');
    const style = `position:absolute;${flips ? `flip:${flips};` : ''}visibility:visible`;
    const from = `${Math.min(a.x, b.x)},${Math.min(a.y, b.y)}`;
    const to = `${Math.max(a.x, b.x)},${Math.max(a.y, b.y)}`;
    return `<v:line id="${id}"${altAttr} style='${style}' from="${from}" to="${to}"${kind} ${paintAttrs}>${paintChildren}</v:line>`;
  }

  const adj = adjustments(prstGeom);
  if (prst === 'bentConnector3' && f.rot === 0) {
    attach(cnv, id, ctx);
    const a = Math.round(((adj['adj1'] ?? 50000) / 100000) * VML_SPACE);
    return (
      `<v:shape id="${id}"${altAttr} o:spt="34" adj="${a}" path="m,l@0,0@0,21600,21600,21600e" coordsize="21600,21600" ` +
      `style='${positionStyle(f)}' o:connectortype="elbow" filled="f" ${paintAttrs}>` +
      `<v:formulas><v:f eqn="val #0"/></v:formulas><v:path arrowok="t" fillok="f" o:connecttype="none"/>${paintChildren}</v:shape>`
    );
  }

  // More bends, a turned elbow, or a curve: the same line, drawn free-form at its place on the canvas
  // (Word cannot attach these when pasted from VML without its own definitions).
  const points = connectorPoints(prst, adj, f.emu.w, f.emu.h);
  if (!points) {
    ctx.warn(`connector "${prst}" has no clipboard mapping; drawn straight`);
  } else if (cnv && descendants(cnv, 'a:stCxn').length + descendants(cnv, 'a:endCxn').length > 0) {
    ctx.warn('links with several bends are pasted as free-form lines, not attached to their boxes');
  }
  const onCanvas = placed(points ?? [{ x: 0, y: 0 }, { x: f.emu.w, y: f.emu.h }], f);
  const left = Math.min(...onCanvas.map((p) => p.x));
  const top = Math.min(...onCanvas.map((p) => p.y));
  const width = Math.max(Math.max(...onCanvas.map((p) => p.x)) - left, 1);
  const height = Math.max(Math.max(...onCanvas.map((p) => p.y)) - top, 1);
  const [first, ...rest] = onCanvas.map((p) => ({ x: p.x - left, y: p.y - top }));
  const path = new PathBuilder().move((first as Point).x, (first as Point).y).line(...rest);
  const box: Frame = { x: left, y: top, w: width, h: height, rot: 0, flipH: false, flipV: false, emu: f.emu };
  return `<v:shape id="${id}"${altAttr} coordsize="${width},${height}" path="${path.toString()}" style='${positionStyle(box)}' filled="f" ${paintAttrs}>${paintChildren}</v:shape>`;
}

/**
 * Points given in a shape's own unrotated box (EMU), placed on the canvas in this module's units the way
 * DrawingML places them: mirrored by the flips inside the box, then turned by `rot` (clockwise) about the
 * box's centre.
 */
function placed(points: Point[], f: Frame): Point[] {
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
function connectorPoints(prst: string | undefined, adj: Record<string, number>, w: number, h: number): Point[] | undefined {
  const x = (name: string, fallback: number): number => ((adj[name] ?? fallback) / 100000) * w;
  const y = (name: string, fallback: number): number => ((adj[name] ?? fallback) / 100000) * h;
  switch (prst) {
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

/** Record the connection rule that keeps a connector attached to its boxes in Word. */
function attach(cnv: XNode | undefined, id: string, ctx: Context): void {
  if (!cnv) return;
  const proxies: string[] = [];
  for (const [tag, end] of [
    ['a:stCxn', 'start'],
    ['a:endCxn', 'end'],
  ] as const) {
    const node = child(cnv, tag);
    if (!node) continue;
    const a = attrsOf(node);
    if (!ctx.ids.has(a['id'] ?? '')) continue;
    proxies.push(`<o:proxy ${end}="" idref="#${vmlId(ctx, a['id'] ?? '')}" connectloc="${Math.max(int(a['idx']), 0)}"/>`);
  }
  if (proxies.length > 0) ctx.rules.push(`<o:r id="V:Rule${ctx.prefix}${ctx.rules.length + 1}" type="connector" idref="#${id}">${proxies.join('')}</o:r>`);
}

// --- custom geometry ---------------------------------------------------------------------------

/**
 * An `a:custGeom` as a VML path in the shape's own space. Each `a:path` has its own `w`/`h` scale; one
 * with `fill="none"` is drawn as an outline (`PathBuilder`). Only literal coordinates are read (the core writes no
 * guide formula in a path).
 */
function customPath(custGeom: XNode, f: Frame, ctx: Context): string {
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
      if (!/^-?\d+$/.test(p['x'] ?? '') || !/^-?\d+$/.test(p['y'] ?? '')) ctx.warn('a path point given by a formula has no clipboard mapping; drawn at 0');
      return { x: int(p['x']) * sx, y: int(p['y']) * sy };
    };
    const noFill = a['fill'] === 'none';
    if (a['stroke'] === '0' || a['stroke'] === 'false') ctx.warn('a path drawn without outline has no clipboard mapping; outlined');
    let started = false;
    for (const cmd of kids(path)) {
      const tag = tagOf(cmd);
      const pts = childrenNamed(cmd, 'a:pt');
      if (tag === 'a:moveTo') {
        const p = pointOf(pts[0]);
        builder.move(p.x, p.y, { fill: !noFill });
        started = true;
      } else if (!started && tag !== '#text') {
        builder.move(0, 0, { fill: !noFill });
        started = true;
      }
      if (tag === 'a:lnTo') builder.line(pointOf(pts[0]));
      else if (tag === 'a:cubicBezTo') builder.curve(pointOf(pts[0]), pointOf(pts[1]), pointOf(pts[2]));
      else if (tag === 'a:quadBezTo') builder.quad(pointOf(pts[0]), pointOf(pts[1]));
      else if (tag === 'a:arcTo') arcTo(builder, attrsOf(cmd), sx, sy);
      else if (tag === 'a:close') builder.close();
      else if (tag !== 'a:moveTo' && tag !== '#text') ctx.warn(`path command <${tag}> has no clipboard mapping and was dropped`);
    }
  }
  return builder.toString();
}

/**
 * DrawingML `arcTo`: an arc of the ellipse with radii `wR`, `hR` through which the pen currently passes at
 * angle `stAng`, swept by `swAng` (1/60 000 degree, clockwise). Angles are visual: measured from the
 * ellipse's centre, not parametric.
 */
function arcTo(builder: PathBuilder, a: Record<string, string>, sx: number, sy: number): void {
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

/** Plain text of every text box and paragraph, for the clipboard's `text/plain` alternative. */
export function fragmentText(fragmentXml: string): string {
  const lines: string[] = [];
  for (const root of parseFragment(fragmentXml)) {
    for (const p of descendants(root, 'w:p')) {
      // The paragraph holding a drawing contains its shapes' paragraphs: only innermost ones are lines.
      if (descendants(p, 'w:p').some((inner) => inner !== p)) continue;
      const text = descendants(p, 'w:t').map(rawText).join('');
      if (text) lines.push(unescapeXml(text));
    }
  }
  return lines.join('\n');
}

/** The five XML entities and numeric references back to characters (for plain text only). */
function unescapeXml(text: string): string {
  return text.replace(/&(#x[0-9A-Fa-f]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' ? Number.parseInt(e.slice(2), 16) : Number.parseInt(e.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e] ?? '';
  });
}
