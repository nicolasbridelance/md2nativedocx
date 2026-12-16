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
