/**
 * draw.io's style strings (`rhombus;fillColor=#fff;…`) read against closed lists (ADR 0017 §B): no value of the
 * file goes out of here as it came. A colour passes `validateHexColor`, a number is finite and bounded, a name is
 * looked up; anything else is the default.
 */

import { CSS_NAMED_COLORS } from '../parser/css-named-colors.js';
import { validateHexColor } from '../translator/xml-escape.js';
import type { DrawioArrow, DrawioFigure } from './types.js';

export type DrawioStyle = ReadonlyMap<string, string>;

/** `key=value` pairs, and bare names with an empty value. The last of two wins, as in draw.io. */
export function parseStyle(style: string): DrawioStyle {
  const result = new Map<string, string>();
  for (const item of style.split(';')) {
    const equals = item.indexOf('=');
    const key = (equals < 0 ? item : item.slice(0, equals)).trim();
    if (key !== '') result.set(key, equals < 0 ? '' : item.slice(equals + 1).trim());
  }
  return result;
}

/** A finite decimal number within bounds, or `fallback`. */
export function boundedNumber(value: string | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || value.length > 40 || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d{1,3})?$/.test(value)) return fallback;
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : fallback;
}

/** Whether a 0/1 key is on. */
export const isOn = (style: DrawioStyle, key: string, fallback = false): boolean => (style.has(key) ? style.get(key) === '1' : fallback);

/**
 * A colour as six hexadecimal digits; `undefined` for `none`, which paints nothing; `fallback` for anything not
 * understood. `light-dark(a, b)`, which draw.io writes since its dark mode, gives its light colour; `rgb(…)`, which
 * browsers write in the labels edited in them, is read as three numbers.
 */
export function colour(value: string | undefined, fallback: string | undefined): string | undefined {
  if (value === undefined || value.length > 200) return fallback;
  let name = value.trim().toLowerCase();
  if (name.startsWith('light-dark(')) name = /^(?:rgba?\([^()]*\)|[^,()]*)/.exec(name.slice('light-dark('.length).trimStart())![0].trim();
  if (name === 'none' || name === 'transparent') return undefined;
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(\d?\.?\d{1,20})\s*)?\)$/.exec(name);
  if (rgb) {
    if (rgb[4] !== undefined && Number(rgb[4]) === 0) return undefined;
    name = `#${rgb.slice(1, 4).map((c) => Math.min(255, Number(c)).toString(16).padStart(2, '0')).join('')}`;
  }
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(name);
  const hex = short ? short.slice(1).map((c) => c + c).join('') : name.startsWith('#') ? name.slice(1) : CSS_NAMED_COLORS.get(name);
  const checked = validateHexColor(hex, '');
  return checked === '' ? fallback : checked;
}

/** draw.io's names, bare or as `shape=`, for the figures this project draws. */
const FIGURES: ReadonlyMap<string, DrawioFigure> = new Map<string, DrawioFigure>([
  ['label', 'rect'],
  ['rectangle', 'rect'],
  ['rect', 'rect'],
  ['partialRectangle', 'rect'],
  ['tableRow', 'rect'],
  ['module', 'rect'],
  ['component', 'rect'],
  ['ext', 'rect'],
  ['ellipse', 'ellipse'],
  ['mxgraph.flowchart.start_1', 'ellipse'],
  ['mxgraph.flowchart.start_2', 'ellipse'],
  ['mxgraph.flowchart.on-page_reference', 'ellipse'],
  ['doubleEllipse', 'doubleCircle'],
  ['endState', 'endState'],
  ['startState', 'ellipse'],
  ['sumEllipse', 'crossedCircle'],
  ['mxgraph.flowchart.summing_function', 'crossedCircle'],
  ['rhombus', 'diamond'],
  ['mxgraph.flowchart.decision', 'diamond'],
  ['triangle', 'triangleRight'],
  ['mxgraph.flowchart.extract_or_measurement', 'triangle'],
  ['mxgraph.flowchart.merge_or_storage', 'triangleInverted'],
  ['hexagon', 'hexagon'],
  ['mxgraph.flowchart.preparation', 'hexagon'],
  ['parallelogram', 'parallelogram'],
  ['mxgraph.flowchart.data', 'parallelogram'],
  ['trapezoid', 'trapezoid'],
  ['mxgraph.flowchart.manual_operation', 'trapezoidAlt'],
  ['cylinder', 'cylinder'],
  ['cylinder2', 'cylinder'],
  ['cylinder3', 'cylinder'],
  ['mxgraph.flowchart.database', 'cylinder'],
  ['datastore', 'cylinder'],
  ['mxgraph.flowchart.direct_data', 'horizontalCylinder'],
  ['process', 'subroutine'],
  ['mxgraph.flowchart.predefined_process', 'subroutine'],
  ['mxgraph.flowchart.process', 'rect'],
  ['mxgraph.flowchart.terminator', 'stadium'],
  ['document', 'document'],
  ['mxgraph.flowchart.document', 'document'],
  ['card', 'card'],
  ['mxgraph.flowchart.card', 'card'],
  ['delay', 'delay'],
  ['mxgraph.flowchart.delay', 'delay'],
  ['internalStorage', 'windowPane'],
  ['mxgraph.flowchart.internal_storage', 'windowPane'],
  ['collate', 'hourglass'],
  ['mxgraph.flowchart.collate', 'hourglass'],
  ['display', 'curvedTrapezoid'],
  ['mxgraph.flowchart.display', 'curvedTrapezoid'],
  ['mxgraph.basic.flash', 'bolt'],
  ['tape', 'paperTape'],
  ['mxgraph.flowchart.paper_tape', 'paperTape'],
  ['manualInput', 'manualInput'],
  ['mxgraph.flowchart.manual_input', 'manualInput'],
  ['mxgraph.arrows2.arrow', 'asymmetric'],
  ['umlActor', 'actor'],
  ['actor', 'actor'],
  ['cloud', 'cloud'],
  ['curlyBracket', 'brace'],
  ['note', 'note'],
  ['note2', 'note'],
  ['swimlane', 'swimlane'],
  ['table', 'swimlane'],
  ['umlLifeline', 'lifeline'],
  ['umlFrame', 'frame'],
  ['umlDestroy', 'cross'],
  ['line', 'line'],
  ['image', 'picture'],
  ['icon', 'picture'],
  ['imageBackground', 'picture'],
  ['text', 'text'],
  ['group', 'text'],
  ['edgeLabel', 'text'],
]);

/** What a figure not drawn here looks like from afar: the outline draw.io stops its connectors at. */
const PERIMETERS: ReadonlyMap<string, DrawioFigure> = new Map<string, DrawioFigure>([
  ['ellipsePerimeter', 'ellipse'],
  ['rhombusPerimeter', 'diamond'],
  ['hexagonPerimeter2', 'hexagon'],
]);

/** The figure a style names, and whether draw.io's own is one this project does not draw. */
export function figureOf(style: DrawioStyle): { figure: DrawioFigure; unknown: boolean } {
  const shape = style.get('shape');
  if (style.has('image') && shape === undefined) return { figure: 'picture', unknown: false };
  if (shape !== undefined) {
    const figure = FIGURES.get(shape);
    // A `stencil(…)` is a compressed drawing of its own: never decompressed.
    return figure === undefined ? { figure: PERIMETERS.get(style.get('perimeter') ?? '') ?? 'rect', unknown: true } : { figure, unknown: false };
  }
  for (const [key, value] of style) {
    const figure = value === '' ? FIGURES.get(key) : undefined;
    if (figure !== undefined) return { figure, unknown: false };
  }
  return { figure: 'rect', unknown: false };
}

const ARROWS: ReadonlyMap<string, DrawioArrow> = new Map<string, DrawioArrow>([
  ['none', 'none'],
  ['classic', 'triangle'],
  ['classicThin', 'triangle'],
  ['block', 'triangle'],
  ['blockThin', 'triangle'],
  ['async', 'triangle'],
  ['open', 'open'],
  ['openThin', 'open'],
  ['openAsync', 'open'],
  ['oval', 'oval'],
  ['circle', 'oval'],
  ['circlePlus', 'oval'],
  ['diamond', 'diamond'],
  ['diamondThin', 'diamond'],
  ['halfCircle', 'open'],
  ['cross', 'cross'],
  ['ERone', 'one'],
  ['ERmandOne', 'exactlyOne'],
  ['ERmany', 'many'],
  ['ERoneToMany', 'oneOrMany'],
  ['ERzeroToOne', 'zeroOrOne'],
  ['ERzeroToMany', 'zeroOrMany'],
]);

/** One end of a line: its arrow, and whether it is painted full. An arrow not in the list is the usual one. */
export function arrowOf(style: DrawioStyle, at: 'start' | 'end'): { arrow: DrawioArrow; filled: boolean } {
  const name = style.get(`${at}Arrow`);
  const arrow = name === undefined || name === '' ? (at === 'end' ? 'triangle' : 'none') : (ARROWS.get(name) ?? 'triangle');
  return { arrow, filled: isOn(style, `${at}Fill`, true) };
}

/** The value of a key when it is one of `allowed`, else `fallback`. */
export function oneOf<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.find((a) => a === value) ?? fallback;
}
