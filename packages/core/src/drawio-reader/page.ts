/**
 * One page's cells made into shapes and connectors: placed in absolute px, cleaned of what the person does not
 * see in draw.io, every value checked (ADR 0017 §B).
 */

import { labelText, readLabel, type DrawioLabel, type LabelLosses } from './label.js';
import type { RawCell } from './cells.js';
import { DrawioRefusedError } from './limits.js';
import { arrowOf, boundedNumber, colour, figureOf, isOn, oneOf, parseStyle, type DrawioStyle } from './style.js';
import type { DrawioBox, DrawioConnector, DrawioConnectorLabel, DrawioEnd, DrawioInset, DrawioPage, DrawioPoint, DrawioShape, DrawioTextStyle } from './types.js';

/** Farthest coordinate and largest size read, in px: a hundred thousand A4 pages side by side. */
const MAX_COORDINATE = 1e6;
/** draw.io's own defaults. */
const DEFAULT_FONT_PX = 12;
const DEFAULT_HEADER_PX = 40;
const DEFAULT_SPACING_PX = 2;
const TOP_SPACING_PX = 5;
const BOTTOM_SPACING_PX = 1;
const FRAME_TAB_PX = { width: 60, height: 30 };
const LIFELINE_HEAD_PX = 40;
const BLACK = '000000';
const WHITE = 'FFFFFF';

const coordinate = (value: string | undefined): number => boundedNumber(value, 0, -MAX_COORDINATE, MAX_COORDINATE);
const size = (value: string | undefined): number => boundedNumber(value, 0, 0, MAX_COORDINATE);
const pointOf = (p: ReadonlyMap<string, string> | undefined, origin: DrawioPoint): DrawioPoint => ({
  x: origin.x + coordinate(p?.get('x')),
  y: origin.y + coordinate(p?.get('y')),
});

/** Everything counted for the report. */
interface Losses extends LabelLosses {
  hidden: number;
  orphans: number;
  metadata: number;
  tooltips: number;
  unknownFigures: number;
  loose: number;
  invisibleLines: number;
}

const LOSS_SENTENCES: ReadonlyArray<[keyof Losses, (n: string, many: boolean) => string]> = [
  ['hidden', (n, many) => `${n} hidden element${many ? 's' : ''} (hidden, in a hidden layer or in a folded container) left out.`],
  ['hiddenTexts', (n, many) => `${n} label${many ? 's' : ''} had text draw.io does not show, left out.`],
  ['orphans', (n, many) => `${n} element${many ? 's' : ''} attached to nothing on the page left out.`],
  ['images', (n, many) => `${n} picture${many ? 's' : ''} not carried over (never opened).`],
  ['links', (n, many) => `${n} link${many ? 's' : ''} or action${many ? 's' : ''} removed, the text kept.`],
  ['tooltips', (n, many) => `${n} tooltip${many ? 's' : ''} left out.`],
  ['metadata', (n, many) => `custom properties of ${n} element${many ? 's' : ''} left out.`],
  ['unknownFigures', (n, many) => `${n} shape${many ? 's' : ''} of a kind not drawn here made ${many ? 'plain shapes' : 'a plain shape'}.`],
  ['loose', (n, many) => `${n} connector${many ? 's' : ''} without a start or an end left out.`],
  ['invisibleLines', (n, many) => `${n} connector${many ? 's' : ''} without a visible line left out.`],
  ['cutLabels', (n, many) => `${n} label${many ? 's' : ''} cut: too long.`],
];

/** What a cell passes on to the cells inside it. */
interface Place {
  /** Where the coordinates of its children start. */
  origin: DrawioPoint;
  box?: DrawioBox;
  /** The shape its children move with. */
  shape?: string;
  /** The colours its children may take for their own (`inherit`). */
  paint?: { fill: string | undefined; stroke: string | undefined };
  /** The lines a table draws between its rows and columns, for what is in it. */
  table?: { holds: 'rows' | 'cells'; rowLines: boolean; columnLines: boolean };
  /** The connector its children are labels of. */
  connector?: DrawioConnector;
  hidden: boolean;
}

/**
 * The cells inside each cell, in order. Refuses parents that form a loop.
 * @returns the children by parent id, and how many cells hang from a parent that is not on the page.
 */
function childrenOf(cells: ReadonlyMap<string, RawCell>): { roots: string[]; children: Map<string, string[]>; orphans: number } {
  const roots: string[] = [];
  const children = new Map<string, string[]>();
  /** `true`: reaches a root; `false`: reaches a missing parent. */
  const known = new Map<string, boolean>();
  let orphans = 0;
  for (const [id, cell] of cells) {
    const parent = cell.attributes.get('parent');
    if (parent === undefined) roots.push(id);
    else if (children.has(parent)) children.get(parent)!.push(id);
    else children.set(parent, [id]);

    // Up to a cell already settled, each cell being walked over once in all.
    const chain = new Set<string>();
    let at: string | undefined = id;
    let reaches: boolean | undefined;
    while (reaches === undefined) {
      if (at === undefined) reaches = true;
      else if (known.has(at)) reaches = known.get(at)!;
      else if (chain.has(at)) throw new DrawioRefusedError('elements are inside one another in a loop');
      else if (!cells.has(at)) reaches = false;
      else {
        chain.add(at);
        at = cells.get(at)!.attributes.get('parent');
      }
    }
    for (const walked of chain) known.set(walked, reaches);
    if (!reaches) orphans += 1;
  }
  return { roots, children, orphans };
}

function textStyle(style: DrawioStyle, onConnector: boolean): DrawioTextStyle {
  // draw.io's named style `text` has its own defaults.
  const named = style.get('text') === '' && !onConnector;
  return {
    colour: colour(style.get('fontColor'), BLACK) ?? BLACK,
    sizePx: boundedNumber(style.get('fontSize'), onConnector ? 11 : DEFAULT_FONT_PX, 1, 400),
    align: oneOf(style.get('align'), ['left', 'center', 'right'], named ? 'left' : 'center'),
    verticalAlign: oneOf(style.get('verticalAlign'), ['top', 'middle', 'bottom'], named ? 'top' : 'middle'),
  };
}

/** draw.io's `spacing`, what each side adds to it, and what it always leaves above a text set at the top and below one at the bottom. */
function textInset(style: DrawioStyle): DrawioInset {
  const all = boundedNumber(style.get('spacing'), DEFAULT_SPACING_PX, 0, 1000);
  const side = (name: string): number => all + boundedNumber(style.get(`spacing${name}`), 0, -1000, 1000);
  const { verticalAlign } = textStyle(style, false);
  return { left: side('Left'), top: side('Top') + (verticalAlign === 'top' ? TOP_SPACING_PX : 0), right: side('Right'), bottom: side('Bottom') + (verticalAlign === 'bottom' ? BOTTOM_SPACING_PX : 0) };
}

/** Whether a style paints no text at all, which draw.io then does not show. */
const hidesText = (style: DrawioStyle): boolean =>
  isOn(style, 'noLabel') || boundedNumber(style.get('textOpacity'), 100, 0, 100) === 0 || boundedNumber(style.get('fontSize'), DEFAULT_FONT_PX, 0, 400) === 0 || style.get('fontColor') === 'none';

function labelSide(style: DrawioStyle): DrawioShape['labelSide'] {
  const vertical = style.get('verticalLabelPosition');
  const horizontal = style.get('labelPosition');
  const side: NonNullable<DrawioShape['labelSide']> = {};
  if (vertical === 'top' || vertical === 'bottom') side.updown = vertical === 'top' ? 'above' : 'below';
  if (horizontal === 'left' || horizontal === 'right') side.across = horizontal;
  return side.updown === undefined && side.across === undefined ? undefined : side;
}

/** draw.io's shapes whose `top`, `right`, `bottom` and `left` keys each switch a side's line. */
const SIDED: ReadonlySet<string | undefined> = new Set(['partialRectangle', 'tableRow']);

function linedSides(style: DrawioStyle): DrawioShape['linedSides'] {
  if (!SIDED.has(style.get('shape'))) return undefined;
  const sides = { top: isOn(style, 'top', true), right: isOn(style, 'right', true), bottom: isOn(style, 'bottom', true), left: isOn(style, 'left', true) };
  return Object.values(sides).every((on) => on) ? undefined : sides;
}

const ROUTES: ReadonlyMap<string, DrawioConnector['route']> = new Map<string, DrawioConnector['route']>([
  ['', 'straight'],
  ['none', 'straight'],
  ['entityRelationEdgeStyle', 'sideways'],
  ['sideToSideEdgeStyle', 'elbowAcross'],
  ['topToBottomEdgeStyle', 'elbowDown'],
]);

/** How a connector's style says it goes; draw.io's many squared-off routers are one here. */
function routeKind(style: DrawioStyle): DrawioConnector['route'] {
  const router = style.get('edgeStyle') ?? '';
  if (router === 'elbowEdgeStyle') return style.get('elbow') === 'vertical' ? 'elbowDown' : 'elbowAcross';
  return ROUTES.get(router) ?? 'orthogonal';
}

/** What hides the line behind a connector's label: white when the style says nothing. */
const labelBackground = (style: DrawioStyle): string | undefined => colour(style.get('labelBackgroundColor'), WHITE);

/** A connector's label: `geometry` gives its place along the line, its style how far it keeps from there. */
function connectorLabel(label: DrawioLabel, style: DrawioStyle, geometry: NonNullable<RawCell['geometry']>): DrawioConnectorLabel {
  const text = textStyle(style, true);
  const inset = textInset(style);
  const { x, y } = pointOf(geometry.offset, { x: 0, y: 0 });
  return {
    label,
    text,
    at: boundedNumber(geometry.attributes.get('x'), 0, -1, 1),
    across: coordinate(geometry.attributes.get('y')),
    offset: {
      x: x + (text.align === 'left' ? inset.left : text.align === 'right' ? -inset.right : 0),
      y: y + (text.verticalAlign === 'top' ? inset.top : text.verticalAlign === 'bottom' ? -inset.bottom : 0),
    },
    background: labelBackground(style),
  };
}

/** Read one page. `name` is the page's name, already cleaned. */
export function readPage(name: string, cells: ReadonlyMap<string, RawCell>): DrawioPage {
  const { roots, children, orphans } = childrenOf(cells);
  const losses: Losses = {
    hidden: 0, orphans, metadata: 0, tooltips: 0, unknownFigures: 0, loose: 0, invisibleLines: 0, images: 0, links: 0, hiddenTexts: 0, cutLabels: 0,
  };
  const shapes: DrawioShape[] = [];
  const connectors: DrawioConnector[] = [];
  /**
   * The reader's own id of each shape kept, by the file's; for an element not shown, that of the shape around it,
   * where draw.io attaches its connectors (those of a folded container's contents go to the container).
   */
  const shapeIds = new Map<string, string>();
  /** Connectors with the file's ids of what they join, resolved once every shape is known. */
  const joined: Array<{ connector: DrawioConnector; source: string | undefined; target: string | undefined }> = [];

  /** What connectors join: an invisible group among them is kept, or they would have nothing to hold to. */
  const terminals = new Set<string>();
  for (const { attributes } of cells.values()) {
    for (const end of [attributes.get('source'), attributes.get('target')]) if (end !== undefined) terminals.add(end);
  }

  const labelOf = (cell: RawCell, style: DrawioStyle): DrawioLabel => {
    const label = readLabel(cell.wrapper?.get('label') ?? cell.attributes.get('value') ?? '', isOn(style, 'html'), boundedNumber(style.get('fontStyle'), 0, 0, 15), losses);
    if (label.length === 0 || !hidesText(style)) return label;
    losses.hiddenTexts += 1;
    return [];
  };

  const visit = (id: string, cell: RawCell, parent: Place): Place => {
    const { attributes, wrapper, geometry } = cell;
    const isVertex = attributes.get('vertex') === '1';
    const isEdge = attributes.get('edge') === '1';
    const style = parseStyle(attributes.get('style') ?? '');
    if (parent.hidden || attributes.get('visible') === '0') {
      if (isVertex || isEdge) losses.hidden += 1;
      if (isVertex && parent.shape !== undefined) shapeIds.set(id, parent.shape);
      return { ...parent, hidden: true };
    }
    // The root cell and the layers: they hold, and draw nothing.
    if (!isVertex && !isEdge) return parent;
    if (geometry === undefined) return parent;

    if (wrapper !== undefined) {
      if (wrapper.has('link')) losses.links += 1;
      if (wrapper.has('tooltip')) losses.tooltips += 1;
      if ([...wrapper.keys()].some((key) => !['id', 'label', 'link', 'linkTarget', 'tooltip', 'placeholders'].includes(key))) losses.metadata += 1;
    }
    const inside: Place = { origin: parent.origin, hidden: attributes.get('collapsed') === '1' };
    if (parent.paint !== undefined) inside.paint = parent.paint;
    const opacity = boundedNumber(style.get('opacity'), 100, 0, 100);

    if (isEdge) {
      const colourOfLine = colour(style.get('strokeColor'), BLACK);
      if (parent.shape !== undefined) inside.shape = parent.shape;
      if (colourOfLine === undefined || opacity === 0) {
        losses.invisibleLines += 1;
        return inside;
      }
      const end = (at: 'start' | 'end', terminal: string | undefined, loose: ReadonlyMap<string, string> | undefined): DrawioEnd => {
        const prefix = at === 'start' ? 'exit' : 'entry';
        const result: DrawioEnd = arrowOf(style, at);
        if (loose !== undefined) result.point = pointOf(loose, parent.origin);
        if (terminal !== undefined && style.has(`${prefix}X`) && style.has(`${prefix}Y`)) {
          result.at = { x: boundedNumber(style.get(`${prefix}X`), 0.5, 0, 1), y: boundedNumber(style.get(`${prefix}Y`), 0.5, 0, 1) };
          const dx = boundedNumber(style.get(`${prefix}Dx`), 0, -MAX_COORDINATE, MAX_COORDINATE);
          const dy = boundedNumber(style.get(`${prefix}Dy`), 0, -MAX_COORDINATE, MAX_COORDINATE);
          if (dx !== 0 || dy !== 0) result.atOffset = { x: dx, y: dy };
          if (style.get(`${prefix}Perimeter`) === '0') result.exact = true;
        }
        return result;
      };
      const source = attributes.get('source');
      const target = attributes.get('target');
      const connector: DrawioConnector = {
        id: '',
        over: shapes.length,
        start: end('start', source, geometry.sourcePoint),
        end: end('end', target, geometry.targetPoint),
        points: geometry.points.map((p) => pointOf(p, parent.origin)),
        route: routeKind(style),
        curved: isOn(style, 'curved'),
        stroke: { colour: colourOfLine, widthPx: boundedNumber(style.get('strokeWidth'), 1, 0.1, 100), dashed: isOn(style, 'dashed') },
        labels: [],
      };
      const label = labelOf(cell, style);
      if (label.length > 0) connector.labels.push(connectorLabel(label, style, geometry));
      joined.push({ connector, source, target });
      return { ...inside, connector };
    }

    const relative = geometry.attributes.get('relative') === '1';
    if (parent.connector !== undefined && relative) {
      const label = labelOf(cell, style);
      if (label.length > 0) parent.connector.labels.push(connectorLabel(label, style, geometry));
      return inside;
    }

    const box: DrawioBox = { x: 0, y: 0, width: size(geometry.attributes.get('width')), height: size(geometry.attributes.get('height')) };
    if (relative && parent.box !== undefined) {
      const { x, y } = pointOf(geometry.offset, parent.box);
      box.x = x + boundedNumber(geometry.attributes.get('x'), 0, -1000, 1000) * parent.box.width;
      box.y = y + boundedNumber(geometry.attributes.get('y'), 0, -1000, 1000) * parent.box.height;
    } else {
      Object.assign(box, pointOf(geometry.attributes, parent.origin));
    }
    // Containers add up: what ends up beyond the bound is not a place on a page.
    if (Math.abs(box.x) > MAX_COORDINATE || Math.abs(box.y) > MAX_COORDINATE) {
      box.x = parent.origin.x;
      box.y = parent.origin.y;
    }
    inside.origin = { x: box.x, y: box.y };
    inside.box = box;
    if (parent.shape !== undefined) inside.shape = parent.shape;
    if (opacity === 0) {
      losses.hidden += 1;
      return inside;
    }

    const { figure, unknown } = figureOf(style);
    if (unknown) losses.unknownFigures += 1;
    if (figure === 'picture' || style.has('image')) losses.images += 1;
    const bare = figure === 'text' || figure === 'picture';
    const label = labelOf(cell, style);
    const inherited = (key: string, own: 'fill' | 'stroke', fallback: string | undefined): string | undefined =>
      style.get(key) === 'inherit' && parent.paint !== undefined ? parent.paint[own] : colour(style.get(key), fallback);
    const stroke = inherited('strokeColor', 'stroke', bare ? undefined : BLACK);
    const fill = style.get('fillColor') === 'strokeColor' ? stroke : inherited('fillColor', 'fill', bare ? undefined : WHITE);
    inside.paint = { fill, stroke };
    const shape: DrawioShape = {
      id: `s${shapes.length + 1}`,
      figure: figure === 'rect' && isOn(style, 'rounded') ? (boundedNumber(style.get('arcSize'), 15, 0, 100) >= 40 ? 'stadium' : 'roundRect') : figure,
      box,
      label,
      text: textStyle(style, false),
      wrap: style.get('whiteSpace') === 'wrap',
      inset: textInset(style),
      // A text on its own shows its background as a box does its fill.
      fill: fill ?? (figure === 'text' ? colour(style.get('labelBackgroundColor'), undefined) : undefined),
      stroke: {
        colour: stroke,
        widthPx: boundedNumber(style.get('strokeWidth'), 1, 0.1, 100),
        dashed: isOn(style, 'dashed'),
      },
      rounded: isOn(style, 'rounded'),
      rotation: ((boundedNumber(style.get('rotation'), 0, -3600, 3600) % 360) + 360) % 360,
      direction: oneOf(style.get('direction'), ['north', 'east', 'south', 'west'], 'east'),
      flipH: isOn(style, 'flipH'),
      flipV: isOn(style, 'flipV'),
      opacity,
    };
    if (parent.shape !== undefined) shape.parent = parent.shape;
    const side = labelSide(style);
    if (side !== undefined) shape.labelSide = side;
    const perimeter = style.get('perimeter');
    if (perimeter === 'orthogonalPerimeter' || perimeter === 'centerPerimeter') shape.meets = perimeter === 'centerPerimeter' ? 'middle' : 'level';
    let lined = linedSides(style);
    if (style.get('shape') === 'table') inside.table = { holds: 'rows', rowLines: isOn(style, 'rowLines', true), columnLines: isOn(style, 'columnLines', true) };
    if (parent.table !== undefined && lined !== undefined) {
      const isRow = parent.table.holds === 'rows';
      if (isRow) inside.table = { ...parent.table, holds: 'cells' };
      // The table's own lines, each drawn by what comes before it.
      const isLast = children.get(attributes.get('parent') ?? '')?.at(-1) === id;
      if (!isLast) lined = isRow ? { ...lined, bottom: lined.bottom || parent.table.rowLines } : { ...lined, right: lined.right || parent.table.columnLines };
    }
    if (lined !== undefined) {
      if (Object.values(lined).some((on) => on)) shape.linedSides = lined;
      else shape.stroke.colour = undefined;
    }
    if (figure === 'swimlane') {
      shape.headerSize = boundedNumber(style.get('startSize'), DEFAULT_HEADER_PX, 0, MAX_COORDINATE);
      if (style.get('horizontal') === '0') shape.headerOnLeft = true;
      const body = colour(style.get('swimlaneFillColor'), undefined);
      if (body !== undefined) shape.bodyFill = body;
    } else if (figure === 'lifeline') {
      shape.headerSize = boundedNumber(style.get('size'), LIFELINE_HEAD_PX, 0, MAX_COORDINATE);
      const participant = style.get('participant');
      if (participant === 'umlActor') shape.head = 'actor';
      else if (participant !== undefined && ['umlEntity', 'umlBoundary', 'umlControl'].includes(participant)) shape.head = 'ellipse';
    } else if (figure === 'frame') {
      shape.tab = { width: boundedNumber(style.get('width'), FRAME_TAB_PX.width, 0, MAX_COORDINATE), height: boundedNumber(style.get('height'), FRAME_TAB_PX.height, 0, MAX_COORDINATE) };
    }
    // A plain group (no fill, no line, no text) draws nothing: its contents stand on their own.
    if (figure === 'text' && !terminals.has(id) && labelText(label).trim() === '' && shape.fill === undefined && shape.stroke.colour === undefined) return inside;
    shapes.push(shape);
    shapeIds.set(id, shape.id);
    inside.shape = shape.id;
    return inside;
  };

  // Depth first, a cell before what it holds, which is the order draw.io paints in. No recursion: the nesting of
  // cells is the file's own, up to every cell of the page.
  const stack: Array<{ id: string; place: Place }> = [];
  const push = (ids: readonly string[], place: Place): void => {
    for (let i = ids.length - 1; i >= 0; i--) stack.push({ id: ids[i]!, place });
  };
  push(roots, { origin: { x: 0, y: 0 }, hidden: false });
  for (let next = stack.pop(); next !== undefined; next = stack.pop()) {
    push(children.get(next.id) ?? [], visit(next.id, cells.get(next.id)!, next.place));
  }

  for (const { connector, source, target } of joined) {
    const from = source === undefined ? undefined : shapeIds.get(source);
    const to = target === undefined ? undefined : shapeIds.get(target);
    if (from !== undefined && from === to && source !== target) {
      // Both ends are in one folded container: draw.io does not show it.
      losses.hidden += 1;
      continue;
    }
    if (from !== undefined) connector.start.shape = from;
    if (to !== undefined) connector.end.shape = to;
    for (const end of [connector.start, connector.end]) {
      if (end.shape !== undefined) continue;
      delete end.at;
      delete end.atOffset;
      delete end.exact;
    }
    if ((from === undefined && connector.start.point === undefined) || (to === undefined && connector.end.point === undefined)) {
      losses.loose += 1;
      continue;
    }
    connector.id = `c${connectors.length + 1}`;
    connectors.push(connector);
  }

  const warnings = LOSS_SENTENCES.filter(([key]) => losses[key] > 0).map(([key, sentence]) => sentence(String(losses[key]), losses[key] > 1));
  return { name, shapes, connectors, warnings };
}
