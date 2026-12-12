/**
 * Where each box, arrow and style of a Mermaid flowchart is in its source, for the merge of Word's edits (ADR 0015).
 *
 * The core's parser says what a flowchart means, not where it says it. This one keeps the offsets, and only what an
 * edit needs: a statement it does not recognise is left alone (`kind: 'other'`), so nothing it misses is ever
 * rewritten. The same scan reads the author's source and the sources this project writes from Word.
 */

/** Closing brackets of each opening one, longest first. @type {ReadonlyArray<[string, string[]]>} */
const SHAPES = [
  ['(((', [')))']],
  ['((', ['))']],
  ['([', ['])']],
  ['[[', [']]']],
  ['[(', [')]']],
  ['{{', ['}}']],
  ['[/', ['/]', '\\]']],
  ['[\\', ['\\]', '/]']],
  ['(-', ['-)']],
  ['[', [']']],
  ['(', [')']],
  ['{', ['}']],
  ['>', [']']],
];

/** An id as the core reads one: a hyphen or `=` only where it does not begin an arrow. */
const ID = /(?:[\p{L}\p{M}\p{N}_.!#$%'*+?`\\/]|-(?![>.-])|=(?!=)|(?<!:):(?!:))+/uy;
const EDGE_ID = /[A-Za-z_][\w-]*@(?=[<ox]?(?:--|==|-\.|~~~))/y;
const LINK = /[<ox]?(?:-{2,}[->ox]|={2,}[=>ox]|-\.+-[>ox]?)|~{3,}/y;
/** An arrow with its text in the middle: `-- text -->`, `== text ==>`, `-. text .->`. */
const TEXT_LINK = /([<ox]?(?:--|==|-\.)[ \t]*)((?:"[^"\n]*"|[^\s"][^\n]*?))([ \t]*(?:-{2,}[->ox]|={2,}[=>ox]|\.+-[>ox]?))/y;

/**
 * @typedef {{ start: number, end: number }} Span
 * @typedef {Span & { text: string }} Label The text as written, its quotes left out of both.
 * @typedef {Span & { id: string, label?: Label, shape?: Span, open?: string, classed: boolean }} NodeRef `shape`:
 *   the brackets or `@{…}` with the label; `open`: its brackets (`[]`, `{{}}`) or the `@{…}` shape's name.
 * @typedef {Span & { nodes: NodeRef[] }} Group Nodes joined by `&`.
 * @typedef {Span & { arrow: string, label?: Label, labelled?: Span }} Link `labelled`: the label with its bars.
 * @typedef {Span & { kind: 'edges' | 'subgraph' | 'end' | 'style' | 'class' | 'click' | 'linkStyle' | 'header' | 'other',
 *   scope: number, groups: Group[], links: Link[], text: string }} Statement `scope`: the subgraph it is in, as an
 *   index of `subgraphs`, or -1.
 * @typedef {{ id: string, title: string, label: Label, statement: Statement }} Subgraph
 * @typedef {{ from: string, to: string, label: string, arrow: string, link: Link, statement: Statement }} Edge
 * @typedef {{ id: string, label: string, ref: NodeRef, open: string, scope: number, colours: Map<string, string> }} Node
 *   `ref`: where its label is, else where it is first met; `colours`: from its `style` statements.
 * @typedef {{ statements: Statement[], nodes: Map<string, Node>, edges: Edge[], subgraphs: Subgraph[] }} Scan
 */

/** True for a source whose first statement is a flowchart's. @param {string} source */
export function isFlowchart(source) {
  return /^\s*(?:---\n[\s\S]*?\n[ \t]*---[ \t]*\n\s*)?(?:%%[^\n]*\n\s*)*(?:graph|flowchart)\b/.test(source);
}

/**
 * The statements of a source, as spans: ended by a line end or a `;`, a quoted text kept whole, comments left out.
 * @param {string} source @returns {Span[]}
 */
function statementSpans(source) {
  /** @type {Span[]} */
  const spans = [];
  const front = /^\s*---\n[\s\S]*?\n[ \t]*---[ \t]*(?=\n)/.exec(source)?.[0].length ?? 0;
  let start = front;
  let depth = 0;
  let quoted = false;
  const push = (/** @type {number} */ end) => {
    const text = source.slice(start, end);
    if (text.trim()) spans.push({ start: start + (text.length - text.trimStart().length), end: start + text.trimEnd().length });
    depth = 0;
  };
  for (let i = front; i < source.length; i++) {
    const c = source[i];
    if (c === '"') quoted = !quoted;
    else if (c === '\n') {
      if (quoted) {
        // A quoted text may run over lines (a markdown string); a lone quote must not swallow the rest.
        const close = source.indexOf('"', i);
        if (close >= 0 && source.slice(i, close).split('\n').length <= 20) continue;
        quoted = false;
      }
      push(i);
      start = i + 1;
    } else if (!quoted) {
      if ('[({'.includes(c)) depth++;
      else if ('])}'.includes(c) && depth > 0) depth--;
      else if (c === ';' && depth === 0) {
        push(i);
        start = i + 1;
      } else if (c === '%' && source[i + 1] === '%' && depth === 0 && (i === start || /\s/.test(source[i - 1]))) {
        push(i);
        const lineEnd = source.indexOf('\n', i);
        i = lineEnd < 0 ? source.length : lineEnd;
        start = i + 1;
      }
    }
  }
  if (start < source.length) push(source.length);
  return spans;
}

/**
 * The label between two offsets, its spaces and quotes left out.
 * @param {string} source @param {number} start @param {number} end @returns {Label}
 */
function labelAt(source, start, end) {
  while (start < end && /\s/.test(source[start])) start++;
  while (end > start && /\s/.test(source[end - 1])) end--;
  if (end - start >= 2 && source[start] === '"' && source[end - 1] === '"') {
    start++;
    end--;
  }
  return { start, end, text: source.slice(start, end) };
}

/** @param {string} source @param {number} at @param {number} limit */
function skipBlank(source, at, limit) {
  while (at < limit && /\s/.test(source[at])) at++;
  return at;
}

/** @param {RegExp} sticky @param {string} source @param {number} at @param {number} limit */
function matchAt(sticky, source, at, limit) {
  sticky.lastIndex = at;
  const m = sticky.exec(source);
  return m && at + m[0].length <= limit ? m : null;
}

/** A node at `at`, or null. @param {string} source @param {number} at @param {number} limit @returns {NodeRef | null} */
function nodeAt(source, at, limit) {
  const id = matchAt(ID, source, at, limit)?.[0];
  if (!id) return null;
  let end = at + id.length;
  /** @type {NodeRef} */
  const node = { id, start: at, end, classed: false };
  const shapeStart = skipBlank(source, end, limit);
  const brackets = SHAPES.find(([open]) => source.startsWith(open, shapeStart));
  if (source.startsWith('@{', end)) {
    const props = /^@\{(?:"[^"]*"|[^"}])*\}/.exec(source.slice(end, limit))?.[0];
    if (!props) return null;
    node.shape = { start: end, end: end + props.length };
    node.open = /\bshape\s*:\s*"?([\w-]+)/.exec(props)?.[1] ?? '';
    const label = /\blabel\s*:\s*("[^"]*"|[^,}]*)/.exec(props);
    if (label) {
      const labelEnd = end + label.index + label[0].length;
      node.label = labelAt(source, labelEnd - label[1].length, labelEnd);
    }
    end = node.shape.end;
  } else if (brackets && shapeStart < limit) {
    const [open, closings] = brackets;
    const inner = shapeStart + open.length;
    const text = skipBlank(source, inner, limit);
    // A quoted label ends at its quote, whatever brackets it holds.
    const from = source[text] === '"' ? source.indexOf('"', text + 1) + 1 : inner;
    if (source[text] === '"' && from === 0) return null;
    const closes = closings.map((c) => ({ c, i: source.indexOf(c, from) })).filter(({ c, i }) => i >= 0 && i + c.length <= limit);
    if (closes.length === 0) return null;
    const close = closes.reduce((a, b) => (b.i < a.i ? b : a));
    end = close.i + close.c.length;
    node.shape = { start: shapeStart, end };
    node.open = `${open}${close.c}`;
    node.label = labelAt(source, inner, close.i);
  }
  const cls = /^\s*:::\s*[\w-]+/.exec(source.slice(end, limit))?.[0];
  if (cls) {
    node.classed = true;
    end += cls.length;
  }
  node.end = end;
  return node;
}

/** Nodes joined by `&`, or null. @param {string} source @param {number} at @param {number} limit @returns {Group | null} */
function groupAt(source, at, limit) {
  /** @type {NodeRef[]} */
  const nodes = [];
  for (;;) {
    const node = nodeAt(source, skipBlank(source, at, limit), limit);
    if (!node) return null;
    nodes.push(node);
    const next = skipBlank(source, node.end, limit);
    if (next >= limit || source[next] !== '&') return { start: nodes[0].start, end: node.end, nodes };
    at = next + 1;
  }
}

/** An arrow with its label, or null. @param {string} source @param {number} at @param {number} limit @returns {Link | null} */
function linkAt(source, at, limit) {
  const start = at;
  at += matchAt(EDGE_ID, source, at, limit)?.[0].length ?? 0;
  const plain = matchAt(LINK, source, at, limit);
  if (plain) {
    const end = at + plain[0].length;
    const bars = /^\s*\|("[^"]*"|[^|]*)\|/.exec(source.slice(end, limit));
    if (!bars) return { start, end, arrow: plain[0] };
    const labelEnd = end + bars[0].length - 1;
    return {
      start,
      end: labelEnd + 1,
      arrow: plain[0],
      label: labelAt(source, labelEnd - bars[1].length, labelEnd),
      labelled: { start: end, end: labelEnd + 1 },
    };
  }
  const text = matchAt(TEXT_LINK, source, at, limit);
  if (!text) return null;
  const from = at + text[1].length;
  return { start, end: at + text[0].length, arrow: `${text[1].trim()}${text[3].trim()}`, label: labelAt(source, from, from + text[2].length) };
}

/** The colours of a `style` statement, `#rgb` as `#rrggbb`. @param {string} text @returns {Map<string, string>} */
function styleColours(text) {
  return new Map(
    [...text.matchAll(/\b(fill|stroke)\s*:\s*([^,;\s]+)/g)].map((m) => {
      const short = /^#([0-9a-f]{3})$/i.exec(m[2])?.[1];
      return [m[1], (short ? `#${[...short].map((c) => c + c).join('')}` : m[2]).toLowerCase()];
    }),
  );
}

/** The id a `style` or `click` statement is about. @param {Statement} statement */
export const styledId = (statement) => /^\w+\s+(\S+)/.exec(statement.text)?.[1] ?? '';

/**
 * @param {string} source A flowchart, without its fence, LF line ends.
 * @returns {Scan}
 */
export function scanFlowchart(source) {
  /** @type {Scan} */
  const scan = { statements: [], nodes: new Map(), edges: [], subgraphs: [] };
  /** @type {number[]} */
  const open = [];
  for (const { start, end } of statementSpans(source)) {
    const text = source.slice(start, end);
    /** @type {Statement} */
    const statement = { start, end, kind: 'other', scope: open[open.length - 1] ?? -1, groups: [], links: [], text };
    scan.statements.push(statement);
    const word = /^(?:(graph|flowchart|subgraph|style|linkStyle|classDef|class|click|direction|accTitle|accDescr)(?![\w-])|end$)/.exec(text)?.[0];
    if (word === 'graph' || word === 'flowchart') statement.kind = 'header';
    else if (word === 'style' || word === 'class' || word === 'click' || word === 'linkStyle') statement.kind = word;
    else if (word === 'end') {
      statement.kind = 'end';
      open.pop();
    } else if (word === 'subgraph') {
      statement.kind = 'subgraph';
      const head = start + (/^subgraph\s*/.exec(text)?.[0].length ?? 0);
      const bracketed = /^([\w-]+)\s*\[([\s\S]*)\]$/.exec(source.slice(head, end));
      const label = bracketed ? labelAt(source, end - 1 - bracketed[2].length, end - 1) : labelAt(source, head, end);
      scan.subgraphs.push({ id: bracketed?.[1] ?? label.text, title: label.text, label, statement });
      open.push(scan.subgraphs.length - 1);
    } else if (!word) {
      /** @type {Group[]} */
      const groups = [];
      /** @type {Link[]} */
      const links = [];
      let at = start;
      for (;;) {
        const group = groupAt(source, at, end);
        if (!group) break;
        groups.push(group);
        at = skipBlank(source, group.end, end);
        const link = at < end ? linkAt(source, at, end) : null;
        if (!link) break;
        links.push(link);
        at = link.end;
      }
      if (groups.length === links.length + 1 && at >= end) Object.assign(statement, { kind: 'edges', groups, links });
    }
  }

  for (const statement of scan.statements) {
    for (const ref of statement.groups.flatMap((g) => g.nodes)) {
      const known = scan.nodes.get(ref.id);
      if (!known) {
        scan.nodes.set(ref.id, { id: ref.id, label: ref.label?.text ?? ref.id, ref, open: ref.open ?? '[]', scope: statement.scope, colours: new Map() });
        continue;
      }
      if (ref.shape) Object.assign(known, { label: ref.label?.text ?? known.label, ref, open: ref.open ?? known.open });
      if (known.scope < 0) known.scope = statement.scope;
    }
    statement.links.forEach((link, i) => {
      for (const a of statement.groups[i].nodes) {
        for (const b of statement.groups[i + 1].nodes) scan.edges.push({ from: a.id, to: b.id, label: link.label?.text ?? '', arrow: link.arrow, link, statement });
      }
    });
  }
  for (const statement of scan.statements) {
    const node = statement.kind === 'style' ? scan.nodes.get(styledId(statement)) : undefined;
    if (node) for (const [key, value] of styleColours(statement.text)) node.colours.set(key, value);
  }
  return scan;
}

const ENTITIES = Object.freeze({ quot: '"', lt: '<', gt: '>', amp: '&', nbsp: ' ' });

/** What a label says, to compare two spellings of it: no markup, entities decoded, one space. @param {string} label */
export function plainLabel(label) {
  return label
    .replace(/^\s*`([\s\S]*)`\s*$/, '$1')
    .replace(/<br\s*\/?>|\\n/gi, ' ')
    .replace(/<\/?[a-z][^<>]*>/gi, '')
    .replace(/[#&]#?(?:(\d{1,7})|([a-z]+));/gi, (whole, code, name) =>
      code ? (Number(code) <= 0x10ffff ? String.fromCodePoint(Number(code)) : whole) : (ENTITIES[/** @type {keyof typeof ENTITIES} */ (name)] ?? whole),
    )
    .replace(/\*\*|__/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
