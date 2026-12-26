/**
 * Where everything of an ER diagram goes: entities, groups, the routes of the relationships and their labels.
 *
 * Shared by the Word translator (`translator.ts`) and the draw.io one (`drawio-translator.ts`), which draw the
 * same placement (ADR 0020). Each output measures its own entity boxes ({@link EntitySizer}).
 *
 * Groups (`subgraph`) are laid out by the flowchart engine (`../../layout/layout.ts`), since Mermaid lays
 * out an ER diagram's groups as it does a flowchart's subgraphs: entities are nodes of their own size
 * (`LayoutOptions.nodeSizes`), groups are subgraphs, relationships are links whose label takes room. So a
 * group is laid out on its own, in its own direction, when no relationship crosses its border, and with the
 * rest of the diagram otherwise; a relationship to a group (`A ||--|| Group`) ends on its box. A diagram
 * without groups keeps the single Dagre graph it always had, each relationship label taking room in it too.
 *
 * A relationship is a straight line between its two boxes, as Mermaid draws most of them, unless that line
 * would cross another box (an entity, or a group that holds neither end): it then follows the route the
 * layout found around the boxes. Relationships joining the same two boxes are drawn side by side, their labels
 * apart; one from an entity to itself is a loop on the side the other lines leave free (its right, or below it
 * when the diagram flows sideways), which the layout keeps room for.
 */

import dagre from 'dagre';
import { layoutWithinLimits, nodeKey } from '../../layout/dagre-layout.js';
import type { GraphLimits } from '../../layout/graph-limits.js';
import { estimateTextWidth, layout } from '../../layout/layout.js';
import { edgePoint, parallelEdgeOffset, perpendicularUnit, shiftPoint } from '../../translator/graph-shapes.js';
import { borderExit, labelFractionAlongPath, pointAlongPath, segmentCrossesBox, type PathPoint } from '../../translator/path-geometry.js';
import type { Flowchart, Subgraph } from '../../types.js';
import type { ErDiagram, ErEntity, ErGroup } from './types.js';

/** A box, from its top-left corner, in layout px. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Measures an entity box in one output's fonts. */
export type EntitySizer = (entity: ErEntity) => { width: number; height: number };

/** How an output's relationship labels are measured. */
export interface ErMetrics {
  /** Their text size, in px. */
  labelPx: number;
  /** How much wider the output's font is than the one `estimateTextWidth` is calibrated on. */
  fontWidth: number;
}

/** The side of an entity its relationships to itself are drawn on. */
export type LoopSide = 'right' | 'bottom';

/** Where a relationship is drawn. */
export interface ErRoute {
  /** Its line, end to end: two points, or more when it goes round a box or loops. */
  path: PathPoint[];
  /** The side of the entity it loops on when it joins an entity to itself; absent otherwise. */
  loop?: LoopSide;
  /** Whether it was pushed aside because another relationship joins the same two boxes. */
  shifted: boolean;
  /** Where its label sits along it, from 0 (start) to 1 (end). */
  labelAt: number;
  /** Its label's box, absent without a label: centred on the line, or just outside a loop. */
  label?: Frame;
}

/** A placed ER diagram, in layout px (not yet moved to the drawing's origin). */
export interface ErPlacement {
  /** Each drawn entity's box, by entity id. */
  entityFrames: Map<string, Frame>;
  /** The groups drawn, an enclosing group before the ones inside it, each with the group holding it. */
  groups: Array<{ group: ErGroup; parent?: string }>;
  /** Each group's box, by group id. */
  groupFrames: Map<string, Frame>;
  /** Each drawn relationship's route, by its index in `chart.relationships`. */
  routes: Map<number, ErRoute>;
  /** The groups holding an entity or a group, innermost first, itself left out. */
  holdersOf: (id: string) => string[];
  /** The box around everything drawn, lines and labels allowed {@link DRAWING_MARGIN} px outside it. */
  extent: { minX: number; minY: number; maxX: number; maxY: number };
}

/**
 * Blank space both outputs leave around the drawing, at least: a line or a label that goes round the outermost
 * box may use it, so the extent grows only past it.
 */
export const DRAWING_MARGIN = 24;
/** Blank space on each side of a label's text, in its box. */
const LABEL_PAD = 6;
/** Height a label takes on its line, its white background included. */
const LABEL_BOX_H = 14;
/** Room a label takes across the layout's ranks. */
const LABEL_ROOM_H = 20;
/**
 * Gap between two relationships joining the same two boxes: at least what their end markers take, and as much as
 * keeps one's label off the other's line, up to a limit; less when the boxes' facing sides are too short for it.
 */
const PARALLEL_GAP_MIN = 24;
const PARALLEL_GAP_MAX = 48;
/** How far along their lines the labels of such relationships are spread. */
const PARALLEL_LABEL_SPREAD = 0.3;
/** How far a loop reaches out of its entity, and at most half its length along the entity's side. */
export const SELF_LOOP_REACH = 26;
const SELF_LOOP_HALF = 14;

/** Width of a relationship label, its white background included. */
export function labelWidth(label: string, metrics: ErMetrics): number {
  return estimateTextWidth(label, metrics.labelPx) * metrics.fontWidth + 2 * LABEL_PAD;
}

/** Frame keys: entities and groups apart, since a group and an entity may share an id in a hand-built AST. */
const entityKey = (id: string): string => `e:${id}`;
const groupKey = (id: string): string => `g:${id}`;

type Sizes = Map<string, { width: number; height: number }>;

/** The frames, by {@link entityKey} or {@link groupKey}, and each relationship's route by its index. */
interface RawLayout {
  frames: Map<string, Frame>;
  routes: Map<number, PathPoint[]>;
}

/** A diagram without groups: one Dagre graph, as ER diagrams have always been laid out. */
function layoutFlat(chart: ErDiagram, sizes: Sizes, metrics: ErMetrics, limits: GraphLimits): RawLayout {
  // A multigraph, so that two relationships between the same entities are two edges, each with its label.
  const g = new dagre.graphlib.Graph({ multigraph: true });
  g.setGraph({ rankdir: chart.direction === undefined || chart.direction === 'TD' ? 'TB' : chart.direction, nodesep: 50, ranksep: 70, marginx: 0, marginy: 0 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const entity of chart.entities) {
    const size = sizes.get(entity.id)!;
    g.setNode(nodeKey(entity.id), { width: size.width, height: size.height });
  }
  chart.relationships.forEach((rel, i) => {
    // A loop has its room in its entity's size ({@link loopRooms}).
    if (rel.from === rel.to) return;
    if (!g.hasNode(nodeKey(rel.from)) || !g.hasNode(nodeKey(rel.to))) return;
    g.setEdge(nodeKey(rel.from), nodeKey(rel.to), rel.label ? { width: labelWidth(rel.label, metrics), height: LABEL_ROOM_H, labelpos: 'c' } : {}, String(i));
  });
  layoutWithinLimits(g, limits);
  const frames = new Map<string, Frame>();
  for (const entity of chart.entities) {
    const n = g.node(nodeKey(entity.id)) as { x: number; y: number };
    const size = sizes.get(entity.id)!;
    frames.set(entityKey(entity.id), { x: n.x - size.width / 2, y: n.y - size.height / 2, width: size.width, height: size.height });
  }
  const routes = new Map<number, PathPoint[]>();
  for (const e of g.edges()) {
    const points = (g.edge(e) as { points?: PathPoint[] }).points;
    if (points && points.length >= 2) routes.set(Number(e.name), points);
  }
  return { frames, routes };
}

/**
 * The groups that can be drawn, in an order where a group comes before the ones inside it: a parent that
 * names no group, the group itself or a cycle of parents (only a hand-built AST can have those) puts the
 * group at the top level.
 */
function drawableGroups(chart: ErDiagram): Map<string, string | undefined> {
  const byId = new Map<string, ErGroup>();
  for (const g of chart.groups ?? []) if (!byId.has(g.id)) byId.set(g.id, g);
  const parentOf = new Map<string, string | undefined>();
  for (const g of byId.values()) {
    let parent = g.parent !== undefined && byId.has(g.parent) && g.parent !== g.id ? g.parent : undefined;
    const seen = new Set([g.id]);
    for (let at = parent; at !== undefined; at = byId.get(at)?.parent) {
      if (seen.has(at)) {
        parent = undefined;
        break;
      }
      seen.add(at);
    }
    parentOf.set(g.id, parent);
  }
  return parentOf;
}

/**
 * A diagram with groups, laid out by the flowchart engine (see the module doc comment). That engine takes its ids
 * as its own parser cleaned them; an entity may be named anything (`__proto__`), hence {@link nodeKey}.
 */
function layoutGrouped(chart: ErDiagram, sizes: Sizes, parentOf: Map<string, string | undefined>, limits: GraphLimits): RawLayout {
  const labelOf = new Map((chart.groups ?? []).map((g) => [g.id, g.label] as const));
  const directionOf = new Map((chart.groups ?? []).map((g) => [g.id, g.direction] as const));
  const subgraphs: Subgraph[] = [...parentOf.keys()].map((id) => ({
    id: nodeKey(id),
    title: labelOf.get(id) ?? id,
    nodeIds: chart.entities.filter((e) => e.group === id && !parentOf.has(e.id)).map((e) => nodeKey(e.id)),
    subgraphIds: [...parentOf].filter(([, parent]) => parent === id).map(([child]) => nodeKey(child)),
    ...(directionOf.get(id) ? { direction: directionOf.get(id) } : {}),
  }));
  // An entity with a group's id is the group (the parser never keeps both); a group's id in a relationship
  // is a link to the subgraph, which the flowchart engine ends on its box.
  const entities = chart.entities.filter((e) => !parentOf.has(e.id));
  // Without the loops: their room is in their entity's size ({@link loopRooms}).
  const linking = [...chart.relationships.entries()].filter(([, r]) => r.from !== r.to);
  const flowchart: Flowchart = {
    direction: chart.direction ?? 'TD',
    nodes: entities.map((e) => ({ id: nodeKey(e.id), label: '', labelRuns: [], shape: 'rect' })),
    edges: linking.map(([, r]) => ({
      from: nodeKey(r.from),
      to: nodeKey(r.to),
      type: 'line',
      label: r.label ?? null,
      labelRuns: r.label ? [{ text: r.label }] : null,
    })),
    subgraphs,
  };
  const nodeSizes = new Map(entities.map((e) => [nodeKey(e.id), sizes.get(e.id)!] as const));
  const laid = layout(flowchart, { ...limits, nodeSizes });
  const frames = new Map<string, Frame>();
  for (const e of entities) {
    const box = laid.nodes[nodeKey(e.id)];
    if (box) frames.set(entityKey(e.id), box);
  }
  for (const id of parentOf.keys()) {
    const box = laid.subgraphs[nodeKey(id)];
    if (box) frames.set(groupKey(id), box);
  }
  const routes = new Map<number, PathPoint[]>();
  laid.edges.forEach((points, i) => {
    if (points.length >= 2) routes.set(linking[i]![0], points);
  });
  return { frames, routes };
}

/** The side the loops of a diagram, or of one of its groups with a direction of its own, are drawn on. */
function loopSide(direction: ErDiagram['direction']): LoopSide {
  return direction === 'LR' || direction === 'RL' ? 'bottom' : 'right';
}

/** Room kept beside or below each entity for its loops: their reach and the widest (or a) label outside them. */
function loopRooms(chart: ErDiagram, sideOf: (id: string) => LoopSide, metrics: ErMetrics): Map<string, number> {
  const rooms = new Map<string, number>();
  for (const rel of chart.relationships) {
    if (rel.from !== rel.to) continue;
    const label = !rel.label ? 0 : sideOf(rel.from) === 'right' ? labelWidth(rel.label, metrics) : LABEL_BOX_H;
    const room = SELF_LOOP_REACH + label;
    rooms.set(rel.from, Math.max(rooms.get(rel.from) ?? 0, room));
  }
  return rooms;
}

const centreOf = (f: Frame): PathPoint => ({ x: f.x + f.width / 2, y: f.y + f.height / 2 });

/** The loop of an entity's `index`-th relationship to itself, out of `count`: each has its slice of the side. */
function loopPath(f: Frame, side: LoopSide, index: number, count: number): PathPoint[] {
  const slice = (side === 'right' ? f.height : f.width) / count;
  const middle = (side === 'right' ? f.y : f.x) + slice * (index + 0.5);
  const half = Math.min(SELF_LOOP_HALF, slice * 0.3);
  const border = side === 'right' ? f.x + f.width : f.y + f.height;
  const outer = border + SELF_LOOP_REACH;
  const points = [
    [border, middle - half],
    [outer, middle - half],
    [outer, middle + half],
    [border, middle + half],
  ] as const;
  return points.map(([out, along]) => (side === 'right' ? { x: out, y: along } : { x: along, y: out }));
}

/** The box of a relationship's label: centred on its line, or just outside a loop. */
function labelBox(label: string, route: Omit<ErRoute, 'label'>, metrics: ErMetrics): Frame {
  const width = labelWidth(label, metrics);
  const at = pointAlongPath(route.path, route.labelAt);
  return {
    x: route.loop === 'right' ? at.x + 1 : at.x - width / 2,
    y: route.loop === 'bottom' ? at.y + 1 : at.y - LABEL_BOX_H / 2,
    width,
    height: LABEL_BOX_H,
  };
}

/**
 * Place an ER diagram, its entity boxes measured by `sizeOf`.
 *
 * @throws {DiagramTooLargeError} when the graph exceeds `limits`.
 */
export function layoutErDiagram(chart: ErDiagram, sizeOf: EntitySizer, metrics: ErMetrics, limits: GraphLimits = {}): ErPlacement {
  // Laid out with the room of its loops, an entity keeps its own size in the top left corner of that room.
  const groupDirection = new Map((chart.groups ?? []).map((g) => [g.id, g.direction] as const));
  const loopSides = new Map(chart.entities.map((e) => [e.id, loopSide((e.group === undefined ? undefined : groupDirection.get(e.group)) ?? chart.direction)] as const));
  const sideOf = (id: string): LoopSide => loopSides.get(id) ?? 'right';
  const rooms = loopRooms(chart, sideOf, metrics);
  const roomOf = (id: string): { width: number; height: number } => {
    const room = rooms.get(id) ?? 0;
    return sideOf(id) === 'right' ? { width: room, height: 0 } : { width: 0, height: room };
  };
  const sizes: Sizes = new Map(
    chart.entities.map((entity) => {
      const { width, height } = sizeOf(entity);
      const room = roomOf(entity.id);
      return [entity.id, { width: width + room.width, height: height + room.height }] as const;
    }),
  );
  const parentOf = drawableGroups(chart);
  const raw = parentOf.size === 0 ? layoutFlat(chart, sizes, metrics, limits) : layoutGrouped(chart, sizes, parentOf, limits);

  const entityFrames = new Map<string, Frame>();
  for (const { id } of chart.entities) {
    // An entity with a group's id is the group (the parser never keeps both).
    const f = parentOf.has(id) ? undefined : raw.frames.get(entityKey(id));
    if (f) entityFrames.set(id, { x: f.x, y: f.y, width: f.width - roomOf(id).width, height: f.height - roomOf(id).height });
  }
  const groupFrames = new Map<string, Frame>();
  for (const id of parentOf.keys()) {
    const f = raw.frames.get(groupKey(id));
    if (f) groupFrames.set(id, f);
  }

  const entityGroup = new Map(chart.entities.map((e) => [e.id, e.group] as const));
  const holdersOf = (id: string): string[] => {
    const out: string[] = [];
    let at = parentOf.has(id) ? parentOf.get(id) : entityGroup.get(id);
    for (const seen = new Set<string>(); at !== undefined && parentOf.has(at) && !seen.has(at); at = parentOf.get(at)) {
      seen.add(at);
      out.push(at);
    }
    return out;
  };
  const byId = new Map((chart.groups ?? []).map((g) => [g.id, g] as const));
  const groups = [...parentOf.keys()]
    .sort((a, b) => holdersOf(a).length - holdersOf(b).length)
    .map((id) => {
      const parent = parentOf.get(id);
      return { group: byId.get(id)!, ...(parent === undefined ? {} : { parent }) };
    });

  const routes = relationshipRoutes(chart, { entityFrames, groupFrames, holdersOf }, sideOf, raw.routes, metrics);

  const extent = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const extend = (p: PathPoint, margin: number): void => {
    extent.minX = Math.min(extent.minX, p.x + margin);
    extent.minY = Math.min(extent.minY, p.y + margin);
    extent.maxX = Math.max(extent.maxX, p.x - margin);
    extent.maxY = Math.max(extent.maxY, p.y - margin);
  };
  for (const f of [...entityFrames.values(), ...groupFrames.values()]) {
    extend(f, 0);
    extend({ x: f.x + f.width, y: f.y + f.height }, 0);
  }
  for (const { path, label } of routes.values()) {
    for (const p of path) extend(p, DRAWING_MARGIN);
    if (!label) continue;
    extend({ x: label.x + LABEL_PAD, y: label.y }, DRAWING_MARGIN);
    extend({ x: label.x + label.width - LABEL_PAD, y: label.y + label.height }, DRAWING_MARGIN);
  }
  return { entityFrames, groups, groupFrames, routes, holdersOf, extent };
}

/** The route of each relationship whose two ends are drawn, by index in `chart.relationships`. */
function relationshipRoutes(
  chart: ErDiagram,
  placed: Pick<ErPlacement, 'entityFrames' | 'groupFrames' | 'holdersOf'>,
  sideOf: (id: string) => LoopSide,
  laidOut: Map<number, PathPoint[]>,
  metrics: ErMetrics,
): Map<number, ErRoute> {
  const { entityFrames, groupFrames, holdersOf } = placed;
  /** The frame a relationship end names: a group if one has that id, else an entity. */
  const frameOf = (id: string): Frame | undefined => groupFrames.get(id) ?? entityFrames.get(id);
  const entityBoxes = [...entityFrames.values()];

  // The relationships joining the same two boxes, in either direction, are placed together.
  const pairs = new Map<string, number[]>();
  chart.relationships.forEach((rel, i) => {
    if (!frameOf(rel.from) || !frameOf(rel.to)) return;
    const key = [rel.from, rel.to].sort().join('\u0000');
    pairs.set(key, [...(pairs.get(key) ?? []), i]);
  });

  const routes = new Map<number, ErRoute>();
  for (const pair of pairs.values()) {
    const rels = pair.map((i) => chart.relationships[i]!);
    const [firstId, secondId] = [rels[0]!.from, rels[0]!.to].sort() as [string, string];
    if (firstId === secondId) {
      pair.forEach((i, k) => {
        const route: ErRoute = { path: loopPath(frameOf(firstId)!, sideOf(firstId), k, pair.length), loop: sideOf(firstId), shifted: false, labelAt: 0.5 };
        const { label } = rels[k]!;
        if (label) route.label = labelBox(label, route, metrics);
        routes.set(i, route);
      });
      continue;
    }

    // One perpendicular per pair, from the pair's sorted order (see `perpendicularUnit`).
    const { ux, uy } = perpendicularUnit(centreOf(frameOf(firstId)!), centreOf(frameOf(secondId)!));
    const widest = Math.max(...rels.map((rel) => (rel.label ? labelWidth(rel.label, metrics) : 0)));
    // The lines all leave both boxes from the side that faces the other, not from their corners.
    const facing = Math.min(...[firstId, secondId].map((id) => frameOf(id)!.width * Math.abs(ux) + frameOf(id)!.height * Math.abs(uy)));
    const gap = Math.min(PARALLEL_GAP_MAX, Math.max(PARALLEL_GAP_MIN, widest / 2 + 2), (0.8 * facing) / Math.max(1, rels.length - 1));
    const straight = rels.map((rel, k): PathPoint[] => {
      const f = frameOf(rel.from)!;
      const t = frameOf(rel.to)!;
      const a = centreOf(f);
      const b = centreOf(t);
      const start = edgePoint(a.x, a.y, f.width / 2, f.height / 2, b.x, b.y);
      const end = edgePoint(b.x, b.y, t.width / 2, t.height / 2, a.x, a.y);
      const offset = parallelEdgeOffset(k, rels.length, gap);
      if (offset === 0) return [start, end];
      const a2 = shiftPoint(a, ux, uy, offset);
      const b2 = shiftPoint(b, ux, uy, offset);
      return [borderExit(a, f, a2, b2) ?? start, borderExit(b, t, b2, a2) ?? end];
    });

    // Straight, unless that crosses another box: then the layout's route, its ends brought onto the two boxes.
    // The pair goes round together: one straight and one routed would cross, each label on the other's line.
    const own = new Set([firstId, secondId, ...holdersOf(firstId), ...holdersOf(secondId)]);
    const obstacles = [...entityFrames, ...groupFrames].filter(([id]) => !own.has(id)).map(([, f]) => f);
    const routed =
      pair.every((i) => (laidOut.get(i)?.length ?? 0) >= 3) && straight.some(([p1, p2]) => obstacles.some((f) => segmentCrossesBox(p1!, p2!, f)));

    const labels: Frame[] = [];
    pair.forEach((i, k) => {
      const rel = rels[k]!;
      let path = straight[k]!;
      if (routed) {
        const f = frameOf(rel.from)!;
        const t = frameOf(rel.to)!;
        const inner = laidOut.get(i)!.slice(1, -1);
        const firstBend = inner[0]!;
        const lastBend = inner[inner.length - 1]!;
        const a = centreOf(f);
        const b = centreOf(t);
        path = [
          edgePoint(a.x, a.y, f.width / 2, f.height / 2, firstBend.x, firstBend.y),
          ...inner,
          edgePoint(b.x, b.y, t.width / 2, t.height / 2, lastBend.x, lastBend.y),
        ];
      }
      const route: ErRoute = { path, shifted: rels.length > 1 && !routed, labelAt: 0.5 };
      if (rel.label) {
        // Along the line, off every entity box (a group frame may hold the label) and off the pair's other
        // labels. Spread from the same fixed end, or two opposite relationships would swap places back.
        const along = Math.min(0.8, Math.max(0.2, 0.5 + parallelEdgeOffset(k, rels.length, PARALLEL_LABEL_SPREAD)));
        const preferred = rel.from === firstId ? along : 1 - along;
        route.labelAt = labelFractionAlongPath(path, labelWidth(rel.label, metrics), LABEL_BOX_H, [...entityBoxes, ...labels], preferred);
        route.label = labelBox(rel.label, route, metrics);
        labels.push(route.label);
      }
      routes.set(i, route);
    });
  }
  // In the order of the source, which is the drawing order.
  return new Map([...routes].sort(([a], [b]) => a - b));
}
