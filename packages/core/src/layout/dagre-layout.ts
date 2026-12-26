/**
 * Every call to Dagre: the graph checked against the limits of `graph-limits.ts`, then laid out safely
 * whatever the node ids. Internal to `core`: its declarations name Dagre's types, so nothing the public API
 * exports may import a type from here.
 */

import dagre from 'dagre';
import { DEFAULT_MAX_EDGES, DEFAULT_MAX_NODES, DEFAULT_MAX_WORK, DiagramTooLargeError, type GraphLimits } from './graph-limits.js';

/**
 * `dagre.layout(g)`, after checking the graph against `limits`.
 * @throws {DiagramTooLargeError} when the graph has more nodes or edges than allowed.
 */
export function layoutWithinLimits(g: dagre.graphlib.Graph, limits: GraphLimits = {}): void {
  assertWithinLimits(g, limits);
  safeDagreLayout(g);
}

/**
 * The key a diagram id is stored under in a Dagre graph. graphlib keeps nodes in plain objects too, so an id
 * of `__proto__` set through `setNode` was lost (the box came out with `NaN` coordinates): every translator
 * that builds a graph from user ids goes through this.
 */
export function nodeKey(id: string): string {
  return `id:${id}`;
}

/**
 * `dagre.layout(g)` safe for any node id. Dagre keeps nodes in plain objects internally, so an id that names a
 * built-in property (`constructor`, `valueOf`, `__proto__`: user text, a class or state name) crashed the layout
 * with a raw `TypeError`. The layout runs on a copy whose ids carry a prefix; the copy shares every node, edge
 * and graph label object with `g`, so the coordinates Dagre writes into them are visible through `g` as usual.
 */
export function safeDagreLayout(g: dagre.graphlib.Graph): void {
  const key = (id: string): string => `n:${id}`;
  // graphlib has `isCompound()`; @types/dagre leaves it out.
  const compound = (g as unknown as { isCompound(): boolean }).isCompound();
  const copy = new dagre.graphlib.Graph({ directed: g.isDirected(), multigraph: g.isMultigraph(), compound });
  copy.setGraph(g.graph());
  for (const v of g.nodes()) copy.setNode(key(v), g.node(v));
  if (compound) {
    for (const v of g.nodes()) {
      const parent = g.parent(v);
      if (parent !== undefined) copy.setParent(key(v), key(parent));
    }
  }
  for (const e of g.edges()) copy.setEdge(key(e.v), key(e.w), g.edge(e), e.name);
  dagre.layout(copy);
}

/** The check alone, for a caller that lays the graph out more than once. */
export function assertWithinLimits(g: dagre.graphlib.Graph, limits: GraphLimits = {}): void {
  const maxNodes = limits.maxNodes ?? DEFAULT_MAX_NODES;
  const maxEdges = limits.maxEdges ?? DEFAULT_MAX_EDGES;
  if (g.nodeCount() > maxNodes) throw new DiagramTooLargeError('nodes', g.nodeCount(), maxNodes);
  if (g.edgeCount() > maxEdges) throw new DiagramTooLargeError('edges', g.edgeCount(), maxEdges);
  const maxWork = limits.maxWork ?? DEFAULT_MAX_WORK;
  const work = estimateLayoutWork(g);
  if (work > maxWork) throw new DiagramTooLargeError('work', work, maxWork);
}

/**
 * Cheap estimate (O(V + E)) of how much work Dagre will do, from the graph alone.
 *
 * Layers the graph by longest path (back edges found by an iterative depth-first search are ignored, as
 * Dagre's own cycle removal does), then counts the dummy nodes Dagre inserts for edges that span several ranks:
 * `dummies = sum(span - 1)`. Dagre's ordering phase builds one layer graph per rank and scans every node for
 * each, so the cost grows like `ranks * (nodes + dummies)`; that product is the result. Subgraph containers
 * are ignored (they add little compared with long edges). It is an estimate to refuse hopeless inputs, not
 * a prediction: from 100 000 units up it tracks the measured time within roughly an order of magnitude
 * (dense graphs run at about 100 000 units per second, graphs with many subgraph containers up to 6 times
 * slower); below that Dagre's fixed costs dominate and the estimate is irrelevant.
 */
export function estimateLayoutWork(g: dagre.graphlib.Graph): number {
  const nodes = g.nodes();
  const out = new Map<string, string[]>();
  for (const v of nodes) out.set(v, []);
  for (const e of g.edges()) if (e.v !== e.w) out.get(e.v)?.push(e.w);

  const state = new Map<string, 1 | 2>(); // 1 = on the DFS stack, 2 = done
  const dagOut = new Map<string, string[]>();
  const postOrder: string[] = [];
  for (const start of nodes) {
    if (state.has(start)) continue;
    state.set(start, 1);
    const stack: Array<{ v: string; i: number }> = [{ v: start, i: 0 }];
    while (stack.length > 0) {
      const top = stack[stack.length - 1]!;
      const next = out.get(top.v)!;
      if (top.i < next.length) {
        const w = next[top.i++]!;
        const s = state.get(w);
        if (s === 1) continue; // back edge: Dagre reverses it, it adds no span
        let kept = dagOut.get(top.v);
        if (!kept) dagOut.set(top.v, (kept = []));
        kept.push(w);
        if (s === undefined) {
          state.set(w, 1);
          stack.push({ v: w, i: 0 });
        }
      } else {
        state.set(top.v, 2);
        postOrder.push(top.v);
        stack.pop();
      }
    }
  }

  const rank = new Map<string, number>();
  let ranks = 1;
  for (let k = postOrder.length - 1; k >= 0; k--) {
    const v = postOrder[k]!;
    const r = rank.get(v) ?? 0;
    rank.set(v, r);
    if (r + 1 > ranks) ranks = r + 1;
    for (const w of dagOut.get(v) ?? []) if ((rank.get(w) ?? 0) < r + 1) rank.set(w, r + 1);
  }
  let dummies = 0;
  for (const [v, ws] of dagOut) for (const w of ws) dummies += Math.max(0, rank.get(w)! - rank.get(v)! - 1);
  return ranks * dummies + nodes.length + dummies;
}
