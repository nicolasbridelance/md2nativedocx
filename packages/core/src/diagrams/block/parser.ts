/**
 * Parser for Mermaid `block-beta`: `columns N`, blocks with the common shape
 * delimiters and an optional `:span`, `space` / `space:N`, nested
 * `block:id:span ... end` groups, links (`a --> b`, `a -- "text" --> b`,
 * `---`, `-.->`, `==>`), `style`, `classDef`, `class` and `:::name`.
 * Forgiving like the other parsers: an unrecognized line is a warning, never
 * a throw. Capped (hostile input) at 500 blocks, 200 links, nesting depth 8
 * and 24 columns; frontmatter is skipped with one warning. Every shape
 * Mermaid reads is kept, block arrows with their directions.
 */

import type { BlockArrowDirection, BlockCell, BlockDiagram, BlockLink, BlockShape, BlockStyle } from './types.js';
import { extractNodeStyle, parseCssStyleProps } from '../../parser/css-style.js';
import { withEntities } from '../../parser/entities.js';
import { parseLabel } from '../../parser/label.js';
import type { LabelToken } from '../../types.js';

export interface BlockParseResult {
  ast: BlockDiagram;
  warnings: string[];
}

const MAX_BLOCKS = 500;
const MAX_LINKS = 200;
const MAX_DEPTH = 8;
const MAX_COLUMNS = 24;
const MAX_SPAN = 24;

/**
 * Opening delimiters, longest first, each with its closing ones and the shape each pair makes (Mermaid's
 * `typeStr2Type`: `[/ /]` leans right, `[/ \]` is a trapezoid, and so on).
 */
const SHAPES: Array<{ open: string; close: Array<{ text: string; shape: BlockShape }> }> = [
  { open: '(((', close: [{ text: ')))', shape: 'doubleCircle' }] },
  { open: '((', close: [{ text: '))', shape: 'circle' }] },
  { open: '([', close: [{ text: '])', shape: 'stadium' }] },
  { open: '[(', close: [{ text: ')]', shape: 'cylinder' }] },
  { open: '[[', close: [{ text: ']]', shape: 'subroutine' }] },
  { open: '[/', close: [{ text: '/]', shape: 'parallelogram' }, { text: '\\]', shape: 'trapezoid' }] },
  { open: '[\\', close: [{ text: '\\]', shape: 'parallelogramAlt' }, { text: '/]', shape: 'trapezoidAlt' }] },
  { open: '<[', close: [{ text: ']>', shape: 'blockArrow' }] },
  { open: '{{', close: [{ text: '}}', shape: 'hexagon' }] },
  { open: '{', close: [{ text: '}', shape: 'diamond' }] },
  { open: '(', close: [{ text: ')', shape: 'round' }] },
  { open: '>', close: [{ text: ']', shape: 'asymmetric' }] },
  { open: '[', close: [{ text: ']', shape: 'rect' }] },
];

/** Block arrow directions in the order Mermaid keeps them; `x` and `y` stand for two each. */
const ARROW_DIRECTIONS: readonly BlockArrowDirection[] = ['right', 'left', 'up', 'down'];
const ARROW_PAIRS: Readonly<Record<string, readonly BlockArrowDirection[]>> = { x: ['right', 'left'], y: ['up', 'down'] };

const ID_CHAR = /[A-Za-z0-9_.-]/;
/**
 * A link operator as Mermaid's block lexer reads one: an optional `<`, a line (`--` and more `-`, `==` and
 * more `=`, or dotted `-.-` / `.-` with any number of dots), then an optional end mark (`>`, `x`, `o`).
 */
const LINK_OPERATOR = String.raw`(<?)(--+|==+|-?\.+-)([>xo]?)`;
const LINK = new RegExp(String.raw`^(.*?)\s*${LINK_OPERATOR}\s*(.*)$`, 'd');
/**
 * `a -- "text" --> b`: the label between an opening `--`, `==` or `-.` and the operator. Unquoted, the label
 * cannot start with a stroke, so `a ----> b` stays one long operator.
 */
const LABELLED_LINK = new RegExp(String.raw`^(.*?)\s*(<?)(?:--|==|-\.)\s*("[^"]*"|'[^']*'|[^\s"'=.>-].*?)\s*${LINK_OPERATOR}\s*(.*)$`, 'd');

/** A link line split at its operator, or undefined when the line holds none (outside quoted text). */
interface LinkParts {
  left: string;
  right: string;
  label?: string;
  arrowAtFrom: boolean;
  /** The operator's line: `--…`, `==…` or dotted. */
  line: string;
  /** Its end mark: `>`, `x`, `o` or empty. */
  end: string;
}

/**
 * Split a link line. Quoted text is blanked before matching, so a `--` inside a label (`a["x -- y"]`) is no
 * operator; the parts are then cut from the line as written.
 */
function splitLink(line: string): LinkParts | undefined {
  const masked = line.replace(/"[^"]*"|'[^']*'/g, (q) => `${q[0]}${' '.repeat(q.length - 2)}${q[0]}`);
  const cut = (m: RegExpExecArray, group: number): string => {
    const at = m.indices?.[group];
    return at ? line.slice(at[0], at[1]) : '';
  };
  const labelled = LABELLED_LINK.exec(masked);
  if (labelled) {
    return {
      left: cut(labelled, 1),
      label: unquote(cut(labelled, 3)),
      arrowAtFrom: labelled[2] === '<',
      line: labelled[5] ?? '',
      end: labelled[6] ?? '',
      right: cut(labelled, 7),
    };
  }
  const plain = LINK.exec(masked);
  if (!plain) return undefined;
  return { left: cut(plain, 1), arrowAtFrom: plain[2] === '<', line: plain[3] ?? '', end: plain[4] ?? '', right: cut(plain, 5) };
}

function unquote(s: string): string {
  const t = s.trim();
  const q = t[0];
  if ((q === '"' || q === "'") && t.length >= 2 && t.endsWith(q)) return t.slice(1, -1);
  return t;
}

/**
 * A label as Mermaid shows it, its text being HTML: plain text and rich text (`parseLabel`: `<br/>` a break,
 * `<b>` / `<i>` emphasis). Read while `withEntities` still holds the entities, so `&lt;b&gt;` stays text.
 */
function richLabel(raw: string): { label: string; labelRuns: LabelToken[] } {
  const { text, runs } = parseLabel(raw);
  return { label: text, labelRuns: runs };
}

function newCell(kind: BlockCell['kind'], id: string | undefined, label: string, shape: BlockShape, span: number): BlockCell {
  return { kind, ...(id !== undefined ? { id } : {}), label, shape, span, style: {}, children: [] };
}

/**
 * `fill:#f9f,stroke:#333,color:#fff` -> validated colors (hex or CSS name, through the reader every type
 * shares); others dropped. A `;` closing a property is not part of its value: Mermaid drops it too
 * (`addStyleClass`), so `stroke:#333;` is a colour.
 */
function parseStyle(text: string): BlockStyle {
  const props = parseCssStyleProps(
    text
      .split(',')
      .map((part) => part.replace(/;\s*$/, ''))
      .join(','),
  );
  const { fill, stroke, color } = extractNodeStyle(props);
  return { ...(fill ? { fill } : {}), ...(stroke ? { stroke } : {}), ...(color ? { color } : {}) };
}

/**
 * The directions of a block arrow, `(right)` or `(x, down)`, each once and in Mermaid's order. A word that
 * is no direction is reported in `unknown`.
 */
function readArrowDirections(text: string): { directions: BlockArrowDirection[]; unknown: string[] } {
  const wanted = new Set<BlockArrowDirection>();
  const unknown: string[] = [];
  for (const word of text.split(',').map((w) => w.trim().toLowerCase())) {
    if (word === '') continue;
    const pair = ARROW_PAIRS[word];
    if (pair) for (const d of pair) wanted.add(d);
    else if ((ARROW_DIRECTIONS as readonly string[]).includes(word)) wanted.add(word as BlockArrowDirection);
    else unknown.push(word);
  }
  return { directions: ARROW_DIRECTIONS.filter((d) => wanted.has(d)), unknown };
}

interface Token {
  id: string;
  label?: string;
  shape: BlockShape;
  arrowDirections?: BlockArrowDirection[];
  /** Words in a block arrow's direction list that are no direction. */
  unknownDirections?: string[];
  span: number;
  cls?: string;
}

/** Read one block token (`id`, optional shape, `:span`, `:::class`) from `s` at `pos`. */
function readToken(s: string, pos: number): { token: Token; next: number } | undefined {
  let i = pos;
  while (i < s.length && ID_CHAR.test(s[i] ?? '')) i++;
  if (i === pos) return undefined;
  const id = s.slice(pos, i);
  let label: string | undefined;
  let shape: BlockShape = 'rect';
  let arrow: { directions: BlockArrowDirection[]; unknown: string[] } | undefined;
  for (const def of SHAPES) {
    if (!s.startsWith(def.open, i)) continue;
    const start = i + def.open.length;
    let end = -1;
    let close: { text: string; shape: BlockShape } | undefined;
    const q = s[start];
    const from = q === '"' || q === "'" ? ((s.indexOf(q, start + 1) + 1) || start) : start;
    for (const c of def.close) {
      const at = s.indexOf(c.text, from);
      if (at >= 0 && (end < 0 || at < end)) {
        end = at;
        close = c;
      }
    }
    if (end < 0 || !close) continue;
    label = unquote(s.slice(start, end));
    shape = close.shape;
    i = end + close.text.length;
    // Arrow block direction suffix: `<["x"]>(right)`, `<["x"]>(x, down)`.
    if (shape === 'blockArrow') {
      const m = s.slice(i).match(/^\(([^)]*)\)/);
      if (m) i += m[0].length;
      arrow = readArrowDirections(m?.[1] ?? '');
    }
    break;
  }
  let span = 1;
  const sm = s.slice(i).match(/^:(\d+)(?!:)/);
  if (sm) {
    span = Math.min(MAX_SPAN, Math.max(1, Number(sm[1])));
    i += sm[0].length;
  }
  let cls: string | undefined;
  const cm = s.slice(i).match(/^:::([A-Za-z0-9_-]+)/);
  if (cm) {
    cls = cm[1];
    i += cm[0].length;
  }
  const cell: Token = { id, ...(label !== undefined ? { label } : {}), shape, span, ...(cls ? { cls } : {}) };
  if (arrow) {
    cell.arrowDirections = arrow.directions;
    if (arrow.unknown.length > 0) cell.unknownDirections = arrow.unknown;
  }
  return { token: cell, next: i };
}

/**
 * A group's opening line: `block` alone, or `block:id`, with a title in any block delimiter and a span after
 * it (`block:g["Title"]:2`, Mermaid's order; it refuses `block:g:2["Title"]`). Undefined for any other line.
 */
function readGroupHead(line: string): { id?: string; label: string; span: number } | undefined {
  if (/^block\s*$/i.test(line)) return { label: '', span: 1 };
  const head = /^block\s*:\s*/i.exec(line);
  if (!head) return undefined;
  const read = readToken(line, head[0].length);
  if (!read || line.slice(read.next).trim() !== '') return undefined;
  return { id: read.token.id, label: read.token.label ?? '', span: read.token.span };
}

export const parseBlock = withEntities(parseBlockSource, { html: true });

function parseBlockSource(text: string): BlockParseResult {
  const warnings: string[] = [];
  const root: BlockCell = newCell('group', undefined, '', 'rect', 1);
  const links: BlockLink[] = [];
  const byId = new Map<string, BlockCell>();
  const classDefs = new Map<string, BlockStyle>();
  const pendingClasses: Array<{ id: string; cls: string }> = [];
  const stack: BlockCell[] = [root];
  let count = 0;
  let inFrontmatter = false;
  let sawHeader = false;
  let warnedFrontmatter = false;
  let warnedBlocks = false;
  let warnedLinks = false;
  let warnedDepth = false;

  const current = (): BlockCell => stack[stack.length - 1] as BlockCell;

  /** Define or update a block in the current group. */
  const place = (t: Token): BlockCell | undefined => {
    if (t.unknownDirections) warnings.push(`Block arrow ${t.id}: direction(s) ignored, not right/left/up/down/x/y: ${t.unknownDirections.join(', ')}`);
    if (t.arrowDirections?.length === 0) warnings.push(`Block arrow ${t.id} has no direction (Mermaid requires one, as in <["text"]>(right)); drawn as a rectangle.`);
    const existing = byId.get(t.id);
    if (existing) {
      if (t.label !== undefined) Object.assign(existing, richLabel(t.label));
      if (t.label !== undefined || t.shape !== 'rect') {
        existing.shape = t.shape;
        if (t.arrowDirections) existing.arrowDirections = t.arrowDirections;
        else delete existing.arrowDirections;
      }
      return existing;
    }
    if (count >= MAX_BLOCKS) {
      if (!warnedBlocks) warnings.push(`Block diagram limited to ${MAX_BLOCKS} blocks; the rest were ignored.`);
      warnedBlocks = true;
      return undefined;
    }
    count++;
    const isSpace = t.id === 'space' && t.label === undefined;
    const cell = newCell(isSpace ? 'space' : 'block', isSpace ? undefined : t.id, t.label ?? t.id, t.shape, t.span);
    if (t.label !== undefined && !isSpace) Object.assign(cell, richLabel(t.label));
    if (t.arrowDirections) cell.arrowDirections = t.arrowDirections;
    current().children.push(cell);
    if (!isSpace) byId.set(t.id, cell);
    return cell;
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('%%')) continue;

    if (line === '---' && !sawHeader) {
      inFrontmatter = !inFrontmatter;
      if (!warnedFrontmatter) {
        warnings.push('Block diagram frontmatter/config is not supported and was ignored.');
        warnedFrontmatter = true;
      }
      continue;
    }
    if (inFrontmatter) continue;
    if (!sawHeader) {
      sawHeader = true;
      if (/^block(?:-beta)?\b/i.test(line)) continue;
    }

    const cols = line.match(/^columns\s+(\d+|auto)\s*$/i);
    if (cols) {
      const n = (cols[1] ?? '').toLowerCase() === 'auto' ? undefined : Math.min(MAX_COLUMNS, Math.max(1, Number(cols[1])));
      if (n !== undefined) current().columns = n;
      continue;
    }

    if (/^end\s*$/i.test(line)) {
      if (stack.length > 1) stack.pop();
      else warnings.push('Unmatched "end" ignored.');
      continue;
    }

    const group = readGroupHead(line);
    if (group) {
      if (stack.length > MAX_DEPTH) {
        if (!warnedDepth) warnings.push(`Block nesting limited to ${MAX_DEPTH} levels; deeper groups were flattened.`);
        warnedDepth = true;
        stack.push(current());
        continue;
      }
      const { id, label, span } = group;
      count++;
      const cell = newCell('group', id, '', 'rect', span);
      if (label !== '') Object.assign(cell, richLabel(label));
      current().children.push(cell);
      if (id) byId.set(id, cell);
      stack.push(cell);
      continue;
    }

    const style = line.match(/^style\s+([A-Za-z0-9_.-]+)\s+(.+)$/i);
    if (style) {
      const target = byId.get(style[1] ?? '');
      if (target) target.style = { ...target.style, ...parseStyle(style[2] ?? '') };
      else warnings.push(`style for unknown block ignored: ${style[1]}`);
      continue;
    }
    const classDef = line.match(/^classDef\s+([A-Za-z0-9_-]+)\s+(.+)$/i);
    if (classDef) {
      classDefs.set(classDef[1] ?? '', parseStyle(classDef[2] ?? ''));
      continue;
    }
    const classAssign = line.match(/^class\s+([A-Za-z0-9_.,\s-]+?)\s+([A-Za-z0-9_-]+)$/i);
    if (classAssign) {
      for (const id of (classAssign[1] ?? '').split(',')) if (id.trim()) pendingClasses.push({ id: id.trim(), cls: classAssign[2] ?? '' });
      continue;
    }

    // Link line: `a --> b`, `a -- "text" --> b`, `a-->b`, `a <==> b`.
    const link = splitLink(line);
    if (link) {
      let { right, label } = link;
      // `a -->|text| b`: a flowchart label, which Mermaid's block diagram does not read (it draws `|text|` as
      // blocks of its own). Drawn as the label the author meant, with a warning.
      const pipe = right.match(/^\|([^|]*)\|\s*(.*)$/);
      if (pipe) {
        label = unquote(pipe[1] ?? '');
        right = pipe[2] ?? '';
        warnings.push(`Link label "|${pipe[1] ?? ''}|" drawn as a label; Mermaid's block diagram reads only a -- "text" --> b and draws it as blocks: ${line}`);
      }
      const a = readToken(link.left.trim(), 0);
      const b = readToken(right.trim(), 0);
      if (!a || !b) {
        warnings.push(`Unsupported link ignored: ${line}`);
        continue;
      }
      place(a.token);
      place(b.token);
      if (links.length >= MAX_LINKS) {
        if (!warnedLinks) warnings.push(`Block diagram limited to ${MAX_LINKS} links; the rest were ignored.`);
        warnedLinks = true;
        continue;
      }
      const toMarker = link.end === 'x' ? 'cross' : link.end === 'o' ? 'circle' : undefined;
      links.push({
        from: a.token.id,
        to: b.token.id,
        ...(label ? richLabel(label) : {}),
        arrow: link.end !== '',
        ...(toMarker ? { toMarker } : {}),
        ...(link.arrowAtFrom ? { arrowAtFrom: true } : {}),
        dashed: link.line.includes('.'),
        ...(link.line.startsWith('=') ? { thick: true } : {}),
      });
      continue;
    }

    // A row of blocks.
    let pos = 0;
    let any = false;
    while (pos < line.length) {
      while (pos < line.length && /\s/.test(line[pos] ?? '')) pos++;
      if (pos >= line.length) break;
      const read = readToken(line, pos);
      if (!read) {
        warnings.push(`Unsupported text ignored: ${line.slice(pos)}`);
        break;
      }
      any = true;
      const cell = place(read.token);
      if (cell && read.token.span > 1) cell.span = read.token.span;
      if (cell && read.token.cls) pendingClasses.push({ id: read.token.id, cls: read.token.cls });
      pos = read.next;
    }
    if (!any) continue;
  }

  for (const { id, cls } of pendingClasses) {
    const target = byId.get(id);
    const def = classDefs.get(cls);
    if (target && def) target.style = { ...def, ...target.style };
  }
  if (stack.length > 1) warnings.push('Unclosed block group; closed automatically.');

  return { ast: { root, links }, warnings };
}
