/**
 * The changes made to a diagram in Word, carried into the author's own Mermaid (ADR 0015): the smallest edit of the
 * source for each, its comments, layout, ids and classes kept. A change that has no safe edit is returned as a
 * problem, in words, and the source is left as it is there.
 */

import { alignedTo, describeChange, drawingChanges, flowchartChanges, numberedEdges } from './flowchart-changes.mjs';
import { mergeElements } from './element-edit.mjs';
import { isFlowchart, plainLabel, scanFlowchart, styledId } from './flowchart-scan.mjs';
import { mergeText } from './text-merge.mjs';

/**
 * @typedef {import('./flowchart-scan.mjs').Scan} Scan
 * @typedef {import('./flowchart-scan.mjs').Edge} Edge
 * @typedef {import('./flowchart-scan.mjs').NodeRef} NodeRef
 * @typedef {import('./flowchart-scan.mjs').Statement} Statement
 * @typedef {import('./flowchart-changes.mjs').Change} Change
 * @typedef {import('./flowchart-changes.mjs').Drawing} Drawing
 * @typedef {{ start: number, end: number, text: string }} Edit
 * @typedef {{ source: string, applied: number, problems: string[] }} Merged `problems`: the changes left out.
 */

/** A source with edits made, which do not overlap. @param {string} source @param {Edit[]} edits */
function edited(source, edits) {
  let out = source;
  for (const e of [...edits].sort((a, b) => b.start - a.start || b.end - a.end)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return out;
}

/** Text a bracket can hold without quotes. */
const PLAIN = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ,.'’?!€+/_-]*$/u;

/**
 * An edit writing `text` (escaped as the readers do, for a quoted label) where a label is: quoted when the author's
 * was, or when it needs it.
 * @param {string} source @param {import('./flowchart-scan.mjs').Label} label @param {string} text @returns {Edit}
 */
function labelEdit(source, label, text) {
  const inQuotes = source[label.start - 1] === '"' && source[label.end] === '"';
  return { start: label.start, end: label.end, text: inQuotes || (PLAIN.test(text) && !/\bend\b/i.test(text)) ? text : `"${text}"` };
}

/** The two halves of a shape's brackets (`[/`, `/]`), or null for a shape with a name only. @param {string} open */
function bracketsOf(open) {
  const m = /^([[({>]+[/\\-]?)([/\\-]?[\])}]+)$/.exec(open);
  return m ? [m[1], m[2]] : null;
}

/** An id for a box added in Word, from its text. @param {string} label @param {Set<string>} taken */
function newId(label, taken) {
  const words = plainLabel(label).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const base = words.slice(0, 3).join('_') || 'box';
  // Never a word of Mermaid's by itself, nor an id like the ones the readers make up.
  const safe = /^(?:end|style|class|click|graph|subgraph|flowchart|direction|default|call|href|[ox]|n\d+|\d.*)$/.test(base) ? `box_${base}` : base;
  let id = safe;
  for (let n = 2; taken.has(id); n++) id = `${safe}_${n}`;
  taken.add(id);
  return id;
}

/** The white space before a statement on its line. @param {string} source @param {Statement} s */
const indentOf = (source, s) => /[ \t]*$/.exec(source.slice(0, s.start))?.[0] ?? '';

/** An edit taking a statement out, its line with it when nothing else is on it. @param {string} source @param {Statement} s @returns {Edit} */
function removal(source, s) {
  let { start, end } = s;
  while (start > 0 && /[ \t]/.test(source[start - 1])) start--;
  while (end < source.length && /[ \t;]/.test(source[end])) end++;
  const alone = (start === 0 || source[start - 1] === '\n') && (end === source.length || source[end] === '\n');
  if (!alone) return { start: s.start, end, text: '' };
  return end < source.length ? { start, end: end + 1, text: '' } : { start: Math.max(0, start - 1), end, text: '' };
}

/**
 * The source without some boxes and arrows. A chain (`A --> B --> C`) is cut where its arrow goes; a box left without
 * an arrow keeps a line of its own when no other says its text, or that it is there.
 * @param {string} source @param {Set<string>} nodes Ids. @param {Set<string>} edges `from\nto\nnth`.
 */
function without(source, nodes, edges) {
  const scan = scanFlowchart(source);
  const goes = new Set(numberedEdges(scan.edges).filter(({ edge, key, nth }) => nodes.has(edge.from) || nodes.has(edge.to) || edges.has(`${key}\n${nth}`)).map((e) => e.edge));
  const touched = new Set([
    ...[...goes].map((e) => e.statement),
    ...scan.statements.filter((s) => s.groups.some((g) => g.nodes.some((n) => nodes.has(n.id)))),
  ]);
  const place = (/** @type {Statement} */ s, /** @type {NodeRef} */ n) => `${s.scope}\n${n.id}`;
  const mentioned = new Set(scan.statements.filter((s) => !touched.has(s)).flatMap((s) => s.groups.flatMap((g) => g.nodes.map((n) => place(s, n)))));
  /** @type {Edit[]} */
  const edits = [];
  const replace = (/** @type {Statement} */ s, /** @type {string} */ text) => edits.push({ start: s.start, end: s.end, text });
  for (const s of scan.statements) {
    if (s.kind === 'style' || s.kind === 'click') {
      if (nodes.has(styledId(s))) edits.push(removal(source, s));
    } else if (s.kind === 'class') {
      const m = /^(class\s+)(.+?)(\s+[\w-]+)$/.exec(s.text);
      const ids = m?.[2].split(',').map((id) => id.trim()) ?? [];
      const left = ids.filter((id) => !nodes.has(id));
      if (m && left.length === 0) edits.push(removal(source, s));
      else if (m && left.length < ids.length) replace(s, `${m[1]}${left.join(',')}${m[3]}`);
    } else if (s.kind === 'linkStyle') {
      // Arrows are numbered in the order they are written: the ones after a deleted one move up.
      const m = /^(linkStyle\s+)([\d\s,]+?)(\s+\D[\s\S]*)$/.exec(s.text);
      const left = m?.[2].split(',').map(Number).filter((i) => scan.edges[i] && !goes.has(scan.edges[i])).map((i) => scan.edges.slice(0, i).filter((e) => !goes.has(e)).length);
      if (m && left?.length) replace(s, `${m[1]}${left.join(',')}${m[3]}`);
      else if (m) edits.push(removal(source, s));
    } else if (touched.has(s)) {
      const text = (/** @type {{ start: number, end: number }} */ span) => source.slice(span.start, span.end);
      const groups = s.groups.map((g) => g.nodes.filter((n) => !nodes.has(n.id)));
      // Pieces of the chain: boxes by themselves, or text with an arrow in it.
      /** @type {Array<NodeRef[] | string>} */
      const pieces = [];
      /** @type {NodeRef[] | string} */
      let piece = groups[0];
      const asText = (/** @type {NodeRef[] | string} */ p) => (typeof p === 'string' ? p : p.map(text).join(' & '));
      s.links.forEach((link, i) => {
        const own = scan.edges.filter((e) => e.link === link && !nodes.has(e.from) && !nodes.has(e.to));
        const staying = own.filter((e) => !goes.has(e));
        if (own.length > 0 && staying.length === own.length) {
          piece = `${asText(piece)} ${text(link)} ${asText(groups[i + 1])}`;
          return;
        }
        pieces.push(piece, ...staying.map((e) => `${e.from} ${text(link)} ${e.to}`));
        piece = groups[i + 1];
      });
      pieces.push(piece);
      const inArrows = new Set(pieces.flatMap((p) => (typeof p === 'string' ? [...scanFlowchart(p).nodes.keys()] : [])));
      const lines = pieces.flatMap((p) => {
        if (typeof p === 'string') return [p];
        return p
          .filter((n) => {
            const needed = n.shape !== undefined || n.classed || (!inArrows.has(n.id) && !mentioned.has(place(s, n)));
            if (needed) mentioned.add(place(s, n));
            return needed;
          })
          .map(text);
      });
      if (lines.length > 0) replace(s, lines.join(`\n${indentOf(source, s)}`));
      else edits.push(removal(source, s));
    }
  }
  return edited(source, edits);
}

/**
 * Which box of the author's source each box of the drawn diagram is: by id, else by label. In a SmartArt an arrow's
 * label is drawn before its box's text ("oui : Préparer").
 * @param {Scan} scan The author's. @param {Scan} base @param {boolean} ids @returns {Map<string, string>}
 */
function authorsNodes(scan, base, ids) {
  /** @type {Map<string, string>} */
  const own = new Map();
  const used = new Set();
  const match = (/** @type {string} */ from, /** @type {string} */ to) => {
    own.set(from, to);
    used.add(to);
  };
  if (ids) for (const n of base.nodes.values()) if (scan.nodes.has(n.id)) match(n.id, n.id);
  for (const n of base.nodes.values()) {
    if (own.has(n.id)) continue;
    const label = plainLabel(n.label);
    const says = [...scan.nodes.values()].filter((m) => {
      const text = plainLabel(m.label);
      return !used.has(m.id) && (text === label || (!ids && scan.edges.some((e) => e.to === m.id && `${plainLabel(e.label)} : ${text}` === label)));
    });
    const parents = base.edges.filter((e) => e.to === n.id).map((e) => own.get(e.from));
    const found = says.find((m) => scan.edges.some((e) => e.to === m.id && parents.includes(e.from))) ?? says[0];
    if (found) match(n.id, found.id);
  }
  return own;
}

/**
 * The author's flowchart with the changes made in Word.
 * @param {string} source @param {Scan} base @param {Scan} theirs In the ids of `base`, like `changes`.
 * @param {Change[]} changes
 * @param {boolean} ids False when the diagram is a SmartArt: its ids are made up.
 * @returns {Merged}
 */
function editFlowchart(source, base, theirs, changes, ids) {
  const scan = scanFlowchart(source);
  const own = authorsNodes(scan, base, ids);
  /** @type {string[]} */
  const problems = [];
  let applied = 0;
  const settle = (/** @type {Change} */ c, /** @type {boolean} */ done) => {
    if (done) applied++;
    else problems.push(describeChange(c, base, theirs));
  };
  const nodeOf = (/** @type {string} */ id) => scan.nodes.get(own.get(id) ?? '');
  const frameOf = (/** @type {string} */ id) => {
    const title = plainLabel(base.subgraphs.find((g) => g.id === id)?.title ?? '');
    return scan.subgraphs.find((g) => g.id === id) ?? scan.subgraphs.find((g) => plainLabel(g.title) === title);
  };
  const idOf = (/** @type {string} */ id) => own.get(id) ?? (base.subgraphs.some((g) => g.id === id) ? frameOf(id)?.id : undefined);
  const edgeOf = (/** @type {Edge} */ edge, /** @type {number} */ nth) => {
    const [from, to] = [idOf(edge.from), idOf(edge.to)];
    const along = scan.edges.filter((e) => e.from === from && e.to === to);
    // `A <-- B` is read back as `B --> A`.
    return along.length > 0 ? along[nth] : scan.edges.filter((e) => e.from === to && e.to === from)[nth];
  };

  // 1. Texts, shapes, colours and arrows, each in its place.
  /** @type {Edit[]} */
  const edits = [];
  /** @type {string[]} */
  const styles = [];
  /** An arrow written for several (`A & B -->|x| C`) has one label: changed for all or for none. @param {Edge | undefined} e @param {string} to */
  const relabelEdge = (e, to) => {
    if (!e || scan.edges.filter((o) => o.link === e.link).length > 1) return false;
    const { link } = e;
    if (to && link.label) edits.push(labelEdit(source, link.label, to));
    else if (to) edits.push({ start: link.end, end: link.end, text: `|"${to}"|` });
    else if (link.labelled) edits.push({ ...link.labelled, text: '' });
    else if (link.label) edits.push({ start: link.start, end: link.end, text: link.arrow.replace(/^(-\.|--|==)(?=[-=.])/, '') });
    return true;
  };
  const relabelNode = (/** @type {import('./flowchart-scan.mjs').Node} */ node, /** @type {string} */ to) => {
    const { ref } = node;
    if (ref.label) edits.push(labelEdit(source, ref.label, to));
    else if (ref.shape) edits.push({ start: ref.shape.start + 2, end: ref.shape.start + 2, text: ` label: "${to}",` });
    else edits.push({ start: ref.start + ref.id.length, end: ref.start + ref.id.length, text: `["${to}"]` });
  };
  for (const c of changes) {
    if (c.type === 'label') {
      const node = nodeOf(c.id);
      if (!node) {
        settle(c, false);
        continue;
      }
      const was = base.nodes.get(c.id)?.label ?? '';
      const into = ids ? undefined : scan.edges.find((e) => e.to === node.id && e.label && plainLabel(was) === `${plainLabel(e.label)} : ${plainLabel(node.label)}`);
      if (!into) {
        relabelNode(node, c.to);
        settle(c, true);
        continue;
      }
      // "oui : Préparer": which half changed.
      const head = was.slice(0, was.indexOf(' : '));
      const halves = c.to.startsWith(`${head} : `) ? [head, c.to.slice(head.length + 3)] : / : /.test(c.to) ? [c.to.slice(0, c.to.indexOf(' : ')), c.to.slice(c.to.indexOf(' : ') + 3)] : ['', c.to];
      const done = halves[0] === head || relabelEdge(into, halves[0]);
      if (done && plainLabel(halves[1]) !== plainLabel(node.label)) relabelNode(node, halves[1]);
      settle(c, done);
    } else if (c.type === 'shape') {
      const node = nodeOf(c.id);
      const brackets = bracketsOf(c.to.open);
      const alsoText = changes.some((o) => o.type === 'label' && o.id === c.id);
      if (node && brackets && !alsoText && (node.ref.label || !node.ref.shape)) {
        const at = node.ref.shape ?? { start: node.ref.start + node.id.length, end: node.ref.start + node.id.length };
        edits.push({ start: at.start, end: at.end, text: `${brackets[0]}"${node.label}"${brackets[1]}` });
        settle(c, true);
      } else settle(c, false);
    } else if (c.type === 'colour') {
      const id = own.get(c.id);
      const statement = scan.statements.filter((s) => s.kind === 'style' && styledId(s) === id).pop();
      let text = statement?.text ?? `style ${id} `;
      for (const [key, value] of c.colours) {
        const has = new RegExp(`(\\b${key}\\s*:\\s*)[^,;\\s]+`);
        text = has.test(text) ? text.replace(has, `$1${value}`) : `${text}${/\s$/.test(text) ? '' : ','}${key}:${value}`;
      }
      if (id !== undefined && statement) edits.push({ start: statement.start, end: statement.end, text });
      else if (id !== undefined) styles.push(text);
      settle(c, id !== undefined);
    } else if (c.type === 'edgeLabel') settle(c, relabelEdge(edgeOf(c.edge, c.nth), c.to));
    else if (c.type === 'arrow') {
      const e = edgeOf(c.edge, c.nth);
      // Not one with its text in the middle, which is two pieces, one written the other way round, nor a shared one.
      if (e && e.from === idOf(c.edge.from) && (!e.link.label || e.link.labelled) && scan.edges.filter((o) => o.link === e.link).length === 1) {
        const start = e.link.start + (/^[A-Za-z_][\w-]*@/.exec(source.slice(e.link.start, e.link.end))?.[0].length ?? 0);
        edits.push({ start, end: start + e.link.arrow.length, text: c.to });
        settle(c, true);
      } else settle(c, false);
    } else if (c.type === 'title') {
      const frame = frameOf(c.id);
      // `subgraph Title` is known by its title: renamed, it would lose its arrows.
      const free = frame && (/^subgraph\s+[\w-]+\s*\[/.test(frame.statement.text) || !scan.edges.some((e) => e.from === frame.id || e.to === frame.id));
      if (free) edits.push(labelEdit(source, frame.label, c.to));
      settle(c, Boolean(free));
    } else if (c.type === 'grouping') settle(c, false);
  }
  let out = edited(source, edits);

  // 2. What is deleted.
  const nodes = new Set();
  const edges = new Set();
  for (const c of changes) {
    if (c.type === 'deleteNode') {
      const id = own.get(c.id);
      if (id !== undefined) nodes.add(id);
      settle(c, id !== undefined);
    } else if (c.type === 'deleteEdge') {
      const e = edgeOf(c.edge, c.nth);
      const found = numberedEdges(scan.edges).find((n) => n.edge === e);
      if (found) edges.add(`${found.key}\n${found.nth}`);
      settle(c, found !== undefined);
    }
  }
  if (nodes.size + edges.size > 0) out = without(out, nodes, edges);

  // 3. What is added, at the end.
  const taken = new Set([...scan.nodes.keys(), ...scan.subgraphs.map((g) => g.id)]);
  /** @type {Map<string, string>} */
  const added = new Map();
  /** @type {string[]} */
  const lines = [];
  for (const c of changes) {
    if (c.type !== 'addNode') continue;
    const { node } = c;
    const id = newId(node.label, taken);
    added.set(node.id, id);
    const brackets = bracketsOf(node.open);
    lines.push(brackets ? `${id}${brackets[0]}"${node.label}"${brackets[1]}` : `${id}@{ shape: ${node.open}, label: "${node.label}" }`);
    if (node.colours.size > 0) styles.push(`style ${id} ${[...node.colours].map(([k, v]) => `${k}:${v}`).join(',')}`);
    settle(c, true);
  }
  /** In a SmartArt, "oui : Préparer" put after another box: its label goes to its new arrow. @param {string} id */
  const joinedLabel = (id) => {
    const node = ids ? undefined : nodeOf(id);
    const says = node && scan.edges.some((e) => e.to === node.id && e.label && plainLabel(base.nodes.get(id)?.label ?? '').startsWith(`${plainLabel(e.label)} : `));
    const now = theirs.nodes.get(id)?.label ?? '';
    return says && now.includes(' : ') ? now.slice(0, now.indexOf(' : ')) : '';
  };
  for (const c of changes) {
    if (c.type !== 'addEdge') continue;
    const [from, to] = [c.edge.from, c.edge.to].map((id) => added.get(id) ?? idOf(id));
    const label = c.edge.label || joinedLabel(c.edge.to);
    if (from !== undefined && to !== undefined) lines.push(`${from} ${c.edge.arrow}${label ? `|"${label}"|` : ''} ${to}`);
    settle(c, from !== undefined && to !== undefined);
  }
  if (lines.length + styles.length > 0) {
    const first = scan.statements.find((s) => s.kind !== 'header' && s.scope < 0);
    const indent = first ? indentOf(source, first) : '  ';
    const end = out.trimEnd();
    out = `${end}\n${[...lines, ...styles].map((l) => indent + l).join('\n')}${out.slice(end.length)}`;
  }
  return { source: out, applied, problems };
}

/**
 * The texts changed in a diagram drawn as a flowchart without being one (a mind map, a class diagram): each written
 * where the old one is, when it is there once.
 * @param {string} source @param {Scan} base @param {Scan} theirs @param {Change[]} changes @returns {Merged}
 */
function editLabels(source, base, theirs, changes) {
  let out = source;
  /** @type {string[]} */
  const problems = [];
  let applied = 0;
  const word = /[\p{L}\p{N}_]/u;
  for (const c of changes) {
    const was = c.type === 'label' ? plainLabel(base.nodes.get(c.id)?.label ?? '') : '';
    const at = was ? out.indexOf(was) : -1;
    const whole = at >= 0 && out.indexOf(was, at + 1) < 0 && !word.test(out[at - 1] ?? '') && !word.test(out[at + was.length] ?? '');
    if (c.type === 'label' && whole && PLAIN.test(c.to)) {
      out = out.slice(0, at) + c.to + out.slice(at + was.length);
      applied++;
    } else problems.push(describeChange(c, base, theirs));
  }
  return { source: out, applied, problems };
}

/**
 * The author's diagram with what was done to it in Word.
 * @param {string} source The author's source, without its fence or the fence's indentation.
 * @param {Drawing} base What it was drawn as. @param {Drawing} theirs What it is now.
 * @param {string} [language] The fence's: `mermaid`, `plantuml` or `puml`.
 * @returns {Merged}
 */
export function mergeDiagram(source, base, theirs, language = 'mermaid') {
  if (base.kind === theirs.kind && base.shapes && theirs.shapes) {
    const merged = mergeElements(source, base.shapes, theirs.shapes, language);
    if (merged) return merged;
    return { source, applied: 0, problems: drawingChanges(base, theirs) };
  }
  if (base.kind === theirs.kind && base.exact === theirs.exact) return { source, applied: 0, problems: [] };
  const kept = () => ({ source, applied: 0, problems: drawingChanges(base, theirs) });
  if (base.kind !== theirs.kind || base.kind === 'other' || isFlowchart(base.exact) !== isFlowchart(theirs.exact)) return kept();
  if (!isFlowchart(base.exact)) {
    // A time line, a kanban, a chart: one line for each item, as the author wrote it.
    const merged = mergeText(source, base.exact, theirs.exact);
    return merged.conflicts.length > 0 ? kept() : { source: merged.text, applied: merged.applied, problems: [] };
  }
  const ids = base.kind === 'shapes';
  const before = scanFlowchart(base.exact);
  const after = alignedTo(before, scanFlowchart(theirs.exact), ids);
  const changes = flowchartChanges(before, after);
  return isFlowchart(source) ? editFlowchart(source, before, after, changes, ids) : editLabels(source, before, after, changes);
}
