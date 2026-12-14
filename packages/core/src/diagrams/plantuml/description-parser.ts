/**
 * Parser for PlantUML's "description" diagrams (use case, component and deployment diagrams, which share
 * one grammar), into the flowchart AST (`../../types.ts`), so layout, drawing and the `.odt`/`.pptx`
 * outputs are the flowchart's own. Line-oriented and forgiving like the other parsers: an unrecognized line
 * is a warning, never a throw.
 *
 * - elements: `actor`, `usecase`, `component`, `node`, `database`, `queue`, `cloud`, `interface`... with
 *   `"Label" as Code`, `<<stereotype>>` and a long description between `[` and `]`, and the shorthands
 *   `[Component]`, `(Use case)`, `:Actor:`, `() Interface`;
 * - an element followed by `{ ... }` is a frame (a subgraph); an empty one is a plain box;
 * - `A --> B : text`, `A ..|> B`, `A <|-- B`, `A o-- B`, `A -(0- B`... are arrows; direction hints (`-up->`)
 *   and colours are ignored, `[hidden]` is kept;
 * - `note left of X : text`, `note "text" as N`, `note ... end note` are notes joined by a dotted line.
 * Ignored with a warning: colours, `title` / `skinparam` / `<style>` / `!pragma`..., notes on arrows;
 * `!include` is never followed (it would read a file or a URL). Creole is reduced as in activity diagrams;
 * `[[url label]]` keeps only the label.
 */

import type { EdgeType, FlowEdge, FlowNode, Flowchart, LabelToken, NodeShape, Subgraph } from '../../types.js';
import { creoleRuns } from './activity-parser.js';

export interface PlantUmlDescriptionParseResult {
  ast: Flowchart;
  warnings: string[];
}

const MAX_NODES = 400;
const MAX_EDGES = 800;
const MAX_DEPTH = 30;
const MAX_TEXT_LINES = 60;
const MAX_LINE = 2000;

/** Element keywords, and the shape each is drawn as. */
const KEYWORD_SHAPES: ReadonlyMap<string, NodeShape> = new Map([
  ['action', 'roundRect'],
  ['actor', 'actor'],
  ['person', 'actor'],
  ['agent', 'rect'],
  ['artifact', 'document'],
  ['boundary', 'ellipse'],
  ['card', 'rect'],
  ['circle', 'ellipse'],
  ['cloud', 'cloud'],
  ['collections', 'rect'],
  ['component', 'rect'],
  ['control', 'ellipse'],
  ['database', 'cylinder'],
  ['entity', 'ellipse'],
  ['file', 'document'],
  ['folder', 'rect'],
  ['frame', 'rect'],
  ['hexagon', 'hexagon'],
  ['interface', 'interface'],
  ['label', 'rect'],
  ['node', 'rect'],
  ['package', 'rect'],
  ['port', 'rect'],
  ['portin', 'rect'],
  ['portout', 'rect'],
  ['process', 'rect'],
  ['queue', 'horizontalCylinder'],
  ['rectangle', 'rect'],
  ['stack', 'rect'],
  ['storage', 'stadium'],
  ['usecase', 'ellipse'],
]);

/** One end of a link, or one name of a declaration. */
interface Ref {
  text: string;
  /** `bare` is a plain name; the others say which shorthand it was written with. */
  form: 'bare' | 'quoted' | 'component' | 'usecase' | 'actor' | 'interface';
}

const FORM_SHAPES: Readonly<Record<Ref['form'], NodeShape>> = {
  bare: 'rect',
  quoted: 'rect',
  component: 'rect',
  usecase: 'ellipse',
  actor: 'actor',
  interface: 'interface',
};

const NAME = String.raw`[\p{L}\p{N}_$@]+(?:\.[\p{L}\p{N}_$]+)*`;
const REF_PATTERNS: ReadonlyArray<{ form: Ref['form']; pattern: RegExp }> = [
  { form: 'interface', pattern: new RegExp(String.raw`^\(\)\s*(?:"([^"]*)"|(${NAME}))`, 'u') },
  { form: 'component', pattern: /^\[([^\]]*)\]/ },
  { form: 'usecase', pattern: /^\(([^)]*)\)\/?/ },
  { form: 'actor', pattern: /^:([^:]+):\/?/ },
  { form: 'quoted', pattern: /^"([^"]*)"/ },
  { form: 'bare', pattern: new RegExp(`^(${NAME})`, 'u') },
];

/** The element named at the start of `text`, and what follows it. */
function readRef(text: string): { ref: Ref; rest: string } | undefined {
  for (const { form, pattern } of REF_PATTERNS) {
    const m = pattern.exec(text);
    if (!m) continue;
    const name = (m[1] ?? m[2] ?? '').trim();
    if (name === '') return undefined;
    return { ref: { text: name, form }, rest: text.slice(m[0].length).trim() };
  }
  return undefined;
}

/** An arrow: heads on both sides of a line of `-` `.` `=` `~`, which may carry a style, a direction, a lollipop. */
const ARROW = new RegExp(
  String.raw`^(<\|\||<\||<<|<|\*|o|\+|#|x|\}|\{|\^|0\)|0|\)|@|\\+|/+)?` +
    String.raw`([-.=~]+(?:\[[^\]]*\])?(?:(?:left|right|up|down|le|ri|do|l|r|u|d)(?=[-.=~[(0)]))?(?:\[[^\]]*\])?(?:(?:\(0\)|\(0|0\)|0|\()(?=[-.=~]))?[-.=~]*)` +
    String.raw`(:\|>|\|\|>|\\+|//+|\|>|>>|>|\*|o(?![\p{L}\p{N}_])|\+|#|x(?![\p{L}\p{N}_])|\}|\{|\^|\(0|0|\(|@)?`,
  'u',
);

interface Link {
  type: EdgeType;
  /** The arrow points at the left-hand element: the edge goes the other way round. */
  swap: boolean;
  /** A decoration the drawing has no equivalent for was simplified. */
  reduced: boolean;
}

/** The edge type of an arrow, from its two heads and its line. */
function linkOf(left: string, body: string, right: string): Link {
  const style = /\[([^\]]*)\]/.exec(body)?.[1] ?? '';
  const line = body.replace(/\[[^\]]*\]/g, '');
  const dotted = /[.~]/.test(line) || /dashed|dotted/i.test(style);
  const thick = line.includes('=') || /bold/i.test(style);
  const plain: EdgeType = dotted ? 'dottedLine' : thick ? 'thickLine' : 'line';
  const arrow: EdgeType = dotted ? 'dotted' : thick ? 'thick' : 'arrow';
  const lollipop = /[0()]/.test(line);
  if (/hidden/i.test(style)) return { type: 'invisible', swap: left.startsWith('<') && right === '', reduced: false };

  const triangleLeft = left === '<|' || left === '<||' || left === '^';
  if (triangleLeft || right.endsWith('|>') || right === '^') {
    return { type: dotted ? 'realization' : 'generalization', swap: triangleLeft, reduced: false };
  }
  // Half arrows (`\\`, `//`) are whole ones.
  const half = /^[\\/]+$/;
  const headLeft = left === '<' || left === '<<' || half.test(left);
  const headRight = right === '>' || right === '>>' || half.test(right);
  if (headLeft && headRight) {
    return { type: dotted ? 'dottedBidirectional' : thick ? 'thickBidirectional' : 'bidirectional', swap: false, reduced: false };
  }
  if (headRight) return { type: arrow, swap: false, reduced: left !== '' || lollipop };
  if (headLeft) return { type: arrow, swap: true, reduced: right !== '' || lollipop };
  // Diamonds (`*`, `o`) are drawn as a round end, the nearest the connector has.
  const round = (head: string): boolean => head === 'o' || head === '*';
  if (round(left) && round(right)) return { type: 'circleBoth', swap: false, reduced: left !== 'o' || right !== 'o' };
  if (round(right) && left === '') return { type: 'circle', swap: false, reduced: right !== 'o' };
  if (round(left) && right === '') return { type: 'circle', swap: true, reduced: left !== 'o' };
  if (left === 'x' && right === 'x') return { type: 'crossBoth', swap: false, reduced: false };
  if (right === 'x' && left === '') return { type: 'cross', swap: false, reduced: false };
  if (left === 'x' && right === '') return { type: 'cross', swap: true, reduced: false };
  return { type: plain, swap: false, reduced: left !== '' || right !== '' || lollipop };
}

/** `<<stereotype>>`s, `$tag`s and `#colour`s after a declaration or an element, taken off `text`. */
function readDecorations(text: string): { rest: string; stereotypes: string[]; colored: boolean } {
  const stereotypes: string[] = [];
  let colored = false;
  const rest = text
    .replace(/<<([^<>]*)>>/g, (_, s: string) => {
      const word = s.trim();
      // `<< (C,#ADD1B2) >>` and `<<$sprite>>` are icons, not words to show.
      if (word !== '' && !/^[($]/.test(word)) stereotypes.push(word);
      return ' ';
    })
    .replace(/(^|\s)#[\w#;:.\\/|-]+/g, () => {
      colored = true;
      return ' ';
    })
    .replace(/(^|\s)\$[\p{L}\p{N}_]+/gu, ' ')
    .trim();
  return { rest, stereotypes, colored };
}

/** A node not yet placed: it becomes a box only if it is not turned into a frame by `{`. */
interface Element {
  label: string;
  shape: NodeShape;
  parent: string | undefined;
  /** Declared by a keyword or a note, not merely named by an arrow. */
  declared: boolean;
}

/** Parse PlantUML use case, component or deployment text into the flowchart AST. Never throws on malformed input. */
export function parsePlantUmlDescription(source: string): PlantUmlDescriptionParseResult {
  const warnings: string[] = [];
  const warned = new Set<string>();
  const warnOnce = (key: string, message: string): void => {
    if (warned.has(key)) return;
    warned.add(key);
    warnings.push(message);
  };

  const elements = new Map<string, Element>();
  const frames = new Map<string, Subgraph & { parent: string | undefined }>();
  /** Every name an element can be called by (its code and its label) to its id. */
  const aliases = new Map<string, string>();
  const links: Array<{ from: string; to: string; type: EdgeType; label: string }> = [];
  /** The open `{`: a frame's id, or undefined for a `together` block, which draws nothing. */
  const open: Array<string | undefined> = [];
  const container = (): string | undefined => {
    for (let i = open.length - 1; i >= 0; i--) if (open[i] !== undefined) return open[i];
    return undefined;
  };
  let direction: Flowchart['direction'] = 'TD';
  let counter = 0;
  let noteCount = 0;

  /** The element called `ref`, created when new. */
  const element = (ref: Ref, more: { label?: string; shape?: NodeShape; alias?: string; declared?: boolean } = {}): string | undefined => {
    const name = more.alias ?? ref.text;
    let id = aliases.get(name) ?? aliases.get(ref.text);
    if (id === undefined) {
      if (elements.size + frames.size >= MAX_NODES) {
        warnOnce('nodes', `Diagram limited to ${MAX_NODES} elements; the rest were ignored.`);
        return undefined;
      }
      id = `__d${counter++}`;
      elements.set(id, { label: more.label ?? ref.text, shape: more.shape ?? FORM_SHAPES[ref.form], parent: container(), declared: more.declared ?? false });
    } else if (more.declared) {
      // Declared after an arrow named it: the declaration says what it is and where it lives.
      const known = elements.get(id);
      if (known && !known.declared) {
        Object.assign(known, { label: more.label ?? known.label, shape: more.shape ?? known.shape, parent: container(), declared: true });
      }
    }
    aliases.set(name, id);
    aliases.set(ref.text, id);
    return id;
  };

  const addLink = (from: string, to: string, type: EdgeType, label: string): void => {
    if (links.length >= MAX_EDGES) return warnOnce('edges', `Diagram limited to ${MAX_EDGES} arrows; the rest were ignored.`);
    links.push({ from, to, type, label });
  };

  const addNote = (text: string, target: string | undefined, alias?: string): void => {
    const ref: Ref = { text: alias ?? `__note${noteCount++}`, form: 'bare' };
    const id = element(ref, { label: text, shape: 'card', declared: true });
    if (id !== undefined && target !== undefined) addLink(id, target, 'dottedLine', '');
  };

  /** Turn element `id` into a frame holding what follows, up to `}`. */
  const openFrame = (id: string): void => {
    if (open.length >= MAX_DEPTH) {
      warnOnce('depth', `Frames nested deeper than ${MAX_DEPTH} levels were ignored.`);
      open.push(undefined);
      return;
    }
    const known = elements.get(id);
    if (known) {
      elements.delete(id);
      frames.set(id, { id, title: known.label, nodeIds: [], subgraphIds: [], parent: known.parent });
    }
    open.push(frames.has(id) ? id : undefined);
  };

  /** Text being read over several lines: a long description, a note, or a block to skip. */
  let block: { end: RegExp; lines: string[]; done: (text: string) => void } | undefined;
  let inBlockComment = false;
  const skip = (end: RegExp): void => {
    block = { end, lines: [], done: () => {} };
  };

  /** A declaration: `ref [as ref] [<<s>>] [#colour] [{ | [`. */
  const declare = (keyword: string, text: string, line: string): void => {
    let shape = KEYWORD_SHAPES.get(keyword) as NodeShape;
    const opensFrame = text.endsWith('{');
    let body = opensFrame ? text.slice(0, -1).trim() : text;
    // `node n [` or `cloud c [first line`: the description runs to a line ending with `]`.
    const long = opensFrame ? null : /^(.*?\s)\[([^\]]*)$/.exec(body);
    if (long) body = (long[1] as string).trim();
    const decorated = readDecorations(body);
    const first = readRef(decorated.rest);
    if (!first) {
      // `together`-like anonymous frames (`node {`).
      if (opensFrame && decorated.rest === '') {
        const id = element({ text: `__frame${counter}`, form: 'bare' }, { label: '', declared: true });
        if (id !== undefined) openFrame(id);
        return;
      }
      warnings.push(`Unsupported line ignored: ${line}`);
      return;
    }
    let second: Ref | undefined;
    let rest = first.rest;
    const as = /^as\s+/i.exec(rest);
    if (as) {
      const read = readRef(rest.slice(as[0].length));
      if (read) {
        second = read.ref;
        rest = read.rest;
      }
    }
    if (rest !== '') {
      warnings.push(`Unsupported line ignored: ${line}`);
      return;
    }
    if (decorated.colored) warnOnce('color', 'Colours of elements and arrows are ignored.');
    // Of `X as Y`, the quoted or bracketed one is the label; of two plain names, the first.
    const label = second && second.form !== 'bare' && first.ref.form === 'bare' ? second : first.ref;
    const code = second ? (label === second ? first.ref : second) : first.ref;
    if (keyword === 'usecase' || keyword === 'actor') shape = KEYWORD_SHAPES.get(keyword) as NodeShape;
    const withStereotypes = (value: string): string => [value, ...decorated.stereotypes.map((s) => `«${s}»`)].join('\n');
    const id = element(label, { alias: code.text, label: withStereotypes(label.text), shape, declared: true });
    if (id === undefined) return;
    if (opensFrame) return openFrame(id);
    if (long) {
      block = {
        end: /\]$/,
        lines: long[2] ? [long[2]] : [],
        done: (value) => {
          const known = elements.get(id);
          if (known && value.trim() !== '') known.label = withStereotypes(value);
        },
      };
    }
  };

  /** `ref ["n"] arrow ["m"] ref [: label]`; false when `line` is not a link. */
  const link = (line: string): boolean => {
    const left = readRef(line);
    if (!left) return false;
    let rest = left.rest;
    const multiplicity = (): string => {
      const m = /^"([^"]*)"\s*/.exec(rest);
      if (!m) return '';
      rest = rest.slice(m[0].length);
      return m[1] as string;
    };
    const before = multiplicity();
    const arrow = ARROW.exec(rest);
    if (!arrow) return false;
    rest = rest.slice(arrow[0].length).trim();
    const after = /^"[^"]*"\s*[^\s:]/.test(rest) ? multiplicity() : '';
    const right = readRef(rest);
    if (!right) return false;
    const decorated = readDecorations(right.rest.replace(/(?<!:):(?!:).*$/, ''));
    const colon = /(?<!:):(?!:)(.*)$/.exec(right.rest)?.[1];
    if (decorated.rest !== '') return false;
    const style = linkOf(arrow[1] ?? '', arrow[2] as string, arrow[3] ?? '');
    if (style.reduced) warnOnce('arrowhead', 'Arrow ends with no equivalent (diamonds, lollipops...) are simplified.');
    if (/\[[^\]]*#/.test(arrow[2] as string)) warnOnce('color', 'Colours of elements and arrows are ignored.');
    const a = element(left.ref);
    const z = element(right.ref);
    if (a === undefined || z === undefined) return true;
    // Multiplicities join the label: the connector has no place of its own for them.
    const label = [before, (colon ?? '').trim(), after].filter((part) => part !== '').join(' ');
    if (style.swap) addLink(z, a, style.type, label);
    else addLink(a, z, style.type, label);
    return true;
  };

  const readNote = (line: string): void => {
    let m: RegExpExecArray | null;
    if ((m = /^note\s+"([^"]*)"\s+as\s+(\S+)/i.exec(line))) return addNote(m[1] as string, undefined, m[2]);
    if ((m = /^note\s+as\s+(\S+)/i.exec(line))) {
      const alias = m[1] as string;
      block = { end: /^end\s*note$/i, lines: [], done: (text) => addNote(text, undefined, alias) };
      return;
    }
    const onLink = /\bon\s+link\b/i.test(line);
    m = /^note\s+(?:left|right|top|bottom)(?:\s+of)?\s*(.*)$/i.exec(line);
    let tail = m?.[1] ?? '';
    let target: string | undefined;
    const named = onLink ? undefined : readRef(tail);
    if (named) {
      target = aliases.get(named.ref.text);
      tail = named.rest;
    }
    const colon = tail.indexOf(':');
    const inline = colon === -1 ? undefined : tail.slice(colon + 1).trim();
    const done = (text: string): void => {
      if (onLink || !m) return warnOnce('note', 'Notes on arrows are not drawn.');
      addNote(text, target);
    };
    if (inline !== undefined) done(inline);
    else block = { end: /^end\s*note$/i, lines: [], done };
  };

  for (const rawLine of joinQuoted(source.split(/\r?\n/))) {
    const line = rawLine.trim().slice(0, MAX_LINE);
    if (block) {
      if (block.end.test(line)) {
        const { done, lines } = block;
        // A closing `]` may end the last line of text.
        const last = line.endsWith(']') ? line.slice(0, -1) : '';
        block = undefined;
        done([...lines, ...(last === '' ? [] : [last])].join('\n'));
      } else if (block.lines.length < MAX_TEXT_LINES) {
        block.lines.push(line);
      }
      continue;
    }
    if (inBlockComment) {
      if (line.includes("'/")) inBlockComment = false;
      continue;
    }
    if (line === '' || line.startsWith("'") || /^@(?:start|end)uml\b/i.test(line)) continue;
    if (line.startsWith("/'")) {
      if (!line.includes("'/", 2)) inBlockComment = true;
      continue;
    }

    let m: RegExpExecArray | null;
    if (line === '}') {
      if (open.length === 0) warnings.push('`}` without an open frame ignored.');
      else open.pop();
    } else if (/^left\s+to\s+right\s+direction$/i.test(line)) {
      direction = 'LR';
    } else if (/^top\s+to\s+bottom\s+direction$/i.test(line)) {
      direction = 'TD';
    } else if (/^together\s*\{$/i.test(line)) {
      open.push(undefined);
    } else if (/^note\b/i.test(line)) {
      readNote(line);
    } else if (/^!include/i.test(line)) {
      warnOnce('include', '`!include` is not followed (it would read a file or a URL); its content is missing.');
    } else if (line.startsWith('!')) {
      warnOnce('preprocessor', 'PlantUML preprocessor lines (`!pragma`, `!theme`, variables...) are ignored.');
    } else if (/^skinparam\b/i.test(line)) {
      warnOnce('skinparam', '`skinparam` styling is ignored; the diagram uses the default look.');
      if (line.endsWith('{')) skip(/^\}$/);
    } else if (/^sprite\b/i.test(line)) {
      warnOnce('display', 'Display commands (`title`, `hide`, `scale`, ...) are ignored.');
      if (line.endsWith('{')) skip(/^\}$/);
    } else if (/^label\s+"\s*"$/i.test(line)) {
      // A blank label, used to space a diagram out.
    } else if (/^<style>/i.test(line)) {
      warnOnce('style', '`<style>` blocks are ignored; the diagram uses the default look.');
      if (!/<\/style>\s*$/i.test(line)) skip(/^<\/style>$/i);
    } else if ((m = /^json\s+(.+?)\s*\{$/i.exec(line))) {
      warnOnce('json', 'The content of `json` elements is not drawn; only their name.');
      const read = readRef(m[1] as string);
      if (read) element(read.ref, { shape: 'document', declared: true });
      skip(/^\}$/);
    } else if ((m = /^([a-z]+)\/?(?:\s+(.*)|\s*(\{))$/i.exec(line)) && KEYWORD_SHAPES.has((m[1] as string).toLowerCase()) && !ARROW.test(m[2] ?? '')) {
      declare((m[1] as string).toLowerCase(), (m[2] ?? m[3] ?? '').trim(), line);
    } else if (link(line)) {
      // Drawn as an arrow.
    } else if (/^(?:title|caption|header|footer|legend|scale|hide|show|remove|restore|allowmixing|allow_mixing|newpage|set|mainframe|url)\b/i.test(line)) {
      warnOnce('display', 'Display commands (`title`, `hide`, `scale`, ...) are ignored.');
      if (/^(?:legend|header|footer|title)$/i.test(line)) skip(new RegExp(`^end\\s*${line}$`, 'i'));
    } else {
      // A shorthand on its own line: `[Component]`, `(Use case)`, `:Actor:`, `() Interface`, `"Label" as X`,
      // or a name given a stereotype (`User << Human >>`).
      const decorated = readDecorations(line.replace(/\{$/, ''));
      const read = readRef(decorated.rest);
      const as = read ? /^as\s+(.+)$/i.exec(read.rest) : null;
      const code = as ? readRef(as[1] as string) : undefined;
      const shorthand = read && read.ref.form !== 'bare' && read.ref.form !== 'quoted' && (read.rest === '' || code?.rest === '');
      const aliased = read?.ref.form === 'quoted' && code?.rest === '';
      const stereotyped = read?.ref.form === 'bare' && read.rest === '' && decorated.stereotypes.length > 0;
      if (read && (shorthand || aliased || stereotyped)) {
        if (decorated.colored) warnOnce('color', 'Colours of elements and arrows are ignored.');
        const label = [read.ref.text, ...decorated.stereotypes.map((s) => `«${s}»`)].join('\n');
        // `"Label" as (Use)` takes its shape from the code.
        const shape = aliased ? { shape: FORM_SHAPES[code.ref.form] } : {};
        const id = element(read.ref, { ...(code ? { alias: code.ref.text } : {}), ...shape, label, declared: true });
        const known = id === undefined ? undefined : elements.get(id);
        if (stereotyped && known && !known.label.includes('«')) known.label = [known.label, ...decorated.stereotypes.map((s) => `«${s}»`)].join('\n');
        if (id !== undefined && line.endsWith('{')) openFrame(id);
      } else {
        warnings.push(`Unsupported line ignored: ${line}`);
      }
    }
  }
  if (block) warnings.push('A multi-line block (`note`, `[...]`, `<style>`) was never closed; its text was dropped.');
  if (open.length > 0) warnings.push('One or more frames were never closed with `}`.');

  return { ast: toAst(direction, elements, frames, links, warnOnce), warnings };
}

/** A line that opens a quoted text (`usecase U as "first line`) joined with the lines up to its closing quote. */
function joinQuoted(lines: string[]): string[] {
  const odd = (text: string): boolean => (text.match(/"/g)?.length ?? 0) % 2 === 1;
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i] as string;
    // Comments and note texts may hold a lone quote.
    const opens = odd(line) && KEYWORD_SHAPES.has((/^\s*([a-z]+)\/?\s/i.exec(line)?.[1] ?? '').toLowerCase());
    if (opens) {
      for (let n = 0; odd(line) && i + 1 < lines.length && n < MAX_TEXT_LINES; n++) line += `\\n${(lines[++i] as string).trim()}`;
    }
    out.push(line);
  }
  return out;
}

/** The collected elements, frames and links as a flowchart. A frame left empty is a plain box. */
function toAst(
  direction: Flowchart['direction'],
  elements: Map<string, Element>,
  frames: Map<string, Subgraph & { parent: string | undefined }>,
  links: ReadonlyArray<{ from: string; to: string; type: EdgeType; label: string }>,
  warnOnce: (key: string, message: string) => void,
): Flowchart {
  const parentOf = (id: string): string | undefined => elements.get(id)?.parent ?? frames.get(id)?.parent;
  const used = new Set<string>();
  for (const id of elements.keys()) for (let p = parentOf(id); p !== undefined && !used.has(p); p = parentOf(p)) used.add(p);
  for (const [id, frame] of frames) {
    if (used.has(id)) continue;
    frames.delete(id);
    elements.set(id, { label: frame.title, shape: 'rect', parent: frame.parent, declared: true });
  }

  const nodes: FlowNode[] = [];
  for (const [id, e] of elements) {
    const { text, runs } = creoleRuns(e.label);
    const labelRuns: LabelToken[] = runs;
    nodes.push({ id, label: text, labelRuns, shape: e.shape });
    if (e.parent !== undefined) frames.get(e.parent)?.nodeIds.push(id);
  }
  const subgraphs: Subgraph[] = [];
  for (const [id, frame] of frames) {
    subgraphs.push({ id, title: creoleRuns(frame.title).text, nodeIds: frame.nodeIds, subgraphIds: frame.subgraphIds });
    if (frame.parent !== undefined) frames.get(frame.parent)?.subgraphIds.push(id);
  }

  const contains = (outer: string, inner: string): boolean => {
    for (let p = parentOf(inner); p !== undefined; p = parentOf(p)) if (p === outer) return true;
    return false;
  };
  const edges: FlowEdge[] = [];
  for (const { from, to, type, label } of links) {
    if (contains(from, to) || contains(to, from)) {
      warnOnce('inside', 'An arrow between a frame and its own content was ignored.');
      continue;
    }
    const { text, runs } = creoleRuns(label);
    edges.push(text === '' ? { from, to, type, label: null, labelRuns: null } : { from, to, type, label: text, labelRuns: runs });
  }
  return { direction, nodes, edges, subgraphs };
}
