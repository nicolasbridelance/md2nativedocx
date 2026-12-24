/**
 * Where everything of a class diagram goes: classes, namespaces, notes and provided interfaces placed by Dagre.
 *
 * Shared by the Word translator (`translator.ts`) and the draw.io one (`drawio-translator.ts`), which draw the
 * same placement (ADR 0020: each type reuses its translator's layout). Each output measures its own class
 * boxes ({@link ClassBoxSizer}), since a box holds text in that output's font; the rest is placed the same way.
 *
 * Classes with no relation would all land on one rank, a single row shrunk until unreadable (a catalogue of
 * types, a PlantUML package listing): layout-only edges stack them into a grid. Namespaces are Dagre clusters
 * (a compound graph), each grown by a title band Dagre does not know about, as a flowchart subgraph is.
 */

import dagre from 'dagre';
import { layoutWithinLimits, nodeKey, type GraphLimits } from '../../layout/graph-limits.js';
import { estimateTextWidth, pxFromHalfPt } from '../../layout/layout.js';
import { edgePoint, parallelEdgeOffset, perpendicularUnit, shiftPoint } from '../../translator/graph-shapes.js';
import type { ClassBox, ClassDiagram, ClassNamespace, ClassRelationship } from './types.js';

/** A class box's size, and the height of each of its three compartments (0 when empty). */
export interface BoxSize {
  width: number;
  height: number;
  titleH: number;
  attrH: number;
  methodH: number;
}

/** Measures a class box in one output's fonts. */
export type ClassBoxSizer = (box: ClassBox) => BoxSize;

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A placed class diagram, in layout px (not yet moved to the drawing's origin). */
export interface ClassLayout {
  /** Each class box's size, by class id. */
  sizes: Map<string, BoxSize>;
  /** Each class box's centre, by class id. */
  centres: Map<string, Point>;
  /** The namespaces drawn (holding a class, directly or below), a parent before its children. */
  namespaces: ClassNamespace[];
  /** Each drawn namespace's box (top-left corner), title band included, by namespace id. */
  namespaceBoxes: Map<string, Rect>;
  /** Each note's size and centre, in the order of `chart.notes`. */
  notes: Array<{ size: { width: number; height: number }; centre: Point }>;
  /** Each provided interface's centre (its circle's), by interface id; absent when its class is. */
  interfaceCentres: Map<string, Point>;
}

/** Text size of relationship labels and cardinalities (8 pt), in px: what the room along a line is measured in. */
export const LABEL_FONT_PX = pxFromHalfPt(16);
/** Where a cardinality sits: this far along the line from its end (past a marker), and this far to one side. */
export const CARDINALITY_ALONG = 22;
export const CARDINALITY_ASIDE = 12;
/** Height of a namespace's title band, added above what Dagre laid out. */
export const NAMESPACE_TITLE_H = 24;
/** Text size of a namespace's title (10 pt), in half-points. */
export const NAMESPACE_TITLE_SIZE_HALFPT = 20;
/**
 * Gap between two relations joining the same two classes: wide enough for their labels (8 pt) and
 * cardinalities not to lie on one another.
 */
const PARALLEL_RELATION_GAP = 24;
/** Diameter of a lollipop's circle, and the gap between it and its name. */
export const LOLLIPOP_D = 14;
export const LOLLIPOP_LABEL_GAP = 6;
/** A note's text size and line height, and its padding. */
export const NOTE_FONT_PX = 11;
export const NOTE_LINE_H = 18;
export const NOTE_PAD = 10;

const RANKDIR: Readonly<Record<ClassDiagram['direction'], 'TB' | 'BT' | 'LR' | 'RL'>> = {
  TD: 'TB',
  BT: 'BT',
  LR: 'LR',
  RL: 'RL',
};

/** The Dagre key of a provided interface: apart from classes, namespaces and notes. */
function interfaceKey(id: string): string {
  return `itf:${id}`;
}

/** The Dagre key of a note: apart from classes and namespaces. */
function noteKey(index: number): string {
  return `note:${index}`;
}

/** The Dagre key of a namespace cluster: apart from {@link nodeKey}'s, so a class and a namespace may share a name. */
function namespaceKey(id: string): string {
  return `ns:${id}`;
}

/** A note's box: its longest line, its line count, padding, and the folded corner's room. */
export function noteSize(text: string): { width: number; height: number } {
  const lines = text.split('\n');
  const widest = Math.max(...lines.map((line) => estimateTextWidth(line, NOTE_FONT_PX)));
  return { width: Math.max(60, widest + 2 * NOTE_PAD + 12), height: lines.length * NOTE_LINE_H + 2 * NOTE_PAD };
}

/** Room a relation's label and cardinalities need along the line (`undefined`: no text). */
function relationTextRoom(rel: ClassRelationship): { width: number; height: number } | undefined {
  const cards = [rel.fromCardinality, rel.toCardinality].filter((c): c is string => c !== undefined);
  if (!rel.label && cards.length === 0) return undefined;
  const labelWidth = rel.label ? estimateTextWidth(rel.label, LABEL_FONT_PX) + 12 : 0;
  const cardWidth = cards.reduce((sum, c) => sum + estimateTextWidth(c, LABEL_FONT_PX) + 8, 0);
  return {
    width: Math.max(labelWidth, cardWidth),
    height: (rel.label ? 20 : 0) + (cards.length > 0 ? 2 * CARDINALITY_ASIDE + 18 : 0),
  };
}

/** The namespaces holding at least one class, directly or in a namespace below: the boxes to draw. */
function drawnNamespaces(chart: ClassDiagram): ClassNamespace[] {
  const all = chart.namespaces ?? [];
  const holding = new Set<string>();
  for (const box of chart.classes) {
    // A class in `A.B` makes `A.B` and every ancestor hold something.
    for (let id = box.namespace; id !== undefined; id = all.find((ns) => ns.id === id)?.parent) {
      if (holding.has(id)) break;
      holding.add(id);
    }
  }
  return all.filter((ns) => holding.has(ns.id));
}

/**
 * Place a class diagram (at least one class) with Dagre, its class boxes measured by `sizeOf`.
 *
 * @throws {DiagramTooLargeError} when the graph exceeds `limits`.
 */
export function layoutClassDiagram(chart: ClassDiagram, sizeOf: ClassBoxSizer, limits: GraphLimits = {}): ClassLayout {
  const sizes = new Map<string, BoxSize>();
  // Only the namespaces that hold a class, directly or below: an empty one has no box to draw.
  const namespaces = drawnNamespaces(chart);
  const g = new dagre.graphlib.Graph({ compound: namespaces.length > 0 });
  g.setGraph({ rankdir: RANKDIR[chart.direction], nodesep: 50, ranksep: 70, marginx: 0, marginy: 0 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const box of chart.classes) {
    const size = sizeOf(box);
    sizes.set(box.id, size);
    g.setNode(nodeKey(box.id), { width: size.width, height: size.height });
  }
  // Every cluster exists before any parent link (a parent is listed before its children anyway).
  for (const ns of namespaces) g.setNode(namespaceKey(ns.id), { width: 0, height: 0 });
  const drawnIds = new Set(namespaces.map((ns) => ns.id));
  for (const ns of namespaces) if (ns.parent !== undefined && drawnIds.has(ns.parent)) g.setParent(namespaceKey(ns.id), namespaceKey(ns.parent));
  for (const box of chart.classes) if (box.namespace !== undefined && drawnIds.has(box.namespace)) g.setParent(nodeKey(box.id), namespaceKey(box.namespace));
  // Notes are nodes too; one for a class is pulled next to it by a layout edge, drawn as a dotted line.
  const notes = chart.notes ?? [];
  const noteSizes = notes.map((note) => noteSize(note.text));
  notes.forEach((note, i) => {
    g.setNode(noteKey(i), noteSizes[i]!);
    if (note.for !== undefined && g.hasNode(nodeKey(note.for))) g.setEdge(noteKey(i), nodeKey(note.for));
  });
  // A provided interface is a small node of its own, pulled next to its class by the relation's edge.
  const interfaces = chart.interfaces ?? [];
  for (const itf of interfaces) {
    if (!g.hasNode(nodeKey(itf.classId))) continue;
    g.setNode(interfaceKey(itf.id), { width: LOLLIPOP_D, height: LOLLIPOP_D });
    g.setEdge(nodeKey(itf.classId), interfaceKey(itf.id));
  }
  const linked = new Set<string>();
  for (const itf of interfaces) linked.add(itf.classId);
  for (const rel of chart.relationships) {
    if (rel.type === 'lollipop') continue;
    if (g.hasNode(nodeKey(rel.from)) && g.hasNode(nodeKey(rel.to))) {
      // A relation with a label or cardinalities tells Dagre the room its texts take (Dagre gives it an
      // intermediate rank), so they do not pile up on a short line: the flowchart does the same for its
      // edge labels. Without text, the line keeps Dagre's shortest gap.
      const room = relationTextRoom(rel);
      g.setEdge(nodeKey(rel.from), nodeKey(rel.to), room ? { ...room, labelpos: 'c' } : {});
      linked.add(rel.from).add(rel.to);
    }
  }
  // Classes with no relation: layout-only edges stack them into columns, a grid of about sqrt(n) columns.
  // The drawing follows `chart.relationships`, so these edges are never drawn.
  const isolated = chart.classes.map((c) => c.id).filter((id) => !linked.has(id));
  if (isolated.length > 4) {
    const columns = Math.ceil(Math.sqrt(isolated.length));
    for (let i = 0; i + columns < isolated.length; i++) g.setEdge(nodeKey(isolated[i] as string), nodeKey(isolated[i + columns] as string));
  }
  layoutWithinLimits(g, limits);

  // Class centres and namespace boxes (top-left), then the title band of every namespace: it grows by
  // NAMESPACE_TITLE_H and everything inside moves down by as much, once per enclosing namespace.
  const centres = new Map<string, Point>();
  for (const box of chart.classes) {
    const n = g.node(nodeKey(box.id)) as Point;
    centres.set(box.id, { x: n.x, y: n.y });
  }
  const interfaceCentres = new Map<string, Point>();
  for (const itf of interfaces) {
    const n = g.node(interfaceKey(itf.id)) as Point | undefined;
    if (n) interfaceCentres.set(itf.id, { x: n.x, y: n.y });
  }
  const noteCentres = notes.map((_, i) => {
    const n = g.node(noteKey(i)) as Point;
    return { x: n.x, y: n.y };
  });
  const namespaceBoxes = new Map<string, Rect>();
  for (const ns of namespaces) {
    const c = g.node(namespaceKey(ns.id)) as Rect | undefined;
    if (c && c.width > 0) namespaceBoxes.set(ns.id, { x: c.x - c.width / 2, y: c.y - c.height / 2, width: c.width, height: c.height });
  }
  for (const ns of namespaces) {
    const box = namespaceBoxes.get(ns.id);
    if (!box) continue;
    box.height += NAMESPACE_TITLE_H;
    const inside = (id: string | undefined): boolean => id !== undefined && (id === ns.id || id.startsWith(`${ns.id}.`)) && drawnIds.has(id);
    for (const cls of chart.classes) if (inside(cls.namespace)) centres.get(cls.id)!.y += NAMESPACE_TITLE_H;
    for (const other of namespaces) if (other.id !== ns.id && inside(other.id)) {
      const child = namespaceBoxes.get(other.id);
      if (child) child.y += NAMESPACE_TITLE_H;
    }
  }

  return {
    sizes,
    centres,
    namespaces,
    namespaceBoxes,
    notes: noteSizes.map((size, i) => ({ size, centre: noteCentres[i]! })),
    interfaceCentres,
  };
}

/** Where a relation's line starts and ends, on the borders of its two classes. */
export interface RelationEnds {
  /** On the `from` class. */
  start: Point;
  /** On the `to` class. */
  end: Point;
  /** Whether it was pushed aside from the line between the two centres (it shares its pair of classes). */
  shifted: boolean;
  /**
   * Where its label sits along it, from 0 (start) to 1 (end): the middle, unless it shares its pair of
   * classes; then the labels are spread along the lines too, since side by side alone they still meet on a
   * slanted pair of lines. Moved along the line when a namespace's title or a class lies there
   * ({@link clearLabelAt}).
   */
  labelAt: number;
}

/**
 * Where the line from `start` towards `to` leaves the box centred on `centre`: a point on its border. A start
 * outside the box (moved aside further than a thin box is high) is first brought back inside it.
 */
function borderExit(centre: Point, size: BoxSize, start: Point, to: Point): Point | undefined {
  const hw = size.width / 2;
  const hh = size.height / 2;
  const from = { x: Math.min(centre.x + hw, Math.max(centre.x - hw, start.x)), y: Math.min(centre.y + hh, Math.max(centre.y - hh, start.y)) };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const tx = dx > 0 ? (centre.x + hw - from.x) / dx : dx < 0 ? (centre.x - hw - from.x) / dx : Infinity;
  const ty = dy > 0 ? (centre.y + hh - from.y) / dy : dy < 0 ? (centre.y - hh - from.y) / dy : Infinity;
  const t = Math.min(tx, ty);
  return Number.isFinite(t) ? { x: from.x + dx * t, y: from.y + dy * t } : undefined;
}

/** The box of a relation's label, centred at fraction `at` of its line. */
function labelBox(label: string, start: Point, end: Point, at: number): Rect {
  const width = estimateTextWidth(label, LABEL_FONT_PX) + 12;
  return { x: start.x + (end.x - start.x) * at - width / 2, y: start.y + (end.y - start.y) * at - 10, width, height: 20 };
}

function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** How far along its line, at most, a label is moved from where it would sit, and by which steps. */
const LABEL_SHIFT_MAX = 0.35;
const LABEL_SHIFT_STEP = 0.05;

/**
 * Where to put a label along its line: at `labelAt`, unless it covers one of `obstacles` there (the title of a
 * namespace the line enters: seen in Mermaid's own "oversees" example, 2026-12-16). Then the nearest place
 * clear of them and of the labels already placed, or `labelAt` when there is none.
 */
function clearLabelAt(label: string, start: Point, end: Point, labelAt: number, obstacles: readonly Rect[], labels: readonly Rect[]): number {
  const clear = (at: number, boxes: readonly Rect[]): boolean => !boxes.some((box) => overlap(labelBox(label, start, end, at), box));
  if (clear(labelAt, obstacles)) return labelAt;
  for (let step = 1; step * LABEL_SHIFT_STEP <= LABEL_SHIFT_MAX + 1e-9; step++) {
    for (const at of [labelAt - step * LABEL_SHIFT_STEP, labelAt + step * LABEL_SHIFT_STEP]) {
      if (at > 0 && at < 1 && clear(at, obstacles) && clear(at, labels)) return at;
    }
  }
  return labelAt;
}

/** What a relation's label should not cover: the titles of the namespaces, and the classes. */
function labelObstacles(placed: ClassLayout): Rect[] {
  const titles = placed.namespaces.flatMap((ns) => {
    const box = placed.namespaceBoxes.get(ns.id);
    if (!box) return [];
    const width = estimateTextWidth(ns.label, pxFromHalfPt(NAMESPACE_TITLE_SIZE_HALFPT)) + 8;
    return [{ x: box.x + (box.width - width) / 2, y: box.y, width, height: NAMESPACE_TITLE_H }];
  });
  const classes = [...placed.centres].map(([id, c]) => {
    const { width, height } = placed.sizes.get(id)!;
    return { x: c.x - width / 2, y: c.y - height / 2, width, height };
  });
  return [...titles, ...classes];
}

/**
 * The ends of each drawn relation (not lollipops), by index in `chart.relationships`: straight from border to
 * border, aimed at the other class's centre. Two or more relations joining the same two classes, in either
 * direction, are pushed apart side by side (`parallelEdgeOffset`), as in the requirement and state diagrams,
 * instead of lying on one another with their labels.
 */
export function relationEnds(chart: ClassDiagram, placed: ClassLayout): Map<number, RelationEnds> {
  const pairKey = (a: string, b: string): string => [a, b].sort().join('\u0000');
  const groups = new Map<string, number[]>();
  chart.relationships.forEach((rel, i) => {
    if (rel.type === 'lollipop' || !placed.centres.has(rel.from) || !placed.centres.has(rel.to)) return;
    const key = pairKey(rel.from, rel.to);
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  const ends = new Map<number, RelationEnds>();
  for (const group of groups.values()) {
    group.forEach((relIndex, k) => {
      const rel = chart.relationships[relIndex]!;
      const a = placed.centres.get(rel.from)!;
      const b = placed.centres.get(rel.to)!;
      const sa = placed.sizes.get(rel.from)!;
      const sb = placed.sizes.get(rel.to)!;
      const start = edgePoint(a.x, a.y, sa.width / 2, sa.height / 2, b.x, b.y);
      const end = edgePoint(b.x, b.y, sb.width / 2, sb.height / 2, a.x, a.y);
      if (group.length === 1 || rel.from === rel.to) {
        ends.set(relIndex, { start, end, shifted: false, labelAt: 0.5 });
        return;
      }
      // The side to push towards comes from the pair in a fixed order, so that `A --> B` and `B --> A` go
      // to opposite sides rather than cancel out (see perpendicularUnit()).
      const [first, second] = [rel.from, rel.to].sort();
      const { ux, uy } = perpendicularUnit(placed.centres.get(first!)!, placed.centres.get(second!)!);
      const amount = parallelEdgeOffset(k, group.length, PARALLEL_RELATION_GAP);
      // The line moved aside, cut where it crosses each box's border (a line merely shifted would start off it).
      const a2 = shiftPoint(a, ux, uy, amount);
      const b2 = shiftPoint(b, ux, uy, amount);
      const shiftedStart = borderExit(a, sa, a2, b2) ?? start;
      const shiftedEnd = borderExit(b, sb, b2, a2) ?? end;
      // Spread from the same fixed end, or two relations in opposite directions would swap places back.
      const along = Math.min(0.8, Math.max(0.2, 0.5 + parallelEdgeOffset(k, group.length, 0.3)));
      const labelAt = rel.from === first ? along : 1 - along;
      ends.set(relIndex, { start: shiftedStart, end: shiftedEnd, shifted: true, labelAt });
    });
  }
  const obstacles = labelObstacles(placed);
  const labels: Rect[] = [];
  for (const [relIndex, placedEnds] of ends) {
    const { label } = chart.relationships[relIndex]!;
    if (!label) continue;
    const { start, end } = placedEnds;
    placedEnds.labelAt = clearLabelAt(label, start, end, placedEnds.labelAt, obstacles, labels);
    labels.push(labelBox(label, start, end, placedEnds.labelAt));
  }
  return ends;
}
