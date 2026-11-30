/**
 * Mermaid flowchart parser -> intermediate AST.
 *
 * V1 scope (spec §5.1): `graph`/`flowchart` with `TD`/`LR` direction only.
 * Supports node shapes from §6.1, edge types from §6.2, and `subgraph`
 * containers. `classDef` (including `default`), `class`/`:::` and `style` set a node's fill, stroke
 * and text colour, layered as Mermaid layers them (see resolveNodeStyles); `linkStyle` an edge's.
 *
 * This module is a pure function from untrusted text to a typed AST. It never
 * emits XML itself — escaping happens in the translator.
 */

import { splitLines, splitStatements } from './normalize-statements.js';
import { INTERACTIVE_DIRECTIVES_IGNORED, isInteractiveDirective } from './interactive.js';
import { parseLabel } from './label.js';
import { extractNodeStyle, parseCssStyleProps, parseHexColor, type NodeStylePatch } from './css-style.js';
import type {
  EdgeType,
  FlowEdge,
  FlowNode,
  Flowchart,
  LabelToken,
  NodeShape,
  Subgraph,
} from '../types.js';
import { withEntities } from './entities.js';

/** Shape of a node based on its bracket syntax (spec §6.1). */
const SHAPE_BY_SYNTAX: ReadonlyArray<{ open: string; close: string; shape: NodeShape }> = [
  // Longest/most specific patterns first, so e.g. `[[` matches subroutine
  // before `[` matches rect, and `(((` matches doubleCircle before `((`
  // matches ellipse.
  { open: '(((', close: ')))', shape: 'doubleCircle' },
  { open: '([', close: '])', shape: 'stadium' },
  { open: '[(', close: ')]', shape: 'cylinder' },
  { open: '((', close: '))', shape: 'ellipse' },
  { open: '[[', close: ']]', shape: 'subroutine' },
  { open: '[/', close: '\\]', shape: 'trapezoid' },
  { open: '[\\', close: '/]', shape: 'trapezoidAlt' },
  { open: '[/', close: '/]', shape: 'parallelogram' },
  { open: '[\\', close: '\\]', shape: 'parallelogramAlt' },
  { open: '{{', close: '}}', shape: 'hexagon' },
  { open: '[', close: ']', shape: 'rect' },
  { open: '(', close: ')', shape: 'roundRect' },
  { open: '{', close: '}', shape: 'diamond' },
  { open: '>', close: ']', shape: 'asymmetric' },
];

/**
 * Shape name (lowercased) -> {@link NodeShape} for the v11.3+ generic
 * `id@{ shape: name, label: "text" }` syntax (spec §6.1 addendum). Sourced
 * from Mermaid's own "Semantic Name" / "Shape Name Aliases" table
 * (https://mermaid.js.org/syntax/flowchart.html), keeping only the names
 * with a faithful single-preset DrawingML match — reused where an alias is
 * just another name for a shape the bracket syntax already supports (e.g.
 * `rounded` -> `roundRect`), and mapped to a new {@link NodeShape} where
 * Word's flowchart preset geometry family (`flowChart*`) or a basic shape
 * (`lightningBolt`, `leftBrace`/`rightBrace`/`bracePair`) has a direct
 * equivalent. Deliberately NOT covered — no single preset renders them
 * faithfully without compound shapes or custom vector paths (`bang`,
 * `browser`, `bucket`, `cloud`, `console`, `data-store`, `divided-process`,
 * `folder`, `fork`/`join`, `lined-document`, `lined-process`, `loop-limit`,
 * `multi-document`, `multi-process`, `person`, `tagged-document`,
 * `tagged-process`) — {@link normalizeShapeAlias} falls back to `rect` for
 * these rather than losing the node, per spec §10's never-lose-data-silently
 * rule (see the mid-chain-label and multi-line-label fixes in TODO.md for
 * the two prior bugs in that same class).
 */
const SHAPE_ALIAS_MAP: Readonly<Record<string, NodeShape>> = {
  actor: 'actor',
  proc: 'rect',
  process: 'rect',
  rect: 'rect',
  rectangle: 'rect',
  odd: 'rect',
  event: 'roundRect',
  rounded: 'roundRect',
  pill: 'stadium',
  stadium: 'stadium',
  terminal: 'stadium',
  'fr-rect': 'subroutine',
  'framed-rectangle': 'subroutine',
  subproc: 'subroutine',
  subprocess: 'subroutine',
  subroutine: 'subroutine',
  cyl: 'cylinder',
  cylinder: 'cylinder',
  database: 'cylinder',
  db: 'cylinder',
  decision: 'diamond',
  diamond: 'diamond',
  diam: 'diamond',
  question: 'diamond',
  hex: 'hexagon',
  hexagon: 'hexagon',
  prepare: 'hexagon',
  'in-out': 'parallelogram',
  'lean-r': 'parallelogram',
  'lean-right': 'parallelogram',
  'lean-l': 'parallelogramAlt',
  'lean-left': 'parallelogramAlt',
  'out-in': 'parallelogramAlt',
  priority: 'trapezoid',
  'trap-b': 'trapezoid',
  trapezoid: 'trapezoid',
  'trapezoid-bottom': 'trapezoid',
  'inv-trapezoid': 'trapezoidAlt',
  manual: 'trapezoidAlt',
  'trap-t': 'trapezoidAlt',
  'trapezoid-top': 'trapezoidAlt',
  circ: 'ellipse',
  circle: 'ellipse',
  'sm-circ': 'ellipse',
  'small-circle': 'ellipse',
  start: 'ellipse',
  'dbl-circ': 'doubleCircle',
  'double-circle': 'doubleCircle',
  'fr-circ': 'doubleCircle',
  'framed-circle': 'doubleCircle',
  stop: 'doubleCircle',
  doc: 'document',
  document: 'document',
  card: 'card',
  'notched-rectangle': 'card',
  delay: 'delay',
  'half-rounded-rectangle': 'delay',
  extract: 'triangle',
  tri: 'triangle',
  triangle: 'triangle',
  'flipped-triangle': 'triangleInverted',
  'manual-file': 'triangleInverted',
  'flip-tri': 'triangleInverted',
  'internal-storage': 'windowPane',
  'win-pane': 'windowPane',
  'window-pane': 'windowPane',
  collate: 'hourglass',
  hourglass: 'hourglass',
  'curved-trapezoid': 'curvedTrapezoid',
  'curv-trap': 'curvedTrapezoid',
  display: 'curvedTrapezoid',
  'com-link': 'bolt',
  'lightning-bolt': 'bolt',
  brace: 'braceLeft',
  'brace-l': 'braceLeft',
  comment: 'braceLeft',
  'brace-r': 'braceRight',
  braces: 'bracePair',
  'cross-circ': 'crossedCircle',
  'crossed-circle': 'crossedCircle',
  summary: 'crossedCircle',
  'f-circ': 'filledCircle',
  'filled-circle': 'filledCircle',
  junction: 'filledCircle',
  flag: 'paperTape',
  'paper-tape': 'paperTape',
  das: 'horizontalCylinder',
  'h-cyl': 'horizontalCylinder',
  'horizontal-cylinder': 'horizontalCylinder',
  disk: 'linedCylinder',
  'lin-cyl': 'linedCylinder',
  'lined-cylinder': 'linedCylinder',
  'manual-input': 'manualInput',
  'sl-rect': 'manualInput',
  'sloped-rectangle': 'manualInput',
};

/** Look up a `shape:` value from `SHAPE_ALIAS_MAP`, defaulting to `rect` for
 * an unrecognized or deliberately-unsupported name (see that map's doc
 * comment) rather than failing the whole node/edge statement. */
function normalizeShapeAlias(raw: string): NodeShape {
  return SHAPE_ALIAS_MAP[stripQuotedLabel(raw.trim()).toLowerCase()] ?? 'rect';
}

/**
 * Parse the body of an `@{ ... }` property bag (`shape: circle, label: "Hi, there"`)
 * into a lowercase-keyed map. A quoted value (`"..."`) is read verbatim up to
 * its closing quote — including any `,`/`:` inside — so a label containing
 * punctuation doesn't fragment the scan; an unquoted value runs to the next
 * top-level comma. Malformed tails (no `:` after a key) are dropped rather
 * than throwing, consistent with this parser's tolerant-degradation style.
 */
function parseAtShapeProps(inner: string): Map<string, string> {
  const props = new Map<string, string>();
  const n = inner.length;
  let i = 0;
  while (i < n) {
    while (i < n && (inner[i] === ',' || /\s/.test(inner[i]!))) i++;
    if (i >= n) break;
    const keyStart = i;
    while (i < n && inner[i] !== ':') i++;
    if (i >= n) break;
    const key = inner.slice(keyStart, i).trim().toLowerCase();
    i++; // skip ':'
    while (i < n && /\s/.test(inner[i]!)) i++;
    let value: string;
    if (inner[i] === '"') {
      i++;
      const valueStart = i;
      while (i < n && inner[i] !== '"') i++;
      value = inner.slice(valueStart, i);
      if (i < n) i++; // skip closing quote
    } else {
      const valueStart = i;
      while (i < n && inner[i] !== ',') i++;
      value = inner.slice(valueStart, i).trim();
    }
    if (key.length > 0) props.set(key, value);
  }
  return props;
}

/**
 * Recognize the v11.3+ generic shape syntax, `id@{ shape: name, label: "text" }`
 * — the id itself is consumed by the caller's existing id regex (`@` isn't an
 * id character), so `rest` here is just the `@{...}` tail. Returns `null` for
 * anything else (falls through to the bracket-syntax loop). A `label` prop is
 * optional (Mermaid defaults it to the node id, same as a bracket-less bare
 * node) — signaled here as `null` so the caller can apply that default.
 */
function parseAtShapeSyntax(
  rest: string,
): { shape: NodeShape; label: string | null; labelRuns: LabelToken[] | null } | null {
  if (!rest.startsWith('@{') || !rest.endsWith('}')) return null;
  const props = parseAtShapeProps(rest.slice(2, -1));
  const shape = props.has('shape') ? normalizeShapeAlias(props.get('shape')!) : 'rect';
  const parsed = props.has('label') ? parseLabel(stripQuotedLabel(props.get('label')!.trim())) : null;
  return { shape, label: parsed?.text ?? null, labelRuns: parsed?.runs ?? null };
}

/**
 * Edge operator token -> EdgeType (spec §6.2), extended to Mermaid's
 * documented "extra length" convention (flowchart.md's "Minimum length of a
 * link" table, verified 2026-09-04): repeating the line/dot/equals character
 * extends a link's rank distance without changing its type — `-->` (length
 * 1) / `--->` (length 2) / `---->` (length 3), same for the headless line
 * (`---`/`----`/`-----`), thick (`==>`/`===>`/`====>`, `===`/`====`/`=====`),
 * and dotted (`-.->`/`-..->`/`-...->`, `-.-`/`-..-`/`-...-` — note the
 * *dot* count grows, not the dash count) families. Mermaid's docs do not
 * extend this to `--o`/`--x`/`o--o`/`x--x`/`<-->`, so those stay fixed-width
 * tokens. The extra length itself has no representation in the AST/Dagre
 * (§5.4 of `docs/markdown-mermaid-compliance-table.md`) — this only stops
 * the whole node/edge from being lost, same as `normalizeShapeAlias`'s
 * fallback-to-`rect` for an unrecognized `@{shape}` name.
 *
 * `line`/`thickLine` require a minimum of 3 repeated characters — not 2 —
 * even though their arrow siblings need only 2 before the `>`. This isn't
 * arbitrary: it's what keeps the 2-character mid-label open marker
 * (`--`/`==`, {@link MID_LABEL_FAMILIES}) from being swallowed here as a
 * headless edge, since the scanner in {@link parseEdgeChain} tries this
 * table first at every position and only falls back to
 * {@link matchMidLabelEdge} when nothing here matches.
 */
interface EdgeOperatorMatcher {
  type: EdgeType;
  /** Set when `type` keeps the link and its two ends but not its line style (see {@link PLAIN_TWO_ENDED}). */
  note?: string;
  /** Returns the matched length at `line[at..]`, or `null` if it doesn't match here. */
  match(line: string, at: number): number | null;
}

function fixedOp(token: string, type: EdgeType): EdgeOperatorMatcher {
  return { type, match: (line, at) => (line.startsWith(token, at) ? token.length : null) };
}

function regexOp(regex: RegExp, type: EdgeType, note?: string): EdgeOperatorMatcher {
  return {
    type,
    ...(note ? { note } : {}),
    match: (line, at) => {
      const m = regex.exec(line.slice(at));
      return m ? m[0].length : null;
    },
  };
}

/**
 * {@link EdgeType} has no dotted or thick link with a head at both ends: such a link is drawn solid, with
 * both heads, and said so, rather than lost.
 */
const PLAIN_TWO_ENDED = 'Dotted or thick links with a head at both ends are drawn as plain solid links, with both heads.';

const EDGE_OPERATORS: ReadonlyArray<EdgeOperatorMatcher> = [
  regexOp(/^<-{2,}>/, 'bidirectional'), // <--> / <--->
  regexOp(/^<-?\.+->/, 'bidirectional', PLAIN_TWO_ENDED), // <-.-> / <.->
  regexOp(/^<={2,}>/, 'bidirectional', PLAIN_TWO_ENDED), // <==>
  regexOp(/^o-\.+-o/, 'circleBoth', PLAIN_TWO_ENDED),
  regexOp(/^o={2,}o/, 'circleBoth', PLAIN_TWO_ENDED),
  regexOp(/^x-\.+-x/, 'crossBoth', PLAIN_TWO_ENDED),
  regexOp(/^x={2,}x/, 'crossBoth', PLAIN_TWO_ENDED),
  fixedOp('o--o', 'circleBoth'),
  fixedOp('x--x', 'crossBoth'),
  regexOp(/^-\.+->/, 'dotted'), // -.-> / -..-> / -...->
  regexOp(/^-\.+-(?![>ox])/, 'dottedLine'), // -.- / -..- / -...-
  regexOp(/^={2,}>/, 'thick'), // ==> / ===> / ====>
  regexOp(/^-{2,}>/, 'arrow'), // --> / ---> / ---->
  fixedOp('--o', 'circle'),
  fixedOp('--x', 'cross'),
  fixedOp('~~~', 'invisible'),
  regexOp(/^={3,}(?!>)/, 'thickLine'), // === / ==== / =====
  regexOp(/^-{3,}(?![>ox])/, 'line'), // --- / ---- / -----
];

/**
 * Mid-chain label syntax (`A-- text -->B`, the Mermaid-recommended alternative
 * to `A-->|text|B`): an opening marker shared by a whole operator family,
 * arbitrary label text, then a closing marker that picks the specific
 * {@link EdgeType} within that family. Only matched when no full token from
 * {@link EDGE_OPERATORS} already matched at the same position (checked first
 * in {@link parseEdgeChain}), so a plain `A-->B` is never reinterpreted here.
 *
 * As in Mermaid's grammar, a closing marker may be longer than its shortest
 * form (`A-- No ---->B` is an arrow, a longer one in Mermaid's layout): a run
 * of at least two dashes (or `=`) then the end character, or dots then `-`.
 * Each family's closings are tried in order, arrow forms first, so a line
 * form never captures the dashes of an arrow and strands its `>`.
 */
const MID_LABEL_FAMILIES: ReadonlyArray<{
  open: string;
  closings: ReadonlyArray<{ pattern: RegExp; type: EdgeType; note?: string }>;
}> = [
  { open: '<--', closings: [{ pattern: /-{2,}>/y, type: 'bidirectional' }] },
  { open: '<-.', closings: [{ pattern: /\.+->/y, type: 'bidirectional', note: PLAIN_TWO_ENDED }] },
  { open: '<==', closings: [{ pattern: /={2,}>/y, type: 'bidirectional', note: PLAIN_TWO_ENDED }] },
  {
    open: '--',
    closings: [
      { pattern: /-{2,}>/y, type: 'arrow' },
      { pattern: /-{2,}o/y, type: 'circle' },
      { pattern: /-{2,}x/y, type: 'cross' },
      { pattern: /-{3,}/y, type: 'line' },
    ],
  },
  {
    open: '-.',
    closings: [
      { pattern: /\.+->/y, type: 'dotted' },
      { pattern: /\.+-/y, type: 'dottedLine' },
    ],
  },
  {
    open: '==',
    closings: [
      { pattern: /={2,}>/y, type: 'thick' },
      { pattern: /={3,}/y, type: 'thickLine' },
    ],
  },
];

/** Length of a closing marker of `family` starting at `at`, and its edge type; `null` if none starts there. */
function matchClosing(
  line: string,
  at: number,
  family: (typeof MID_LABEL_FAMILIES)[number],
): { length: number; type: EdgeType; note?: string } | null {
  for (const closing of family.closings) {
    closing.pattern.lastIndex = at;
    const m = closing.pattern.exec(line);
    if (m) return { length: m[0].length, type: closing.type, ...(closing.note ? { note: closing.note } : {}) };
  }
  return null;
}

/**
 * One character of a node id. Mermaid accepts far more than ASCII (`Rôles`, `ec2-1.web`, `S'enregistrer`,
 * `embed&save`, `fa:fa-check`): letters and digits of any script, and the punctuation that cannot start a
 * link or a shape. A `-` counts only when it does not start a link (`--`, `-.`, `->`), an `=` when not
 * doubled, a `:` when it is not part of `:::`. Ids never reach the generated XML unescaped.
 */
const ID_CHAR = String.raw`(?:[\p{L}\p{M}\p{N}_.!#$%&'*+?\x60\\/]|-(?![>.\-])|=(?!=)|(?<!:):(?!:))`;
const NODE_REF = new RegExp(String.raw`^((?:${ID_CHAR})+)\s*(.*)$`, 'u');
/** `class A,B name` and `style A …`: the same ids, in a list. */
const CLASS_ASSIGN = new RegExp(String.raw`^class\s+((?:${ID_CHAR}|[,\s])+?)\s+([A-Za-z0-9_-]+)\s*$`, 'iu');
const STYLE_STATEMENT = new RegExp(String.raw`^style\s+((?:${ID_CHAR})+)\s+(.+)$`, 'iu');

/**
 * Node ids that collide with Object.prototype members. Dagre stores nodes in a
 * plain object, so an id like `__proto__`, `constructor`, or `length` would
 * resolve to the prototype instead of the node, breaking layout (and enabling
 * prototype pollution). These ids are rejected with a warning (non-fatal).
 */
const RESERVED_IDS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'length',
  'name',
  'toString',
  'hasOwnProperty',
  'valueOf',
  'isPrototypeOf',
  'propertyIsEnumerable',
  'toLocaleString',
]);

/** True if an id is safe to use as a key in a plain object (Dagre-safe). */
function isSafeId(id: string): boolean {
  return !RESERVED_IDS.has(id);
}

/**
 * Strip a pair of surrounding double quotes from a node/edge label, the
 * syntax Mermaid itself recommends for Unicode/special characters
 * (`id["Hello, World"]`). Without this the quotes were kept literally in
 * the rendered text — found empirically while building
 * `docs/markdown-mermaid-compliance-table.md` (2026-09-03), logged in `TODO.md`.
 * Unquoted text (`id[Hello World]`) is returned unchanged.
 */
function stripQuotedLabel(text: string): string {
  if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
    return text.slice(1, -1);
  }
  return text;
}

/** Record that `className` was assigned to `nodeId` (`class` or `:::`), in source order. */
function addNodeClass(nodeClasses: Map<string, string[]>, nodeId: string, className: string | null): void {
  if (!className) return;
  const list = nodeClasses.get(nodeId);
  if (list) list.push(className);
  else nodeClasses.set(nodeId, [className]);
}

/**
 * Give every node its final colours, layered as Mermaid 12.3 layers them (`getCompiledStyles`
 * in its flowchart database, then the node's inline styles): `classDef default`, `classDef node`,
 * each class assigned to the node in source order, and last the node's `style` statements. This
 * runs once the whole source is read, so a `classDef` or a node may come after the statement that
 * refers to it. Returns the names assigned but never defined, in order of first assignment.
 */
function resolveNodeStyles(
  nodes: Map<string, FlowNode>,
  classDefs: Map<string, NodeStylePatch>,
  nodeClasses: Map<string, string[]>,
  inlineStyles: Map<string, NodeStylePatch>,
): string[] {
  const undefinedNames = new Set<string>();
  for (const names of nodeClasses.values()) {
    for (const name of names) if (!classDefs.has(name)) undefinedNames.add(name);
  }
  for (const node of nodes.values()) {
    const patch: NodeStylePatch = {};
    for (const name of ['default', 'node', ...(nodeClasses.get(node.id) ?? [])]) {
      Object.assign(patch, classDefs.get(name));
    }
    Object.assign(patch, inlineStyles.get(node.id));
    if (patch.fill !== undefined) node.fill = patch.fill;
    if (patch.stroke !== undefined) node.stroke = patch.stroke;
    if (patch.color !== undefined) node.textColor = patch.color;
  }
  return [...undefinedNames];
}

/**
 * Merge physical lines that a bracketed node label wraps across, e.g.
 *   Lire --> Valider{Config
 *  valide?}:::gate
 * Mermaid treats a raw newline inside `[]`/`()`/`{}` as part of the label
 * text (rendered as a second line); this parser is otherwise line-based, so
 * it would see two broken statements, warn on both, and silently drop the
 * edge — disconnecting the diagram. Found via medium-realistic.mmd
 * (2026-09-04). Lines that are already bracket-balanced (the common case)
 * flush immediately and are unaffected.
 *
 * A bracket or quote that never closes (`A[Receive ticket --> B[Assign crew]`) is a syntax error in
 * Mermaid. Joining to the end of the block would turn every following line into that node's label and
 * draw a single box; instead the line that opened it is kept as a statement of its own (read normally if
 * it can be, e.g. a stray `\"` inside a quoted label, otherwise warned about as unclosed), and the lines
 * after it are read again.
 */
function joinBracketContinuations(lines: string[]): string[] {
  const statements: string[] = [];
  let pending = lines;
  while (pending.length > 0) {
    let buffer: string[] = [];
    let depth = 0;
    // Carried across lines: a quoted label may span several (`a["`Line1` / `Line 2`"]`), and its closing
    // quote must not be read as an opening one.
    let inQuotes = false;
    for (const line of pending) {
      buffer.push(line.trim());
      const scan = bracketDelta(line, inQuotes);
      depth += scan.delta;
      inQuotes = scan.inQuotes;
      if (depth <= 0) {
        statements.push(buffer.join(' '));
        buffer = [];
        depth = 0;
        inQuotes = false;
      }
    }
    if (buffer.length === 0) break;
    statements.push(buffer[0]!);
    pending = pending.slice(pending.length - buffer.length + 1);
  }
  return statements;
}

/**
 * Remove edge ids (`A e1@--> B`, `A e1@==> B`) from a statement, adding each to `edgeIds`. Only outside
 * quotes and brackets, and only where `@` is directly followed by an edge operator, so a node's own
 * `@{ shape: … }` and label text are untouched.
 */
function stripEdgeIds(line: string, edgeIds: Set<string>): string {
  let out = '';
  let depth = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && (ch === '[' || ch === '(' || ch === '{')) depth++;
    else if (!inQuotes && (ch === ']' || ch === ')' || ch === '}') && depth > 0) depth--;
    else if (!inQuotes && depth === 0 && /\s/.test(ch)) {
      const m = /^\s+([A-Za-z_][\w-]*)@(?=--|==|-\.|<-|<=|~~~|[ox](?:--|==|-\.))/.exec(line.slice(i));
      if (m) {
        edgeIds.add(m[1]!);
        out += ' ';
        i += m[0].length - 1;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

/**
 * Net count of `[`/`(`/`{` minus `]`/`)`/`}` in a line, ignoring anything
 * inside a double-quoted label (a literal bracket character in quoted text,
 * e.g. `n["["]`, must not be mistaken for an unterminated statement).
 */
function bracketDelta(line: string, startInQuotes = false): { delta: number; inQuotes: boolean } {
  let delta = 0;
  let inQuotes = startInQuotes;
  for (const ch of line) {
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (inQuotes) continue;
    if (ch === '[' || ch === '(' || ch === '{') delta++;
    else if (ch === ']' || ch === ')' || ch === '}') delta--;
  }
  return { delta, inQuotes };
}

export interface ParseResult {
  ast: Flowchart;
  /** Human-readable warnings for unsupported constructs (non-fatal). */
  warnings: string[];
}

/**
 * Parse a Mermaid flowchart block into an intermediate AST.
 * Throws {@link MermaidParseError} on structurally invalid input.
 */
export const parseMermaid = withEntities(parseMermaidSource, { html: true });

/** {@link parseMermaid}, before entities are read. */
export function parseMermaidSource(text: string): ParseResult {
  const warnings: string[] = [];
  const nodes = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];
  const subgraphs: Subgraph[] = [];
  const subgraphStack: Subgraph[] = [];
  // Node ids already kept by a subgraph that has closed — see closeSubgraph.
  const claimedBySubgraph = new Set<string>();
  // class name -> style patch, from `classDef` (spec §6.3).
  const classDefs = new Map<string, NodeStylePatch>();
  // node id -> classes assigned by `class`/`:::`, and -> merged `style` statements; both resolved
  // against `classDefs` once the whole source is read (resolveNodeStyles).
  const nodeClasses = new Map<string, string[]>();
  const inlineStyles = new Map<string, NodeStylePatch>();
  // Deferred `linkStyle` statements (spec §6.3): applied after the full edge
  // list is known, since an index can refer to an edge declared later in the
  // source (the common case — `linkStyle` conventionally comes last).
  const pendingLinkStyles: Array<{
    indices: number[] | 'default';
    patch: { stroke?: string; strokeWidth?: number };
  }> = [];

  let direction: 'TD' | 'LR' | 'BT' | 'RL' = 'TD';

  const rawLines = joinBracketContinuations(splitLines(text)).flatMap((l) => splitStatements(l));
  // Edge ids (`A e1@--> B`, Mermaid 11.6+): removed from the edge, kept so that statements about the
  // edge (`e1@{ animate: true }`, `class e1 animate`) are not taken for nodes.
  const edgeIds = new Set<string>();
  const lines = rawLines.map((l) => stripEdgeIds(l, edgeIds));
  // Ids given `view: collapsed` (`S@{ view: collapsed }`), see linkSubgraphEndpoints.
  const collapsedViews = new Set<string>();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.length === 0) continue;
    // Edge metadata (`e1@{ animate: true, curve: linear }`): animation and per-edge curve have no
    // counterpart in a static Word drawing.
    const edgeMeta = /^([A-Za-z_][\w-]*)@\{(.*)\}$/.exec(line);
    if (edgeMeta && edgeIds.has(edgeMeta[1]!)) continue;
    // `S@{ view: collapsed }` folds a subgraph in Mermaid. Whether `S` is a subgraph is only known at
    // the end (it may be declared later), so it is noted here and the line goes on as a node statement.
    if (edgeMeta && parseAtShapeProps(edgeMeta[2]!).get('view')?.toLowerCase() === 'collapsed') {
      collapsedViews.add(edgeMeta[1]!);
    }
    if (isInteractiveDirective(line, ['click'])) {
      if (!warnings.includes(INTERACTIVE_DIRECTIVES_IGNORED)) warnings.push(INTERACTIVE_DIRECTIVES_IGNORED);
      continue;
    }

    // Header line: graph TD / flowchart LR/BT/RL / swimlane-beta LR. `TB` is
    // Mermaid's own documented alias for `TD` (top-to-bottom either way) and
    // maps straight through to it; the other three are distinct directions,
    // all laid out by Dagre (`layout.ts`) and by SmartArt's `linDir` param
    // (`chain.ts`/`tree.ts`). `swimlane-beta` is accepted as a third header
    // keyword alongside `graph`/`flowchart` (not a separate diagram type):
    // per Mermaid's own docs (mermaid.js.org/syntax/swimlanes.html),
    // swimlane-beta "carries the full Flowchart feature set" — identical
    // node/edge grammar, top-level `subgraph`s rendered as lanes instead of
    // nested boxes. `detectDiagramType()` already classifies this header as
    // `'flowchart'` for the same reason (see its doc comment).
    const header = line.match(/^(?:graph|flowchart|swimlane-beta)\s+(TD|TB|LR|BT|RL)\b/i);
    if (header) {
      const requested = header[1]!.toUpperCase();
      direction = requested === 'TB' ? 'TD' : (requested as 'TD' | 'LR' | 'BT' | 'RL');
      continue;
    }
    // Allow a bare "graph"/"flowchart"/"swimlane-beta" with no direction.
    if (/^(?:graph|flowchart|swimlane-beta)\s*$/i.test(line)) continue;

    // Comments
    if (line.startsWith('%%')) continue;
    // `accTitle: …`, `accDescr: …` and `accDescr { … }` describe the drawing for screen readers; nothing is
    // drawn from them.
    if (/^acc(?:Title|Descr)\s*[:{]/.test(line)) continue;

    // classDef Name1,Name2 fill:#XXX,stroke:#XXX,... (spec §6.3). Properties
    // are order-independent and multiple class names may share one
    // definition — neither was true of the regex this replaced, which
    // required `fill:` first and exactly one class name (both fixed here as
    // a side effect of reusing the same generic property-list parser as
    // `style`/`linkStyle` below).
    const classDef = line.match(/^classDef\s+([A-Za-z0-9_,\s-]+)\s+(.+)$/i);
    if (classDef) {
      const patch = extractNodeStyle(parseCssStyleProps(classDef[2]!));
      for (const name of classDef[1]!.split(',')) {
        const trimmed = name.trim();
        if (trimmed.length > 0) classDefs.set(trimmed, patch);
      }
      continue;
    }
    // class A,B,C className — apply a defined class to nodes.
    const classAssign = line.match(CLASS_ASSIGN);
    if (classAssign) {
      const className = classAssign[2]!;
      const ids = classAssign[1]!
        .split(',')
        .map((s) => s.trim())
        // A class on an edge id (`class e1 animate`) styles an edge animation, not a node.
        .filter((s) => s.length > 0 && !edgeIds.has(s));
      for (const id of ids) addNodeClass(nodeClasses, id, className);
      continue;
    }

    // style A fill:#XXX,stroke:#XXX,... (spec §6.3) — direct styling, no
    // classDef indirection, drawn over every class. Same property parser as classDef/linkStyle.
    const styleStmt = line.match(STYLE_STATEMENT);
    if (styleStmt) {
      const id = styleStmt[1]!;
      inlineStyles.set(id, {
        ...inlineStyles.get(id),
        ...extractNodeStyle(parseCssStyleProps(styleStmt[2]!)),
      });
      continue;
    }

    // linkStyle 0,2 stroke:#XXX,stroke-width:Npx / linkStyle default ...
    // (spec §6.3). Indices refer to edge declaration order; resolved against
    // the final edge list after the whole document is parsed (see
    // `pendingLinkStyles` below), since `linkStyle` conventionally comes
    // after the edges it targets.
    const linkStyleStmt = line.match(/^linkStyle\s+(default|[\d\s,]+?)\s+(.+)$/i);
    if (linkStyleStmt) {
      const target = linkStyleStmt[1]!.trim();
      const props = parseCssStyleProps(linkStyleStmt[2]!);
      const patch: { stroke?: string; strokeWidth?: number } = {};
      const strokeValue = props.get('stroke');
      if (strokeValue) {
        const hex = parseHexColor(strokeValue);
        if (hex) patch.stroke = hex;
      }
      const widthValue = props.get('stroke-width');
      if (widthValue) {
        const px = parseFloat(widthValue);
        if (Number.isFinite(px) && px > 0) patch.strokeWidth = px;
      }
      if (patch.stroke !== undefined || patch.strokeWidth !== undefined) {
        const indices =
          target.toLowerCase() === 'default'
            ? ('default' as const)
            : target
                .split(',')
                .map((s) => parseInt(s.trim(), 10))
                .filter((n) => Number.isInteger(n) && n >= 0);
        pendingLinkStyles.push({ indices, patch });
      }
      continue;
    }

    // subgraph ... end
    if (/^subgraph\b/i.test(line)) {
      const sg = parseSubgraphHeader(line);
      subgraphs.push(sg);
      subgraphStack.push(sg);
      continue;
    }
    if (/^end\s*$/i.test(line)) {
      if (subgraphStack.length > 0) {
        const closed = subgraphStack.pop()!;
        closeSubgraph(closed, claimedBySubgraph);
        const parent = subgraphStack[subgraphStack.length - 1];
        if (parent && !parent.subgraphIds.includes(closed.id)) {
          parent.subgraphIds.push(closed.id);
        }
      } else {
        warnings.push('Unexpected `end` without matching `subgraph`.');
      }
      continue;
    }

    // A subgraph's own nested `direction` statement (spec §6.1 follow-up):
    // parsed into Subgraph.direction (types.ts) rather than falling through
    // to the generic "Unsupported line ignored" warning below, but not yet
    // applied to layout — see Subgraph.direction's doc comment for why
    // (Dagre has no per-cluster rankdir). Only recognized inside an open
    // subgraph block; elsewhere it's not valid Mermaid syntax at all, so it
    // still falls through to the generic warning.
    if (subgraphStack.length > 0) {
      const subgraphDirection = line.match(/^direction\s+(TD|TB|LR|BT|RL)\b/i);
      if (subgraphDirection) {
        const requested = subgraphDirection[1]!.toUpperCase();
        const current = subgraphStack[subgraphStack.length - 1]!;
        current.direction = requested === 'TB' ? 'TD' : (requested as 'TD' | 'LR' | 'BT' | 'RL');
        continue;
      }
    }

    // Edge statement(s): A --> B, A -->|label| B, A --- B, chained
    // A --> B --> C, and fan-out/fan-in via `&` (A --> B & C, A & B --> C).
    const chainEdges = parseEdgeChain(line);
    if (chainEdges) {
      for (const edge of chainEdges) {
        if (edge.note && !warnings.includes(edge.note)) warnings.push(edge.note);
        edges.push({
          from: edge.from,
          to: edge.to,
          type: edge.type,
          label: edge.label,
          labelRuns: edge.labelRuns,
        });
        if (!registerNode(nodes, edge.from, edge.fromLabel, edge.fromLabelRuns, edge.fromShape)) {
          warnings.push(`Node id "${edge.from}" is reserved and was ignored.`);
        }
        if (!registerNode(nodes, edge.to, edge.toLabel, edge.toLabelRuns, edge.toShape)) {
          warnings.push(`Node id "${edge.to}" is reserved and was ignored.`);
        }
        // Apply inline class styles (`A:::crit`) to the edge endpoints.
        addNodeClass(nodeClasses, edge.from, edge.fromClass);
        addNodeClass(nodeClasses, edge.to, edge.toClass);
        mentionInCurrentSubgraph(subgraphStack, edge.from);
        mentionInCurrentSubgraph(subgraphStack, edge.to);
      }
      continue;
    }

    // Bare node definition: id[Text] or id
    // Also with an inline class (`A[Text]:::crit`, bare `A:::crit`).
    const node = parseNodeRef(line);
    if (node) {
      if (!registerNode(nodes, node.id, node.label, node.labelRuns, node.shape)) {
        warnings.push(`Node id "${node.id}" is reserved and was ignored.`);
      }
      addNodeClass(nodeClasses, node.id, node.className);
      mentionInCurrentSubgraph(subgraphStack, node.id);
      continue;
    }

    // Unsupported construct — warn but keep going (V1 tolerance).
    const reason = unsupportedLineReason(line);
    warnings.push(reason ? `Unsupported line ignored (${reason}): ${line}` : `Unsupported line ignored: ${line}`);
  }

  // A class name still undefined once the whole document is read is a typo or an omission.
  for (const name of resolveNodeStyles(nodes, classDefs, nodeClasses, inlineStyles)) {
    warnings.push(`classDef "${name}" referenced but not defined.`);
  }

  // Apply deferred `linkStyle` statements now that the edge list is final —
  // `default` covers every edge, otherwise each index picks one edge in
  // declaration order; an out-of-range index is silently skipped (V1
  // tolerance, consistent with the rest of the parser).
  for (const { indices, patch } of pendingLinkStyles) {
    const targets = indices === 'default' ? edges.map((_, i) => i) : indices;
    for (const i of targets) {
      const edge = edges[i];
      if (!edge) continue;
      if (patch.stroke !== undefined) edge.stroke = patch.stroke;
      if (patch.strokeWidth !== undefined) edge.strokeWidth = patch.strokeWidth;
    }
  }

  if (subgraphStack.length > 0) {
    warnings.push('Unclosed `subgraph` block.');
    // Still drawn as if closed at the end, innermost first, as an `end` would have.
    for (const open of [...subgraphStack].reverse()) closeSubgraph(open, claimedBySubgraph);
  }

  // Before the node list is taken: this removes the nodes registered under a subgraph's id.
  const keptEdges = linkSubgraphEndpoints(nodes, edges, subgraphs, collapsedViews, warnings);
  return {
    ast: {
      direction,
      nodes: [...nodes.values()],
      edges: keptEdges,
      subgraphs,
    },
    warnings,
  };
}

/**
 * Settle the links whose end is a subgraph (`A --> S`, `S1 --> S2`), which Mermaid draws to the
 * subgraph's border. The parser registered such an end as a plain node; it is removed here, so that an
 * id is never both a node and a subgraph, and the link keeps the subgraph's id as its end (see
 * {@link FlowEdge}). A subgraph's member lists drop the subgraph ids a link inside it mentioned.
 *
 * Warned and dropped: a link between a subgraph and something inside it (no border to stop at), and a
 * link to a subgraph with no node in it (no box to draw). Warned and kept: a node declared with its own
 * label or shape under a subgraph's id (the subgraph wins, as in Mermaid's drawing). A subgraph given
 * `view: collapsed` is marked {@link Subgraph.collapsed}.
 */
function linkSubgraphEndpoints(
  nodes: Map<string, FlowNode>,
  edges: FlowEdge[],
  subgraphs: Subgraph[],
  collapsedViews: ReadonlySet<string>,
  warnings: string[],
): FlowEdge[] {
  const byId = new Map(subgraphs.map((s) => [s.id, s]));
  for (const [id, sg] of byId) {
    const node = nodes.get(id);
    if (node) {
      nodes.delete(id);
      // `A --> S` registers `S` as a bare node: that is how a link to a subgraph is written.
      if (node.label !== id || node.shape !== 'rect') {
        warnings.push(`Subgraph "${id}" was also declared as a node; the node is not drawn.`);
      }
    }
    sg.nodeIds = sg.nodeIds.filter((member) => !byId.has(member));
    if (collapsedViews.has(id)) sg.collapsed = true;
  }

  // Everything inside a subgraph, nested subgraphs included, memoized: a link is checked at both ends.
  const contents = new Map<string, Set<string>>();
  const contentsOf = (sg: Subgraph, seen: Set<string> = new Set()): Set<string> => {
    const known = contents.get(sg.id);
    if (known) return known;
    const all = new Set<string>(sg.nodeIds);
    seen.add(sg.id);
    for (const childId of sg.subgraphIds) {
      const child = byId.get(childId);
      // `seen` guards against a cycle, which the parser cannot build but a caller-made AST could.
      if (!child || seen.has(childId)) continue;
      all.add(childId);
      for (const id of contentsOf(child, seen)) all.add(id);
    }
    contents.set(sg.id, all);
    return all;
  };
  const hasNode = (sg: Subgraph): boolean => [...contentsOf(sg)].some((id) => !byId.has(id));

  return edges.filter((e) => {
    for (const [end, other] of [
      [e.from, e.to],
      [e.to, e.from],
    ] as const) {
      const sg = byId.get(end);
      if (!sg) continue;
      if (end === other || contentsOf(sg).has(other)) {
        warnings.push(`Edge ${e.from} -> ${e.to} links subgraph "${end}" to something inside it; ignored.`);
        return false;
      }
      if (!hasNode(sg)) {
        warnings.push(`Edge ${e.from} -> ${e.to} links to subgraph "${end}", which holds no node; ignored.`);
        return false;
      }
    }
    return true;
  });
}

function parseSubgraphHeader(line: string): Subgraph {
  const rest = line.replace(/^subgraph\b/i, '').trim();
  // A title is read like a node label (Markdown string, `#name;` entities, `<br>`): the reader sees its
  // text, never the syntax around it.
  const title = (raw: string): string => parseLabel(raw).text;
  // subgraph id["Title"] or subgraph id[Title] or subgraph "Title" or subgraph id
  const withTitle = rest.match(/^([A-Za-z0-9_-]+)\s*\[\s*"([^"]*)"\s*\]/);
  if (withTitle) {
    return { id: withTitle[1]!, title: title(withTitle[2]!), nodeIds: [], subgraphIds: [] };
  }
  const withTitleNoQuotes = rest.match(/^([A-Za-z0-9_-]+)\s*\[\s*([^\]]*)\s*\]/);
  if (withTitleNoQuotes) {
    return { id: withTitleNoQuotes[1]!, title: title(withTitleNoQuotes[2]!.trim()), nodeIds: [], subgraphIds: [] };
  }
  const quotedTitle = rest.match(/^"([^"]+)"\s*$/);
  if (quotedTitle) {
    // As in Mermaid, the id is the quoted text, without the backticks of a Markdown string.
    const text = quotedTitle[1]!;
    const id = text.length >= 2 && text.startsWith('`') && text.endsWith('`') ? text.slice(1, -1) : text;
    return { id, title: title(text), nodeIds: [], subgraphIds: [] };
  }
  // Bare id (or id with spaces used as title).
  const bare = rest.match(/^([A-Za-z0-9_-]+)\s*$/);
  if (bare) {
    return { id: bare[1]!, title: bare[1]!, nodeIds: [], subgraphIds: [] };
  }
  // Fallback: treat whole rest as id.
  return { id: rest, title: rest, nodeIds: [], subgraphIds: [] };
}

/**
 * Note that the innermost open subgraph mentions `nodeId` (a node statement or
 * either end of a link inside it). Membership is settled when the subgraph
 * closes, see {@link closeSubgraph}.
 */
function mentionInCurrentSubgraph(stack: Subgraph[], nodeId: string): void {
  const top = stack[stack.length - 1];
  if (top && !top.nodeIds.includes(nodeId)) top.nodeIds.push(nodeId);
}

/**
 * Settle a subgraph's members when it closes, the way Mermaid does: every node
 * it mentions, wherever that node was first declared (`c1 --> a2` at the top,
 * then `a1 --> a2` inside `one`, puts `a2` in `one`), except the nodes a
 * subgraph that closed earlier already keeps. A nested subgraph closes before
 * its parent, so `B --> C` written in the parent after the nested block keeps
 * `C` in the nested subgraph; of two sibling subgraphs mentioning the same
 * node, the first one to close keeps it. Checked against Mermaid itself on its
 * official examples (`tools/mermaid-differential/`).
 */
function closeSubgraph(subgraph: Subgraph, claimed: Set<string>): void {
  subgraph.nodeIds = subgraph.nodeIds.filter((id) => !claimed.has(id));
  for (const id of subgraph.nodeIds) claimed.add(id);
}

function registerNode(
  nodes: Map<string, FlowNode>,
  id: string,
  label: string,
  labelRuns: LabelToken[],
  shape: NodeShape = 'rect',
): boolean {
  // Reject ids that collide with Object.prototype (Dagre breaks on them).
  if (!isSafeId(id)) return false;
  const existing = nodes.get(id);
  if (existing) {
    // Keep first-seen shape/label; later bare references don't override.
    return true;
  }
  nodes.set(id, { id, label, labelRuns, shape });
  return true;
}

/**
 * Why a flowchart line could not be read, when the cause is one of the two mistakes seen most in
 * generated diagrams (agent benchmark, 2026-11): a bracket or quote left open, or `->`, which is not a
 * Mermaid link. `null` when neither applies. Text inside quotes and brackets is not looked at, so a label
 * such as `A["x -> y"]` is not mistaken for a link.
 */
function unsupportedLineReason(line: string): string | null {
  const scan = bracketDelta(line);
  if (scan.delta > 0 || scan.inQuotes) return 'unclosed bracket or quote';
  let outside = '';
  let depth = 0;
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (inQuotes) continue;
    else if (ch === '[' || ch === '(' || ch === '{') depth++;
    else if (ch === ']' || ch === ')' || ch === '}') depth = Math.max(0, depth - 1);
    else if (depth === 0) outside += ch;
  }
  return /(^|[^-=.])->/.test(outside) ? '`->` is not a link, use `-->`' : null;
}

/**
 * Read `rest` as one bracketed node shape (`[Text]`, `{Text}`, `((Text))`…) covering all of it, longest
 * syntax first so `(` does not match `((`. The shape's own bracket must close exactly at the end:
 * `[Receive ticket] -> B[Assign crew]` starts with `[` and ends with `]`, but it is two bracketed texts
 * joined by something that is not a link (Mermaid rejects it), not one node labelled
 * `Receive ticket] -> B[Assign crew`. Only the bracket pair that closes the shape is counted, so a label
 * with another kind of bracket (`A[Step 1)]`, `A[f(x)]`) is read as before; a quoted label is taken whole.
 */
function matchShapeSyntax(rest: string): { label: string; labelRuns: LabelToken[]; shape: NodeShape } | null {
  for (const { open, close, shape } of SHAPE_BY_SYNTAX) {
    if (!rest.startsWith(open) || !rest.endsWith(close)) continue;
    const inner = rest.slice(open.length, rest.length - close.length).trim();
    if (!closesOnlyAtEnd(inner, close[close.length - 1]!)) continue;
    const parsed = parseLabel(stripQuotedLabel(inner));
    return { label: parsed.text, labelRuns: parsed.runs, shape };
  }
  return null;
}

/**
 * Whether an unquoted label leaves its shape's bracket open to the end: its `[`/`]` (or `(`/`)`,
 * `{`/`}`, after `closing`) are balanced and never close more than they opened. Double-quoted text is
 * skipped, so `A["a] x [b"]` stays one label, as in Mermaid.
 */
function closesOnlyAtEnd(inner: string, closing: string): boolean {
  const opening = closing === ']' ? '[' : closing === ')' ? '(' : '{';
  let depth = 0;
  let inQuotes = false;
  for (const ch of inner) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (inQuotes) continue;
    else if (ch === opening) depth++;
    else if (ch === closing && --depth < 0) return false;
  }
  return depth === 0;
}

/** Parse a node reference at an edge endpoint: bare id or id with shape. */
function parseNodeRef(
  ref: string,
): { id: string; label: string; labelRuns: LabelToken[]; shape: NodeShape; className: string | null } | null {
  const trimmed = ref.trim();
  const idMatch = trimmed.match(NODE_REF);
  if (!idMatch) return null;
  const id = idMatch[1]!;
  let rest = idMatch[2]!.trim();

  // Optional inline class: `A[Text]:::crit` or `A:::crit`.
  let className: string | null = null;
  const classMatch = rest.match(/^(.*?):::\s*([A-Za-z0-9_-]+)\s*$/);
  if (classMatch) {
    className = classMatch[2]!;
    rest = classMatch[1]!.trim();
  }

  if (rest.length === 0) return { id, label: id, labelRuns: [{ text: id }], shape: 'rect', className };

  const atShape = parseAtShapeSyntax(rest);
  if (atShape) {
    return {
      id,
      label: atShape.label ?? id,
      labelRuns: atShape.labelRuns ?? [{ text: id }],
      shape: atShape.shape,
      className,
    };
  }

  const bracketed = matchShapeSyntax(rest);
  if (bracketed) return { id, ...bracketed, className };

  // `A[Label]@{ shape: circle }`: bracket syntax, then properties whose shape wins over the brackets'.
  const withProps = rest.match(/^(.*[\])}])\s*(@\{[^{}]*\})$/);
  if (!withProps) return null;
  const base = matchShapeSyntax(withProps[1]!);
  const props = parseAtShapeSyntax(withProps[2]!);
  if (!base || !props) return null;
  return {
    id,
    label: props.label ?? base.label,
    labelRuns: props.labelRuns ?? base.labelRuns,
    shape: props.shape,
    className,
  };
}

interface ChainEdge {
  from: string;
  to: string;
  fromLabel: string;
  fromLabelRuns: LabelToken[];
  toLabel: string;
  toLabelRuns: LabelToken[];
  fromShape: NodeShape;
  toShape: NodeShape;
  fromClass: string | null;
  toClass: string | null;
  type: EdgeType;
  /** What of the link's look is not kept, to be warned about once. */
  note?: string;
  label: string | null;
  labelRuns: LabelToken[] | null;
}

/**
 * Try to match a mid-chain-label edge (`A-- text -->B`) starting at `start`,
 * where `line[start]` begins one of {@link MID_LABEL_FAMILIES}'s open
 * markers. Scans forward for that family's closing marker, itself only at
 * bracket depth 0 so a label can't swallow an unrelated later operator
 * through a stray bracket. Returns `null` if no closing marker follows
 * (e.g. a bare trailing `--` that isn't actually an edge).
 */
function matchMidLabelEdge(
  line: string,
  start: number,
): { type: EdgeType; note?: string; end: number; label: string; labelRuns: LabelToken[] } | null {
  const family = MID_LABEL_FAMILIES.find((f) => line.startsWith(f.open, start));
  if (!family) return null;
  let depth = 0;
  let j = start + family.open.length;
  while (j < line.length) {
    if (depth === 0) {
      const closing = matchClosing(line, j, family);
      if (closing) {
        const parsed = parseLabel(stripQuotedLabel(line.slice(start + family.open.length, j).trim()));
        const { type, note, length } = closing;
        return { type, ...(note ? { note } : {}), end: j + length, label: parsed.text, labelRuns: parsed.runs };
      }
    }
    const ch = line[j]!;
    if (ch === '[' || ch === '(' || ch === '{') depth++;
    else if (ch === ']' || ch === ')' || ch === '}') depth = Math.max(0, depth - 1);
    j++;
  }
  return null;
}

/**
 * Parse a line as one or more edge statements: a plain `A --> B`, a labeled
 * `A -->|Yes| B` or `A-- Yes -->B`, a same-line chain (`A --> B --> C`),
 * and/or fan-out/fan-in via `&` (`A --> B & C`, `A & B --> C`). Returns
 * `null` if the line has no recognizable edge operator at all (so the caller
 * can fall back to treating it as a bare node declaration).
 *
 * Operators are only matched at bracket depth 0, so a node label containing
 * a literal `---`-like sequence (`A[Step 1 --- Step 2]`) is never mistaken
 * for an edge operator — the scanner tracks `[`/`(`/`{` nesting the same way
 * {@link joinBracketContinuations} does.
 */
function parseEdgeChain(line: string): ChainEdge[] | null {
  const matches: Array<{
    type: EdgeType;
    note?: string;
    start: number;
    end: number;
    label: string | null;
    labelRuns: LabelToken[] | null;
  }> = [];
  let depth = 0;
  let i = 0;
  while (i < line.length) {
    if (depth === 0) {
      let op: { type: EdgeType; note?: string; length: number } | null = null;
      for (const matcher of EDGE_OPERATORS) {
        const length = matcher.match(line, i);
        if (length !== null) {
          op = { type: matcher.type, ...(matcher.note ? { note: matcher.note } : {}), length };
          break;
        }
      }
      if (op) {
        let end = i + op.length;
        let label: string | null = null;
        let labelRuns: LabelToken[] | null = null;
        // `-->|label|` and `--> |label|` alike.
        const labelMatch = line.slice(end).match(/^\s*\|([^|]*)\|/);
        if (labelMatch) {
          const parsed = parseLabel(stripQuotedLabel(labelMatch[1]!.trim()));
          label = parsed.text;
          labelRuns = parsed.runs;
          end += labelMatch[0].length;
        }
        matches.push({ type: op.type, ...(op.note ? { note: op.note } : {}), start: i, end, label, labelRuns });
        i = end;
        continue;
      }
      const mid = matchMidLabelEdge(line, i);
      if (mid) {
        const { type, note, end, label, labelRuns } = mid;
        matches.push({ type, ...(note ? { note } : {}), start: i, end, label, labelRuns });
        i = mid.end;
        continue;
      }
    }
    const ch = line[i]!;
    if (ch === '[' || ch === '(' || ch === '{') depth++;
    else if (ch === ']' || ch === ')' || ch === '}') depth = Math.max(0, depth - 1);
    i++;
  }
  if (matches.length === 0) return null;

  const segments: string[] = [];
  let cursor = 0;
  for (const m of matches) {
    segments.push(line.slice(cursor, m.start));
    cursor = m.end;
  }
  segments.push(line.slice(cursor));

  const nodeLists = segments.map((seg) => parseNodeList(seg));
  if (nodeLists.some((list) => list === null)) return null;

  const edges: ChainEdge[] = [];
  for (let k = 0; k < matches.length; k++) {
    const leftList = nodeLists[k]!;
    const rightList = nodeLists[k + 1]!;
    const { type, note, label, labelRuns } = matches[k]!;
    for (const left of leftList) {
      for (const right of rightList) {
        edges.push({
          from: left.id,
          to: right.id,
          fromLabel: left.label,
          fromLabelRuns: left.labelRuns,
          toLabel: right.label,
          toLabelRuns: right.labelRuns,
          fromShape: left.shape,
          toShape: right.shape,
          fromClass: left.className,
          toClass: right.className,
          type,
          ...(note ? { note } : {}),
          label,
          labelRuns,
        });
      }
    }
  }
  return edges;
}

/** Split a node-list segment (`A & B & C`) into individual node references. */
function parseNodeList(
  segment: string,
): Array<{ id: string; label: string; labelRuns: LabelToken[]; shape: NodeShape; className: string | null }> | null {
  const parts = splitTopLevelAmpersand(segment);
  if (parts.length === 0) return null;
  const refs: Array<{ id: string; label: string; labelRuns: LabelToken[]; shape: NodeShape; className: string | null }> =
    [];
  for (const part of parts) {
    const ref = parseNodeRef(part);
    if (!ref) return null;
    refs.push(ref);
  }
  return refs;
}

/**
 * Split on `&` outside bracket nesting, so `&` inside a node's label text
 * (`A["Tom & Jerry"]`) isn't mistaken for the fan-out/fan-in list separator.
 */
function splitTopLevelAmpersand(segment: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i]!;
    if (ch === '[' || ch === '(' || ch === '{') depth++;
    else if (ch === ']' || ch === ')' || ch === '}') depth = Math.max(0, depth - 1);
    // Glued between two id characters (`embed&save`), `&` is part of the id, as in Mermaid.
    if (ch === '&' && depth === 0 && (/[\s\])}]/.test(segment[i - 1] ?? ' ') || /\s/.test(segment[i + 1] ?? ' '))) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts.map((p) => p.trim()).filter((p) => p.length > 0);
}

/** Error thrown for structurally invalid Mermaid input. */
export class MermaidParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MermaidParseError';
  }
}
