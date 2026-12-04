/**
 * Parser for Mermaid `agentflow-beta` (a flow of AI agents: steps, tools, decisions, grouped by agent),
 * into the flowchart AST (`../../types.ts`) through flowchart text (see `../flowchart-source.ts`), so
 * layout, drawing, SmartArt and the `.odt`/`.pptx` outputs are the flowchart's own.
 *
 * - `flow id["Title"]` ... `end` is a subgraph (they nest); a node named inside a flow belongs to the first
 *   flow to close that names it, as in Mermaid; `global` ... `end` holds shared nodes, kept at the top level; `connector id["Label"]` is a node, a rounded rectangle as in Mermaid;
 * - `id["Label"]@{ shape: task|tool|decision|input|refdoc|action }` is a node, with Mermaid's shape for it
 *   ({@link SHAPES}); a node without a shape is a rounded rectangle;
 * - `a --> b --> c`, `a -- yes --> b`, `a -.- b`, `a --x b` are arrows; an arrow to or from a `flow` ends on
 *   its frame, as in Mermaid;
 * - `flowId@{ view: "collapsed" }` folds the flow into one box, arrows to its nodes ending on that box;
 *   `id@{ shape: ... }` sets a node's shape; the other properties (instruction, protocol, endpoint...) are
 *   not drawn.
 * Lenient like the other parsers: a line it does not understand is a warning, never a throw.
 */

import type { Flowchart, NodeShape } from '../../types.js';
import { buildFlowchart, FLOW_LIMITS, FlowSourceBuilder, isLabelOpener, isOperator, joinQuotedLines, mapOperator, tokenize, unquote } from '../flowchart-source.js';
import { withEntities } from '../../parser/entities.js';

export interface AgentflowParseResult {
  ast: Flowchart;
  warnings: string[];
}

/**
 * Agentflow `shape:` names to flowchart shapes, as Mermaid 12.3 resolves them (`shapes.ts` of its agentflow diagram):
 * the kind names, their canonical shape names and aliases. Mermaid draws a `refdoc` as a lined document, drawn
 * here as a plain document (no Word preset has the line). Any other name, and no shape at all, is Mermaid's default,
 * a rounded rectangle.
 */
const SHAPES: ReadonlyMap<string, NodeShape> = new Map([
  ['task', 'roundRect'],
  ['roundedrect', 'roundRect'],
  ['tool', 'subroutine'],
  ['subroutine', 'subroutine'],
  ['subprocess', 'subroutine'],
  ['subproc', 'subroutine'],
  ['framed-rectangle', 'subroutine'],
  ['decision', 'diamond'],
  ['diamond', 'diamond'],
  ['input', 'parallelogram'],
  ['lean-right', 'parallelogram'],
  ['lean_right', 'parallelogram'],
  ['refdoc', 'document'],
  ['lin-doc', 'document'],
  ['lined-document', 'document'],
  ['action', 'hexagon'],
  ['hexagon', 'hexagon'],
  ['hex', 'hexagon'],
]);
/** Names Mermaid reads as its default rounded rectangle without a word. */
const DEFAULT_NAMES = new Set(['rect', 'squarerect', 'round', 'connector']);
const DEFAULT_SHAPE: NodeShape = 'roundRect';

const ID = String.raw`[\p{L}_][\p{L}\p{N}_]*`;
const NODE = new RegExp(String.raw`^(${ID})\s*(?:\[\s*("(?:[^"]*)"|[^\]]*)\s*\])?\s*(?:@\{(.*)\})?\s*(?::::?(${ID}))?$`, 'u');
const FLOW = new RegExp(String.raw`^flow\s+(${ID})\s*(?:\[\s*("(?:[^"]*)"|[^\]]*)\s*\])?$`, 'u');
const CONNECTOR = new RegExp(String.raw`^connector\s+(${ID})\s*(?:\[\s*("(?:[^"]*)"|[^\]]*)\s*\])?$`, 'u');
const PROPS_ONLY = new RegExp(String.raw`^(${ID})\s*@\{(.*)\}$`, 'u');

/** The value of `key:` in the body of an `@{ ... }` property bag, unquoted. */
function prop(bag: string, key: string): string | undefined {
  const m = new RegExp(String.raw`(?:^|,)\s*${key}\s*:\s*("(?:[^"]*)"|[^,]*)`).exec(bag);
  return m ? unquote((m[1] as string).trim()) : undefined;
}

/** Parse `agentflow-beta` text into the flowchart AST. Never throws on malformed input. */
export const parseAgentflow = withEntities(parseAgentflowSource, { html: true });

function parseAgentflowSource(source: string): AgentflowParseResult {
  const b = new FlowSourceBuilder();
  const bodyLines = joinQuotedLines(source.split(/\r?\n/));
  let sawHeader = false;
  /** Open blocks, innermost last: a drawn `flow`, a `global` block, or a `flow` nested too deep to be drawn. */
  const blocks: Array<'flow' | 'global' | 'skipped'> = [];

  /** Mermaid's shape for a `shape:` name; a warning when it has none. */
  const shapeOf = (kind: string): NodeShape => {
    const name = kind.toLowerCase();
    const shape = SHAPES.get(name);
    if (shape !== undefined) return shape;
    if (!DEFAULT_NAMES.has(name)) b.warnOnce(`shape:${name}`, `Node shape \`${kind}\` is not an agent flow shape; drawn as a rounded rectangle, as Mermaid does.`);
    return DEFAULT_SHAPE;
  };

  /** A node declared by name, label and `@{ ... }` property bag. */
  const declare = (name: string, label: string | undefined, bag: string | undefined): void => {
    const kind = bag === undefined ? undefined : prop(bag, 'shape');
    b.node(name, label === undefined ? name : unquote(label), kind === undefined ? DEFAULT_SHAPE : shapeOf(kind));
    if (blocks[blocks.length - 1] === 'global') b.pin(name);
    b.mention(name);
  };

  /** `id@{ ... }` on a line of its own: a flow folded, a node's shape, the rest not drawn. */
  const properties = (name: string, bag: string): void => {
    const keys = [...bag.matchAll(/(?:^|,)\s*([\w-]+)\s*:/g)].map((k) => (k[1] as string).toLowerCase());
    if (b.isContainer(name)) {
      if (prop(bag, 'view')?.toLowerCase() === 'collapsed') b.collapse(name);
    } else {
      const kind = prop(bag, 'shape');
      const existing = b.nodes.get(name);
      if (kind !== undefined) b.node(name, existing?.label ?? name, shapeOf(kind));
      else if (!existing) b.node(name, name, DEFAULT_SHAPE);
      b.mention(name);
    }
    if (keys.some((k) => k !== 'view' && k !== 'shape')) {
      b.warnOnce('props', 'Properties set with `id@{ ... }` (instruction, protocol, endpoint...) are not drawn.');
    }
  };

  for (const raw of bodyLines) {
    const line = raw.trim().slice(0, FLOW_LIMITS.line);
    if (line === '' || line.startsWith('%%')) continue;
    if (!sawHeader) {
      sawHeader = true;
      const header = /^agentflow(?:-beta)?\s*(TB|TD|BT|LR|RL)?\b/i.exec(line);
      if (header) {
        b.direction = (header[1] ?? 'TB').toUpperCase();
        continue;
      }
    }
    let m: RegExpExecArray | null;
    if (/^end$/i.test(line)) {
      const block = blocks.pop();
      if (block === undefined) b.warnings.push('`end` without an open `flow` ignored.');
      else if (block === 'flow') b.close();
    } else if (/^global$/i.test(line)) {
      // Shared nodes: no frame, they sit at the top level.
      blocks.push('global');
    } else if ((m = FLOW.exec(line))) {
      const name = m[1] as string;
      const title = m[2] === undefined ? name : unquote(m[2]);
      blocks.push(b.open(name, title === '' ? name : title) ? 'flow' : 'skipped');
    } else if ((m = CONNECTOR.exec(line))) {
      const name = m[1] as string;
      b.node(name, m[2] === undefined ? name : unquote(m[2]), DEFAULT_SHAPE);
    } else if (/^direction\s/i.test(line)) {
      const d = /^direction\s+(TB|TD|BT|LR|RL)\b/i.exec(line);
      if (d) b.direction = (d[1] as string).toUpperCase();
    } else if (/^(?:classDef|class|style|linkStyle|click)\b/i.test(line)) {
      b.warnOnce('style', 'Styling and links (`classDef`, `style`, `click`...) are not applied to agent flows.');
    } else if ((m = PROPS_ONLY.exec(line))) {
      properties(m[1] as string, m[2] as string);
    } else if (readEdges(line, b, declare)) {
      // Drawn as arrows.
    } else if ((m = NODE.exec(line))) {
      declare(m[1] as string, m[2], m[3]);
    } else {
      b.warnings.push(`Unsupported line ignored: ${line}`);
    }
  }
  if (blocks.length > 0) b.warnings.push('One or more `flow` blocks were never closed with `end`.');
  return buildFlowchart(b);
}

/** Read `a --> b -- text --> c ...`; false (nothing consumed) when `line` is not an arrow chain. */
function readEdges(line: string, b: FlowSourceBuilder, declare: (name: string, label: string | undefined, bag: string | undefined) => void): boolean {
  if (!/--|==|-\./.test(line)) return false;
  // Nodes declared inside the chain (`a["A"] --> b["B"]@{ shape: tool }`) are declared, then named.
  const inline = new RegExp(String.raw`(${ID})\s*\[\s*("[^"]*"|[^\]]*?)\s*\](?:@\{([^}]*)\})?`, 'gu');
  const tokens = tokenize(line.replace(inline, (_, name: string, label: string, bag?: string) => (declare(name, label, bag), name)));
  if (tokens.length < 3 || !tokens.some(isOperator)) return false;
  const names = new RegExp(`^${ID}$`, 'u');
  const steps: Array<{ from: string; to: string; op: string; swap: boolean; label?: string; hollow?: 'generalization' | 'realization' }> = [];
  let i = 0;
  let from = tokens[i++] as string;
  if (!names.test(from)) return false;
  while (i < tokens.length) {
    let opToken = tokens[i++] as string;
    let label: string | undefined;
    if (isLabelOpener(opToken) && tokens.slice(i + 1).some(isOperator)) {
      // `-- text -->`: the text runs to the closing operator.
      const words: string[] = [];
      while (i < tokens.length && !isOperator(tokens[i] as string)) words.push(tokens[i++] as string);
      label = unquote(words.join(' '));
      opToken = tokens[i++] as string;
    }
    const mapped = mapOperator(opToken);
    const to = tokens[i++];
    if (!mapped || to === undefined || !names.test(to)) return false;
    steps.push({ from, to, op: mapped.op, swap: mapped.swap, ...(mapped.hollow ? { hollow: mapped.hollow } : {}), ...(label !== undefined ? { label } : {}) });
    from = to;
  }
  for (const s of steps) {
    for (const name of [s.from, s.to]) {
      if (!b.has(name) && !b.isContainer(name)) b.node(name, name, DEFAULT_SHAPE);
      b.mention(name);
    }
    if (s.swap) b.edge(s.to, s.from, s.op, s.label, s.hollow);
    else b.edge(s.from, s.to, s.op, s.label, s.hollow);
  }
  return true;
}
