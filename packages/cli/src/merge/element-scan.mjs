/**
 * Where each element of a Mermaid sequence, class, state or ER diagram is written in its source, by the name its shapes
 * have in Word (`packages/core/src/translator/shape-names.ts`): `Order: class`, `3: message`, `2: relation label`.
 *
 * Two readings of one source. What the elements say comes from the core's own parsers, so it is exactly what is drawn.
 * Where they are comes from the scan here, which follows the same statements in the same order. The scan may miss or
 * misplace something: `element-edit.mjs` reads the source again with the core after each edit, and keeps the edit only
 * when it changed what it was meant to and nothing else.
 */

import { parseClassDiagram, parseErDiagram, parseSequence, parseStateDiagram } from '@md2nativedocx/core/internals';
import { escapeMermaid } from '../word/mermaid-text.mjs';

/**
 * @typedef {{ start: number, end: number, text: string }} Edit
 * @typedef {{ start: number, end: number }} Span
 * @typedef {{ start: number, end: number, text: string }} Statement
 * @typedef {'sequence' | 'class' | 'state' | 'er'} ElementType
 * @typedef {object} Place Where an element's text is written.
 * @property {(text: string) => Edit | null} write The edit that makes it say `text`; null when this syntax cannot.
 * @property {Edit} [drop] The edit that leaves the element without a text.
 * @typedef {{ items: Span[], write: (line: string, was: Span | undefined) => string | null }} Lines The members of a box,
 *   one a line; `write` gives the source of one.
 * @typedef {object} ElementScan
 * @property {Map<string, Place>} places By shape name.
 * @property {Map<string, Lines>} lines By shape name.
 * @property {Map<string, Span>} statements The statement of each message, relation, transition and note, by the name of
 *   its main shape.
 * @property {Map<string, Array<Span | Edit>>} boxes What speaks of one class, state or entity alone, by the name of its main
 *   shape: the statements to take out with it, and its name in a list (`class A,B hot`) as the edit that takes it out.
 * @property {Array<Span | undefined>} [items] The statement of each item of a sequence, in the order the core gives them.
 */

/** Which of the four types a source is, or null. @param {string} source @returns {ElementType | null} */
export function elementType(source) {
  const body = source.replace(/^\s*---[ \t]*\n[\s\S]*?\n[ \t]*---[ \t]*(?=\n)/, '');
  const first = body.split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('%%')) ?? '';
  if (/^sequenceDiagram\b/.test(first)) return 'sequence';
  if (/^classDiagram\b/.test(first)) return 'class';
  if (/^stateDiagram\b/.test(first)) return 'state';
  return /^erDiagram\b/.test(first) ? 'er' : null;
}

/**
 * A diagram as the core reads it, Mermaid or PlantUML: one AST for a type, whatever the language.
 * @typedef {{ type: 'sequence', ast: ReturnType<typeof parseSequence>['ast'] }
 *   | { type: 'class', ast: ReturnType<typeof parseClassDiagram>['ast'] }
 *   | { type: 'state', ast: ReturnType<typeof parseStateDiagram>['ast'] }
 *   | { type: 'er', ast: ReturnType<typeof parseErDiagram>['ast'] }} Parsed
 */

/** What each element of a Mermaid source says. @param {string} source @param {ElementType} type */
export function elementTexts(source, type) {
  if (type === 'sequence') return textsOf({ type, ast: parseSequence(source).ast });
  if (type === 'class') return textsOf({ type, ast: parseClassDiagram(source).ast });
  if (type === 'state') return textsOf({ type, ast: parseStateDiagram(source).ast });
  return textsOf({ type, ast: parseErDiagram(source).ast });
}

/**
 * What each element says, by shape name, as the core reads it; a line's is the two ends it joins. A participant's two
 * heads are one element. What no shape says but an edit must not move is there too, under names no shape has: the order
 * of the columns, the composite a state is in.
 * @param {Parsed} parsed @returns {Map<string, string>}
 */
export function textsOf(parsed) {
  /** @type {Map<string, string>} */
  const texts = new Map();
  const put = (/** @type {string | number} */ key, /** @type {string} */ role, /** @type {string | undefined} */ text) => {
    if (text !== undefined && text !== '') texts.set(`${String(key).replace(/\s+/g, ' ').trim()}: ${role}`, text);
  };
  if (parsed.type === 'sequence') {
    const { ast } = parsed;
    texts.set('columns', ast.participants.map((p) => p.id).join('\n'));
    put(1, 'title', ast.title);
    for (const p of ast.participants) put(p.id, 'participant', p.label);
    (ast.boxes ?? []).filter((b) => b.participants.length > 0).forEach((b, i) => put(i + 1, 'participant group', b.label));
    let [messages, notes, blocks] = [0, 0, 0];
    /** @type {Array<{ index: number, dividers: number }>} */
    const open = [];
    for (const item of ast.items) {
      if (item.type === 'message') {
        put(++messages, 'message arrow', `${item.from} ${item.to} ${item.head} ${item.dashed} ${item.activate} ${item.deactivate}`);
        put(messages, 'message', item.text);
      } else if (item.type === 'note') {
        put(++notes, 'note', item.text);
        put(notes, 'note line', `${item.placement} ${item.actors.join(' ')}`);
      } else if (item.type === 'blockStart') {
        open.push({ index: ++blocks, dividers: 0 });
        put(blocks, 'block kind', item.kind);
        put(blocks, 'block', item.label);
      } else if (item.type === 'blockElse') {
        const top = open[open.length - 1];
        if (top) put(`${top.index}.${++top.dividers}`, 'block', item.label);
      } else if (item.type === 'blockEnd') open.pop();
    }
  } else if (parsed.type === 'class') {
    const { ast } = parsed;
    const members = (/** @type {typeof ast.classes[number]['methods']} */ list) => list.map((m) => `${m.visibility ?? ''}${m.text}`).join('\n');
    for (const c of ast.classes) {
      put(c.id, 'class', c.label);
      put(c.id, 'annotation', c.annotations?.[0]);
      put(c.id, 'attributes', members(c.attributes));
      put(c.id, 'methods', members(c.methods));
    }
    for (const n of ast.namespaces ?? []) put(n.id, 'namespace', n.label);
    (ast.notes ?? []).forEach((n, i) => {
      put(i + 1, 'note', n.text);
      put(i + 1, 'note line', n.for);
    });
    (ast.interfaces ?? []).forEach((n, i) => put(i + 1, 'interface', n.label));
    ast.relationships.forEach((r, i) => {
      put(i + 1, 'relation', `${r.from} ${r.type} ${r.markerEnd} ${r.to}`);
      put(i + 1, 'relation label', r.label);
      put(i + 1, 'relation start', r.fromCardinality);
      put(i + 1, 'relation end', r.toCardinality);
    });
  } else if (parsed.type === 'state') {
    const { ast } = parsed;
    // The core numbers the `[*]` and the regions over the whole diagram: here they are known by the block they are in, so
    // that one taken out does not rename the others.
    const regions = new Map((ast.regions ?? []).map((r, i, all) => [r.id, `${r.parent}/${all.slice(0, i + 1).filter((o) => o.parent === r.parent).length}`]));
    const block = (/** @type {string | undefined} */ id) => (id === undefined ? '' : regions.get(id) ?? id);
    const pseudo = new Map(ast.states.filter((s) => s.kind === 'start' || s.kind === 'end').map((s) => [s.id, `[*]${s.kind}:${block(s.parent)}`]));
    for (const s of ast.states) {
      if (s.kind !== 'normal') continue;
      put(s.id, 'state', s.label);
      put(s.id, 'description', s.description?.join('\n'));
      if (s.parent !== undefined) texts.set(`${s.id} is in`, block(s.parent));
    }
    (ast.notes ?? []).forEach((n, i) => {
      put(i + 1, 'note', n.lines.join('\n'));
      put(i + 1, 'note line', `${n.side} ${n.for}`);
    });
    ast.transitions.forEach((t, i) => {
      put(i + 1, 'transition', `${pseudo.get(t.from) ?? t.from} ${pseudo.get(t.to) ?? t.to}`);
      put(i + 1, 'transition label', t.label);
    });
  } else {
    const { ast } = parsed;
    for (const e of ast.entities) {
      put(e.id, 'entity', e.label ?? e.id);
      put(e.id, 'attributes', e.attributes.map((a) => [a.keys.join(','), a.type, a.name].filter(Boolean).join(' ')).join('\n'));
    }
    for (const g of ast.groups ?? []) put(g.id, 'entity group', g.label);
    ast.relationships.forEach((r, i) => {
      put(i + 1, 'relation', `${r.from} ${r.fromCardinality} ${r.identifying} ${r.toCardinality} ${r.to}`);
      put(i + 1, 'relation label', r.label);
    });
  }
  return texts;
}

/**
 * Collects what speaks of one box alone.
 * @param {ElementScan} scan @param {string} role
 */
function boxesOf(scan, role) {
  const own = (/** @type {string} */ id, /** @type {Span | Edit} */ part) => {
    const name = `${id.replace(/\s+/g, ' ').trim()}: ${role}`;
    scan.boxes.set(name, [...(scan.boxes.get(name) ?? []), part]);
  };
  /** A statement whose second word is a list of names: whole when it is of one, else the name alone. @param {Statement} s */
  const listed = (s) => {
    const m = /^(\w+\s+"?)([^\s",]+(?:\s*,\s*[^\s",]+)*)(?="?\s)/.exec(s.text);
    if (!m) return;
    const names = m[2].split(',');
    let from = s.start + m[1].length;
    names.forEach((name, i) => {
      const end = from + name.length;
      // With the comma after it, or before it for the last.
      if (names.length === 1) own(name, { start: s.start, end: s.end });
      else own(name, i < names.length - 1 ? { start: from, end: end + 1, text: '' } : { start: from - 1, end, text: '' });
      from = end + 1;
    });
  };
  return { own: (/** @type {string} */ id, /** @type {number} */ start, /** @type {number} */ end) => own(id, { start, end }), listed };
}

/** An entity Mermaid decodes: its `;` ends nothing. */
const ENTITY = /[#&]#?\w+;/y;

/**
 * The statements of a source and where they are, cut as the core cuts them (`splitStatements`); comments and front
 * matter left out.
 * @param {string} source @param {{ brackets: boolean, quotes: boolean, comments: boolean }} rules @returns {Statement[]}
 */
function statementsOf(source, { brackets, quotes, comments }) {
  /** @type {Statement[]} */
  const found = [];
  const push = (/** @type {number} */ from, /** @type {number} */ to) => {
    const raw = source.slice(from, to);
    const text = raw.trim();
    if (text) found.push({ start: from + raw.indexOf(text), end: from + raw.indexOf(text) + text.length, text });
  };
  let front = false;
  let begun = false;
  for (let at = 0; at <= source.length; ) {
    const nl = source.indexOf('\n', at);
    const end = nl < 0 ? source.length : nl;
    const line = source.slice(at, end);
    const text = line.trim();
    if (text === '---' && !begun) front = !front;
    else if (text && !front && !text.startsWith('%%')) {
      begun = true;
      let [from, depth, quoted] = [at, 0, false];
      let i = at;
      for (; i < end; i++) {
        ENTITY.lastIndex = i;
        const entity = ENTITY.exec(source);
        if (entity) {
          i += entity[0].length - 1;
          continue;
        }
        const c = source[i];
        if (quotes && c === '"') quoted = !quoted;
        else if (quoted) continue;
        else if (brackets && '[({'.includes(c)) depth++;
        else if (brackets && '])}'.includes(c)) depth = Math.max(0, depth - 1);
        else if (depth === 0 && c === ';') {
          push(from, i);
          from = i + 1;
        } else if (depth === 0 && comments && source.startsWith('%%', i) && /\s/.test(source[i - 1] ?? '')) break;
      }
      push(from, i);
    }
    at = end + 1;
  }
  return found;
}

/** Text after a `:`, up to the end of its statement. @param {string} text */
const bare = (text) => {
  const escaped = escapeMermaid(text, /<\w/.test(text) ? ';:<' : ';:').replace(/#(?![A-Za-z0-9]+;)/g, '#35;').replace(/%%/g, '#37;#37;');
  return escaped.replace(/\n/g, '<br/>');
};
/** Text between double quotes. @param {string} text @param {boolean} breaks Whether `<br/>` breaks a line there. */
const quotedText = (text, breaks) => (text.includes('\n') && !breaks ? null : escapeMermaid(text, breaks && /<\w/.test(text) ? '"<' : '"').replace(/\n/g, '<br/>'));

/** The white space a statement's line starts with. @param {string} source @param {number} at */
const indentAt = (source, at) => /^[ \t]*/.exec(source.slice(source.lastIndexOf('\n', at - 1) + 1))?.[0] ?? '';

/** An edit adding a line at the end of a source. @param {string} source @param {string} indent @param {string} line @returns {Edit} */
function appended(source, indent, line) {
  const at = source.trimEnd().length;
  return { start: at, end: at, text: `\n${indent}${line}` };
}

/**
 * A place whose text stands in `span`, written by `spell`.
 * @param {Span} span @param {(text: string) => string | null} spell @param {Edit} [drop] @returns {Place}
 */
const at = (span, spell, drop) => ({
  write: (text) => {
    const spelt = spell(text);
    return spelt === null ? null : { ...span, text: spelt };
  },
  ...(drop ? { drop } : {}),
});

/** Where `part` of a statement is in the source; `from`: where to look for it in the statement. @param {Statement} s @param {string} part @param {number} [from] @returns {Span} */
function spanIn(s, part, from = 0) {
  const start = s.start + s.text.indexOf(part, from);
  return { start, end: start + part.length };
}

/** The text after a statement's first `:` at or after `from`, trimmed. @param {Statement} s @param {number} [from] @returns {Span | null} */
function afterColon(s, from = 0) {
  const colon = s.text.indexOf(':', from);
  if (colon < 0) return null;
  const rest = s.text.slice(colon + 1);
  const lead = rest.length - rest.trimStart().length;
  return { start: s.start + colon + 1 + lead, end: s.end };
}

/** @param {string} source @returns {ElementScan} */
function scanSequence(source) {
  /** @type {ElementScan} */
  const scan = { places: new Map(), lines: new Map(), statements: new Map(), boxes: new Map() };
  /** Participants already in the drawing at each statement. @type {Set<string>} */
  const seen = new Set();
  /** @type {Array<'box' | number>} */
  const stack = [];
  /** @type {Array<Span | undefined>} */
  const items = [];
  scan.items = items;
  /** @type {Map<number, number>} */
  const dividers = new Map();
  let [messages, notes, blocks, boxes] = [0, 0, 0, 0];
  /** The label of the open box, numbered once it holds a participant. @type {Place | undefined} */
  let boxLabel;
  let inEmptyBox = false;
  const label = (/** @type {string} */ id) => `${id.replace(/\s+/g, ' ')}: participant`;
  /** @param {Statement} s @param {string[]} ids Named there without being declared. */
  const mention = (s, ids) => {
    const fresh = ids.filter((id, i) => !seen.has(id) && ids.indexOf(id) === i);
    fresh.forEach((id, i) => {
      seen.add(id);
      // Declared just before, with those named before it there: the order of the columns is the order they come in.
      scan.places.set(label(id), {
        write: (text) => {
          const indent = indentAt(source, s.start);
          return { start: s.start, end: s.start, text: `${fresh.slice(0, i).map((o) => `participant ${o}\n${indent}`).join('')}participant ${id} as ${bare(text)}\n${indent}` };
        },
      });
    });
  };
  const declare = (/** @type {Statement} */ s, /** @type {string} */ rest) => {
    const offset = s.text.length - rest.length;
    const cfg = /@\{[^}]*\}/.exec(rest);
    const as = /\s+as\s+/.exec(rest);
    const id = rest.slice(0, Math.min(cfg?.index ?? rest.length, as?.index ?? rest.length)).trim();
    const alias = cfg ? /"alias"\s*:\s*"([^"]*)"/.exec(cfg[0]) : null;
    if (as && (!cfg || as.index > cfg.index)) {
      const start = s.start + offset + as.index + as[0].length;
      scan.places.set(label(id), at({ start, end: s.end }, bare));
    } else if (cfg && alias) {
      const start = s.start + offset + cfg.index + alias.index + alias[0].length - alias[1].length - 1;
      scan.places.set(label(id), at({ start, end: start + alias[1].length }, (t) => quotedText(t, true)));
    } else if (!as && !seen.has(id)) scan.places.set(label(id), at({ start: s.end, end: s.end }, (t) => ` as ${bare(t)}`));
    seen.add(id);
    if (inEmptyBox) {
      inEmptyBox = false;
      boxes++;
      if (boxLabel) scan.places.set(`${boxes}: participant group`, boxLabel);
    }
  };
  const ARROW = /<<-->>|<<->>|-->>|->>|--x|-x|--\)|-\)|-->|->/;
  let afterLife = false;
  for (const s of statementsOf(source, { brackets: false, quotes: false, comments: false })) {
    const { text } = s;
    const head = text.split(':')[0];
    const life = afterLife;
    afterLife = false;
    let m;
    if (/^sequenceDiagram\b/.test(text)) continue;
    if ((m = /^(?:participant|actor)\s+(.+)$/.exec(text))) declare(s, m[1]);
    else if ((m = /^(create|destroy)\s+(?:(?:participant|actor)\s+)?(.+)$/.exec(text))) {
      afterLife = true;
      items.push(s);
      if (m[1] === 'create') declare(s, m[2]);
    } else if ((m = /^title\s*:?\s*(.*)$/.exec(text))) {
      const start = s.end - m[1].length;
      scan.places.set('1: title', at({ start, end: s.end }, bare));
    } else if (/^(?:accTitle|accDescr|autonumber|links?|properties|details)\b/.test(text)) continue;
    else if ((m = /^(?:activate|deactivate)\s+(.+)$/.exec(text))) {
      items.push(s);
      mention(s, [m[1].trim()]);
    } else if ((m = /^note\s+(?:left of|right of|over)\s+([^:]+):/i.exec(text))) {
      mention(s, m[1].split(',').map((a) => a.trim()).filter(Boolean));
      items.push(s);
      const name = `${++notes}: note`;
      scan.places.set(name, at(/** @type {Span} */ (afterColon(s)), bare));
      scan.statements.set(name, s);
    } else if ((m = /^box\b\s*(.*)$/.exec(text)) && !ARROW.test(head)) {
      stack.push('box');
      inEmptyBox = true;
      const title = m[1].replace(/^(?:rgba?|hsla?)\s*\([^)]*\)\s*/i, '');
      boxLabel = undefined;
      // `box Purple Alice & John`: whether the first word is a colour is the core's to say, so the title is found by its text.
      if (title) boxLabel = { write: (t) => boxTitle(source, s, title, t) };
    } else if (text === 'end') {
      const closed = stack.pop();
      if (closed === 'box') inEmptyBox = false;
      else if (closed !== undefined) items.push(s);
    } else if ((m = /^(loop|alt|opt|par|critical|break|rect)\b\s*(.*)$/.exec(text)) && !ARROW.test(head)) {
      stack.push(++blocks);
      items.push(s);
      if (m[2]) scan.places.set(`${blocks}: block`, at({ start: s.end - m[2].length, end: s.end }, bare));
    } else if ((m = /^(?:else|and|option)\b\s*(.*)$/.exec(text)) && typeof stack[stack.length - 1] === 'number') {
      items.push(s);
      const index = /** @type {number} */ (stack[stack.length - 1]);
      const n = (dividers.get(index) ?? 0) + 1;
      dividers.set(index, n);
      if (m[1]) scan.places.set(`${index}.${n}: block`, at({ start: s.end - m[1].length, end: s.end }, bare));
    } else if (text.includes(':') && (m = ARROW.exec(head.slice(1)))) {
      const from = head.slice(0, m.index + 1).replace(/\(\)\s*$/, '').trim();
      const right = head.slice(m.index + 1 + m[0].length).trim();
      const to = right.replace(/^(?:\(\)|[+-]|\s)+/, '');
      if (!from || !to) continue;
      mention(s, [from, to]);
      messages++;
      items.push(s);
      const said = /** @type {Span} */ (afterColon(s));
      scan.places.set(`${messages}: message`, at(said, bare, { ...said, text: '' }));
      // One that starts or ends an activation, or gives birth or death, carries more than itself.
      if (!life && !/^[+-]/.test(right.replace(/^\(\)\s*/, ''))) scan.statements.set(`${messages}: message arrow`, s);
    }
  }
  return scan;
}

/** The edit retitling a `box`, its colour kept. @param {string} source @param {Statement} s @param {string} title @param {string} text @returns {Edit} */
function boxTitle(source, s, title, text) {
  const box = parseSequence(`sequenceDiagram\n${s.text}\nparticipant A\nend`).ast.boxes?.[0];
  const start = box?.color !== undefined && /^\w+\s/.test(title) && box.label.split(/\s+/)[0] !== title.split(/\s+/)[0] ? title.indexOf(' ') + 1 : 0;
  return { start: s.end - title.length + start, end: s.end, text: bare(text) };
}

/** An unquoted id, or one between backticks. */
const CLASS_ID = '(?:`[^`]+`|[A-Za-z_$][\\w$]*)';
const unticked = (/** @type {string} */ id) => id.replace(/^`|`$/g, '').trim();
const RELATION = /(?:<\||\|>|\*|o|<|>|\(\))?(?:--|\.\.)(?:<\||\|>|\*|o|<|>|\(\))?/;

/** @param {string} source @returns {ElementScan} */
function scanClass(source) {
  /** @type {ElementScan} */
  const scan = { places: new Map(), lines: new Map(), statements: new Map(), boxes: new Map() };
  const { own, listed } = boxesOf(scan, 'class');
  const statements = statementsOf(source, { brackets: true, quotes: true, comments: true });
  const first = statements.find((s) => !/^classDiagram\b/.test(s.text));
  const indent = first ? indentAt(source, first.start) : '  ';
  const { ast } = parseClassDiagram(source);
  // A class with no line of its own, or a line that gives no label, gets one at the end.
  for (const c of ast.classes) {
    const id = /^[A-Za-z_$][\w$]*$/.test(c.id) ? c.id : `\`${c.id}\``;
    scan.places.set(`${c.id.replace(/\s+/g, ' ')}: class`, {
      write: (text) => {
        const spelt = quotedText(text, false);
        return spelt === null ? null : appended(source, indent, `class ${id}["${spelt}"]`);
      },
    });
  }
  const member = (/** @type {string} */ id, /** @type {Span} */ span, /** @type {string} */ text) => {
    const name = `${id}: ${text.includes('(') ? 'methods' : 'attributes'}`;
    const list = scan.lines.get(name) ?? { items: [], write: (/** @type {string} */ line) => memberSource(line) };
    list.items.push(span);
    scan.lines.set(name, list);
  };
  /** @type {Array<{ id: string, start: number } | { namespace: string }>} */
  const stack = [];
  let [relations, notes, interfaces] = [0, 0, 0];
  for (const s of statements) {
    const { text } = s;
    const top = stack[stack.length - 1];
    if (/^classDiagram\b/i.test(text) || (/^(?:click|link|callback|direction)\s/i.test(text) && !(top && 'id' in top))) {
      if (/^(?:click|link|callback)\s/i.test(text)) listed(s);
      continue;
    }
    if (text === '}') {
      stack.pop();
      if (top && 'id' in top) own(top.id, top.start, s.end);
      continue;
    }
    if (top && 'id' in top) {
      const note = /^<<(.*)>>$/.exec(text);
      if (!note) member(top.id, s, text);
      else if (!scan.places.has(`${top.id}: annotation`)) scan.places.set(`${top.id}: annotation`, at({ start: s.start + 2, end: s.end - 2 }, annotationSource));
      continue;
    }
    let m;
    if ((m = new RegExp(`^class\\s+(${CLASS_ID})(~[^~]*~)?(?:\\[("[^"]*"|[^\\]]*)\\])?(?::::[\\w,-]+)?\\s*(<<[^>]*>>)?\\s*(\\{)?\\s*$`, 'i').exec(text))) {
      const id = unticked(m[1]);
      const afterId = text.indexOf(m[1]) + m[1].length + (m[2]?.length ?? 0);
      if (m[3] !== undefined) {
        const span = spanIn(s, m[3], afterId);
        scan.places.set(`${id}: class`, at(span, (t) => (quotedText(t, false) === null ? null : `"${quotedText(t, false)}"`)));
      } else if (!parsedLabelElsewhere(statements, s, m[1])) {
        scan.places.set(`${id}: class`, at({ start: s.start + afterId, end: s.start + afterId }, (t) => (quotedText(t, false) === null ? null : `["${quotedText(t, false)}"]`)));
      }
      if (m[4] && !scan.places.has(`${id}: annotation`)) {
        const span = spanIn(s, m[4], afterId);
        scan.places.set(`${id}: annotation`, at({ start: span.start + 2, end: span.end - 2 }, annotationSource));
      }
      if (m[5]) stack.push({ id, start: s.start });
      else own(id, s.start, s.end);
      continue;
    }
    if ((m = /^namespace\s+([\w.$-]+)\s*(?:\[\s*"([^"]*)"\s*\])?\s*\{$/i.exec(text))) {
      const outer = [...stack].reverse().find((f) => 'namespace' in f);
      const id = outer && 'namespace' in outer ? `${outer.namespace}.${m[1]}` : m[1];
      const spell = (/** @type {string} */ t) => quotedText(t, false);
      if (m[2] !== undefined) scan.places.set(`${id}: namespace`, at(spanIn(s, m[2], text.indexOf('"') + 1), spell));
      else {
        const end = s.start + text.indexOf(m[1], 'namespace'.length) + m[1].length;
        scan.places.set(`${id}: namespace`, at({ start: end, end }, (t) => (spell(t) === null ? null : `["${spell(t)}"]`)));
      }
      stack.push({ namespace: id });
      continue;
    }
    if (/^note\s/i.test(text)) {
      const open = text.indexOf('"');
      if (open < 0 || !text.endsWith('"') || open === text.length - 1) continue;
      const name = `${++notes}: note`;
      scan.places.set(name, at({ start: s.start + open + 1, end: s.end - 1 }, (t) => quotedText(t, true)));
      scan.statements.set(name, s);
      continue;
    }
    if (/^(?:style|cssClass)\s/i.test(text)) {
      listed(s);
      continue;
    }
    // A relation: its ends and what stands before the first `:` outside quotes.
    let colon = -1;
    for (let i = 0, quoted = false; i < text.length && colon < 0; i++) {
      if (text[i] === '"') quoted = !quoted;
      else if (text[i] === ':' && !quoted) colon = i;
    }
    const head = (colon < 0 ? text : text.slice(0, colon)).replace(/"[^"]*"|`[^`]*`/g, (q) => 'q'.repeat(q.length));
    const line = RELATION.exec(head.slice(1));
    if (line && !/^classDef\s/i.test(text)) {
      relations++;
      scan.statements.set(`${relations}: relation`, s);
      const said = colon < 0 ? null : afterColon(s, colon);
      if (said) scan.places.set(`${relations}: relation label`, at(said, bare, { start: s.start + colon - (/\s*$/.exec(text.slice(0, colon))?.[0].length ?? 0), end: s.end, text: '' }));
      for (const q of (colon < 0 ? text : text.slice(0, colon)).matchAll(/\s*"([^"]*)"/g)) {
        const role = q.index < line.index + 1 ? 'relation start' : 'relation end';
        const end = s.start + q.index + q[0].length;
        scan.places.set(`${relations}: ${role}`, at({ start: end - 1 - q[1].length, end: end - 1 }, (t) => quotedText(t, false), { start: s.start + q.index, end, text: '' }));
      }
      if (/\(\)/.test(line[0])) {
        const before = line[0].startsWith('()');
        const name = (before ? /^\S+?(?=\s|\(\))/.exec(text)?.[0] : /\S+\s*$/.exec(colon < 0 ? text : text.slice(0, colon))?.[0].trim()) ?? '';
        const span = before ? spanIn(s, name) : spanIn(s, name, line.index + line[0].length);
        scan.places.set(`${++interfaces}: interface`, at(span, (t) => (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(t) ? t : null)));
      }
      continue;
    }
    if ((m = new RegExp(`^<<([^>]*)>>\\s*(${CLASS_ID})$`).exec(text))) {
      const name = `${unticked(m[2])}: annotation`;
      own(unticked(m[2]), s.start, s.end);
      if (!scan.places.has(name)) scan.places.set(name, at({ start: s.start + 2, end: s.start + 2 + m[1].length }, annotationSource));
      continue;
    }
    if ((m = new RegExp(`^(${CLASS_ID})\\s*:\\s*(.+)$`).exec(text))) {
      member(unticked(m[1]), { start: s.end - m[2].length, end: s.end }, m[2]);
      own(unticked(m[1]), s.start, s.end);
    } else if ((m = new RegExp(`^(${CLASS_ID}):::[\\w,-]+$`).exec(text))) own(unticked(m[1]), s.start, s.end);
  }
  return scan;
}

/** Whether another `class` line gives this class its label. @param {Statement[]} all @param {Statement} own @param {string} id As written. */
const parsedLabelElsewhere = (all, own, id) => all.some((s) => s !== own && /^class\s/i.test(s.text) && s.text.slice(5).trim().startsWith(id) && /^(?:~[^~]*~)?\[/.test(s.text.slice(5).trim().slice(id.length)));

const annotationSource = (/** @type {string} */ text) => (/^[^<>\n;]+$/.test(text) ? text.trim() : null);

/** A class member as Mermaid writes it: `List<int>` is `List~int~`. @param {string} line */
function memberSource(line) {
  if (/^\s*(?:<<|%%|\}|$)|[{}]/.test(line)) return null;
  const paired = /[\w$]</.test(line) ? line.replace(/([\w$~])<(?=[\w$?])/g, '$1~').replace(/>/g, '~') : line;
  return escapeMermaid(paired.trim(), ';').replace(/%%/g, '#37;#37;');
}

/** @param {string} source @returns {ElementScan} */
function scanState(source) {
  /** @type {ElementScan} */
  const scan = { places: new Map(), lines: new Map(), statements: new Map(), boxes: new Map() };
  const { own, listed } = boxesOf(scan, 'state');
  /** The composite states open, each with where its statement starts. @type {Array<{ id: string, start: number }>} */
  const stack = [];
  const statements = statementsOf(source, { brackets: true, quotes: true, comments: true });
  const first = statements.find((s) => !/^stateDiagram\b/.test(s.text));
  const indent = first ? indentAt(source, first.start) : '  ';
  for (const s of parseStateDiagram(source).ast.states) {
    if (s.kind === 'normal') scan.places.set(`${s.id}: state`, { write: (text) => appended(source, indent, `${s.id} : ${bare(text)}`) });
  }
  let [transitions, notes] = [0, 0];
  /** A `note … of X` block: where its text starts and ends. @type {{ s: Statement, start: number, end: number } | undefined} */
  let open;
  for (const s of statements) {
    const { text } = s;
    let m;
    if (open) {
      if (/^end\s+note$/i.test(text)) {
        const name = `${++notes}: note`;
        const { start, end } = open;
        const pad = indentAt(source, start);
        if (end > start) scan.places.set(name, at({ start, end }, (t) => t.split('\n').map((l) => bare(l)).join(`\n${pad}`)));
        scan.statements.set(name, { start: open.s.start, end: s.end });
        open = undefined;
      } else {
        if (open.end < 0) open.start = s.start;
        open.end = s.end;
      }
      continue;
    }
    if ((m = /^note\s+(?:left|right)\s+of\s+([^\s:]+)\s*(:)?/i.exec(text))) {
      if (!m[2]) open = { s, start: 0, end: -1 };
      else {
        const name = `${++notes}: note`;
        scan.places.set(name, at(/** @type {Span} */ (afterColon(s)), bare));
        scan.statements.set(name, s);
      }
      continue;
    }
    if (/^(?:class|style|click)\s/i.test(text)) listed(s);
    if (/^(?:stateDiagram|classDef|class|style|direction|accTitle|accDescr)\b/i.test(text)) continue;
    if (text === '}') {
      const closed = stack.pop();
      if (closed) own(closed.id, closed.start, s.end);
      continue;
    }
    const named = /^state\s+(?:"[^"]*"\s+as\s+)?([^\s:{"]+)(?::::[\w-]+)?\s*(\{)?$/i.exec(text);
    if (named?.[2]) stack.push({ id: named[1], start: s.start });
    else if (named) own(named[1], s.start, s.end);
    if ((m = /^state\s+"([^"]*)"\s+as\s+(\S+?)\s*\{?\s*$/i.exec(text))) {
      const start = s.start + text.indexOf('"') + 1;
      scan.places.set(`${m[2]}: state`, at({ start, end: start + m[1].length }, (t) => quotedText(t, true)));
    } else if ((m = /^state\s+(\S+)\s*\{$/i.exec(text))) {
      const id = m[1];
      const span = spanIn(s, id, 5);
      scan.places.set(`${id}: state`, at(span, (t) => `"${quotedText(t, true)}" as ${id}`));
    } else if (/^state\s/i.test(text)) continue;
    else if (text.includes('-->')) {
      transitions++;
      scan.statements.set(`${transitions}: transition`, s);
      // The first `:` that is not a class's `:::`.
      const arrow = text.indexOf('-->');
      const colon = /(?<!:):(?!:)/.exec(text.slice(arrow));
      if (!colon) continue;
      const from = arrow + colon.index;
      const said = /** @type {Span} */ (afterColon(s, from));
      scan.places.set(`${transitions}: transition label`, at(said, bare, { start: s.start + from - (/\s*$/.exec(text.slice(0, from))?.[0].length ?? 0), end: s.end, text: '' }));
    } else if ((m = /^([^\s:]+)(?::::[\w-]+)?\s*:(?!:)\s*(.+)$/.exec(text))) {
      scan.places.set(`${m[1]}: state`, at({ start: s.end - m[2].length, end: s.end }, bare));
      own(m[1], s.start, s.end);
    } else if ((m = /^([^\s:{}]+)(?::::[\w-]+)?$/.exec(text))) own(m[1], s.start, s.end);
  }
  return scan;
}

const ER_NAME = '(?:"[^"]+"|[\\p{L}\\p{N}_][\\p{L}\\p{N}_-]*)';

/** @param {string} source @returns {ElementScan} */
function scanEr(source) {
  /** @type {ElementScan} */
  const scan = { places: new Map(), lines: new Map(), statements: new Map(), boxes: new Map() };
  const { own, listed } = boxesOf(scan, 'entity');
  const statements = statementsOf(source, { brackets: false, quotes: true, comments: true });
  const first = statements.find((s) => !/^erDiagram\b/.test(s.text));
  const indent = first ? indentAt(source, first.start) : '  ';
  const inQuotes = (/** @type {string} */ text) => (/[\]\n]/.test(text) || quotedText(text, false) === null ? null : `"${quotedText(text, false)}"`);
  const idOf = (/** @type {string} */ name) => name.replace(/^"|"$/g, '');
  for (const e of parseErDiagram(source).ast.entities) {
    const name = /^[\p{L}\p{N}_][\p{L}\p{N}_-]*$/u.test(e.id) ? e.id : `"${e.id}"`;
    scan.places.set(`${e.id.replace(/\s+/g, ' ')}: entity`, {
      write: (text) => {
        const spelt = inQuotes(text);
        return spelt === null ? null : appended(source, indent, `${name}[${spelt}]`);
      },
    });
  }
  let relations = 0;
  /** The entity whose attributes are being read. */
  let owner = '';
  /** Where its statement starts. */
  let ownerStart = 0;
  for (const s of statements) {
    const { text } = s;
    let m;
    if (owner) {
      if (text.replace(/"[^"]*"/g, '').includes('}')) own(owner, ownerStart, s.end);
      if (/^\}/.test(text)) owner = '';
      else {
        const name = `${owner}: attributes`;
        const list = scan.lines.get(name) ?? { items: [], write: (/** @type {string} */ line, /** @type {Span | undefined} */ was) => attributeSource(line, was && source.slice(was.start, was.end)) };
        list.items.push(s);
        scan.lines.set(name, list);
        if (text.replace(/"[^"]*"/g, '').includes('}')) owner = '';
      }
      continue;
    }
    if (/^(?:class|style)\s/i.test(text)) listed(s);
    if (/^(?:erDiagram|direction|classDef|class|style)\b/i.test(text)) continue;
    if ((m = /^subgraph\s+(.+)$/i.exec(text))) {
      const title = /^(\S+|"[^"]+")\s*\[\s*("[^"]*"|[^\]"]*)\s*\]$/.exec(m[1]);
      if (title) scan.places.set(`${idOf(title[1])}: entity group`, at(spanIn(s, title[2], text.indexOf('[')), inQuotes));
      else if (/^[\w-]+$/.test(m[1])) scan.places.set(`${m[1]}: entity group`, at({ start: s.end, end: s.end }, (t) => (inQuotes(t) === null ? null : ` [${inQuotes(t)}]`)));
      continue;
    }
    const entity = new RegExp(`^(${ER_NAME})(?:\\[([^\\]]*)\\])?`, 'u').exec(text);
    if (!entity) continue;
    const refs = [{ m: entity, from: 0 }];
    const rest = text.slice(entity[0].length).replace(/^:::[\w,-]+/, '').trimStart();
    if (rest !== '' && !rest.startsWith('{')) {
      relations++;
      scan.statements.set(`${relations}: relation`, s);
      const colon = /:(?!:)(?<!::)/.exec(text.replace(/"[^"]*"/g, (q) => 'q'.repeat(q.length)));
      if (colon) {
        const said = /** @type {Span} */ (afterColon(s, colon.index));
        const spell = (/** @type {string} */ t) => (/^[A-Za-z_][\w-]*$/.test(t) && source[said.start] !== '"' ? t : quotedText(t, false) === null ? null : `"${quotedText(t, false)}"`);
        scan.places.set(`${relations}: relation label`, at(said, spell, { ...said, text: '""' }));
      }
      const last = new RegExp(`(${ER_NAME})\\[([^\\]]*)\\](?::::[\\w,-]+)?\\s*$`, 'u').exec(colon ? text.slice(0, colon.index) : text);
      if (last) refs.push({ m: last, from: last.index });
    } else if (entity[2] === undefined && !statements.some((o) => new RegExp(`^${entity[1].replace(/[$()*+.?[\\\]^{|}]/g, '\\$&')}\\[`, 'u').test(o.text))) {
      // Its own line, or its block's, takes the label.
      const end = s.start + entity[1].length;
      scan.places.set(`${idOf(entity[1])}: entity`, at({ start: end, end }, (t) => (inQuotes(t) === null ? null : `[${inQuotes(t)}]`)));
    }
    for (const ref of refs) {
      if (ref.m[2] !== undefined) scan.places.set(`${idOf(ref.m[1])}: entity`, at(spanIn(s, ref.m[2], ref.from + ref.m[1].length + 1), inQuotes));
    }
    if (rest === '{') [owner, ownerStart] = [idOf(entity[1]), s.start];
    else if (rest === '' || rest.startsWith('{')) own(idOf(entity[1]), s.start, s.end);
  }
  return scan;
}

/**
 * An ER attribute as Mermaid writes it, from the line drawn (`PK string id`); its comment, not drawn, is kept.
 * @param {string} line @param {string | undefined} was What it was written as.
 */
function attributeSource(line, was) {
  const words = line.trim().split(/\s+/);
  const keys = /^(?:PK|FK|UK)(?:,(?:PK|FK|UK))*$/i.test(words[0]) ? words.shift() : undefined;
  if (words.length !== 2 || words.some((w) => !/^[\p{L}_*][^\s"{};%]*$/u.test(w))) return null;
  const comment = was === undefined ? undefined : /"[^"]*"\s*$/.exec(was)?.[0].trim();
  return [...words, keys?.toUpperCase(), comment].filter(Boolean).join(' ');
}

/** Where everything is. @param {string} source @param {ElementType} type @returns {ElementScan} */
export function scanElements(source, type) {
  return { sequence: scanSequence, class: scanClass, state: scanState, er: scanEr }[type](source);
}
