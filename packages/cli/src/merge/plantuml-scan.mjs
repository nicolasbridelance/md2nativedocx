/**
 * Where each element of a PlantUML sequence, class, state or entity diagram is written, by the name its shapes have in
 * Word, as `element-scan.mjs` says it for Mermaid. The core's parser gives the lines an element comes from
 * (`parsePlantUml().origins`); only where its text stands in them is found here. As for Mermaid, each edit is checked by
 * `element-edit.mjs`, which reads the source again.
 *
 * What is typed in Word never becomes PlantUML: a text that PlantUML would run or open (`!include`, `%getenv()`,
 * `<img:…>`, `[[…]]`), or that would end what it stands in, is not written, and the change is reported.
 */

import { parsePlantUml } from '@md2nativedocx/core/internals';
import { textsOf } from './element-scan.mjs';

/**
 * @typedef {import('./element-scan.mjs').Edit} Edit
 * @typedef {import('./element-scan.mjs').Span} Span
 * @typedef {import('./element-scan.mjs').Statement} Statement
 * @typedef {import('./element-scan.mjs').ElementScan} ElementScan
 * @typedef {import('./element-scan.mjs').Place} Place
 * @typedef {NonNullable<ReturnType<typeof parsePlantUml>>} Parsed
 * @typedef {(text: string) => string | null} Spell
 */

/**
 * A source with what the core reads in it.
 * @typedef {object} Read
 * @property {string} source
 * @property {(index: number) => Statement} line A line, by its number, trimmed.
 * @property {(element: object) => { start: number, end: number } | undefined} origin The lines of an element.
 */

const KIND = Object.freeze({
  sequence: 'participant|actor|boundary|control|entity|database|collections|queue',
  class:
    'abstract\\s+class|abstract|class|interface|enum|annotation|struct|exception|entity|protocol|metaclass|stereotype|record|dataclass|circle|diamond|object|map|json',
  state: 'state',
  er: 'entity',
});
/** The parsers read no more of a line: what is on a longer one is left alone. */
const MAX_LINE = 2000;
/** A name as the parsers read it, quoted or not. */
const NAME = Object.freeze({
  sequence: '"[^"]+"|[^\\s"<>:\\-\\[\\]?]+',
  class: '"[^"]+"|[\\w.$À-￿]+(?:::[\\w.$À-￿]+)*',
  state: '"[^"]+"|[\\w.$À-￿]+',
  er: '"[^"]+"|[\\w.$À-￿]+',
});
/** An id that can stand after `as`. */
const PLAIN_ID = /^[\p{L}\p{N}_.$]+$/u;
const quoted = (/** @type {string} */ name) => name.startsWith('"');

/** What PlantUML runs or opens wherever it stands in a text: a preprocessor call, an image, a link. */
const ACTIVE = /%\w+\s*\(|<img\b[^>]*|\[\[[^\]]*/gi;
/** What would be read as something else at the start of a line: a directive, a comment, the end of a block or of the fence. */
const LINE_START = /^\s*(?:[@!']|\/'|```|~~~|end\b)/i;

/** On one line, `\n` breaking it. @type {Spell} */
const inLine = (text) => text.replace(/\n/g, '\\n');
/** The same where the parser decodes entities (a sequence diagram): what would be read as one, or as a break, is spelt with one. @type {Spell} */
const inSequence = (text) =>
  inLine(text.replace(/[#&](?=#?\w+;)/g, (c) => `&#${c.charCodeAt(0)};`).replace(/<(?=br\s*\/?>)/gi, '&#60;').replace(/\\(?=n)/g, '&#92;'));
/** Between double quotes, which have no escape but in a sequence diagram. @param {Spell} spell @returns {Spell} */
const between = (spell) => (text) => {
  const spelt = spell(text)?.replace(/"/g, spell === inSequence ? '&#34;' : '"');
  return !spelt || spelt.includes('"') ? null : spelt;
};

/** Where `text` stands on a line, from its offset there. @param {Statement} s @param {number} from @param {number} [to] @returns {Span} */
const spanOf = (s, from, to = s.text.length) => ({ start: s.start + from, end: s.start + to });
/** The place of the `:` before a line's text, or -1: not one in quotes, of a `::`, of a style (`#line:red`) or of a qualifier (`[id: long]`). @param {string} text */
const colonIn = (text) => text.replace(/"[^"]*"|(?<=\s)#\S*[^\s:]|\[[^\]]*\]/g, (q) => 'q'.repeat(q.length)).search(/(?<!:):(?!:)/);
/** The white space around `text`. @param {string} text */
const margins = (text) => ({ lead: text.length - text.trimStart().length, trail: text.length - text.trimEnd().length });

/** @param {Read} read @param {Span} span @param {Spell} spell @param {Edit} [drop] @returns {Place} */
function placeAt({ source }, span, spell, drop) {
  const was = source.slice(span.start, span.end);
  return {
    write: (text) => {
      const spelt = (text.match(ACTIVE) ?? []).every((found) => was.includes(found)) ? spell(text) : null;
      return spelt === null ? null : { ...span, text: spelt };
    },
    ...(drop ? { drop } : {}),
  };
}

/** The place of what follows a line's `:`; dropping it drops the `:`. @param {Read} read @param {Statement} s @param {Spell} spell @returns {Place | null} */
function afterColon(read, s, spell) {
  const colon = colonIn(s.text);
  if (colon < 0) return null;
  const from = colon + 1 + margins(s.text.slice(colon + 1)).lead;
  return placeAt(read, spanOf(s, from), spell, { ...spanOf(s, s.text.slice(0, colon).trimEnd().length), text: '' });
}

/**
 * The place of a block's text, the lines between the one that opens it and the one that ends it.
 * @param {Read} read @param {{ start: number, end: number }} lines @param {(line: string) => string | null} spell @returns {Place | null}
 */
function blockText(read, lines, spell) {
  if (lines.end - lines.start < 2) return null;
  const first = read.line(lines.start + 1);
  const { start } = first;
  const pad = read.source.slice(read.source.lastIndexOf('\n', start - 1) + 1, start);
  return placeAt(read, { start, end: read.line(lines.end - 1).end }, (text) => {
    const written = text.split('\n').map((l) => (LINE_START.test(l) ? null : spell(l)));
    return written.includes(null) ? null : written.join(`\n${pad}`);
  });
}

/**
 * The place of a name's label where the name is declared: `class Foo` becomes `class "Label" as Foo`.
 * @param {Read} read @param {Statement} s @param {RegExpExecArray} m Its groups `first` and `second`: `first as second`.
 * @param {Parsed['type']} type @returns {Place | null}
 */
function declaredLabel(read, s, m, type) {
  const spell = between(type === 'sequence' ? inSequence : inLine);
  const { first, second } = /** @type {{ first: string, second?: string }} */ (m.groups);
  const at = (/** @type {string} */ group) => {
    const [from, to] = /** @type {[number, number]} */ (/** @type {any} */ (m).indices.groups[group]);
    return spanOf(s, from, to);
  };
  const withQuotes = (/** @type {string} */ text) => {
    const spelt = spell(text);
    return spelt === null ? null : `"${spelt}"`;
  };
  if (second === undefined) {
    if (!PLAIN_ID.test(first)) return null; // `"Long name"` is its own id: nothing could name it once relabelled.
    return placeAt(read, at('first'), (text) => (withQuotes(text) === null ? null : `${withQuotes(text)} as ${first}`));
  }
  // Which side is the label is the parsers' rule: the quoted one, and when both or neither are, it depends.
  const labelFirst = quoted(first) === quoted(second) ? (quoted(first) ? type === 'class' || type === 'state' : type === 'er') : quoted(first);
  const label = labelFirst ? first : second;
  return placeAt(read, at(labelFirst ? 'first' : 'second'), (text) => (!quoted(label) && PLAIN_ID.test(text) ? text : withQuotes(text)));
}

/**
 * The label of each named element, on the line that gives it, or on one added before the first that names it.
 * @param {Read} read @param {Parsed['type']} type @param {Array<{ id: string }>} elements In the order they appear.
 * @param {string} role @param {ElementScan} scan
 */
function scanNamed(read, type, elements, role, scan) {
  const name = NAME[type];
  const prefix = type === 'sequence' ? `(?:create\\s+(?:(?:${KIND[type]})\\s+)?|(?:${KIND[type]})\\s+)` : `[-#~+]?(?:${KIND[type]})\\s+`;
  const declaration = new RegExp(`^${prefix}(?<first>${name})(?:\\s+as\\s+(?<second>${name}))?`, 'di');
  /** A receiver named in a message: `A -> "Long name" as L : text`. */
  const inline = new RegExp(`(?<first>${name})\\s+as\\s+(?<second>${name})`, 'di');
  /** @param {{ id: string }} e */
  const lineOf = (e) => {
    const lines = read.origin(e);
    if (!lines) return null;
    const s = read.line(lines.start);
    const m = declaration.exec(s.text) ?? (type === 'sequence' ? inline.exec(s.text.slice(0, colonIn(s.text) < 0 ? undefined : colonIn(s.text))) : null);
    const bare = (/** @type {string | undefined} */ n) => n?.replace(/^"(.*)"$/, '$1');
    return { ...lines, s, own: m && [bare(m.groups?.first), bare(m.groups?.second)].includes(e.id) ? m : null };
  };
  elements.forEach((e, i) => {
    const at = lineOf(e);
    if (!at) return;
    const key = `${e.id.replace(/\s+/g, ' ').trim()}: ${role}`;
    if (at.own) {
      const place = at.start === at.end ? declaredLabel(read, at.s, at.own, type) : null;
      if (place) scan.places.set(key, place);
      if (at.end > at.start) namedInBlock(read, at, key, scan);
      return;
    }
    if (!PLAIN_ID.test(e.id)) return;
    // Named before it on the same line: declared before it too, the order they are drawn in being the one they come in.
    const before = elements.slice(0, i).filter((o) => {
      const other = lineOf(o);
      return other && other.start === at.start && !other.own;
    });
    const keyword = type === 'sequence' ? 'participant' : KIND[type].split('|').includes('class') ? 'class' : KIND[type];
    const { start } = at.s;
    const pad = /** @type {RegExpExecArray} */ (/[ \t]*$/.exec(read.source.slice(0, start)))[0];
    const spell = between(type === 'sequence' ? inSequence : inLine);
    scan.places.set(
      key,
      placeAt(read, { start, end: start }, (text) => {
        const spelt = spell(text);
        if (spelt === null) return null;
        const names = [...before.map((o) => (PLAIN_ID.test(o.id) ? o.id : `"${o.id}"`)), `"${spelt}" as ${e.id}`];
        return names.map((n) => `${keyword} ${n}\n${pad}`).join('');
      }),
    );
  });
}

/**
 * What speaks of one class, state or entity alone: where it is declared, its body with it, and its `Name : text` lines.
 * @param {Read} read @param {Exclude<Parsed['type'], 'sequence'>} type @param {Array<{ id: string }>} elements @param {string} role
 * @param {ElementScan} scan @param {number} count How many lines there are.
 */
function scanBoxes(read, type, elements, role, scan, count) {
  const ids = new Set(elements.map((e) => e.id));
  const name = NAME[type];
  const declaration = new RegExp(`^[-#~+]?(?:${KIND[type]})\\s+(${name})(?:\\s+as\\s+(${name}))?`, 'i');
  const spoken = new RegExp(`^(${name})\\s*:(?!:)`);
  const unquoted = (/** @type {string | undefined} */ n) => n?.replace(/^"(.*)"$/, '$1') ?? '';
  const braces = (/** @type {string} */ text) => {
    const bare = text.replace(/"[^"]*"/g, '');
    return bare.split('{').length - bare.split('}').length;
  };
  for (let i = 0; i < count; i++) {
    const s = read.line(i);
    const m = declaration.exec(s.text);
    const id = (m ? [m[2], m[1]] : [spoken.exec(s.text)?.[1]]).map(unquoted).find((n) => ids.has(n));
    if (id === undefined) continue;
    let last = i;
    for (let depth = m ? braces(s.text) : 0; depth > 0 && last + 1 < count; ) depth += braces(read.line(++last).text);
    const key = `${id.replace(/\s+/g, ' ').trim()}: ${role}`;
    scan.boxes.set(key, [...(scan.boxes.get(key) ?? []), { start: s.start, end: read.line(last).end }]);
  }
}

/** A participant whose name takes several lines, between `[` and `]`. @param {Read} read @param {{ start: number, end: number }} lines @param {string} key @param {ElementScan} scan */
function namedInBlock(read, lines, key, scan) {
  /** @type {Span[]} */
  const items = [];
  for (let i = lines.start + 1; i < lines.end; i++) {
    const s = read.line(i);
    if (s.text && !/^[-=.]{2,}$/.test(s.text)) items.push(s);
  }
  scan.lines.set(key, {
    items,
    write: (line, was) => (LINE_START.test(line) || /^[\]=]|^[-.]{2,}$/.test(line) || line.match(ACTIVE) ? null : `${was ? (/^=+\s*/.exec(read.source.slice(was.start, was.end))?.[0] ?? '') : ''}${inSequence(line)}`),
  });
}

/** @param {Read} read @param {Extract<Parsed, { type: 'sequence' }>['ast']} ast @param {ElementScan} scan */
function scanSequence(read, ast, scan) {
  const put = (/** @type {string} */ name, /** @type {Place | null} */ place) => place && scan.places.set(name, place);
  scanNamed(read, 'sequence', ast.participants, 'participant', scan);
  const title = read.origin(ast);
  if (title) {
    const s = read.line(title.start);
    const from = /** @type {RegExpExecArray} */ (/^title\s*:?\s*/i.exec(s.text) ?? [''])[0].length;
    put('1: title', title.start === title.end ? placeAt(read, spanOf(s, from), inSequence) : blockText(read, title, inSequence));
  }
  (ast.boxes ?? [])
    .filter((b) => b.participants.length > 0)
    .forEach((b, i) => {
      const s = read.line(/** @type {{ start: number }} */ (read.origin(b)).start);
      const m = /^box\s+(?:"([^"]*)"|(.*?))\s*(?:(?<=\s|")#\w+)?$/i.exec(s.text);
      const said = m?.[1] ?? m?.[2];
      if (!said) return;
      const from = s.text.indexOf(said, 3);
      const spell = between(inSequence);
      put(`${i + 1}: participant group`, placeAt(read, spanOf(s, from, from + said.length), (t) => (m?.[1] !== undefined || spell(t) === null ? spell(t) : `"${spell(t)}"`)));
    });
  scan.items = ast.items.map((item) => {
    const lines = read.origin(item);
    return lines && { start: read.line(lines.start).start, end: read.line(lines.end).end };
  });
  let [messages, notes, blocks] = [0, 0, 0];
  /** @type {Array<{ index: number, dividers: number }>} */
  const open = [];
  ast.items.forEach((item, i) => {
    const lines = read.origin(item);
    if (item.type === 'blockEnd') open.pop();
    if (!lines) return;
    const s = read.line(lines.start);
    if (item.type === 'message') {
      const name = `${++messages}: message`;
      const returned = /^return\b\s*/i.exec(s.text);
      const from = returned?.[0].length ?? 0;
      put(name, returned ? placeAt(read, spanOf(s, from), inSequence, { ...spanOf(s, 'return'.length), text: '' }) : afterColon(read, s, inSequence));
      // One that starts or ends an activation, or gives birth or death, carries more than itself.
      const [before, after] = [ast.items[i - 1]?.type, ast.items[i + 1]?.type];
      const alone = !returned && !item.activate && !item.deactivate && before !== 'create' && after !== 'activate' && after !== 'deactivate' && after !== 'destroy';
      if (alone && !/"\s+as\s/.test(s.text)) scan.statements.set(`${name} arrow`, s);
    } else if (item.type === 'note') {
      const name = `${++notes}: note`;
      const last = read.line(lines.end);
      scan.statements.set(name, { start: s.start, end: last.end });
      const separator = /^==+\s*(.*?)\s*==+$/.exec(s.text);
      // A `ref` is drawn with the word before its text.
      const isRef = /^ref\b/i.test(s.text);
      const place = separator
        ? placeAt(read, spanOf(s, s.text.indexOf(separator[1]), s.text.indexOf(separator[1]) + separator[1].length), inSequence)
        : lines.start === lines.end
          ? afterColon(read, s, inSequence)
          : blockText(read, lines, inSequence);
      put(name, place && isRef ? { write: (t) => (/^ref:\s*\S/.test(t) ? place.write(t.replace(/^ref:\s*/, '')) : null) } : place);
    } else if (item.type === 'blockStart' || item.type === 'blockElse') {
      let name;
      if (item.type === 'blockStart') {
        open.push({ index: ++blocks, dividers: 0 });
        name = `${blocks}: block`;
      } else {
        const top = open[open.length - 1];
        name = top ? `${top.index}.${++top.dividers}: block` : '';
      }
      const from = /** @type {RegExpExecArray} */ (/^\w+\b\s*(?:#\S+\s*)?/.exec(s.text) ?? [''])[0].length;
      if (name && item.label) put(name, placeAt(read, spanOf(s, from), inSequence));
    }
  });
}

/** What the drawing shows of a member's source, spaces and bold marks aside. @param {string} raw */
const shownMember = (raw) => raw.replace(MODIFIERS, '').replace(/\*\*/g, '').replace(/\s+/g, '');
const MODIFIERS = /\{(?:static|classifier|abstract|field|method)\}\s*/gi;

/** Where a member stands on its line: the line of a class's body, `Class : member`, or one of `{ a; b }`. @param {Statement} s @param {string} shown @returns {Span | null} */
function memberSpan(s, shown) {
  /** @type {Array<[number, number]>} */
  const candidates = [[0, s.text.length]];
  const colon = colonIn(s.text);
  if (colon >= 0) candidates.push([colon + 1, s.text.length]);
  // The key of a `map` with no value, or a link to another box in its place.
  const key = /^(.*?)\s*(?:=>|\*-+[a-z]*-*>)/.exec(s.text);
  if (key) candidates.push([0, key[1].length]);
  const brace = s.text.indexOf('{');
  if (brace >= 0 && s.text.endsWith('}')) {
    let from = brace + 1;
    for (const part of s.text.slice(from, -1).split(';')) {
      candidates.push([from, from + part.length]);
      from += part.length + 1;
    }
  }
  for (const [from, to] of candidates) {
    const raw = s.text.slice(from, to);
    if (shownMember(raw) !== shownMember(shown)) continue;
    const { lead, trail } = margins(raw);
    return spanOf(s, from + lead, to - trail);
  }
  return null;
}

/** @param {Read} read @param {Extract<Parsed, { type: 'class' }>['ast']} ast @param {ElementScan} scan */
function scanClass(read, ast, scan) {
  scanNamed(read, 'class', ast.classes, 'class', scan);
  for (const c of ast.classes) {
    const id = c.id.replace(/\s+/g, ' ').trim();
    const declared = read.origin(c);
    if (c.annotations?.[0] !== undefined && declared) {
      const s = read.line(declared.start);
      const from = s.text.indexOf(c.annotations[0], s.text.indexOf('<<'));
      if (s.text.includes('<<') && from >= 0) {
        scan.places.set(`${id}: annotation`, placeAt(read, spanOf(s, from, from + c.annotations[0].length), (t) => (/^[^<>\n]+$/.test(t) ? t : null)));
      }
    }
    for (const role of /** @type {const} */ (['attributes', 'methods'])) {
      const items = c[role].map((m) => {
        const lines = read.origin(m);
        return lines ? memberSpan(read.line(lines.start), `${m.visibility ?? ''}${m.text}`) : null;
      });
      if (items.length === 0 || items.includes(null)) continue;
      scan.lines.set(`${id}: ${role}`, {
        items: /** @type {Span[]} */ (items),
        write: (line, was) => {
          const old = was ? read.source.slice(was.start, was.end) : '';
          if (LINE_START.test(line) || /[{}]|^(?:--|\.\.|==|__)/.test(line) || !(line.match(ACTIVE) ?? []).every((found) => old.includes(found))) return null;
          return `${(old.match(MODIFIERS) ?? []).map((m) => `${m.trim()} `).join('')}${line}`;
        },
      });
    }
  }
  const onLine = new Map();
  for (const r of ast.relationships) onLine.set(read.origin(r)?.start, (onLine.get(read.origin(r)?.start) ?? 0) + 1);
  ast.relationships.forEach((r, i) => {
    const lines = read.origin(r);
    // `class A extends B, C`: a line that says more than one relation, or a class with it.
    if (!lines || onLine.get(lines.start) !== 1) return;
    const s = read.line(lines.start);
    if (new RegExp(`^[-#~+]?(?:${KIND.class})\\s`, 'i').test(s.text)) return;
    scan.statements.set(`${i + 1}: relation`, s);
    scanLabel(read, s, `${i + 1}: relation label`, r.label, scan);
    // What stands in quotes before the label, but for the names at each end: the first is one end's, the last the other's.
    const colon = colonIn(s.text);
    const head = s.text.slice(0, colon < 0 ? undefined : colon).replace(/#\S+\s*$/, '').trimEnd();
    const cards = [...head.matchAll(/"([^"]*)"/g)].filter((q) => q.index > 0 && q.index + q[0].length < head.length);
    for (const [card, role, said] of /** @type {const} */ ([[cards[0], 'relation start', r.fromCardinality], [cards[cards.length - 1], 'relation end', r.toCardinality]])) {
      if (said === undefined || card?.[1].trim() !== said) continue;
      const to = card.index + card[0].length;
      const whole = spanOf(s, s.text.slice(0, card.index).trimEnd().length, to);
      scan.places.set(`${i + 1}: ${role}`, placeAt(read, spanOf(s, card.index + 1, to - 1), between(inLine), { ...whole, text: '' }));
    }
  });
}

/** A relation's label, between the marks that say which way it is read. @param {Read} read @param {Statement} s @param {string} name @param {string | undefined} label @param {ElementScan} scan */
function scanLabel(read, s, name, label, scan) {
  const colon = colonIn(s.text);
  if (label === undefined || colon < 0) return;
  const m = /^\s*(?:[<>]\s*)?(.*?)(?:\s*[<>])?$/.exec(s.text.slice(colon + 1));
  if (!m) return;
  const from = colon + 1 + s.text.slice(colon + 1).indexOf(m[1]);
  const spell = (/** @type {string} */ t) => inLine(t).replace(/«\s*(.*?)\s*»/g, '<<$1>>');
  scan.places.set(name, placeAt(read, spanOf(s, from, from + m[1].length), spell, { ...spanOf(s, s.text.slice(0, colon).trimEnd().length), text: '' }));
}

/** @param {Read} read @param {Extract<Parsed, { type: 'state' }>['ast']} ast @param {ElementScan} scan @param {number} count How many lines there are. */
function scanState(read, ast, scan, count) {
  // The names this project gives (`__pseudo_0`, `__history_1`) are nowhere in the source.
  const named = ast.states.filter((s) => s.kind === 'normal' && !s.id.startsWith('__'));
  scanNamed(read, 'state', named, 'state', scan);
  for (const state of named) {
    if (!state.description) continue;
    /** @type {Span[]} */
    const items = [];
    for (let i = 0; i < count; i++) {
      const s = read.line(i);
      const colon = colonIn(s.text);
      const head = colon < 0 ? '' : s.text.slice(0, colon).replace(/^state\s+/i, '').replace(/<<.*?>>|#\S*/g, '').trim();
      if (![state.id, `"${state.id}"`].includes(head) && !head.endsWith(` as ${state.id}`) && !head.startsWith(`${state.id} as `)) continue;
      let from = colon + 1;
      for (const part of s.text.slice(from).split('\\n')) {
        const { lead, trail } = margins(part);
        if (part.trim()) items.push(spanOf(s, from + lead, from + part.length - trail));
        from += part.length + 2;
      }
    }
    // The lines found say what the parser read, or they are not the right ones (a note's text may look like them).
    if (items.map((p) => read.source.slice(p.start, p.end)).join('\n') !== state.description.join('\n')) continue;
    scan.lines.set(`${state.id}: description`, { items, write: (line) => (line.match(ACTIVE) ? null : line) });
  }
  (ast.notes ?? []).forEach((n, i) => {
    const lines = read.origin(n);
    if (!lines) return;
    const s = read.line(lines.start);
    const name = `${i + 1}: note`;
    const block = lines.end > lines.start;
    const place = block ? blockText(read, lines, inLine) : afterColon(read, s, inLine);
    if (place) scan.places.set(name, place);
    scan.statements.set(name, { start: s.start, end: read.line(lines.end).end });
  });
  ast.transitions.forEach((t, i) => {
    const lines = read.origin(t);
    if (!lines) return;
    const s = read.line(lines.start);
    scan.statements.set(`${i + 1}: transition`, s);
    const label = t.label === undefined ? null : afterColon(read, s, inLine);
    if (label) scan.places.set(`${i + 1}: transition label`, label);
  });
}

/** @param {Read} read @param {Extract<Parsed, { type: 'er' }>['ast']} ast @param {ElementScan} scan */
function scanEr(read, ast, scan) {
  scanNamed(read, 'er', ast.entities, 'entity', scan);
  for (const e of ast.entities) {
    const items = e.attributes.map((a) => {
      const lines = read.origin(a);
      return lines ? read.line(lines.start) : null;
    });
    if (items.length === 0 || items.includes(null)) continue;
    scan.lines.set(`${e.id.replace(/\s+/g, ' ').trim()}: attributes`, {
      items: /** @type {Span[]} */ (items),
      write: (line) => (LINE_START.test(line) || /^[{}]|^(?:--|\.\.|==|__)/.test(line) || line.match(ACTIVE) ? null : line.replace(/«\s*(.*?)\s*»/g, '<<$1>>')),
    });
  }
  ast.relationships.forEach((r, i) => {
    const lines = read.origin(r);
    if (!lines) return;
    const s = read.line(lines.start);
    scan.statements.set(`${i + 1}: relation`, s);
    scanLabel(read, s, `${i + 1}: relation label`, r.label, scan);
  });
}

/**
 * How a PlantUML source of one of the four types is read, or null when it is not one.
 * @param {string} source @param {string} language The fence's: a `plantuml` one may leave out `@startuml`.
 * @returns {import('./element-edit.mjs').Reader | null}
 */
export function plantUmlReader(source, language) {
  // As the Lua filter: the core tells PlantUML by its first line.
  const wrapped = language !== 'mermaid' && !/^\s*@start/.test(source);
  const parse = (/** @type {string} */ text) => parsePlantUml(wrapped ? `@startuml\n${text}\n@enduml` : text);
  const first = parse(source);
  if (!first) return null;
  return {
    type: first.type,
    plantUml: true,
    texts: (text) => {
      const parsed = parse(text);
      return parsed ? textsOf(parsed) : new Map();
    },
    sequence: (text) => {
      const parsed = parse(text);
      return parsed?.type === 'sequence' ? parsed.ast : null;
    },
    scan: (text) => {
      /** @type {ElementScan} */
      const scan = { places: new Map(), lines: new Map(), statements: new Map(), boxes: new Map() };
      const parsed = parse(text);
      if (!parsed) return scan;
      /** @type {Statement[]} */
      const lines = [];
      let from = 0;
      for (const raw of text.split('\n')) {
        const { lead } = margins(raw);
        const said = raw.trim();
        const start = from + (said ? lead : 0);
        lines.push({ start, end: start + said.length, text: said.length > MAX_LINE ? '' : said });
        from += raw.length + 1;
      }
      const shift = wrapped ? 1 : 0;
      /** @type {Read} */
      const read = {
        source: text,
        line: (index) => lines[index] ?? { start: text.length, end: text.length, text: '' },
        origin: (element) => {
          const at = parsed.origins.get(element);
          return at && { start: at.start - shift, end: at.end - shift };
        },
      };
      if (parsed.type === 'sequence') scanSequence(read, parsed.ast, scan);
      else if (parsed.type === 'class') {
        scanClass(read, parsed.ast, scan);
        scanBoxes(read, 'class', parsed.ast.classes, 'class', scan, lines.length);
      } else if (parsed.type === 'state') {
        scanState(read, parsed.ast, scan, lines.length);
        scanBoxes(read, 'state', parsed.ast.states, 'state', scan, lines.length);
      } else {
        scanEr(read, parsed.ast, scan);
        scanBoxes(read, 'er', parsed.ast.entities, 'entity', scan, lines.length);
      }
      return scan;
    },
  };
}
