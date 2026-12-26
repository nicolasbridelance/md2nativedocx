/**
 * A `.drawio` page as native Word shapes: one paragraph holding a drawing canvas, as every diagram of this project.
 *
 * Everything written is a number, a colour the reader checked, a name of this file, or text through `escapeXml`
 * (AGENTS.md rule 2; ADR 0017). Nothing refers to anything outside the document (rule 3).
 */

import { diagramAltText, withAltText } from '../../translator/alt-text.js';
import { bentConnectorGeometry, isBentRoute } from '../../translator/bent-connector.js';
import { EMU_PER_PX, createIdAllocator, scaledExtent, scaledFontSizeHalfPt, scaledLineWidthEmu, wrapDrawingCanvas, type CanvasOptions } from '../../translator/canvas.js';
import { connectionIndex } from '../../translator/connection-sites.js';
import { renderLabelRuns } from '../../translator/label-runs.js';
import { PRST_BY_SHAPE } from '../../translator/ooxml-translator.js';
import { escapeXml } from '../../translator/xml-escape.js';
import { labelText } from '../label.js';
import type { DrawioArrow, DrawioPage, DrawioPoint, DrawioStroke } from '../types.js';
import { layOutPage, type Attachment, type DrawnLine, type DrawnShape } from './elements.js';
import { mapSteps, type PathStep } from './figures.js';
import { routeSteps } from './routes.js';

/** draw.io sizes are px; Word's are half-points. */
const HALF_POINTS_PER_PX = 1.5;
const LINE_ENDS: Readonly<Partial<Record<DrawioArrow, string>>> = { triangle: 'triangle', open: 'arrow', oval: 'oval', diamond: 'diamond' };
const ANCHOR = { top: 't', middle: 'ctr', bottom: 'b' } as const;

/** The middles of a shape's sides (top, left, bottom, right) in DrawingML's words, and the way each side faces. */
const MIDDLES = [['hc', 't'], ['l', 'vc'], ['hc', 'b'], ['r', 'vc']] as const;
const SITE_ANGLES = [16200000, 10800000, 5400000, 0] as const;

interface Scale {
  /** px of the page to whole EMU of the canvas. */
  x(px: number): number;
  y(px: number): number;
  length(px: number): number;
  factor: number;
}

function strokeXml(stroke: DrawioStroke, opacity: number, scale: Scale, ends = ''): string {
  if (stroke.colour === undefined) return '      <a:ln><a:noFill/></a:ln>';
  return `      <a:ln w="${scaledLineWidthEmu(stroke.widthPx * EMU_PER_PX, scale.factor)}">${paint(stroke.colour, opacity)}<a:prstDash val="${stroke.dashed ? 'dash' : 'solid'}"/>${ends}</a:ln>`;
}

function paint(colour: string | undefined, opacity: number): string {
  if (colour === undefined) return '<a:noFill/>';
  return `<a:solidFill><a:srgbClr val="${colour}">${opacity < 100 ? `<a:alpha val="${Math.round(opacity * 1000)}"/>` : ''}</a:srgbClr></a:solidFill>`;
}

/** Path steps, in whole EMU from the top left of their box. */
function stepsXml(steps: readonly PathStep[]): string {
  const point = (x: number, y: number): string => `<a:pt x="${Math.round(x)}" y="${Math.round(y)}"/>`;
  return steps
    .map((s) =>
      s.to === 'close'
        ? '<a:close/>'
        : s.to === 'curve'
          ? `<a:cubicBezTo>${point(s.x1, s.y1)}${point(s.x2, s.y2)}${point(s.x, s.y)}</a:cubicBezTo>`
          : `<a:${s.to === 'move' ? 'moveTo' : 'lnTo'}>${point(s.x, s.y)}</a:${s.to === 'move' ? 'moveTo' : 'lnTo'}>`,
    )
    .join('');
}

/**
 * A figure as a custom geometry. Its attachment points are the middles of the box's sides, in the order of a
 * rectangle's, then the shape's own. They and the text area are given as shares of the shape, not in EMU: LibreOffice reads absolute
 * values in another unit (`figureGeometryXml` in `ooxml-translator.ts`).
 */
function customGeometry(shape: DrawnShape, w: number, h: number, scale: Scale): string {
  const { textBox, paths } = shape.figure;
  const share = (value: number, of: number): number => (of === 0 ? 0 : Math.round((value / of) * 100000));
  const guide = (name: string, side: 'w' | 'h', value: number): string => `<a:gd name="${name}" fmla="*/ ${side} ${value} 100000"/>`;
  const sites = shape.sites.map(({ at, side }, i) => ({
    guides: guide(`siteX${i}`, 'w', share(at.x, shape.box.width)) + guide(`siteY${i}`, 'h', share(at.y, shape.box.height)),
    xml: `<a:cxn ang="${SITE_ANGLES[side]}"><a:pos x="siteX${i}" y="siteY${i}"/></a:cxn>`,
  }));
  const drawn = paths.map((path) => {
    const steps = stepsXml(mapSteps(path.steps, (p) => ({ x: scale.length(p.x), y: scale.length(p.y) })));
    return `<a:path w="${w}" h="${h}"${path.filled ? '' : ' fill="none"'}${path.unlined ? ' stroke="0"' : ''}>${steps}</a:path>`;
  });
  return [
    '      <a:custGeom><a:avLst/>',
    `        <a:gdLst>${guide('textL', 'w', share(textBox.x, shape.box.width))}${guide('textT', 'h', share(textBox.y, shape.box.height))}` +
      `${guide('textR', 'w', share(textBox.x + textBox.width, shape.box.width))}${guide('textB', 'h', share(textBox.y + textBox.height, shape.box.height))}${sites.map((s) => s.guides).join('')}</a:gdLst>`,
    '        <a:ahLst/>',
    `        <a:cxnLst>${MIDDLES.map(([x, y], side) => `<a:cxn ang="${SITE_ANGLES[side]}"><a:pos x="${x}" y="${y}"/></a:cxn>`).join('')}${sites.map((s) => s.xml).join('')}</a:cxnLst>`,
    '        <a:rect l="textL" t="textT" r="textR" b="textB"/>',
    `        <a:pathLst>${drawn.join('')}</a:pathLst>`,
    '      </a:custGeom>',
  ].join('\n');
}

/** Word's own shape, unless a line holds to it where that one has no site: Word and LibreOffice would move the line to one. */
const presetOf = (shape: DrawnShape): DrawnShape['preset'] => (shape.sites.length === 0 ? shape.preset : undefined);

function presetGeometry(shape: DrawnShape): string {
  // The corners draw.io rounds by default, and the half circles that end a terminator.
  const corner = shape.preset === 'stadium' ? 50000 : shape.preset === 'roundRect' ? 15000 : undefined;
  return `      <a:prstGeom prst="${PRST_BY_SHAPE[shape.preset!]}"><a:avLst>${corner === undefined ? '' : `<a:gd name="adj" fmla="val ${corner}"/>`}</a:avLst></a:prstGeom>`;
}

function shapeXml(id: number, shape: DrawnShape, scale: Scale): string {
  const { box, text, rotation } = shape;
  const w = Math.max(1, scale.length(box.width));
  const h = Math.max(1, scale.length(box.height));
  const label = text === undefined ? '' : labelText(text.label).replace(/\s+/g, ' ').trim();
  const onlyText = text !== undefined && shape.stroke.colour === undefined;
  const body: string[] = [];
  if (text !== undefined) {
    const { style, inset } = text;
    body.push(
      '    <wps:txbx><w:txbxContent><w:p>',
      `      <w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="${style.align}"/></w:pPr>`,
      renderLabelRuns(text.label, style.colour, scaledFontSizeHalfPt(style.sizePx * HALF_POINTS_PER_PX, scale.factor)),
      '    </w:p></w:txbxContent></wps:txbx>',
      `    <wps:bodyPr rot="0" vert="${text.upwards ? 'vert270' : 'horz'}" wrap="square" lIns="${scale.length(inset.left)}" tIns="${scale.length(inset.top)}" rIns="${scale.length(inset.right)}" bIns="${scale.length(inset.bottom)}" anchor="${ANCHOR[style.verticalAlign]}" anchorCtr="0"><a:noAutofit/></wps:bodyPr>`,
    );
  } else {
    body.push('    <wps:bodyPr/>');
  }
  return [
    '  <wps:wsp>',
    `    <wps:cNvPr id="${id}" name="${onlyText ? 'Text' : 'Shape'} ${id}"${label === '' ? '' : ` descr="${escapeXml(label)}"`}/>`,
    onlyText ? '    <wps:cNvSpPr txBox="1"/>' : '    <wps:cNvSpPr/>',
    '    <wps:spPr>',
    `      <a:xfrm${rotation === 0 ? '' : ` rot="${Math.round(rotation * 60000)}"`}><a:off x="${scale.x(box.x)}" y="${scale.y(box.y)}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm>`,
    presetOf(shape) === undefined ? customGeometry(shape, w, h, scale) : presetGeometry(shape),
    `      ${paint(shape.fill, shape.opacity)}`,
    strokeXml(shape.stroke, shape.opacity, scale),
    '    </wps:spPr>',
    ...body,
    '  </wps:wsp>',
  ].join('\n');
}

/** The free-form geometry of a way no connector of Word's draws. */
function freeGeometry(steps: readonly PathStep[]): string {
  const points = steps.flatMap((s) => (s.to === 'close' ? [] : s.to === 'curve' ? [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }, s] : [s]));
  const x = Math.min(...points.map((p) => p.x));
  const y = Math.min(...points.map((p) => p.y));
  const w = Math.max(1, Math.max(...points.map((p) => p.x)) - x);
  const h = Math.max(1, Math.max(...points.map((p) => p.y)) - y);
  return [
    `      <a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm>`,
    '      <a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/>',
    `        <a:pathLst><a:path w="${w}" h="${h}" fill="none">${stepsXml(mapSteps(steps, (p) => ({ x: p.x - x, y: p.y - y })))}</a:path></a:pathLst>`,
    '      </a:custGeom>',
  ].join('\n');
}

function straightGeometry(a: DrawioPoint, b: DrawioPoint): string {
  return [
    `      <a:xfrm${b.x < a.x ? ' flipH="1"' : ''}${b.y < a.y ? ' flipV="1"' : ''}><a:off x="${Math.min(a.x, b.x)}" y="${Math.min(a.y, b.y)}"/><a:ext cx="${Math.abs(b.x - a.x)}" cy="${Math.abs(b.y - a.y)}"/></a:xfrm>`,
    '      <a:prstGeom prst="line"><a:avLst/></a:prstGeom>',
  ].join('\n');
}

function lineXml(id: number, line: DrawnLine, scale: Scale, ids: ReadonlyMap<DrawnShape, number>): string {
  const place = (p: DrawioPoint): DrawioPoint => ({ x: scale.x(p.x), y: scale.y(p.y) });
  const points = line.route.points.map(place);
  const bent = isBentRoute(points);
  const free = points.length > 2 && !bent;
  const geometry = free ? freeGeometry(mapSteps(routeSteps(line.route), place)) : bent ? bentConnectorGeometry(points, line.route.curved) : straightGeometry(points[0]!, points[1]!);

  const { from, to } = line;
  // Neither a line from a shape to itself nor a free-form one is a connector: LibreOffice would draw a way of its
  // own (`renderEdge`), and Word does not keep a free-form one attached (`elbow-connector.ts`).
  const loose = free || (from !== undefined && from.shape === to?.shape);
  const site = (tag: 'stCxn' | 'endCxn', end: Attachment | undefined, other: DrawioPoint): string => {
    if (end === undefined || loose) return '';
    const towardsLeft = other.x < scale.x(end.shape.box.x + end.shape.box.width / 2);
    const index = end.site === undefined ? connectionIndex(presetOf(end.shape), end.side, towardsLeft) : MIDDLES.length + end.site;
    return `<a:${tag} id="${ids.get(end.shape)!}" idx="${index}"/>`;
  };
  const connections = site('stCxn', from, points[points.length - 1]!) + site('endCxn', to, points[0]!);
  const size = line.stroke.widthPx * scale.factor < 0.75 ? 'sm' : 'med';
  const end = (tag: 'headEnd' | 'tailEnd', arrow: DrawioArrow): string => (LINE_ENDS[arrow] === undefined ? '' : `<a:${tag} type="${LINE_ENDS[arrow]}" w="${size}" len="${size}"/>`);
  return [
    '  <wps:wsp>',
    `    <wps:cNvPr id="${id}" name="Connector ${id}"/>`,
    loose ? '    <wps:cNvSpPr/>' : `    <wps:cNvCnPr>${connections}</wps:cNvCnPr>`,
    '    <wps:spPr>',
    geometry,
    ...(points.length === 2 ? [] : ['      <a:noFill/>']),
    strokeXml(line.stroke, 100, scale, end('headEnd', line.startArrow) + end('tailEnd', line.endArrow)),
    '    </wps:spPr>',
    '    <wps:bodyPr/>',
    '  </wps:wsp>',
  ].join('\n');
}

/** One page drawn for Word. */
export interface PageOoxml {
  /** A `w:p` holding the drawing; empty for a page with nothing on it. */
  fragment: string;
  /** Size of the smallest text once the page is fitted to the paper, in points. */
  smallestTextPt: number | undefined;
}

/** Draw a page as Word shapes, scaled down to fit when it is larger than the paper. */
export function drawPageOoxml(page: DrawioPage, options: CanvasOptions = {}): PageOoxml {
  // Word's line ends are always painted full.
  const { elements, bounds, smallestTextPx } = layOutPage(page, (end) => end.arrow === 'open' || (end.filled && LINE_ENDS[end.arrow] !== undefined));
  if (elements.length === 0) return { fragment: '', smallestTextPt: undefined };
  const { scale: factor } = scaledExtent(bounds.width, bounds.height, options);
  const length = (px: number): number => Math.round(px * EMU_PER_PX * factor);
  const scale: Scale = { factor, length, x: (px) => length(px - bounds.x), y: (px) => length(px - bounds.y) };

  const nextId = createIdAllocator();
  const drawingId = nextId();
  const ids = new Map(elements.map((element) => [element, nextId()] as const));
  const shapeIds = new Map([...ids].filter((entry): entry is [DrawnShape, number] => entry[0].kind === 'shape'));
  const content = elements.map((element) => (element.kind === 'shape' ? shapeXml(ids.get(element)!, element, scale) : lineXml(ids.get(element)!, element, scale, shapeIds)));
  const fragment = wrapDrawingCanvas(content.join('\n'), bounds.width, bounds.height, drawingId, page.name, options);
  return {
    fragment: withAltText(fragment, diagramAltText(fragment, [], {}, page.name)),
    smallestTextPt: smallestTextPx === undefined ? undefined : smallestTextPx * 0.75 * factor,
  };
}
