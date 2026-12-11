/**
 * Dagre (`@dagrejs/dagre`, the maintained line of the layout engine), with types this package can check.
 *
 * `@dagrejs/dagre` 3.1.4 is an ES module whose declaration files import each other without a file extension, so
 * under `moduleResolution: NodeNext` none of them resolve and every export is typed `any` (hidden by
 * `skipLibCheck`). `@dagrejs/graphlib` had the same defect and fixed it in 4.0.8 (dagrejs/graphlib#238), so its
 * `Graph` type is used here, with the label shapes this package reads and writes. Every module imports Dagre from
 * here, never from `@dagrejs/dagre` directly. Remove this file once Dagre ships declarations that resolve.
 */
import dagreUntyped from '@dagrejs/dagre';
import type { Graph, GraphOptions } from '@dagrejs/graphlib';

/** A point of an edge's route, in Dagre's coordinate space. */
export interface DagrePoint {
  x: number;
  y: number;
}

/** The graph-wide settings passed to `setGraph` (rank direction, gaps, margins); Dagre adds the total size. */
export interface DagreGraphLabel {
  rankdir?: 'TB' | 'BT' | 'LR' | 'RL';
  nodesep?: number;
  ranksep?: number;
  edgesep?: number;
  marginx?: number;
  marginy?: number;
  ranker?: 'network-simplex' | 'tight-tree' | 'longest-path';
  width?: number;
  height?: number;
  [key: string]: unknown;
}

/**
 * A node: its size going in (none for a compound parent, which Dagre sizes), its centre (`x`, `y`) once
 * `layout` has run. Clusters carry their box the same way.
 */
export interface DagreNodeLabel {
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  [key: string]: unknown;
}

/** An edge: optional label size and placement going in, its route (`points`) after the layout. */
export interface DagreEdgeLabel {
  points?: DagrePoint[];
  width?: number;
  height?: number;
  minlen?: number;
  weight?: number;
  labelpos?: 'l' | 'c' | 'r';
  labeloffset?: number;
  x?: number;
  y?: number;
  [key: string]: unknown;
}

/** A Dagre graph with this package's label shapes. */
export type DagreGraph = Graph<DagreGraphLabel, DagreNodeLabel, DagreEdgeLabel>;

interface TypedDagre {
  graphlib: { Graph: new (options?: GraphOptions) => DagreGraph };
  layout(graph: DagreGraph): void;
}

/** `@dagrejs/dagre`'s default export, typed: `dagre.graphlib.Graph` and `dagre.layout`. */
export const dagre: TypedDagre = dagreUntyped;

/** Dagre returned without placing a node it was given: a defect of the layout engine, not of the diagram. */
export class DagreLayoutError extends Error {
  constructor(id: string) {
    super(`the layout engine did not place "${id}"`);
    this.name = 'DagreLayoutError';
  }
}

/** A box with its top-left corner, as this package's layouts store it. */
export interface TopLeftBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The box of a node or cluster after `layout`, converted from Dagre's centre to a top-left corner; `undefined`
 * when the graph has no such node or Dagre left it without a position or a size.
 */
export function laidOutBox(label: DagreNodeLabel | undefined): TopLeftBox | undefined {
  if (label === undefined) return undefined;
  const { x, y, width, height } = label;
  if (x === undefined || y === undefined || width === undefined || height === undefined) return undefined;
  return { x: x - width / 2, y: y - height / 2, width, height };
}
