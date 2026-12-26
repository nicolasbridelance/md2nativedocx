/**
 * Placement of a state diagram, shared by its Word and draw.io translators: the boxes measured in the output's
 * own font ({@link StateMetrics}), the blocks laid out by Dagre, and the transitions' lines and labels. No
 * output format here. Moved out of `translator.ts` when `.drawio` became its second user (ADR 0012, ADR 0020).
 *
 * Composite states are laid out from the inside out, one Dagre graph per block: a composite's content is
 * laid out alone, in the composite's own direction (Mermaid's default, top to bottom, when it declares
 * none), and the composite then enters its parent's graph as one box of that size. Mermaid lays out a
 * composite the same way when no transition crosses its border. Laying out each block alone, rather than
 * one compound Dagre graph, keeps clear of Dagre's failures on clusters holding cycles (see `layout.ts`),
 * which state machines are full of, and makes a transition to a composite (`A --> Composite`) an ordinary
 * edge. A transition that does cross a border (`Outside --> Inner`) is laid out as a link between the
 * boxes holding its ends at the level where they meet, and drawn straight to the inner state.
 *
 * Concurrent regions (`--`) are laid out one by one too, then placed side by side across the composite's
 * flow (in a row for a top-to-bottom composite, in a column for a left-to-right one), dashed lines between.
 */

import dagre from 'dagre';
import { assertWithinLimits, layoutWithinLimits, nodeKey } from '../../layout/dagre-layout.js';
import type { GraphLimits } from '../../layout/graph-limits.js';
import { estimateTextWidth } from '../../layout/layout.js';
import { edgePoint, parallelEdgeOffset, perpendicularUnit, shiftPoint } from '../../translator/graph-shapes.js';
import { segmentCrossesBox } from '../../translator/path-geometry.js';
import type { StateDiagram, StateNode, StateNote, StateRegion } from './types.js';

/** The text sizes an output draws with, in px, and how wide its font is. */
export interface StateMetrics {
  labelPx: number;
  descriptionPx: number;
  transitionPx: number;
  notePx: number;
  /** Width of the output's font against the one `estimateTextWidth` is calibrated on (1 for Word). */
  fontWidth: number;
}

function textWidth(text: string, fontPx: number, metrics: StateMetrics): number {
  return estimateTextWidth(text, fontPx) * metrics.fontWidth;
}

export const NORMAL_H = 36;
/** Description lines under a state's label (PlantUML `State : text`). */
const DESC_LINE_H = 15;
const DESC_PAD = 6;
export const PAD_X = 12;

/** Composite state: title band height, padding around its content. */
export const COMPOSITE_TITLE_H = 28;
const COMPOSITE_PAD = 14;
/** Gap between two concurrent regions, the dashed divider in its middle. */
const REGION_GAP = 24;
/** Note: line height and padding. */
const NOTE_LINE_H = 18;
export const NOTE_PAD = 10;
/** Gap between a state and its notes, and between two notes on the same side. */
const NOTE_GAP = 16;
const NOTE_STACK_GAP = 8;
/** Gap between two transitions joining the same pair of states (`A --> B`, `B --> A`). */
const PARALLEL_GAP = 14;

const START_END_SIZE = 18;
const END_OUTER_SIZE = 26;
const CHOICE_SIZE = 34;
const FORK_LENGTH = 50;
const FORK_THICKNESS = 8;

/** How far a self-transition's loop reaches out to the right of its state. */
export const SELF_LOOP_W = 22;


/** A state or transition label's lines: the parser marks each line break (`<br>`) with a `\n`. */
export function lines(label: string): string[] {
  return label.split('\n');
}

/** Width of `label`'s widest line. */
function labelWidth(label: string, fontPx: number, metrics: StateMetrics): number {
  return Math.max(...lines(label).map((l) => textWidth(l, fontPx, metrics)));
}

/** Height of a transition label's text box. */
export function transitionLabelHeight(label: string): number {
  return LABEL_H + (lines(label).length - 1) * LABEL_LINE_H;
}

/** Extra height a state's label needs past its first line. */
export function extraLabelHeight(label: string): number {
  return (lines(label).length - 1) * LABEL_LINE_H_STATE;
}
/** Height of each further line of a state's label. */
const LABEL_LINE_H_STATE = 15;

const RANKDIR: Readonly<Record<StateDiagram['direction'], 'TB' | 'BT' | 'LR' | 'RL'>> = {
  TD: 'TB',
  BT: 'BT',
  LR: 'LR',
  RL: 'RL',
};

export interface NodeSize {
  width: number;
  height: number;
}

function sizeForNode(node: StateNode, direction: StateDiagram['direction'], metrics: StateMetrics): NodeSize {
  switch (node.kind) {
    case 'start':
      return { width: START_END_SIZE, height: START_END_SIZE };
    case 'end':
      return { width: END_OUTER_SIZE, height: END_OUTER_SIZE };
    case 'choice':
      return { width: CHOICE_SIZE, height: CHOICE_SIZE };
    case 'fork':
    case 'join':
      return direction === 'LR' || direction === 'RL'
        ? { width: FORK_THICKNESS, height: FORK_LENGTH }
        : { width: FORK_LENGTH, height: FORK_THICKNESS };
    default: {
      const description = node.description ?? [];
      const widest = Math.max(labelWidth(node.label, metrics.labelPx, metrics), ...description.map((l) => textWidth(l, metrics.descriptionPx, metrics)));
      return {
        width: Math.max(70, widest + PAD_X * 2),
        height: NORMAL_H + extraLabelHeight(node.label) + (description.length > 0 ? description.length * DESC_LINE_H + DESC_PAD : 0),
      };
    }
  }
}

/** Every transition label's own box: its widest line, and room around it. */
function transitionLabelWidth(label: string, metrics: StateMetrics): number {
  return labelWidth(label, metrics.transitionPx, metrics) + 12;
}

/** A box, top-left corner and size, in the coordinates of the block it was laid out in. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A laid-out block (the diagram, a composite's content or one region): everything in it, at any depth. */
export interface BlockLayout {
  width: number;
  height: number;
  /** Every state in the block, composites included, at any depth. */
  frames: Map<string, Frame>;
  /** Dashed lines between regions, each with the composite state it divides. */
  dividers: Array<{ composite: string; x1: number; y1: number; x2: number; y2: number }>;
  /** Centre of the room Dagre kept for a transition's label, by the transition's index. */
  labels: Map<number, { x: number; y: number }>;
  /** Dagre's route for a transition laid out in a block (its points, end to end), by the transition's index. */
  routes: Map<number, Array<{ x: number; y: number }>>;
  /** Every note in the block, at any depth, by the note's index in `StateDiagram.notes`. */
  notes: Map<number, Frame>;
}

export function centre(f: Frame): { x: number; y: number } {
  return { x: f.x + f.width / 2, y: f.y + f.height / 2 };
}

function offsetFrame(f: Frame, dx: number, dy: number): Frame {
  return { x: f.x + dx, y: f.y + dy, width: f.width, height: f.height };
}

/** Copy `inner`'s frames into `outer`, shifted by (`dx`, `dy`). */
function mergeInto(outer: BlockLayout, inner: BlockLayout, dx: number, dy: number): void {
  for (const [id, f] of inner.frames) outer.frames.set(id, offsetFrame(f, dx, dy));
  for (const d of inner.dividers) outer.dividers.push({ composite: d.composite, x1: d.x1 + dx, y1: d.y1 + dy, x2: d.x2 + dx, y2: d.y2 + dy });
  for (const [i, p] of inner.labels) outer.labels.set(i, { x: p.x + dx, y: p.y + dy });
  for (const [i, points] of inner.routes) outer.routes.set(i, points.map((p) => ({ x: p.x + dx, y: p.y + dy })));
  for (const [i, f] of inner.notes) outer.notes.set(i, offsetFrame(f, dx, dy));
}

function emptyLayout(): BlockLayout {
  return { width: 0, height: 0, frames: new Map(), dividers: [], labels: new Map(), routes: new Map(), notes: new Map() };
}

/** The diagram's nesting: what each block holds. The key of the diagram itself is `undefined`. */
export class Nesting {
  readonly children = new Map<string | undefined, StateNode[]>();
  readonly regions = new Map<string, StateRegion[]>();
  private readonly parentOf = new Map<string, string | undefined>();

  constructor(chart: StateDiagram) {
    const regionIds = new Set((chart.regions ?? []).map((r) => r.id));
    const stateIds = new Set(chart.states.map((s) => s.id));
    for (const node of chart.states) {
      // A parent that names nothing drawn (hand-built AST) puts the state at the top level.
      const parent = node.parent !== undefined && (stateIds.has(node.parent) || regionIds.has(node.parent)) && node.parent !== node.id ? node.parent : undefined;
      this.parentOf.set(node.id, parent);
      const list = this.children.get(parent) ?? [];
      list.push(node);
      this.children.set(parent, list);
    }
    for (const region of chart.regions ?? []) {
      // An empty region has nothing to draw; a region of a state that does not exist is dropped.
      if (!this.children.has(region.id) || !stateIds.has(region.parent)) continue;
      this.parentOf.set(region.id, region.parent);
      const list = this.regions.get(region.parent) ?? [];
      list.push(region);
      this.regions.set(region.parent, list);
    }
    // A cycle of parents (only a hand-built AST can have one) would recurse for ever: cut it at the top level.
    for (const node of chart.states) {
      const seen = new Set<string>();
      for (let at: string | undefined = node.id; at !== undefined; at = this.parentOf.get(at)) {
        if (seen.has(at)) {
          this.detach(node.id);
          break;
        }
        seen.add(at);
      }
    }
  }

  private detach(id: string): void {
    const parent = this.parentOf.get(id);
    const list = this.children.get(parent) ?? [];
    const node = list.find((n) => n.id === id);
    this.children.set(parent, list.filter((n) => n.id !== id));
    this.parentOf.set(id, undefined);
    if (node) this.children.set(undefined, [...(this.children.get(undefined) ?? []), node]);
  }

  isComposite(id: string): boolean {
    return (this.children.get(id)?.length ?? 0) > 0 || this.regions.has(id);
  }

  /** The composite states and regions that hold `id`, at any depth. */
  ancestorsOf(id: string): string[] {
    const out: string[] = [];
    for (let at = this.parentOf.get(id); at !== undefined && !out.includes(at); at = this.parentOf.get(at)) out.push(at);
    return out;
  }

  /** The member of block `block` that holds `id` (`id` itself when it is one), or `undefined` if none does. */
  memberOf(id: string, block: string | undefined): string | undefined {
    for (let at: string | undefined = id; at !== undefined; at = this.parentOf.get(at)) {
      if (this.parentOf.get(at) === block && this.parentOf.has(at)) return at;
    }
    return undefined;
  }
}

/** Room a self-transition's loop and label take on the right of its state. */
function selfLoopRooms(chart: StateDiagram, metrics: StateMetrics): Map<string, number> {
  const rooms = new Map<string, number>();
  for (const t of chart.transitions) {
    if (t.from !== t.to) continue;
    const room = SELF_LOOP_W + (t.label ? labelWidth(t.label, metrics.transitionPx, metrics) + 8 : 0);
    rooms.set(t.from, Math.max(rooms.get(t.from) ?? 0, room));
  }
  return rooms;
}

/** A note's box: its longest line, its line count, padding, and the folded corner's room. */
function noteSize(note: StateNote, metrics: StateMetrics): NodeSize {
  const widest = Math.max(0, ...note.lines.map((line) => textWidth(line, metrics.notePx, metrics)));
  return { width: Math.max(60, widest + 2 * NOTE_PAD + 12), height: Math.max(1, note.lines.length) * NOTE_LINE_H + 2 * NOTE_PAD };
}

/**
 * What one member of a block takes in its Dagre graph: the state, its self-loop's room on its right, and its
 * notes on their sides (stacked when several share a side). Dagre then keeps the notes clear of every other
 * box, as it does the state. Positions are relative to the member's box, the box around all of them.
 *
 * Transitions are straight lines to the state's centre, and they come in along the block's flow: from above
 * and below in a top-to-bottom block, from the sides in a left-to-right one. A note on such a side is moved
 * off the state's axis (to the right of it above or below, beneath it on the left or right), so the lines
 * coming in along the flow pass beside it instead of through it. A note on a side across the flow stays
 * centred on the state.
 */
interface MemberBox {
  width: number;
  height: number;
  state: { x: number; y: number };
  notes: Array<{ index: number; frame: Frame }>;
}

function memberBox(size: NodeSize, loopRoom: number, notes: Array<{ index: number; note: StateNote }>, direction: StateDiagram['direction'], metrics: StateMetrics): MemberBox {
  const vertical = direction === 'TD' || direction === 'BT';
  const bySide = (side: StateNote['side']) => notes.filter(({ note }) => note.side === side).map(({ index, note }) => ({ index, size: noteSize(note, metrics) }));
  const stackH = (list: Array<{ size: NodeSize }>): number => list.reduce((h, n) => h + n.size.height, 0) + Math.max(0, list.length - 1) * NOTE_STACK_GAP;
  // Everything placed around the state, its top-left corner at (0, 0); the box is then fitted around it all.
  const placed: Array<{ index: number; frame: Frame }> = [];
  const cx = size.width / 2;
  const cy = size.height / 2;
  const stack = (list: ReturnType<typeof bySide>, x: (w: number) => number, top: number): void => {
    let y = top;
    for (const n of list) {
      placed.push({ index: n.index, frame: { x: x(n.size.width), y, width: n.size.width, height: n.size.height } });
      y += n.size.height + NOTE_STACK_GAP;
    }
  };
  const left = bySide('left');
  const right = bySide('right');
  const top = bySide('top');
  const bottom = bySide('bottom');
  // Left and right: centred on the state, or beneath its axis in a left-to-right block.
  const sideTop = (list: ReturnType<typeof bySide>): number => (vertical ? cy - stackH(list) / 2 : cy + NOTE_STACK_GAP);
  stack(left, (w) => -NOTE_GAP - w, sideTop(left));
  stack(right, () => size.width + loopRoom + NOTE_GAP, sideTop(right));
  // Above and below: centred on the state, or right of its axis in a top-to-bottom block.
  const across = (w: number): number => (vertical ? cx + NOTE_STACK_GAP : cx - w / 2);
  stack(top, across, -NOTE_GAP - stackH(top));
  stack(bottom, across, size.height + NOTE_GAP);

  let minX = 0;
  let minY = 0;
  let maxX = size.width + loopRoom;
  let maxY = size.height;
  for (const { frame: f } of placed) {
    minX = Math.min(minX, f.x);
    minY = Math.min(minY, f.y);
    maxX = Math.max(maxX, f.x + f.width);
    maxY = Math.max(maxY, f.y + f.height);
  }
  return {
    width: maxX - minX,
    height: maxY - minY,
    state: { x: -minX, y: -minY },
    notes: placed.map(({ index, frame }) => ({ index, frame: offsetFrame(frame, -minX, -minY) })),
  };
}

/** Lays the diagram out block by block, from the inside out (see the module doc comment). */
class StateLayout {
  private readonly loopRooms: Map<string, number>;
  private readonly notesOf = new Map<string, Array<{ index: number; note: StateNote }>>();

  constructor(
    private readonly chart: StateDiagram,
    private readonly nesting: Nesting,
    private readonly metrics: StateMetrics,
    private readonly limits: GraphLimits,
  ) {
    this.loopRooms = selfLoopRooms(chart, metrics);
    (chart.notes ?? []).forEach((note, index) => {
      const list = this.notesOf.get(note.for) ?? [];
      list.push({ index, note });
      this.notesOf.set(note.for, list);
    });
  }

  /** The members of `block` laid out in one Dagre graph, in `direction`. */
  layoutBlock(block: string | undefined, direction: StateDiagram['direction']): BlockLayout {
    const out = emptyLayout();
    const members = this.nesting.children.get(block) ?? [];
    if (members.length === 0) return out;

    // Each member's own box: a composite's from its laid-out content, any other state's from its text.
    const inner = new Map<string, BlockLayout>();
    const sizes = new Map<string, NodeSize>();
    for (const node of members) {
      if (this.nesting.isComposite(node.id)) {
        const content = this.layoutComposite(node);
        inner.set(node.id, content);
        sizes.set(node.id, { width: content.width, height: content.height });
      } else {
        sizes.set(node.id, sizeForNode(node, direction, this.metrics));
      }
    }

    const boxes = new Map<string, MemberBox>();
    for (const node of members) boxes.set(node.id, memberBox(sizes.get(node.id)!, this.loopRooms.get(node.id) ?? 0, this.notesOf.get(node.id) ?? [], direction, this.metrics));

    const g = new dagre.graphlib.Graph({ multigraph: true });
    g.setGraph({ rankdir: RANKDIR[direction], nodesep: 40, ranksep: 60, marginx: 0, marginy: 0 });
    g.setDefaultEdgeLabel(() => ({}));
    for (const node of members) {
      const box = boxes.get(node.id)!;
      g.setNode(nodeKey(node.id), { width: box.width, height: box.height });
    }
    // A transition joins, at this level, the two members holding its ends; one inside a single member is laid
    // out with that member's content. A label tells Dagre the room it takes, as the class diagram does.
    this.chart.transitions.forEach((t, i) => {
      const a = this.nesting.memberOf(t.from, block);
      const b = this.nesting.memberOf(t.to, block);
      if (a === undefined || b === undefined || a === b) return;
      const room = t.label ? { width: labelWidth(t.label, this.metrics.transitionPx, this.metrics) + 12, height: transitionLabelHeight(t.label), labelpos: 'c' } : {};
      g.setEdge(nodeKey(a), nodeKey(b), room, String(i));
    });
    layoutWithinLimits(g, this.limits);

    for (const node of members) {
      const n = g.node(nodeKey(node.id)) as { x: number; y: number };
      const size = sizes.get(node.id)!;
      const box = boxes.get(node.id)!;
      const left = n.x - box.width / 2;
      const top = n.y - box.height / 2;
      const frame = { x: left + box.state.x, y: top + box.state.y, width: size.width, height: size.height };
      out.frames.set(node.id, frame);
      for (const { index, frame: f } of box.notes) out.notes.set(index, offsetFrame(f, left, top));
      const content = inner.get(node.id);
      if (content) mergeInto(out, content, frame.x, frame.y);
    }
    // Where Dagre put each label: a spot it kept clear of every box, beside the transition's route.
    for (const e of g.edges()) {
      const label = g.edge(e) as { x?: number; y?: number; width?: number; points?: Array<{ x: number; y: number }> };
      if (label.width !== undefined && label.x !== undefined && label.y !== undefined) out.labels.set(Number(e.name), { x: label.x, y: label.y });
      if (label.points && label.points.length >= 2) out.routes.set(Number(e.name), label.points);
    }
    const graph = g.graph() as { width?: number; height?: number };
    out.width = graph.width ?? 0;
    out.height = graph.height ?? 0;
    return out;
  }

  /** A composite state's box: title band, then its content (its states, or its regions side by side). */
  private layoutComposite(node: StateNode): BlockLayout {
    // Mermaid lays a composite's content out top to bottom unless the composite says otherwise.
    const direction = node.direction ?? 'TD';
    const regions = this.nesting.regions.get(node.id);
    const content = regions ? this.layoutRegions(regions, direction) : this.layoutBlock(node.id, direction);
    const titleWidth = labelWidth(node.label, this.metrics.labelPx, this.metrics) + 2 * PAD_X;
    const width = Math.max(content.width + 2 * COMPOSITE_PAD, titleWidth, 70);
    const height = COMPOSITE_TITLE_H + extraLabelHeight(node.label) + content.height + 2 * COMPOSITE_PAD;
    const out = emptyLayout();
    mergeInto(out, content, (width - content.width) / 2, COMPOSITE_TITLE_H + extraLabelHeight(node.label) + COMPOSITE_PAD);
    out.width = width;
    out.height = height;
    return out;
  }

  /** Regions laid out one by one, then side by side across the flow, a divider in each gap. */
  private layoutRegions(regions: StateRegion[], direction: StateDiagram['direction']): BlockLayout {
    const laid = regions.map((r) => ({ layout: this.layoutBlock(r.id, direction) }));
    const inRow = direction === 'TD' || direction === 'BT';
    const across = Math.max(...laid.map(({ layout }) => (inRow ? layout.height : layout.width)));
    const out = emptyLayout();
    let at = 0;
    laid.forEach(({ layout }, i) => {
      if (i > 0) {
        const mid = at - REGION_GAP / 2;
        out.dividers.push({ composite: regions[i]!.parent, ...(inRow ? { x1: mid, y1: 0, x2: mid, y2: across } : { x1: 0, y1: mid, x2: across, y2: mid }) });
      }
      // Centred in its slot across the row (or column), as wide (or tall) as the widest region.
      const dx = inRow ? at : (across - layout.width) / 2;
      const dy = inRow ? (across - layout.height) / 2 : at;
      mergeInto(out, layout, dx, dy);
      at += (inRow ? layout.width : layout.height) + REGION_GAP;
    });
    const along = at - REGION_GAP;
    out.width = inRow ? along : across;
    out.height = inRow ? across : along;
    return out;
  }
}

/** Height of a transition label's text box, for one line; each further line adds {@link LABEL_LINE_H}. */
const LABEL_H = 20;
const LABEL_LINE_H = 12;
/** Gap between a label and the line it names. */
const LABEL_GAP = 4;

/**
 * Where a transition label goes (top-left corner, alignment), from the centre Dagre kept for it. Dagre keeps
 * that room on its own route, which the straight line drawn here does not follow: left there, a label floats
 * away from its line or sits across it. So the spot is projected onto the drawn line (kept off its ends) and
 * the label set against the line at that point, on the side Dagre chose, just far enough that its box does
 * not touch the line: the box's half-extent along the line's normal, plus a gap. A line spread from a twin
 * (`A --> B`, `B --> A`) takes its label to the side away from the twin, `away` (the perpendicular offset it
 * was drawn with), whatever Dagre chose.
 */
function labelBeside(
  kept: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  width: number,
  height: number,
  away: { x: number; y: number },
): { x: number; y: number; align: 'l' | 'ctr' } {
  const lx = p2.x - p1.x;
  const ly = p2.y - p1.y;
  const length = Math.hypot(lx, ly);
  if (length === 0) return { x: kept.x - width / 2, y: kept.y - height / 2, align: 'ctr' };
  // Unit normal, turned to the right or, on a horizontal line, upwards: the default side.
  let nx = -ly / length;
  let ny = lx / length;
  if (nx < -1e-9 || (Math.abs(nx) <= 1e-9 && ny > 0)) [nx, ny] = [-nx, -ny];
  const t = Math.min(0.8, Math.max(0.2, ((kept.x - p1.x) * lx + (kept.y - p1.y) * ly) / (length * length)));
  const q = { x: p1.x + t * lx, y: p1.y + t * ly };
  const twin = away.x * nx + away.y * ny;
  const chosen = (kept.x - q.x) * nx + (kept.y - q.y) * ny;
  const side = Math.abs(twin) > 1 ? Math.sign(twin) : Math.abs(chosen) > 1 ? Math.sign(chosen) : 1;
  const clearance = (width / 2) * Math.abs(nx) + (height / 2) * Math.abs(ny) + LABEL_GAP;
  const cx = q.x + side * nx * clearance;
  const cy = q.y + side * ny * clearance;
  // Right of a near-vertical line, the text starts at the line; elsewhere it is centred in a box sized to it.
  return { x: cx - width / 2, y: cy - height / 2, align: side * nx > 0.9 ? 'l' : 'ctr' };
}

/** The segment of `path` nearest to `p`. */
function nearestSegment(path: Array<{ x: number; y: number }>, p: { x: number; y: number }): [{ x: number; y: number }, { x: number; y: number }] {
  let best: [{ x: number; y: number }, { x: number; y: number }] = [path[0]!, path[1]!];
  let bestDistance = Infinity;
  for (let k = 0; k + 1 < path.length; k++) {
    const a = path[k]!;
    const b = path[k + 1]!;
    const lx = b.x - a.x;
    const ly = b.y - a.y;
    const t = lx === 0 && ly === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * lx + (p.y - a.y) * ly) / (lx * lx + ly * ly)));
    const distance = Math.hypot(a.x + t * lx - p.x, a.y + t * ly - p.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = [a, b];
    }
  }
  return best;
}

/** A placed state diagram, in layout px. */
export interface StatePlacement extends BlockLayout {
  nesting: Nesting;
}

/**
 * Places a whole diagram.
 *
 * @throws {DiagramTooLargeError} when the graph exceeds `limits`.
 */
export function layoutStateDiagram(chart: StateDiagram, metrics: StateMetrics, limits: GraphLimits): StatePlacement {
  // The whole diagram is checked against the limits once, as one graph, before any block is laid out: the
  // blocks are each small, but together they are the diagram the caps are about.
  const whole = new dagre.graphlib.Graph({ multigraph: true });
  for (const node of chart.states) whole.setNode(nodeKey(node.id), {});
  chart.transitions.forEach((t, i) => {
    if (whole.hasNode(nodeKey(t.from)) && whole.hasNode(nodeKey(t.to))) whole.setEdge(nodeKey(t.from), nodeKey(t.to), {}, String(i));
  });
  assertWithinLimits(whole, limits);

  const nesting = new Nesting(chart);
  return { ...new StateLayout(chart, nesting, metrics, limits).layoutBlock(undefined, chart.direction), nesting };
}

/** Where a transition is drawn. */
export interface TransitionRoute {
  /** Its line, end to end: two points, or more when it goes round a box. Empty for a self-transition. */
  path: Array<{ x: number; y: number }>;
  /** Whether it was pushed aside because another transition joins the same two states. */
  shifted: boolean;
  /** Its label's box, absent without a label. */
  label?: { x: number; y: number; width: number; height: number; align: 'l' | 'ctr' };
}

/** The route of each transition whose two states are drawn, by index in `chart.transitions`. */
export function transitionRoutes(chart: StateDiagram, placed: StatePlacement, metrics: StateMetrics): Map<number, TransitionRoute> {
  const { frames, nesting } = placed;
  const out = new Map<number, TransitionRoute>();
  // Transitions joining the same two states (`A --> B` and `B --> A`) are spread apart, not drawn on top of
  // each other: an offset per transition within its pair, along one perpendicular per pair.
  const pairKey = (t: StateDiagram['transitions'][number]): string => [t.from, t.to].sort().join('\u0000');
  const pairCount = new Map<string, number>();
  for (const t of chart.transitions) if (t.from !== t.to) pairCount.set(pairKey(t), (pairCount.get(pairKey(t)) ?? 0) + 1);
  const pairSeen = new Map<string, number>();

  for (const [transitionIndex, t] of chart.transitions.entries()) {
    const fFrom = frames.get(t.from);
    const fTo = frames.get(t.to);
    if (!fFrom || !fTo) continue;
    const cFrom = centre(fFrom);
    const cTo = centre(fTo);
    if (t.from === t.to) {
      // Out of the right side and back in; the label beyond the loop.
      const x = fFrom.x + fFrom.width + SELF_LOOP_W + 4;
      const height = t.label ? transitionLabelHeight(t.label) : 0;
      out.set(transitionIndex, {
        path: [],
        shifted: false,
        ...(t.label ? { label: { x, y: cFrom.y - height / 2, width: transitionLabelWidth(t.label, metrics), height, align: 'l' as const } } : {}),
      });
      continue;
    }
    const key = pairKey(t);
    const index = pairSeen.get(key) ?? 0;
    pairSeen.set(key, index + 1);
    const offset = parallelEdgeOffset(index, pairCount.get(key) ?? 1, PARALLEL_GAP);
    // One perpendicular per pair, from the pair's sorted order (see `perpendicularUnit`).
    const [first, second] = t.from < t.to ? [cFrom, cTo] : [cTo, cFrom];
    const { ux, uy } = perpendicularUnit(first, second);
    const from = shiftPoint(cFrom, ux, uy, offset);
    const to = shiftPoint(cTo, ux, uy, offset);
    const p1 = edgePoint(from.x, from.y, fFrom.width / 2, fFrom.height / 2, to.x, to.y);
    const p2 = edgePoint(to.x, to.y, fTo.width / 2, fTo.height / 2, from.x, from.y);
    // A straight line, unless it would cross another box (a state, a composite that holds neither end, a
    // note): then Dagre's route around the boxes, its ends brought onto the two states.
    const skip = new Set([t.from, t.to, ...nesting.ancestorsOf(t.from), ...nesting.ancestorsOf(t.to)]);
    const obstacles = [...[...frames].filter(([id]) => !skip.has(id)).map(([, f]) => f), ...placed.notes.values()];
    const route = placed.routes.get(transitionIndex);
    const routed = route !== undefined && route.length >= 3 && obstacles.some((f) => segmentCrossesBox(p1, p2, f));
    let path = [p1, p2];
    let away = { x: ux * offset, y: uy * offset };
    if (routed) {
      const inner = route.slice(1, -1);
      const firstBend = inner[0]!;
      const lastBend = inner[inner.length - 1]!;
      path = [edgePoint(cFrom.x, cFrom.y, fFrom.width / 2, fFrom.height / 2, firstBend.x, firstBend.y), ...inner, edgePoint(cTo.x, cTo.y, fTo.width / 2, fTo.height / 2, lastBend.x, lastBend.y)];
      away = { x: 0, y: 0 };
    }
    const drawn: TransitionRoute = { path, shifted: offset !== 0 && !routed };
    if (t.label) {
      // In the room Dagre kept for it, set against the drawn segment nearest to it (`labelBeside`). A transition
      // no single block laid out (between two regions of one composite) starts from the middle of its line.
      const kept = placed.labels.get(transitionIndex) ?? { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      const width = transitionLabelWidth(t.label, metrics);
      const height = transitionLabelHeight(t.label);
      const [segA, segB] = nearestSegment(path, kept);
      drawn.label = { ...labelBeside(kept, segA, segB, width, height, away), width, height };
    }
    out.set(transitionIndex, drawn);
  }
  return out;
}
