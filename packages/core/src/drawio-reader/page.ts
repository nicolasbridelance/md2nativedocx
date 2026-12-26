/**
 * One page's cells made into shapes and connectors: placed in absolute px, cleaned of what the person does not
 * see in draw.io, every value checked (ADR 0017 §B).
 */

import { labelText, readLabel, type DrawioLabel, type LabelLosses } from './label.js';
import type { RawCell } from './cells.js';
import { DrawioRefusedError } from './limits.js';
import { arrowOf, boundedNumber, colour, figureOf, isOn, oneOf, parseStyle, type DrawioStyle } from './style.js';
import type { DrawioBox, DrawioConnector, DrawioEnd, DrawioInset, DrawioPage, DrawioPoint, DrawioShape, DrawioTextStyle } from './types.js';

/** Farthest coordinate and largest size read, in px: a hundred thousand A4 pages side by side. */
const MAX_COORDINATE = 1e6;
/** draw.io's own defaults. */
const DEFAULT_FONT_PX = 12;
const DEFAULT_HEADER_PX = 40;
const DEFAULT_SPACING_PX = 2;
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

/** draw.io's `spacing`, and what each side adds to it. A negative room is no room. */
function textInset(style: DrawioStyle): DrawioInset {
  const all = boundedNumber(style.get('spacing'), DEFAULT_SPACING_PX, 0, 1000);
  const side = (name: string): number => Math.max(0, all + boundedNumber(style.get(`spacing${name}`), 0, -1000, 1000));
  return { left: side('Left'), top: side('Top'), right: side('Right'), bottom: side('Bottom') };
}

/** Whether a style paints no text at all, which draw.io then does not show. */
const hidesText = (style: DrawioStyle): boolean =>
  isOn(style, 'noLabel') || boundedNumber(style.get('textOpacity'), 100, 0, 100) === 0 || boundedNumber(style.get('fontSize'), DEFAULT_FONT_PX, 0, 400) === 0 || style.get('fontColor') === 'none';

function labelSide(style: DrawioStyle): DrawioShape['labelSide'] {
  const vertical = style.get('verticalLabelPosition');
  const horizontal = style.get('labelPosition');
  if (vertical === 'top') return 'above';
  if (vertical === 'bottom') return 'below';
  return horizontal === 'left' || horizontal === 'right' ? horizontal : undefined;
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
      const router = style.get('edgeStyle');
      const connector: DrawioConnector = {
        id: '',
        start: end('start', source, geometry.sourcePoint),
        end: end('end', target, geometry.targetPoint),
        points: geometry.points.map((p) => pointOf(p, parent.origin)),
        route: router === undefined || router === '' || router === 'none' ? 'straight' : router === 'entityRelationEdgeStyle' ? 'sideways' : 'orthogonal',
        curved: isOn(style, 'curved'),
        stroke: { colour: colourOfLine, widthPx: boundedNumber(style.get('strokeWidth'), 1, 0.1, 100), dashed: isOn(style, 'dashed') },
        labels: [],
      };
      const label = labelOf(cell, style);
      if (label.length > 0) {
        connector.labels.push({ label, text: textStyle(style, true), at: boundedNumber(geometry.attributes.get('x'), 0, -1, 1), across: coordinate(geometry.attributes.get('y')), offset: pointOf(geometry.offset, { x: 0, y: 0 }) });
      }
      joined.push({ connector, source, target });
      return { ...inside, connector };
    }

    const relative = geometry.attributes.get('relative') === '1';
    if (parent.connector !== undefined && relative) {
      const label = labelOf(cell, style);
      if (label.length > 0) {
        parent.connector.labels.push({
          label,
          text: textStyle(style, true),
          at: boundedNumber(geometry.attributes.get('x'), 0, -1, 1),
          across: coordinate(geometry.attributes.get('y')), offset: pointOf(geometry.offset, { x: 0, y: 0 }),
        });
      }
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
    const shape: DrawioShape = {
      id: `s${shapes.length + 1}`,
      figure: figure === 'rect' && isOn(style, 'rounded') ? (boundedNumber(style.get('arcSize'), 15, 0, 100) >= 40 ? 'stadium' : 'roundRect') : figure,
      box,
      label,
      text: textStyle(style, false),
      wrap: style.get('whiteSpace') === 'wrap',
      inset: textInset(style),
      fill: colour(style.get('fillColor'), bare ? undefined : WHITE),
      stroke: {
        colour: colour(style.get('strokeColor'), bare ? undefined : BLACK),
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
    if (style.get('perimeter') === 'orthogonalPerimeter') shape.levelEnds = true;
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
