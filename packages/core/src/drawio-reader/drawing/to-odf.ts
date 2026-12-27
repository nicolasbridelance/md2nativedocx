/**
 * A `.drawio` page as native LibreOffice shapes: one `draw:g` anchored as a character, as every diagram of this
 * project in a `.odt` (`odf-translator.ts`, whose safety rules hold here: text through `escapeXml`, colours the
 * reader checked, no link, image, object or script).
 */

import { diagramAltText, withOdfAltText } from '../../translator/alt-text.js';
import { scaledExtent } from '../../translator/canvas.js';
import { GLUE, OUTWARD, WRITER_LINE_SPACING_DRAWN, elbowRoute } from '../../translator/odf-connector-route.js';
import { SHAPE_FONT, StyleSheet, cm, hmm, pt } from '../../translator/odf-styles.js';
import { ODF_ID_PREFIX, ODF_STYLE_NAMES, type OdfTranslateOptions } from '../../translator/odf-translator.js';
import { escapeXml } from '../../translator/xml-escape.js';
import { labelText, type DrawioLabel } from '../label.js';
import type { DrawioArrow, DrawioBox, DrawioPage, DrawioPoint, DrawioStroke } from '../types.js';
import { layOutPage, type Attachment, type DrawnLine, type DrawnShape, type Side } from './elements.js';
import { mapSteps, type PathStep } from './figures.js';
import { JETTY_PX, routeSteps, simplified, type Route } from './routes.js';

/** LibreOffice's own shapes for the figures that have one. */
const PRESET_TYPES: Readonly<Partial<Record<NonNullable<DrawnShape['preset']>, string>>> = {
  rect: 'rectangle',
  roundRect: 'round-rectangle',
  stadium: 'flowchart-terminator',
  ellipse: 'ellipse',
  crossedCircle: 'flowchart-or',
  diamond: 'diamond',
  cylinder: 'can',
  triangle: 'flowchart-extract',
  triangleInverted: 'flowchart-merge',
  subroutine: 'flowchart-predefined-process',
  document: 'flowchart-document',
  delay: 'flowchart-delay',
  cloud: 'cloud',
};
const MARKERS: Readonly<Partial<Record<DrawioArrow, string>>> = { triangle: ODF_STYLE_NAMES.arrowMarker, oval: ODF_STYLE_NAMES.circleMarker };
/** Side numbers of an {@link Attachment} (top, left, bottom, right) as LibreOffice's own glue points. */
const GLUE_OF_SIDE = [GLUE.top, GLUE.left, GLUE.bottom, GLUE.right] as const;
/** Units of a drawn figure's own space per px. */
const UNITS = 10;
/** The space LibreOffice's own shapes count their glue points in, whatever their size (measured on each, 2026-12-26). */
const PRESET_UNITS = 21600;
/** Those that place a glue point of their own elsewhere than asked: they are drawn as figures when they need one. */
const MISPLACE_GLUE: ReadonlySet<DrawnShape['preset']> = new Set(['roundRect', 'cylinder', 'cloud']);
/** Every shape has four glue points; those it is given are numbered after them. */
const FIRST_OWN_GLUE_POINT = 4;
/** A corner of LibreOffice's way moved by less than this is left where it is, in px. */
const SAME_WAY_PX = 0.5;
/** Share of the room between two shapes given to the straight runs out of them. */
const ROOM_USED = 0.8;
const MIN_LINE_PT = 0.25;
const MIN_FONT_PT = 2;

interface Context {
  sheet: StyleSheet;
  prefix: string;
  factor: number;
  /** A box or point of the page in px of the drawing. */
  place(p: DrawioPoint): DrawioPoint;
  ids: ReadonlyMap<DrawnShape, string>;
}

const frame = (box: DrawioBox): string => `svg:x="${cm(box.x)}" svg:y="${cm(box.y)}" svg:width="${cm(box.width)}" svg:height="${cm(box.height)}"`;

function strokeProps(stroke: DrawioStroke, opacity: number, factor: number): string {
  if (stroke.colour === undefined) return 'draw:stroke="none"';
  const kind = stroke.dashed ? `draw:stroke="dash" draw:stroke-dash="${ODF_STYLE_NAMES.dash}"` : 'draw:stroke="solid"';
  return `${kind} svg:stroke-color="#${stroke.colour}" svg:stroke-width="${pt(Math.max(MIN_LINE_PT, stroke.widthPx * 0.75 * factor))}"${opacity < 100 ? ` svg:stroke-opacity="${Math.round(opacity)}%"` : ''}`;
}

/** SVG path data (`svg:d`) or an enhanced path (`draw:enhanced-path`), which share these letters. */
function pathData(steps: readonly PathStep[], units: (px: number) => number): string {
  const n = (...values: number[]): string => values.map(units).join(' ');
  return steps.map((s) => (s.to === 'close' ? 'Z' : s.to === 'curve' ? `C ${n(s.x1, s.y1, s.x2, s.y2, s.x, s.y)}` : `${s.to === 'move' ? 'M' : 'L'} ${n(s.x, s.y)}`)).join(' ');
}

function spans(label: DrawioLabel, sheet: StyleSheet): string {
  return label
    .map((token) => {
      if ('break' in token) return '<text:line-break/>';
      const text = escapeXml(token.text);
      if (!token.bold && !token.italic && !token.underline && token.colour === undefined) return text;
      return `<text:span text:style-name="${sheet.span(token.bold === true, token.italic === true, token.underline === true, token.colour)}">${text}</text:span>`;
    })
    .join('');
}

function shapeXml(shape: DrawnShape, { sheet, ids, place, factor }: Context): string {
  const { text, figure } = shape;
  let box: DrawioBox = { ...place(shape.box), width: Math.max(0.1, shape.box.width * factor), height: Math.max(0.1, shape.box.height * factor) };
  let { rotation } = shape;
  if (text?.upwards) {
    // LibreOffice has no text read upwards in a shape: the frame itself is laid along it, then turned.
    box = { x: box.x + (box.width - box.height) / 2, y: box.y + (box.height - box.width) / 2, width: box.height, height: box.width };
    rotation = (rotation + 270) % 360;
  }
  const inset = text?.inset ?? { left: 0, top: 0, right: 0, bottom: 0 };
  const fill = shape.fill === undefined ? 'draw:fill="none"' : `draw:fill="solid" draw:fill-color="#${shape.fill}"${shape.opacity < 100 ? ` draw:opacity="${Math.round(shape.opacity)}%"` : ''}`;
  const style = sheet.graphic(
    `<style:graphic-properties ${fill} ${strokeProps(shape.stroke, shape.opacity, factor)} draw:auto-grow-height="false" draw:auto-grow-width="false" fo:wrap-option="wrap" ` +
      `draw:textarea-vertical-align="${text?.style.verticalAlign ?? 'middle'}" ` +
      `fo:padding-left="${cm(inset.left * factor)}" fo:padding-right="${cm(inset.right * factor)}" fo:padding-top="${cm(inset.top * factor)}" fo:padding-bottom="${cm(inset.bottom * factor)}"/>`,
  );
  let paragraph = '';
  if (text !== undefined) {
    const align = { left: 'start', center: 'center', right: 'end' }[text.style.align];
    const paragraphStyle = sheet.paragraph(
      `<style:paragraph-properties fo:text-align="${align}"/>` +
        `<style:text-properties fo:font-family="${SHAPE_FONT}" style:font-family-generic="swiss" fo:color="#${text.style.colour}" fo:font-size="${pt(Math.max(MIN_FONT_PT, text.style.sizePx * 0.75 * factor))}"/>`,
    );
    paragraph = `<text:p text:style-name="${paragraphStyle}">${spans(text.label, sheet)}</text:p>`;
  }
  const glue = (w: number, h: number): string =>
    gluePoints(shape).length === 0
      ? ''
      : ` draw:glue-points="${gluePoints(shape)
          .map((p) => `${Math.round((p.x / Math.max(shape.box.width, 0.1)) * w)} ${Math.round((p.y / Math.max(shape.box.height, 0.1)) * h)}`)
          .join(' ')}"`;
  let geometry: string;
  if (shape.preset !== undefined && !(gluePoints(shape).length > 0 && MISPLACE_GLUE.has(shape.preset))) {
    geometry = `<draw:enhanced-geometry draw:type="${PRESET_TYPES[shape.preset] ?? 'rectangle'}"${glue(PRESET_UNITS, PRESET_UNITS)}/>`;
  } else {
    const units = (px: number): number => Math.round(px * UNITS);
    const { textBox } = figure;
    // Each path is a set of its own (`N`), which `F` leaves without a fill.
    const data = figure.paths.map((path) => `${pathData(path.steps, units)} ${path.filled ? '' : 'F '}${path.unlined ? 'S ' : ''}N`).join(' ');
    geometry =
      `<draw:enhanced-geometry svg:viewBox="0 0 ${Math.max(1, units(shape.box.width))} ${Math.max(1, units(shape.box.height))}" draw:type="non-primitive" draw:enhanced-path="${data}" ` +
      `draw:text-areas="${units(textBox.x)} ${units(textBox.y)} ${units(textBox.x + textBox.width)} ${units(textBox.y + textBox.height)}"${glue(units(shape.box.width), units(shape.box.height))}/>`;
  }
  const id = ids.get(shape);
  const name = text === undefined ? '' : labelText(text.label).replace(/\s+/g, ' ').trim();
  return (
    `<draw:custom-shape draw:style-name="${style}"${name === '' ? '' : ` draw:name="${escapeXml(name)}"`}${id === undefined ? '' : ` xml:id="${id}" draw:id="${id}"`} ${placement(box, rotation)}>` +
    `${paragraph}${geometry}</draw:custom-shape>`
  );
}

/** Where a shape is. ODF turns about the page's corner, counter-clockwise: the turned box is then moved back into place. */
function placement(box: DrawioBox, rotation: number): string {
  if (rotation === 0) return frame(box);
  const a = (rotation * Math.PI) / 180;
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  const x = cx - (box.width / 2) * Math.cos(a) + (box.height / 2) * Math.sin(a);
  const y = cy - (box.width / 2) * Math.sin(a) - (box.height / 2) * Math.cos(a);
  return `svg:width="${cm(box.width)}" svg:height="${cm(box.height)}" draw:transform="rotate(${(-a).toFixed(6)}) translate(${cm(x)} ${cm(y)})"`;
}

/** The glue points a shape is given: the middles of its sides when it is turned (its first four do not turn), then its sites. */
function gluePoints(shape: DrawnShape): DrawioPoint[] {
  const { width: w, height: h } = shape.box;
  const middles = [{ x: w / 2, y: 0 }, { x: 0, y: h / 2 }, { x: w / 2, y: h }, { x: w, y: h / 2 }];
  return [...(shape.rotation === 0 ? [] : middles), ...shape.sites.map((site) => site.at)];
}

/** The number of the glue point a line holds to. */
function glueOf({ shape, side, site }: Attachment): number {
  const turned = shape.rotation !== 0;
  if (site !== undefined) return FIRST_OWN_GLUE_POINT + (turned ? 4 : 0) + site;
  return turned ? FIRST_OWN_GLUE_POINT + side : GLUE_OF_SIDE[side];
}

/**
 * How far each run between the first and the last must move (`draw:line-skew`) for LibreOffice's own way between two
 * shapes to be the line's, in px; `undefined` when it does not turn as many times, or not the same way. Past two
 * bends LibreOffice's way is not known well enough to be corrected (measured on 159 pages, 2026-12-26).
 */
function skewsOf(route: Route, from: Attachment, to: Attachment): number[] | undefined {
  const { points } = route;
  if (points.length > 4 || from.shape.rotation !== 0 || to.shape.rotation !== 0) return undefined;
  const leaves = (end: DrawioPoint, next: DrawioPoint, side: Side): boolean => {
    const out = OUTWARD[GLUE_OF_SIDE[side]]!;
    return (next.x - end.x) * out.x + (next.y - end.y) * out.y > 0;
  };
  if (!leaves(points[0]!, points[1]!, from.side) || !leaves(points[points.length - 1]!, points[points.length - 2]!, to.side)) return undefined;
  const at = { start: points[0]!, end: points[points.length - 1]! };
  const own = simplified(elbowRoute(from.shape.box, GLUE_OF_SIDE[from.side], to.shape.box, GLUE_OF_SIDE[to.side], JETTY_PX, at));
  if (own.length !== points.length) return undefined;
  const skews: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const vertical = Math.abs(points[i]!.x - points[i - 1]!.x) < SAME_WAY_PX;
    if (!vertical && Math.abs(points[i]!.y - points[i - 1]!.y) >= SAME_WAY_PX) return undefined;
    if (vertical !== Math.abs(own[i]!.x - own[i - 1]!.x) < SAME_WAY_PX) return undefined;
    if (i > 1 && i < points.length - 1) skews.push(vertical ? points[i]!.x - own[i]!.x : points[i]!.y - own[i]!.y);
  }
  return skews.map((skew) => (Math.abs(skew) < SAME_WAY_PX ? 0 : skew));
}

/**
 * How far a line runs straight out of its shapes, in px. LibreOffice goes a long way round when both runs do not fit
 * between the two shapes, so close ones get shorter runs.
 */
function jettyOf({ points }: Route): number {
  if (points.length < 3 || points.length > 4) return JETTY_PX;
  const run = (i: number): number => Math.abs(points[i]!.x - points[i - 1]!.x) + Math.abs(points[i]!.y - points[i - 1]!.y);
  const first = run(1);
  const last = run(points.length - 1);
  const [a, b, c, d] = points as [DrawioPoint, DrawioPoint, DrawioPoint, DrawioPoint];
  // Back the way it came (a U), nothing limits it; across (a Z), both runs share the gap; around one corner, each has its leg.
  if (points.length === 4 && (b.x - a.x) * (d.x - c.x) + (b.y - a.y) * (d.y - c.y) < 0) return JETTY_PX;
  return Math.min(JETTY_PX, ROOM_USED * (points.length === 4 ? (first + last) / 2 : Math.min(first, last)));
}

function lineXml(line: DrawnLine, context: Context): { xml: string; attached: boolean } {
  const { sheet, ids, place, factor } = context;
  const { from, to, route } = line;
  const markerWidth = cm(Math.max(4, (line.stroke.widthPx <= 1.5 ? 8 : 11) * Math.max(factor, 0.4)));
  const marker = (at: 'start' | 'end', arrow: DrawioArrow): string => (MARKERS[arrow] === undefined ? '' : ` draw:marker-${at}="${MARKERS[arrow]}" draw:marker-${at}-width="${markerWidth}"`);
  const spacing = cm((jettyOf(route) * factor) / WRITER_LINE_SPACING_DRAWN);
  const style = (connector: boolean): string =>
    sheet.graphic(
      `<style:graphic-properties draw:fill="none" ${strokeProps(line.stroke, 100, factor)}${marker('start', line.startArrow)}${marker('end', line.endArrow)}` +
        `${connector ? ['start', 'end'].map((at) => ` draw:${at}-line-spacing-horizontal="${spacing}" draw:${at}-line-spacing-vertical="${spacing}"`).join('') : ''}/>`,
    );
  const straight = route.points.length === 2;
  const steps = mapSteps(routeSteps(route), place);
  const points = steps.flatMap((s) => (s.to === 'close' ? [] : s.to === 'curve' ? [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }, s] : [s]));
  const x = Math.min(...points.map((p) => p.x));
  const y = Math.min(...points.map((p) => p.y));
  const box = { x, y, width: Math.max(...points.map((p) => p.x)) - x, height: Math.max(...points.map((p) => p.y)) - y };
  const view = `svg:viewBox="0 0 ${Math.max(1, hmm(box.width))} ${Math.max(1, hmm(box.height))}"`;

  const skews = straight ? [] : from !== undefined && to !== undefined ? skewsOf(route, from, to) : undefined;
  const attached = skews !== undefined && (from === undefined || from.shape !== to?.shape);
  if (attached) {
    const [a, b] = [place(route.points[0]!), place(route.points[route.points.length - 1]!)];
    const hold = (at: 'start' | 'end', end: Attachment | undefined): string => (end === undefined ? '' : ` draw:${at}-shape="${ids.get(end.shape)!}" draw:${at}-glue-point="${glueOf(end)}"`);
    const skew = skews.some((s) => s !== 0) ? ` draw:line-skew="${skews.map((s) => cm(s * factor)).join(' ')}"` : '';
    return {
      attached,
      xml:
        `<draw:connector draw:style-name="${style(true)}" draw:type="${straight ? 'line' : route.curved ? 'curve' : 'standard'}"${skew} svg:x1="${cm(a.x)}" svg:y1="${cm(a.y)}" svg:x2="${cm(b.x)}" svg:y2="${cm(b.y)}" ${view}` +
        `${hold('start', from)}${hold('end', to)}/>`,
    };
  }
  const local = mapSteps(steps, (p) => ({ x: p.x - x, y: p.y - y }));
  return { attached: from === undefined && to === undefined, xml: `<draw:path draw:style-name="${style(false)}" ${frame({ ...box, width: Math.max(0.01, box.width), height: Math.max(0.01, box.height) })} ${view} svg:d="${pathData(local, hmm)}"/>` };
}

/** One page drawn for LibreOffice. */
export interface PageOdf {
  /** A `text:p` holding the drawing; empty for a page with nothing on it. */
  fragment: string;
  /** Its styles, for `office:automatic-styles`. */
  automaticStyles: string[];
  /** How many lines go their right way but do not follow the shapes they join when these are moved. */
  looseLines: number;
  /** Size of the smallest text once the page is fitted to the paper, in points. */
  smallestTextPt: number | undefined;
}

/** Draw a page as LibreOffice shapes, scaled down to fit when it is larger than the paper. */
export function drawPageOdf(page: DrawioPage, options: OdfTranslateOptions): PageOdf {
  if (!ODF_ID_PREFIX.test(options.idPrefix)) throw new RangeError(`idPrefix ${JSON.stringify(options.idPrefix)} must match ${ODF_ID_PREFIX}`);
  const { elements, bounds, smallestTextPx } = layOutPage(page, (end) => end.filled && MARKERS[end.arrow] !== undefined);
  if (elements.length === 0) return { fragment: '', automaticStyles: [], looseLines: 0, smallestTextPt: undefined };
  const { scale: factor } = scaledExtent(bounds.width, bounds.height, options);
  const ids = new Map<DrawnShape, string>();
  for (const element of elements) if (element.kind === 'shape' && element.id !== undefined) ids.set(element, `${options.idPrefix}-${element.id}`);
  const sheet = new StyleSheet(options.idPrefix);
  const context: Context = { sheet, prefix: options.idPrefix, factor, ids, place: (p) => ({ x: (p.x - bounds.x) * factor, y: (p.y - bounds.y) * factor }) };
  let looseLines = 0;
  const parts = elements.map((element) => {
    if (element.kind === 'shape') return shapeXml(element, context);
    const { xml, attached } = lineXml(element, context);
    if (!attached) looseLines += 1;
    return xml;
  });
  const fragment = `<text:p><draw:g draw:name="${escapeXml(page.name)}" text:anchor-type="as-char" svg:y="0cm">${parts.join('')}</draw:g></text:p>`;
  return {
    fragment: withOdfAltText(fragment, diagramAltText(fragment, [], {}, page.name)),
    automaticStyles: sheet.styles,
    looseLines,
    smallestTextPt: smallestTextPx === undefined ? undefined : smallestTextPx * 0.75 * factor,
  };
}
