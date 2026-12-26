/**
 * What the `.drawio` reader gives (ADR 0017): pages of shapes and connectors in absolute px, every value checked.
 *
 * Nothing here is copied from the file but text (labels, page names), which the translators escape. Ids are the
 * reader's own, colours are six hexadecimal digits, numbers are finite and bounded, everything else comes from a
 * closed list.
 */

import type { DrawioLabel } from './label.js';
import type { NodeShape } from '../types.js';

/** The figure of a shape. What draw.io has and this list does not is a `rect`, and is reported. */
export type DrawioFigure =
  | Exclude<NodeShape, 'bar' | 'collapsedGroup' | 'filledCircle' | 'braceLeft' | 'braceRight' | 'bracePair'>
  /** A triangle pointing right, draw.io's own; `triangle` points up. */
  | 'triangleRight'
  /** A label on its own, with no outline. */
  | 'text'
  /** A box with a header band ({@link DrawioShape.headerSize}): a swimlane, a UML class, a table. */
  | 'swimlane'
  /** A curly bracket. */
  | 'brace'
  /** A horizontal line across the middle of the box. */
  | 'line'
  /** A sheet with a folded corner. */
  | 'note'
  /** UML lifeline: a head, and a dashed line below it. */
  | 'lifeline'
  /** UML frame: an outline with its title in a corner tab. */
  | 'frame'
  /** The X that ends a UML lifeline. */
  | 'cross'
  /** Where a picture was. The picture itself is never opened nor carried over. */
  | 'picture';

/** A colour: six hexadecimal digits without `#`, or no paint at all. */
export type DrawioColour = string;

export interface DrawioBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DrawioPoint {
  x: number;
  y: number;
}

/** How text is set: draw.io's own defaults are already applied. */
export interface DrawioTextStyle {
  colour: DrawioColour;
  /** Size in px. */
  sizePx: number;
  align: 'left' | 'center' | 'right';
  verticalAlign: 'top' | 'middle' | 'bottom';
}

/** Room kept between a box and its text, in px. */
export interface DrawioInset {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface DrawioStroke {
  /** `undefined`: no line. */
  colour: DrawioColour | undefined;
  widthPx: number;
  dashed: boolean;
}

export interface DrawioShape {
  /** `s1`, `s2`… in the order draw.io paints them. */
  id: string;
  /** The shape it is inside of and moves with, when there is one. */
  parent?: string;
  figure: DrawioFigure;
  box: DrawioBox;
  label: DrawioLabel;
  text: DrawioTextStyle;
  /** The text goes on to a new line at the edge of the box; else it runs past it. */
  wrap: boolean;
  inset: DrawioInset;
  /** Where the label stands from the box, when not in it. */
  labelSide?: 'left' | 'right' | 'above' | 'below';
  /** `undefined`: no fill. */
  fill: DrawioColour | undefined;
  stroke: DrawioStroke;
  rounded: boolean;
  /** Clockwise, 0 to 360 excluded. */
  rotation: number;
  /** Which way a figure points; `east` is how draw.io draws it when nothing is said. */
  direction: 'north' | 'east' | 'south' | 'west';
  flipH: boolean;
  flipV: boolean;
  /** 0 (never: such an element is hidden) to 100. */
  opacity: number;
  /** Size of the header band of a `swimlane`, and of the head of a `lifeline`. */
  headerSize?: number;
  /** Size of the title's tab on a `frame`. */
  tab?: { width: number; height: number };
  /** What heads a `lifeline`, when not a box. */
  head?: 'actor' | 'ellipse';
  /** The header stands on the left instead of on top. */
  headerOnLeft?: true;
  /** Connectors held by no point of it meet it level with their other end, not towards its middle: a UML activation bar. */
  levelEnds?: true;
  /** Fill of a `swimlane` below its header, which `fill` paints. */
  bodyFill?: DrawioColour;
}

/** What a line ends with. */
export type DrawioArrow = 'none' | 'triangle' | 'open' | 'oval' | 'diamond' | 'cross' | 'one' | 'many' | 'oneOrMany' | 'zeroOrOne' | 'zeroOrMany' | 'exactlyOne';

export interface DrawioEnd {
  /** The shape this end is attached to. */
  shape?: string;
  /** Where on that shape, from 0 to 1 of its width and height, when the drawing fixes it. */
  at?: DrawioPoint;
  /** How far from `at`, in px. */
  atOffset?: DrawioPoint;
  /** `at` is meant as it is, even inside the figure; otherwise the end stands on the figure's outline. */
  exact?: true;
  /** Where the end is when attached to nothing. */
  point?: DrawioPoint;
  arrow: DrawioArrow;
  /** The arrow is painted full; hollow otherwise. */
  filled: boolean;
}

/** A label on a connector. */
export interface DrawioConnectorLabel {
  label: DrawioLabel;
  text: DrawioTextStyle;
  /** Along the connector, from -1 (its start) to 1 (its end). */
  at: number;
  /** How far to the side of the line, in px: the left of someone walking from its start when positive. */
  across: number;
  /** How far from there, in px. */
  offset: DrawioPoint;
}

export interface DrawioConnector {
  /** `c1`, `c2`… in the order draw.io paints them. */
  id: string;
  start: DrawioEnd;
  end: DrawioEnd;
  /** The bends the drawing fixes, in order. */
  points: DrawioPoint[];
  /** `sideways` is `orthogonal`, leaving and arriving by the left or right side only. */
  route: 'straight' | 'orthogonal' | 'sideways';
  /** Drawn smooth. */
  curved: boolean;
  stroke: DrawioStroke & { colour: DrawioColour };
  labels: DrawioConnectorLabel[];
}

export interface DrawioPage {
  /** The page's name, or `Page-1`, `Page-2`… when it has none. */
  name: string;
  shapes: DrawioShape[];
  connectors: DrawioConnector[];
  /** What was not carried over, counted, in plain sentences that never quote the file. */
  warnings: string[];
}
