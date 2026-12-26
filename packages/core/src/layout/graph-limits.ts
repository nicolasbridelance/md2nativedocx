/**
 * Size limits for everything that goes through Dagre.
 *
 * Dagre's cost grows much faster than the input: measured on a dense flowchart (two edges per node),
 * 100 nodes take 1.6 s, 300 take 21 s and 500 take 99 s, and a 3 000-node chain overflows the stack.
 * `core` accepts untrusted text, and an MCP server or any other host would hand it to anyone, so every
 * Dagre call goes through `layoutWithinLimits` (`dagre-layout.ts`), which refuses an oversized graph before the layout
 * starts instead of letting it run for minutes or crash with a raw `RangeError`.
 *
 * The node and edge caps alone do not bound the cost: it depends on the structure, not only the size. A sparse
 * 413-node (subgraphs included), 690-edge report lays out in 0.7 s, but a dense graph whose edges span many
 * ranks makes Dagre insert one dummy node per rank crossed, and its ordering phase then scans every node once per
 * rank. `estimateLayoutWork` measures that before the layout starts and `maxWork` refuses the pathological
 * cases (measured 2026-11-15: about 100 000 work units per second, so the default is roughly 15 s here). A host
 * that must answer within a hard deadline still runs the conversion under its own timeout.
 *
 * Only the limits and their error live here: the public API exports them, and Dagre ships no types, so a
 * declaration importing it would not compile in a strict TypeScript project that uses this package.
 */

/** Default cap on nodes, subgraph containers included. Override with {@link GraphLimits.maxNodes}. */
export const DEFAULT_MAX_NODES = 500;
/** Default cap on edges. Override with {@link GraphLimits.maxEdges}. */
export const DEFAULT_MAX_EDGES = 800;
/** Default cap on `estimateLayoutWork`. Override with {@link GraphLimits.maxWork}. */
export const DEFAULT_MAX_WORK = 1_500_000;

/** Caps on the graph handed to the layout engine. Absent fields use the defaults above. */
export interface GraphLimits {
  /** Maximum number of nodes, subgraph containers included (default {@link DEFAULT_MAX_NODES}). */
  maxNodes?: number;
  /** Maximum number of edges (default {@link DEFAULT_MAX_EDGES}). */
  maxEdges?: number;
  /** Maximum `estimateLayoutWork` of the graph (default {@link DEFAULT_MAX_WORK}). */
  maxWork?: number;
}

/** What went over the limit. `work` is the estimated layout cost, see `estimateLayoutWork`. */
export type DiagramLimit = 'nodes' | 'edges' | 'source' | 'work';

/**
 * A diagram bigger than the configured limits: it was not laid out. The message is safe to show to a
 * user; `limit`, `actual` and `max` say which cap was hit and by how much, so a caller can raise it.
 */
export class DiagramTooLargeError extends Error {
  readonly limit: DiagramLimit;
  readonly actual: number;
  readonly max: number;

  constructor(limit: DiagramLimit, actual: number, max: number) {
    const what = limit === 'source' ? 'characters of source' : limit === 'work' ? 'units of estimated layout work' : limit;
    super(`diagram too large: ${actual} ${what}, the limit is ${max}`);
    this.name = 'DiagramTooLargeError';
    this.limit = limit;
    this.actual = actual;
    this.max = max;
  }
}
