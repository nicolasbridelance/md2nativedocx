/**
 * Geometry of the node shapes whose label stands below a small figure, shared by the OOXML and ODF
 * translators so both draw the same: `actor` (UML stick figure: head, body, arms, legs) and `interface` (UML
 * provided interface: a circle). The figure keeps its proportions whatever the box (it is centred, sized by
 * the box's height and width, whichever is smaller), so a wide box does not stretch it.
 */

import { ACTOR_FIGURE_RATIO, INTERFACE_FIGURE_PX } from '../layout/layout.js';
import type { Flowchart, LayoutResult, NodeShape } from '../types.js';

/** The shapes drawn as a figure with their label below. */
export type FigureShape = Extract<NodeShape, 'actor' | 'interface'>;

/** Whether `shape` is a {@link FigureShape}. */
export function isFigureShape(shape: NodeShape): shape is FigureShape {
  return shape === 'actor' || shape === 'interface';
}

/** A point, in the unit of the box it was computed for. */
export interface FigurePoint {
  x: number;
  y: number;
}

/** The figure's parts for a box of `width` x `height` (any unit; the result is in the same unit). */
export interface LabelledFigure {
  /** The filled circle: an actor's head, the whole of an interface. */
  head: { cx: number; cy: number; r: number };
  /** Open polylines: body, arms, legs (none for an interface). */
  strokes: FigurePoint[][];
  /** Top of the text area (the label sits between this and the bottom of the box). */
  textTop: number;
  /** The figure's own bounding box: connectors attach to its edges, not to the (wider) box of the label. */
  bounds: { x: number; y: number; width: number; height: number };
  /** Connection sites, in the order top, left, bottom, right: the midpoints of {@link bounds}' edges. */
  sites: FigurePoint[];
}

/** A box in any unit. */
interface BoxLike {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The part of a figure's box that connectors attach to. `box` and the result share a unit. */
export function figureConnectBox(shape: FigureShape, box: BoxLike): BoxLike {
  const { bounds } = labelledFigure(shape, box.width, box.height);
  return { x: box.x + bounds.x, y: box.y + bounds.y, width: bounds.width, height: bounds.height };
}

/** The figure of `shape` for a box. */
export function labelledFigure(shape: FigureShape, width: number, height: number): LabelledFigure {
  return shape === 'actor' ? actorFigure(width, height) : interfaceFigure(width, height);
}

/** The four connection sites of `bounds`, in the order top, left, bottom, right. */
function sitesOf({ x, y, width, height }: BoxLike): FigurePoint[] {
  return [
    { x: x + width / 2, y },
    { x, y: y + height / 2 },
    { x: x + width / 2, y: y + height },
    { x: x + width, y: y + height / 2 },
  ];
}

/** The circle takes a fixed share of the box's height, the label the rest. */
function interfaceFigure(width: number, height: number): LabelledFigure {
  const r = Math.min(height * (INTERFACE_FIGURE_PX.diameter / INTERFACE_FIGURE_PX.minHeight), width * 0.6) / 2;
  const cx = width / 2;
  const pad = r * 0.1;
  // Down to the bottom of the box, so a connector leaves below the label instead of crossing it.
  const bounds = { x: cx - r, y: pad, width: 2 * r, height: height - pad };
  return { head: { cx, cy: pad + r, r }, strokes: [], textTop: pad + 2 * r, bounds, sites: sitesOf(bounds) };
}

function actorFigure(width: number, height: number): LabelledFigure {
  const fh = height * ACTOR_FIGURE_RATIO;
  // Figure height, capped so a narrow box does not clip the arms.
  // Also kept a little short of the label area, so the legs never touch the label.
  const size = Math.min(fh * 0.84, width * 1.3);
  const cx = width / 2;
  const top = (fh - size) / 2;
  const r = size * 0.15;
  const neck = top + 2 * r;
  const hip = top + size * 0.62;
  const arms = top + size * 0.38;
  const armSpan = size * 0.3;
  const legSpan = size * 0.24;
  const bottom = top + size;
  // Down to the bottom of the box, so a connector leaves below the label instead of crossing it.
  const bounds = { x: cx - armSpan, y: top, width: 2 * armSpan, height: height - top };
  return {
    head: { cx, cy: top + r, r },
    strokes: [
      [{ x: cx, y: neck }, { x: cx, y: hip }],
      [{ x: cx - armSpan, y: arms }, { x: cx + armSpan, y: arms }],
      [{ x: cx - legSpan, y: bottom }, { x: cx, y: hip }, { x: cx + legSpan, y: bottom }],
    ],
    textTop: fh,
    bounds,
    sites: sitesOf(bounds),
  };
}

/**
 * The box each link end attaches to, by Mermaid id. An end that is no node is a subgraph (`A --> S`): the
 * connector stops at its container's border. Connectors attach to an actor's or interface's figure, not to the wider box
 * that also holds its label. One object per node (cached): a self-loop is recognised by its two ends being
 * the same Box object.
 */
export function attachBoxResolver(flowchart: Flowchart, layout: LayoutResult): (id: string) => BoxLike | undefined {
  const figures = new Map<string, FigureShape>();
  for (const n of flowchart.nodes) if (isFigureShape(n.shape)) figures.set(n.id, n.shape);
  const attachBoxes = new Map<string, BoxLike>();
  return (id) => {
    const box = layout.nodes[id];
    if (!box) return layout.subgraphs[id];
    const figure = figures.get(id);
    if (!figure) return box;
    let attach = attachBoxes.get(id);
    if (!attach) {
      attach = figureConnectBox(figure, box);
      attachBoxes.set(id, attach);
    }
    return attach;
  };
}
