/**
 * What changed between two states of a diagram drawn in Word (ADR 0015): the one the author's source gives, and the
 * one the edited document holds, both written by the same reader (`word-flowchart.mjs`, `word-smartart.mjs`), so
 * that a difference is something the person did.
 */

import { elementChanges } from './element-edit.mjs';
import { isFlowchart, plainLabel, scanFlowchart } from './flowchart-scan.mjs';

/**
 * @typedef {import('./flowchart-scan.mjs').Scan} Scan
 * @typedef {import('./flowchart-scan.mjs').Node} Node
 * @typedef {import('./flowchart-scan.mjs').Edge} Edge
 * @typedef {Pick<import('../word/word-markdown.mjs').MergeDrawing, 'kind' | 'exact' | 'shapes'>} Drawing
 */

/**
 * One change, in the ids of the first state. `nth`: which of the arrows between the same two boxes.
 * @typedef {{ type: 'label', id: string, to: string } | { type: 'shape', id: string, to: Node }
 *   | { type: 'colour', id: string, colours: Map<string, string> } | { type: 'deleteNode', id: string }
 *   | { type: 'addNode', node: Node } | { type: 'deleteEdge', edge: Edge, nth: number } | { type: 'addEdge', edge: Edge }
 *   | { type: 'edgeLabel', edge: Edge, nth: number, to: string } | { type: 'arrow', edge: Edge, nth: number, to: string }
 *   | { type: 'title', id: string, to: string } | { type: 'grouping', what: string }} Change
 */

/** Edges with the pair of boxes they join, and which one between them they are. @param {Edge[]} edges */
export function numberedEdges(edges) {
  /** @type {Map<string, number>} */
  const seen = new Map();
  return edges.map((edge) => {
    const key = `${edge.from}\n${edge.to}`;
    const nth = seen.get(key) ?? 0;
    seen.set(key, nth + 1);
    return { edge, key, nth };
  });
}

/** The boxes with an arrow to this one. @param {Scan} scan @param {string} id */
const before = (scan, id) => scan.edges.filter((e) => e.to === id && e.from !== id).map((e) => e.from);

/**
 * Which node of `a` each node of `b` is. By id, except the ids the readers make up (`n1`, `n2`…), which shift when a
 * box is added: those by label, then by the box before them.
 * @param {Scan} a @param {Scan} b @param {boolean} ids False when every id is made up (a SmartArt).
 * @returns {Map<string, string>}
 */
function pairNodes(a, b, ids) {
  /** @type {Map<string, string>} */
  const pairs = new Map();
  /** @type {Set<string>} */
  const taken = new Set();
  const pair = (/** @type {string} */ from, /** @type {string} */ to) => {
    pairs.set(from, to);
    taken.add(to);
  };
  const free = () => [...b.nodes.values()].filter((n) => !pairs.has(n.id));
  const sameText = (/** @type {Node} */ n, /** @type {Node | undefined} */ m) => m !== undefined && plainLabel(m.label) === plainLabel(n.label);
  if (ids) for (const n of free()) if (a.nodes.has(n.id) && (!/^n\d+$/.test(n.id) || sameText(n, a.nodes.get(n.id)))) pair(n.id, n.id);
  // Of several boxes with one text, first the one after the same box, then the first one left.
  for (const any of [false, true]) {
    for (const n of free()) {
      const same = [...a.nodes.values()].filter((m) => !taken.has(m.id) && sameText(n, m));
      const placed = same.find((m) => before(b, n.id).some((p) => before(a, m.id).includes(pairs.get(p) ?? '')));
      const found = same.length === 1 || any ? (placed ?? same[0]) : placed;
      if (found) pair(n.id, found.id);
    }
  }
  if (ids) {
    for (const n of free()) if (a.nodes.has(n.id) && !taken.has(n.id)) pair(n.id, n.id);
    return pairs;
  }
  // A box renamed in a SmartArt: the one left after the same box, when none was added or taken away there.
  const leftAfter = (/** @type {Scan} */ s, /** @type {string | undefined} */ p, /** @type {(id: string) => boolean} */ known) =>
    [...s.nodes.keys()].filter((id) => !known(id) && (p === undefined ? before(s, id).length === 0 : before(s, id).includes(p)));
  for (const n of free()) {
    const from = before(b, n.id)[0];
    if (from !== undefined && !pairs.has(from)) continue;
    const mine = leftAfter(b, from, (id) => pairs.has(id));
    const others = leftAfter(a, from === undefined ? undefined : pairs.get(from), (id) => taken.has(id));
    if (others.length === mine.length && others.length > 0) pair(n.id, others[0]);
  }
  return pairs;
}

const quoted = (/** @type {string} */ label) => `"${plainLabel(label)}"`;

/**
 * `b` in the ids of `a`: a box of both has the id it has in `a`, a new box one that `a` does not use. Without this,
 * a made-up id (`n3`) would name one box in `a` and another in `b`.
 * @param {Scan} a @param {Scan} b @param {boolean} ids See {@link pairNodes}.
 * @returns {Scan}
 */
export function alignedTo(a, b, ids) {
  const pairs = pairNodes(a, b, ids);
  // No Mermaid id has a quote in it.
  const name = (/** @type {string} */ id) => pairs.get(id) ?? (b.nodes.has(id) && a.nodes.has(id) ? `${id}'` : id);
  return {
    ...b,
    nodes: new Map([...b.nodes.values()].map((n) => [name(n.id), { ...n, id: name(n.id) }])),
    edges: b.edges.map((e) => ({ ...e, from: name(e.from), to: name(e.to) })),
  };
}

/**
 * @param {Scan} a @param {Scan} b In the ids of `a`, see {@link alignedTo}.
 * @returns {Change[]}
 */
export function flowchartChanges(a, b) {
  const isFrame = (/** @type {Scan} */ s, /** @type {string} */ id) => s.subgraphs.some((g) => g.id === id);
  /** @type {Change[]} */
  const changes = [];
  for (const n of b.nodes.values()) {
    const from = a.nodes.get(n.id);
    if (!from) {
      if (!isFrame(b, n.id)) changes.push({ type: 'addNode', node: n });
      continue;
    }
    if (from.label !== n.label) changes.push({ type: 'label', id: from.id, to: n.label });
    if (from.open !== n.open) changes.push({ type: 'shape', id: from.id, to: n });
    const colours = new Map([...n.colours].filter(([key, value]) => from.colours.get(key) !== value));
    if (colours.size > 0) changes.push({ type: 'colour', id: from.id, colours });
    if (a.subgraphs[from.scope]?.id !== b.subgraphs[n.scope]?.id) {
      const where = n.scope < 0 ? 'outside its subgraph' : `in the subgraph ${quoted(b.subgraphs[n.scope].title)}`;
      changes.push({ type: 'grouping', what: `the box ${quoted(n.label)} is now ${where}` });
    }
  }
  for (const n of a.nodes.values()) if (!b.nodes.has(n.id) && !isFrame(a, n.id)) changes.push({ type: 'deleteNode', id: n.id });

  const left = numberedEdges(b.edges);
  // Between two boxes, the arrows that say the same first: of two parallel arrows, either may be the deleted one.
  const rest = numberedEdges(a.edges).filter((o) => {
    const i = left.findIndex((t) => t.key === o.key && t.edge.label === o.edge.label && t.edge.arrow === o.edge.arrow);
    if (i >= 0) left.splice(i, 1);
    return i < 0;
  });
  for (const { edge, key, nth } of rest) {
    const i = left.findIndex((t) => t.key === key);
    if (i < 0) {
      changes.push({ type: 'deleteEdge', edge, nth });
      continue;
    }
    const now = left.splice(i, 1)[0].edge;
    if (now.label !== edge.label) changes.push({ type: 'edgeLabel', edge, nth, to: now.label });
    if (now.arrow !== edge.arrow) changes.push({ type: 'arrow', edge, nth, to: now.arrow });
  }
  for (const { edge } of left) changes.push({ type: 'addEdge', edge });

  for (const g of b.subgraphs) {
    const from = a.subgraphs.find((h) => h.id === g.id);
    if (!from) changes.push({ type: 'grouping', what: `the subgraph ${quoted(g.title)} is new` });
    else if (from.title !== g.title) changes.push({ type: 'title', id: g.id, to: g.title });
  }
  for (const g of a.subgraphs) if (!isFrame(b, g.id)) changes.push({ type: 'grouping', what: `the subgraph ${quoted(g.title)} is gone` });
  return changes;
}

/**
 * A change in words, for a warning.
 * @param {Change} c @param {Scan} a The state before. @param {Scan} b The state after.
 */
export function describeChange(c, a, b) {
  const box = (/** @type {string} */ id) => quoted(a.nodes.get(id)?.label ?? a.subgraphs.find((g) => g.id === id)?.title ?? b.nodes.get(id)?.label ?? id);
  const arrow = (/** @type {Edge} */ e) => `the arrow from ${box(e.from)} to ${box(e.to)}`;
  switch (c.type) {
    case 'label':
      return `the box ${box(c.id)} now reads ${quoted(c.to)}`;
    case 'shape':
      return `the box ${box(c.id)} has another shape`;
    case 'colour':
      return `the box ${box(c.id)} has other colours (${[...c.colours].map(([k, v]) => `${k} ${v}`).join(', ')})`;
    case 'deleteNode':
      return `the box ${box(c.id)} is deleted`;
    case 'addNode':
      return `the box ${quoted(c.node.label)} is added`;
    case 'deleteEdge':
      return `${arrow(c.edge)} is deleted`;
    case 'addEdge':
      return `${arrow(c.edge)} is added`;
    case 'edgeLabel':
      return `${arrow(c.edge)} now reads ${quoted(c.to)}`;
    case 'arrow':
      return `${arrow(c.edge)} is drawn otherwise (${c.to})`;
    case 'title':
      return `the subgraph ${box(c.id)} is now titled ${quoted(c.to)}`;
    default:
      return c.what;
  }
}

/**
 * What changed between two states of any diagram, in words; empty when they are the same.
 * @param {Drawing} was @param {Drawing} is @returns {string[]}
 */
export function drawingChanges(was, is) {
  if (was.kind === is.kind && was.shapes && is.shapes) return elementChanges(was.shapes, is.shapes);
  if (was.kind === is.kind && was.exact === is.exact) return [];
  if (was.kind !== 'other' && is.kind !== 'other' && isFlowchart(was.exact) && isFlowchart(is.exact)) {
    const a = scanFlowchart(was.exact);
    const b = alignedTo(a, scanFlowchart(is.exact), was.kind === 'shapes' && is.kind === 'shapes');
    return flowchartChanges(a, b).map((c) => describeChange(c, a, b));
  }
  const left = was.exact.split('\n');
  const right = is.exact.split('\n');
  const list = (/** @type {string[]} */ l) => l.slice(0, 5).map((t) => `"${t.trim()}"`).join(', ') + (l.length > 5 ? '…' : '');
  const gone = left.filter((l) => !right.includes(l));
  const come = right.filter((l) => !left.includes(l));
  if (gone.length + come.length === 0) return ['its texts are in another order or number'];
  return [[gone.length > 0 ? `it no longer reads ${list(gone)}` : '', come.length > 0 ? `it now reads ${list(come)}` : ''].filter(Boolean).join('; ')];
}
