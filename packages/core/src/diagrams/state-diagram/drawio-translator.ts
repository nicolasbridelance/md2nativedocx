/**
 * A state diagram (Mermaid or PlantUML) -> one draw.io page (`mxGraphModel`), for a `.drawio` file (ADR 0020).
 *
 * The placement is the Word output's (`./layout.ts`), the boxes measured in draw.io's fonts. What is written
 * is what draw.io's own UML palette makes:
 *
 * - A state is a rounded rectangle, its description lines (PlantUML) under its name in the same box.
 * - `[*]` is a black disc (draw.io's `startState` is smaller than its cell: its edges stop short of it) or
 *   draw.io's `endState`, a choice a rhombus, a fork or a join a black bar.
 * - A composite state is a `swimlane` holding its states and notes: they move with it, and it folds. The
 *   dashed line between two concurrent regions is a `line` cell inside it.
 * - A transition is an edge attached to its two states, straight as in Word, with Word's bends when it goes
 *   round a box; its label hangs beside it and moves with it.
 * - A note is draw.io's `note` shape, joined to its state by a dotted edge.
 *
 * Security (AGENTS.md rules 2 and 3, ADR 0020 "Sécurité"): every text from the source goes through
 * `drawio-cells.ts`, escaped as HTML and again for its attribute; styles come from this file, the only values
 * from the source in a style being colours, through `validateHexColor`; ids are generated here.
 */

import type { GraphLimits } from '../../layout/graph-limits.js';
import { pointAlongPath } from '../../translator/path-geometry.js';
import { textColorFor } from '../../translator/text-color.js';
import { validateHexColor } from '../../translator/xml-escape.js';
import { edge, graphModel, linesHtml, ORIGIN_MARGIN_PX, ratio, vertex, type CellBox } from '../../translator/drawio-cells.js';
import {
  COMPOSITE_TITLE_H,
  extraLabelHeight,
  layoutStateDiagram,
  lines,
  NOTE_PAD,
  SELF_LOOP_W,
  transitionRoutes,
  type Frame,
  type StateMetrics,
  type TransitionRoute,
} from './layout.js';
import type { StateDiagram, StateNode } from './types.js';

/** The Word output's colours, so a state diagram looks the same in both. */
const LINE_COLOR = '2F5496';
const FILL = 'D9E2F3';
const NOTE_FILL = 'FFF5AD';
const NOTE_LINE = 'AAAA33';

/** Word's 9 pt names, 8 pt transition labels and notes, in px; the font 12 % wider, as for class diagrams. */
const METRICS: StateMetrics = { labelPx: 12, descriptionPx: 12, transitionPx: 11, notePx: 11, fontWidth: 1.12 };

/** Height of a region divider's cell: draw.io draws the line in its middle, and it needs some to be clicked. */
const DIVIDER_H = 8;

/** The colours and emphasis keys of a state's style; `bold` when its own style says nothing. */
function lookKeys(node: StateNode, bold: boolean): string[] {
  const fill = validateHexColor(node.fill, FILL);
  const fontStyle = ((node.bold ?? bold) ? 1 : 0) + (node.italic ? 2 : 0);
  return [
    `fillColor=#${fill}`,
    `strokeColor=#${validateHexColor(node.stroke, LINE_COLOR)}`,
    `fontColor=#${validateHexColor(node.textColor, textColorFor(fill))}`,
    `fontSize=${METRICS.labelPx}`,
    `fontStyle=${fontStyle}`,
  ];
}

/** The label (as HTML) and style of a state that holds no other. */
function stateCell(node: StateNode): { html: string; style: string } {
  const style = (...keys: string[]): string => `${keys.join(';')};`;
  switch (node.kind) {
    case 'start':
      return { html: '', style: style('ellipse', 'html=1', 'fillColor=#000000', 'strokeColor=#000000') };
    case 'end':
      return { html: '', style: style('ellipse', 'shape=endState', 'html=1', 'fillColor=#000000', 'strokeColor=#000000') };
    case 'choice':
      return { html: '', style: style('rhombus', 'html=1', ...lookKeys(node, false)) };
    case 'fork':
    case 'join':
      return { html: '', style: style('rounded=0', 'html=1', 'fillColor=#000000', 'strokeColor=none') };
    default: {
      const box = ['rounded=1', 'whiteSpace=wrap', 'html=1'];
      const description = node.description ?? [];
      if (description.length === 0) return { html: linesHtml(lines(node.label)), style: style(...box, ...lookKeys(node, false)) };
      // Bold in the text rather than in the style, which would make the description bold too.
      const name = (node.bold ?? true) ? `<b>${linesHtml(lines(node.label))}</b>` : linesHtml(lines(node.label));
      return { html: `${name}<br>${linesHtml(description)}`, style: style(...box, ...lookKeys({ ...node, bold: false }, false)) };
    }
  }
}

/** A composite state: its name in the header, a white area below for its states. */
function compositeStyle(node: StateNode): string {
  const keys = ['swimlane', 'rounded=1', 'arcSize=8', 'whiteSpace=wrap', 'html=1', `startSize=${COMPOSITE_TITLE_H + extraLabelHeight(node.label)}`];
  return `${[...keys, 'swimlaneFillColor=#FFFFFF', ...lookKeys(node, true)].join(';')};`;
}

/**
 * The style of a transition. One that shares its two states with another is fixed at its own points, so the two
 * stay side by side when a state moves; any other floats, aimed at the other state as in Word. A transition from
 * a state to itself is draw.io's own loop on the right side, `segment` being half its width and half its height.
 */
function transitionStyle(route: TransitionRoute, from: Frame, to: Frame): string {
  const keys = ['html=1', 'rounded=0', `strokeColor=#${LINE_COLOR}`, 'endArrow=block', 'endFill=1', 'endSize=6', 'fontColor=#000000', `fontSize=${METRICS.transitionPx}`, 'labelBackgroundColor=none'];
  const fixed = (exit: { x: number; y: number }, entry: { x: number; y: number }): string[] => [
    `exitX=${ratio(exit.x)}`,
    `exitY=${ratio(exit.y)}`,
    'exitDx=0',
    'exitDy=0',
    `entryX=${ratio(entry.x)}`,
    `entryY=${ratio(entry.y)}`,
    'entryDx=0',
    'entryDy=0',
  ];
  const within = (p: { x: number; y: number }, f: Frame): { x: number; y: number } => ({ x: (p.x - f.x) / f.width, y: (p.y - f.y) / f.height });
  // Not the orthogonal router: it folds a loop whose two ends are closer than its two jetties. No fixed ends
  // either: with them, draw.io's loop is a straight line along the state's side (both seen 2026-12-24).
  if (route.path.length === 0) keys.push('edgeStyle=loopEdgeStyle', 'direction=west', `segment=${SELF_LOOP_W / 2}`);
  if (route.shifted) keys.push(...fixed(within(route.path[0]!, from), within(route.path[route.path.length - 1]!, to)));
  return `${keys.join(';')};`;
}

/** Where along `path` (0 to 1) its point nearest to `p` is. */
function nearestFraction(path: TransitionRoute['path'], p: { x: number; y: number }): number {
  let best = 0.5;
  let bestDistance = Infinity;
  let before = 0;
  let total = 0;
  const lengths = path.slice(1).map((b, i) => Math.hypot(b.x - path[i]!.x, b.y - path[i]!.y));
  for (const length of lengths) total += length;
  if (total === 0) return best;
  lengths.forEach((length, i) => {
    const a = path[i]!;
    const b = path[i + 1]!;
    const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length * length)));
    const distance = Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = (before + t * length) / total;
    }
    before += length;
  });
  return best;
}

/** Where a transition's label hangs: a point along its edge, and how far from it the label's centre is. */
function labelSpot(route: TransitionRoute, from: Frame): { at: number; offset: { x: number; y: number } } | undefined {
  const box = route.label;
  if (!box) return undefined;
  const label = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  // draw.io's loop runs down the right of the state, its middle level with the state's.
  const loop = { x: from.x + from.width + SELF_LOOP_W, y: from.y + from.height / 2 };
  const fraction = route.path.length === 0 ? 0.5 : nearestFraction(route.path, label);
  const point = route.path.length === 0 ? loop : pointAlongPath(route.path, fraction);
  return { at: 2 * fraction - 1, offset: { x: label.x - point.x, y: label.y - point.y } };
}

/**
 * Translate a state diagram into one draw.io `mxGraphModel`, or `undefined` when it has no state (the caller
 * then writes a note page, as the Word output writes a note).
 *
 * @throws {DiagramTooLargeError} when the graph exceeds the limits.
 * @throws {RangeError} on a non-finite coordinate, which would be an internal error of the layout.
 */
export function translateStateDiagramToDrawio(chart: StateDiagram, limits: GraphLimits = {}): string | undefined {
  if (chart.states.length === 0) return undefined;
  const placed = layoutStateDiagram(chart, METRICS, limits);
  const { frames, nesting } = placed;

  // Cell ids are generated here, never taken from the source: `0` and `1` are draw.io's root and layer.
  const cellIds = new Map(chart.states.map((node, i) => [node.id, `s${i + 1}`]));
  /** The composite states holding `id`, innermost first (a region is not a cell: its states are the composite's). */
  const holders = (id: string): string[] => nesting.ancestorsOf(id).filter((a) => frames.has(a));
  const parentOf = (container: string | undefined): string => (container === undefined ? '1' : cellIds.get(container)!);
  /** A point of the layout in the coordinates of `container`: draw.io counts from the containing cell's corner. */
  const relative = <P extends { x: number; y: number }>(p: P, container: string | undefined): P => {
    const origin = container === undefined ? { x: -ORIGIN_MARGIN_PX, y: -ORIGIN_MARGIN_PX } : frames.get(container)!;
    return { ...p, x: p.x - origin.x, y: p.y - origin.y };
  };
  const place = (box: CellBox, container: string | undefined): [string, CellBox] => [parentOf(container), relative(box, container)];

  const cells: string[] = [];

  // States, a composite before what it holds: draw.io reads a parent before its children.
  const depth = (node: StateNode): number => holders(node.id).length;
  for (const node of [...chart.states].sort((a, b) => depth(a) - depth(b))) {
    const frame = frames.get(node.id);
    if (!frame) continue;
    const [parent, box] = place(frame, holders(node.id)[0]);
    const { html, style } = nesting.isComposite(node.id) ? { html: linesHtml(lines(node.label)), style: compositeStyle(node) } : stateCell(node);
    cells.push(vertex(cellIds.get(node.id)!, parent, html, style, box));
  }

  // Dividers between regions, each in the composite it divides.
  placed.dividers.forEach((d, i) => {
    const upright = d.x1 === d.x2;
    const box = upright
      ? { x: d.x1 - DIVIDER_H / 2, y: d.y1, width: DIVIDER_H, height: d.y2 - d.y1 }
      : { x: d.x1, y: d.y1 - DIVIDER_H / 2, width: d.x2 - d.x1, height: DIVIDER_H };
    const [parent, at] = place(box, d.composite);
    const style = `line;html=1;strokeWidth=1;dashed=1;fillColor=none;strokeColor=#${LINE_COLOR};${upright ? 'direction=south;' : ''}`;
    cells.push(vertex(`d${i + 1}`, parent, '', style, at, ' connectable="0"'));
  });

  // Transitions, each in the innermost composite holding both its ends.
  for (const [i, route] of transitionRoutes(chart, placed, METRICS)) {
    const t = chart.transitions[i]!;
    const around = new Set(holders(t.from));
    const container = holders(t.to).find((id) => around.has(id));
    const from = frames.get(t.from)!;
    const spot = labelSpot(route, from);
    cells.push(
      edge(
        `t${i + 1}`,
        parentOf(container),
        t.label ? linesHtml(lines(t.label)) : '',
        transitionStyle(route, from, frames.get(t.to)!),
        cellIds.get(t.from)!,
        cellIds.get(t.to)!,
        route.path.slice(1, -1).map((p) => relative(p, container)),
        spot?.at,
        spot?.offset,
      ),
    );
  }

  // Notes, each beside its state, in the same composite, joined to it by a dotted edge.
  for (const [i, frame] of placed.notes) {
    const note = chart.notes![i]!;
    const id = `n${i + 1}`;
    const [parent, box] = place(frame, holders(note.for)[0]);
    cells.push(
      vertex(
        id,
        parent,
        linesHtml(note.lines),
        `shape=note;size=12;whiteSpace=wrap;html=1;align=left;verticalAlign=top;spacingLeft=${NOTE_PAD};spacingTop=${NOTE_PAD / 2};fillColor=#${NOTE_FILL};strokeColor=#${NOTE_LINE};fontColor=#000000;fontSize=${METRICS.notePx};`,
        box,
      ),
      edge(`${id}e`, parent, '', `html=1;endArrow=none;startArrow=none;dashed=1;strokeColor=#${NOTE_LINE};`, id, cellIds.get(note.for)!),
    );
  }

  return graphModel(cells);
}
