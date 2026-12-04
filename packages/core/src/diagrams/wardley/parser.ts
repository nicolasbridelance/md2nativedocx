/**
 * Parser for Mermaid `wardley-beta` / `wardley`. Line-oriented and forgiving
 * like the other parsers: an unrecognized or invalid line is a warning, never
 * a throw. Coordinates are `[visibility, evolution]`, each 0-1 (scaled to
 * percent) or 0-100; an out-of-range entity is skipped with a warning (Mermaid
 * itself throws). Capped (hostile input) at 200 nodes, 500 links and 100 each
 * of the other entity kinds; frontmatter is skipped with one warning.
 *
 * Two passes, as Mermaid builds its map (`wardleyParser.ts`, checked against
 * Mermaid 12.3): every statement is read first, then the anchors and
 * components are declared, then the pipelines, links and evolve arrows are
 * resolved against them. A link, a pipeline or an evolve arrow may therefore
 * name a component declared further down. A name declared twice is one node,
 * its last declaration winning (a component over an anchor); a pipeline
 * component is its own node, keyed `Parent_Child` like Mermaid's, so it may
 * share its name with a component.
 */

import type { WardleyAnnotation, WardleyFlow, WardleyLink, WardleyMap, WardleyNode, WardleyPipeline, WardleyStage, WardleyStrategy } from './types.js';
import { withEntities } from '../../parser/entities.js';

export interface WardleyParseResult {
  ast: WardleyMap;
  warnings: string[];
}

const MAX_NODES = 200;
const MAX_LINKS = 500;
const MAX_OTHER = 100;
const MIN_SIZE = 300;
const MAX_SIZE = 2400;

const STRATEGIES: readonly string[] = ['build', 'buy', 'outsource', 'market'];
const NUM = String.raw`-?\d+(?:\.\d+)?`;
const PAIR = new RegExp(String.raw`\[\s*(${NUM})\s*,\s*(${NUM})\s*\]`);
const SINGLE = new RegExp(String.raw`\[\s*(${NUM})\s*\]`);
/** The last decorator of a component line: `(build)`, `(inertia)`. */
const LAST_DECORATOR = /\(\s*(\w+)\s*\)$/;
const LABEL_OFFSET = new RegExp(String.raw`\blabel\s*\[\s*(${NUM})\s*,\s*(${NUM})\s*\]`);
const ARROW = /-\.->|-->|->|\+'[^']*'(?:<>|<|>)|\+<>|\+<|\+>/;

function unquote(text: string): string {
  const t = text.trim();
  return t.length >= 2 && t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1) : t;
}

/** 0-1 -> percent, 0-100 as is; `undefined` when out of range or not finite. */
function toPercent(value: number): number | undefined {
  if (!Number.isFinite(value)) return undefined;
  const p = value <= 1 ? value * 100 : value;
  return p >= 0 && p <= 100 ? p : undefined;
}

function flowOf(arrow: string): { flow?: WardleyFlow; label?: string } {
  if (!arrow.startsWith('+')) return {};
  const label = /^\+'([^']*)'/.exec(arrow)?.[1];
  const flow: WardleyFlow = arrow.includes('<>') ? 'bidirectional' : arrow.includes('<') ? 'backward' : 'forward';
  return { flow, label };
}

/** A statement as read, before the names it uses are resolved; `line` is kept for its warning. */
interface Read<T> {
  value: T;
  line: string;
}

interface PipelineStatement {
  parent: string;
  components: Array<Read<Omit<WardleyNode, 'id' | 'y'>>>;
}

export const parseWardley = withEntities(parseWardleySource);

function parseWardleySource(text: string): WardleyParseResult {
  const warnings: string[] = [];
  const ast: WardleyMap = {
    nodes: [],
    links: [],
    pipelines: [],
    evolves: [],
    notes: [],
    annotations: [],
    accelerators: [],
    deaccelerators: [],
    stages: [],
  };
  const declared: Array<Read<WardleyNode>> = [];
  const pipelineStatements: Array<Read<PipelineStatement>> = [];
  const linkStatements: Array<Read<{ from: string; to: string; link: Omit<WardleyLink, 'source' | 'target'> }>> = [];
  const evolveStatements: Array<Read<{ name: string; target: number }>> = [];
  let inFrontmatter = false;
  let sawHeader = false;
  let pipeline: PipelineStatement | undefined;
  const capped = new Set<string>();

  const full = (kind: string, count: number, max: number): boolean => {
    if (count < max) return false;
    if (!capped.has(kind)) warnings.push(`Wardley map limited to ${max} ${kind}; the rest were ignored.`);
    capped.add(kind);
    return true;
  };

  const pair = (line: string, context: string): { v: number; e: number } | undefined => {
    const m = PAIR.exec(line);
    const v = m ? toPercent(Number(m[1])) : undefined;
    const e = m ? toPercent(Number(m[2])) : undefined;
    if (v === undefined || e === undefined) {
      warnings.push(`${context} ignored (bad or out-of-range [visibility, evolution]): ${line}`);
      return undefined;
    }
    return { v, e };
  };

  const labelOffset = (line: string): Pick<WardleyNode, 'labelDx' | 'labelDy'> => {
    const m = LABEL_OFFSET.exec(line);
    return m ? { labelDx: Number(m[1]), labelDy: Number(m[2]) } : {};
  };

  // --- Pass 1: read every statement -------------------------------------------------------------------
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('%%')) continue;
    if (line === '---' && !sawHeader) {
      inFrontmatter = !inFrontmatter;
      if (!capped.has('frontmatter')) warnings.push('Wardley frontmatter/config is not supported and was ignored.');
      capped.add('frontmatter');
      continue;
    }
    if (inFrontmatter) continue;
    if (!sawHeader) {
      sawHeader = true;
      if (/^wardley(?:-beta)?\b/i.test(line)) continue;
    }
    if (/^acc(?:Title|Descr)\b/.test(line)) continue;

    let m: RegExpMatchArray | null;

    if (pipeline) {
      if (line.startsWith('}')) {
        pipeline = undefined;
        continue;
      }
      if ((m = line.match(/^component\s+(.+)$/i))) {
        const body = m[1] ?? '';
        const open = body.indexOf('[');
        const single = SINGLE.exec(body);
        const e = single ? toPercent(Number(single[1])) : undefined;
        const name = unquote(open === -1 ? body : body.slice(0, open));
        if (e === undefined || name === '') {
          warnings.push(`Pipeline component ignored (bad or out-of-range [evolution]): ${line}`);
          continue;
        }
        pipeline.components.push({ value: { name, kind: 'pipeline-component', x: e, ...labelOffset(body) }, line });
        continue;
      }
      warnings.push(`Unsupported line ignored in pipeline: ${line}`);
      continue;
    }

    if ((m = line.match(/^title\s+(.+)$/i))) {
      ast.title = unquote(m[1] ?? '');
    } else if (/^size\b/i.test(line) && PAIR.test(line)) {
      const sz = PAIR.exec(line) as RegExpExecArray;
      const clamp = (n: number): number => Math.min(MAX_SIZE, Math.max(MIN_SIZE, n));
      ast.size = { width: clamp(Number(sz[1])), height: clamp(Number(sz[2])) };
    } else if ((m = line.match(/^(anchor|component)\s+(.+)$/i))) {
      const kind = (m[1] ?? '').toLowerCase() === 'anchor' ? 'anchor' : 'component';
      const body = m[2] ?? '';
      const name = unquote(body.slice(0, Math.max(0, body.indexOf('['))));
      const p = name === '' ? undefined : pair(line, kind === 'anchor' ? 'Anchor' : 'Component');
      if (!p) {
        if (name === '') warnings.push(`Unsupported line ignored: ${line}`);
        continue;
      }
      const node: WardleyNode = { id: name, name, kind, x: p.e, y: p.v, ...labelOffset(body) };
      // Mermaid writes `(strategy) (inertia)` together; every trailing decorator is read, in any order.
      let rest = body.trimEnd();
      for (let d = LAST_DECORATOR.exec(rest); d; d = LAST_DECORATOR.exec(rest)) {
        rest = rest.slice(0, d.index).trimEnd();
        const word = d[1] ?? '';
        const decorator = word.toLowerCase();
        if (decorator === 'inertia') node.inertia = true;
        else if (STRATEGIES.includes(decorator)) node.strategy = decorator as WardleyStrategy;
        else warnings.push(`Unknown decorator (${word}) ignored: ${line}`);
      }
      declared.push({ value: node, line });
    } else if ((m = line.match(/^pipeline\s+(.+?)\s*\{\s*$/i))) {
      pipeline = { parent: unquote(m[1] ?? ''), components: [] };
      pipelineStatements.push({ value: pipeline, line });
    } else if ((m = line.match(/^evolve\s+(.+)$/i))) {
      const body = (m[1] ?? '').trim();
      const cut = body.search(/\s\S+$/);
      const name = unquote(cut === -1 ? body : body.slice(0, cut));
      const target = cut === -1 ? undefined : toPercent(Number(body.slice(cut).trim()));
      if (target === undefined) warnings.push(`Evolve ignored (bad target): ${line}`);
      else evolveStatements.push({ value: { name, target }, line });
    } else if ((m = line.match(/^note\s+"([^"]*)"\s*(\[.*)$/i))) {
      const p = pair(m[2] ?? '', 'Note');
      if (p && !full('notes', ast.notes.length, MAX_OTHER)) ast.notes.push({ text: m[1] ?? '', x: p.e, y: p.v });
    } else if ((m = line.match(/^annotations\s*(\[.*)$/i))) {
      const p = pair(m[1] ?? '', 'Annotations box');
      if (p) ast.annotationsBox = { x: p.e, y: p.v };
    } else if ((m = line.match(/^annotation\s+(\d+)\s*,(.*)$/i))) {
      const rest = m[2] ?? '';
      const p = pair(rest, 'Annotation');
      if (p && !full('annotations', ast.annotations.length, MAX_OTHER)) {
        const a: WardleyAnnotation = { number: Number(m[1]), x: p.e, y: p.v };
        const quoted = /"([^"]*)"/.exec(rest);
        if (quoted) a.text = quoted[1] ?? '';
        ast.annotations.push(a);
      }
    } else if ((m = line.match(/^(accelerator|deaccelerator)\s+(.+?)\s*(\[.*)$/i))) {
      const p = pair(m[3] ?? '', 'Accelerator');
      const list = (m[1] ?? '').toLowerCase() === 'accelerator' ? ast.accelerators : ast.deaccelerators;
      if (p && !full('accelerators', list.length, MAX_OTHER)) list.push({ text: unquote(m[2] ?? ''), x: p.e, y: p.v });
    } else if ((m = line.match(/^evolution\s+(.+)$/i))) {
      const stages: WardleyStage[] = [];
      for (const part of (m[1] ?? '').split('->')) {
        const [rawName, rawBoundary] = part.split('@');
        const name = unquote((rawName ?? '').trim());
        if (name === '') continue;
        const stage: WardleyStage = { name };
        const b = rawBoundary === undefined ? undefined : toPercent(Number(rawBoundary.trim()));
        if (b !== undefined) stage.boundary = b;
        stages.push(stage);
      }
      ast.stages = stages.slice(0, 12);
    } else if ((m = ARROW.exec(line))) {
      const arrow = m[0];
      const from = unquote(line.slice(0, m.index ?? 0).trim());
      let right = line.slice((m.index ?? 0) + arrow.length);
      let annotation: string | undefined;
      const semi = right.indexOf(';');
      if (semi !== -1) {
        annotation = right.slice(semi + 1).trim();
        right = right.slice(0, semi);
      }
      const { flow, label } = flowOf(arrow);
      const link: Omit<WardleyLink, 'source' | 'target'> = { dashed: arrow === '-.->', ...(flow ? { flow } : {}) };
      const lbl = label ?? (annotation === '' ? undefined : annotation);
      if (lbl !== undefined) link.label = lbl;
      linkStatements.push({ value: { from, to: unquote(right.trim()), link }, line });
    } else {
      warnings.push(`Unsupported line ignored: ${line}`);
    }
  }

  // --- Pass 2: declare the nodes, then resolve what names them ----------------------------------------
  const nodes = new Map<string, WardleyNode>();
  const declare = (node: WardleyNode, line: string): boolean => {
    const existing = nodes.get(node.id);
    if (existing) {
      // Mermaid declares every anchor before any component, so a component is never replaced by an anchor.
      if (existing.kind === 'component' && node.kind === 'anchor') {
        warnings.push(`Anchor ignored (a component has this name, as in Mermaid): ${line}`);
        return false;
      }
      warnings.push(`Name declared twice; the last declaration is used, as in Mermaid: ${line}`);
      // In place, so the node keeps the position of its first declaration; a label offset not repeated is kept.
      const merged: WardleyNode = { ...node };
      const labelDx = node.labelDx ?? existing.labelDx;
      const labelDy = node.labelDy ?? existing.labelDy;
      if (labelDx !== undefined) merged.labelDx = labelDx;
      if (labelDy !== undefined) merged.labelDy = labelDy;
      nodes.set(node.id, merged);
      return true;
    }
    if (full('components', nodes.size, MAX_NODES)) return false;
    nodes.set(node.id, node);
    return true;
  };
  for (const { value, line } of declared) declare(value, line);

  const pipelines = new Map<string, WardleyPipeline>();
  for (const { value, line } of pipelineStatements) {
    const parent = nodes.get(value.parent);
    if (!parent) {
      warnings.push(`Pipeline ignored (unknown component): ${line}`);
      continue;
    }
    // A second pipeline for the same parent replaces the first as Mermaid does: the first one's
    // components stay on the map, outside any box.
    if (pipelines.has(parent.id)) warnings.push(`Second pipeline for the same component; the last one is used, as in Mermaid: ${line}`);
    const p: WardleyPipeline = { parent: parent.id, components: [] };
    pipelines.set(parent.id, p);
    for (const c of value.components) {
      const id = `${parent.id}_${c.value.name}`;
      if (declare({ ...c.value, id, y: parent.y }, c.line) && !p.components.includes(id)) p.components.push(id);
    }
  }

  // A name resolves to the node of that id, else to the first node of that name (a pipeline component).
  const resolve = (name: string): WardleyNode | undefined => nodes.get(name) ?? [...nodes.values()].find((n) => n.name === name);
  const parentOf = new Map([...pipelines.values()].flatMap((p) => p.components.map((c): [string, string] => [c, p.parent])));
  for (const { value, line } of linkStatements) {
    const source = resolve(value.from);
    const target = resolve(value.to);
    if (!source || !target) {
      warnings.push(`Link ignored (unknown component): ${line}`);
      continue;
    }
    // A pipeline component's link to its own parent: the box already says it, Mermaid draws no line.
    if (parentOf.get(source.id) === target.id) continue;
    if (!full('links', ast.links.length, MAX_LINKS)) ast.links.push({ source: source.id, target: target.id, ...value.link });
  }

  const evolves = new Map<string, number>();
  for (const { value, line } of evolveStatements) {
    // By id only, as Mermaid: a pipeline component (`Parent_Child`) is not reached by its name.
    if (!nodes.has(value.name)) {
      warnings.push(`Evolve ignored (unknown component): ${line}`);
      continue;
    }
    if (evolves.has(value.name)) warnings.push(`Second evolve for the same component; the last one is used, as in Mermaid: ${line}`);
    else if (full('evolve arrows', evolves.size, MAX_OTHER)) continue;
    evolves.set(value.name, value.target);
  }

  ast.nodes = [...nodes.values()];
  ast.pipelines = [...pipelines.values()];
  ast.evolves = [...evolves].map(([name, target]) => ({ name, target }));
  return { ast, warnings };
}
