/**
 * The changes made in Word to a sequence, class, state or ER drawing, carried into the author's Mermaid or PlantUML
 * (ADR 0015).
 *
 * Its shapes say which element each one draws (`packages/core/src/translator/shape-names.ts`), so two states of one
 * drawing are compared element by element, and a change is written where that element is in the source
 * (`element-scan.mjs`, `plantuml-scan.mjs`). Each edit is then checked: the source, read again by the core, must say what Word says there and
 * the same as before everywhere else. An edit that does not is undone and reported, like any change with no safe edit.
 */

import { parseSequence } from '@md2nativedocx/core/internals';
import { BOX_ROLE, IN_BOX, PLAIN_ID, appended, arrowStatement, attachedLines, bareStatement, boxStatement, holds } from './element-add.mjs';
import { elementTexts, elementType, scanElements } from './element-scan.mjs';
import { newId } from './new-id.mjs';
import { plantUmlReader } from './plantuml-scan.mjs';
import { heightsOf, insertedAfter, isOneMessageMore, isOneParticipantMore, messageStatement, sequenceAdditions, slotOf } from './sequence-add.mjs';
import { diff } from './text-merge.mjs';

/**
 * A shape of a drawing: what it says, one paragraph a line, and whether it is a line rather than a box.
 * `framed`: a box with an outline. For a line, `from` and `to` are the ids of the shapes it is attached to, `start` and
 * `end` whether it has an arrowhead there, `leftwards` whether it starts at its right (undefined: turned some other way).
 * @typedef {{ name: string, text: string, line: boolean, id?: string, framed?: boolean, from?: string, to?: string,
 *   box?: { x: number, y: number, w: number, h: number }, start?: boolean, end?: boolean, dashed?: boolean, leftwards?: boolean }} ShapeText
 * @typedef {{ start: number, end: number, text: string }} Edit
 * @typedef {{ source: string, applied: number, problems: string[] }} Merged
 */

/**
 * One change. `name`: the element's (`3: message`).
 * @typedef {{ type: 'text', name: string, was: string, now: string } | { type: 'delete', name: string } | { type: 'deleteBox', name: string }
 *   | { type: 'addMessage', message: import('./sequence-add.mjs').AddedMessage } | { type: 'addParticipant', id: string, text: string }
 *   | { type: 'addBox', id: string, text: string } | { type: 'addLine', line: import('./element-add.mjs').AddedLine }
 *   | { type: 'other', what: string }} Change
 */

const ROLES =
  'title|participant|participant below|lifeline|message|message arrow|message number|block|block kind|participant group|class|annotation|attributes|' +
  'methods|namespace|interface|interface line|relation|relation label|relation start|relation end|state|description|transition|transition label|entity|' +
  'entity group|note|note line';
/** A name this project gives, without the numbers added to make it unique in the document. */
const NAME = new RegExp(`^(.+): (${ROLES})(?: \\d+)*$`);

/** @param {string} name @returns {{ key: string, role: string } | null} */
function nameOf(name) {
  // A VML id spells a character it cannot hold `_x0020_`.
  const m = NAME.exec(name.replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16))).replace(/\s+/g, ' ').trim());
  return m && { key: m[1], role: m[2] };
}

/** Whether a drawing's shapes say what they draw: one this project wrote, since the names exist. @param {ReadonlyArray<{ name: string }> | undefined} shapes */
export const isNamed = (shapes) => shapes !== undefined && shapes.some((s) => nameOf(s.name) !== null);

const squashed = (/** @type {string} */ text) => text.replace(/\s+/g, ' ').trim();
/** What an element says, from what its shape says: a guard's brackets and an annotation's quotes are drawn, not written. */
const said = (/** @type {string} */ role, /** @type {string} */ text) =>
  role === 'block' ? text.replace(/^\s*\[([\s\S]*)\]\s*$/, '$1') : role === 'annotation' ? text.replace(/^\s*«([\s\S]*)»\s*$/, '$1').trim() : text;

/** The elements numbered in source order whose statement can be deleted, with the shapes of each. */
const FAMILIES = Object.freeze({
  message: { main: 'message arrow', others: ['message', 'message number'] },
  relation: { main: 'relation', others: ['relation label', 'relation start', 'relation end'] },
  transition: { main: 'transition', others: ['transition label'] },
  note: { main: 'note', others: ['note line'] },
});
/** @param {string} role */
const familyOf = (role) => Object.values(FAMILIES).find((f) => f.main === role || f.others.includes(role));
/** Boxes whose text is a list, one member a line. */
const LISTS = new Set(['attributes', 'methods', 'description']);

/** The roles a class, a state and an entity are known by. @type {ReadonlySet<string>} */
const BOX_ROLES = new Set(Object.values(BOX_ROLE));

/** The name of a shape without the number the CLI adds to a repeated one. @param {string} name */
const plainName = (name) => squashed(name.replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)))).replace(/(?: \d+)+$/, '');

/**
 * The frame of each class, state and entity: the smallest outlined box around its text. It is known by its shape's name,
 * which several may share (two boxes that say the same): hence how many outlined boxes have each name.
 * @param {ShapeText[]} shapes
 */
function framesOf(shapes) {
  const outlined = shapes.filter((s) => s.framed && s.box && !nameOf(s.name));
  /** @type {Map<string, string>} */
  const names = new Map();
  for (const shape of shapes) {
    const name = nameOf(shape.name);
    const { box } = shape;
    if (!name || !BOX_ROLES.has(name.role) || !box) continue;
    const area = (/** @type {ShapeText} */ s) => (s.box ? s.box.w * s.box.h : Infinity);
    const around = outlined.filter((s) => s.box && holds(s.box, box)).sort((x, y) => area(x) - area(y));
    if (around.length > 0) names.set(name.key, plainName(around[0].name));
  }
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const s of outlined) counts.set(plainName(s.name), (counts.get(plainName(s.name)) ?? 0) + 1);
  return { names, counts };
}

/**
 * A drawing's shapes by element: a text for each box, one for each line's segments.
 * @param {ShapeText[]} shapes
 */
function byElement(shapes) {
  /** @type {Map<string, { key: string, role: string, texts: string[] }>} */
  const elements = new Map();
  /** Boxes no name says anything about. @type {ShapeText[]} */
  const boxes = [];
  let lines = 0;
  for (const shape of shapes) {
    const name = nameOf(shape.name);
    const own = name && `${name.key}: ${name.role}`;
    if (name && own) {
      const element = elements.get(own) ?? { ...name, texts: [] };
      element.texts.push(said(name.role, shape.text));
      elements.set(own, element);
    } else if (shape.line) lines++;
    else if (shape.text) boxes.push(shape);
  }
  const sequence = sequenceAdditions(shapes, nameOf, boxes);
  const loose = boxes.filter((b) => !sequence?.boxes.has(b));
  return { elements, boxes: loose, texts: loose.map((b) => b.text), lines: lines - (sequence?.lines ?? 0), frames: framesOf(shapes), attached: attachedLines(shapes, nameOf, boxes), sequence };
}

const quote = (/** @type {string} */ text) => `"${squashed(text).length > 60 ? `${squashed(text).slice(0, 57)}…` : squashed(text)}"`;

/**
 * An element in words, by what it says.
 * @param {string} name @param {ReturnType<typeof byElement>} drawing
 */
function inWords(name, drawing) {
  const element = drawing.elements.get(name);
  const { key, role } = element ?? { key: '', role: '' };
  const text = (/** @type {string} */ other) => drawing.elements.get(`${key}: ${other}`)?.texts[0] ?? '';
  const numbered = (/** @type {string} */ what, /** @type {string} */ own) => (own ? `the ${what} ${quote(own)}` : `${what} number ${key}`);
  switch (role) {
    case 'message':
    case 'message arrow':
    case 'message number':
      return `${role === 'message arrow' ? 'the arrow of ' : role === 'message number' ? 'the number of ' : ''}${numbered('message', text('message'))}`;
    case 'relation':
    case 'relation label':
      return `${role === 'relation' ? 'the line of ' : ''}${numbered('relation', text('relation label'))}`;
    case 'relation start':
    case 'relation end':
      return `the ${quote(element?.texts[0] ?? '')} at one end of ${numbered('relation', text('relation label'))}`;
    case 'transition':
    case 'transition label':
      return `${role === 'transition' ? 'the arrow of ' : ''}${numbered('transition', text('transition label'))}`;
    case 'note':
    case 'note line':
      return `${role === 'note line' ? 'the line of ' : ''}${numbered('note', text('note'))}`;
    case 'attributes':
    case 'methods':
      return `the ${role} of ${quote(text('class') || text('entity') || key)}`;
    case 'annotation':
    case 'description':
      return `the ${role} of ${quote(text('class') || text('state') || key)}`;
    case 'block':
    case 'block kind':
      return `the condition ${quote(element?.texts[0] ?? '')}`;
    case 'participant below':
    case 'lifeline':
      return `the ${role === 'lifeline' ? 'lifeline' : 'lower box'} of ${quote(text('participant'))}`;
    case 'entity group':
    case 'participant group':
      return `the group ${quote(element?.texts[0] ?? '')}`;
    default:
      return `the ${role} ${quote(element?.texts[0] ?? '')}`;
  }
}

/**
 * The keys of the classes, states and entities taken out whole: nothing of their text is left, nor their frame. A frame
 * left empty is a text deleted, not a box.
 * @param {ReturnType<typeof byElement>} a The state before. @param {ReturnType<typeof byElement>} b @returns {Set<string>}
 */
function boxesGone(a, b) {
  const left = new Set([...b.elements.values()].filter((e) => IN_BOX.has(e.role)).map((e) => e.key));
  const keys = [...a.elements.values()].filter((e) => BOX_ROLES.has(e.role) && !left.has(e.key)).map((e) => e.key);
  const frame = (/** @type {string} */ key) => a.frames.names.get(key);
  return new Set(keys.filter((key) => {
    const name = frame(key);
    if (name === undefined) return false;
    return (a.frames.counts.get(name) ?? 0) - (b.frames.counts.get(name) ?? 0) >= keys.filter((k) => frame(k) === name).length;
  }));
}

/** @param {ReturnType<typeof byElement>} a The state before. @param {ReturnType<typeof byElement>} b @returns {Change[]} */
function changesBetween(a, b) {
  /** @type {Change[]} */
  const changes = [];
  const other = (/** @type {string} */ what) => changes.push({ type: 'other', what });
  /** Elements already spoken for by another shape's change. @type {Set<string>} */
  const settled = new Set();
  const boxes = boxesGone(a, b);
  for (const [name, { key, role, texts }] of a.elements) {
    if (settled.has(name)) continue;
    if (IN_BOX.has(role) && boxes.has(key)) {
      if (BOX_ROLES.has(role)) changes.push({ type: 'deleteBox', name });
      continue;
    }
    const now = b.elements.get(name);
    if (role === 'participant') {
      // Two heads, one name: changed at either, it is changed.
      const below = `${key}: participant below`;
      const heads = [...(now?.texts ?? []), ...(b.elements.get(below)?.texts ?? [])].filter((t) => t !== texts[0] && t.trim());
      if (new Set(heads.map(squashed)).size > 1) other(`the two boxes of the participant ${quote(texts[0])} now read ${heads.map(quote).join(' and ')}`);
      else if (heads.length > 0) changes.push({ type: 'text', name, was: texts[0], now: heads[0] });
      if (now && b.elements.has(below) === a.elements.has(below)) settled.add(below);
      if (now) continue;
    }
    if (!now) {
      const family = familyOf(role);
      const whole = family && [family.main, ...family.others].map((r) => `${key}: ${r}`);
      if (whole && role === family.main && whole.every((n) => !b.elements.get(n)?.texts.some((t) => t.trim()) && !(n !== name && a.elements.has(n) && b.elements.has(n)))) {
        for (const n of whole) settled.add(n);
        changes.push({ type: 'delete', name });
      } else if (family && role !== family.main && !a.elements.has(`${key}: ${family.main}`)) other(`${inWords(name, a)} is deleted`);
      else if (family && role !== family.main && !b.elements.has(`${key}: ${family.main}`)) continue; // said with its line
      else if (/^(?:message|relation (?:label|start|end)|transition label)$/.test(role)) changes.push({ type: 'text', name, was: texts[0], now: '' });
      else other(`${inWords(name, a)} is deleted`);
      continue;
    }
    if (now.texts.length < texts.length) other(`a part of ${inWords(name, a)} is deleted`);
    for (const extra of now.texts.slice(texts.length)) other(extra.trim() ? `a box ${quote(extra)} is added` : `${inWords(name, a)} is there twice`);
    const [was, is] = [texts[0], now.texts[0]];
    if (was !== is) changes.push({ type: 'text', name, was, now: is });
  }
  // A line deleted whose texts stay was not a deletion: its own shape is said above. The rest is new.
  for (const [name, element] of b.elements) if (!a.elements.has(name)) other(element.texts[0].trim() ? `a box ${quote(element.texts[0])} is added` : 'a line is added');
  const left = [...a.texts];
  for (const { id, text, framed } of b.boxes) {
    const i = left.indexOf(text);
    if (i >= 0) left.splice(i, 1);
    else if (id !== undefined && framed) changes.push({ type: 'addBox', id, text });
    else other(`a box ${quote(text)} is added`);
  }
  for (const text of left) other(`the box ${quote(text)} is deleted`);
  for (const { id, text } of b.sequence?.participants ?? []) changes.push({ type: 'addParticipant', id, text });
  for (const message of b.sequence?.messages ?? []) changes.push({ type: 'addMessage', message });
  for (const { shape: _, ...line } of b.attached) changes.push({ type: 'addLine', line });
  const more = b.lines - b.attached.length - a.lines;
  if (more > 0) other(more === 1 ? 'a line is added' : `${more} lines are added`);
  if (more < 0) other(more === -1 ? 'a line is deleted' : `${-more} lines are deleted`);
  return changes;
}

/**
 * A change in words.
 * @param {Change} c @param {ReturnType<typeof byElement>} a The state before. @param {ReturnType<typeof byElement>} b
 */
function describe(c, a, b) {
  if (c.type === 'other') return c.what;
  if (c.type === 'addBox') return `a box ${quote(c.text)} is added`;
  if (c.type === 'addParticipant') return `a participant ${quote(c.text)} is added`;
  if (c.type === 'addMessage') {
    const [from, to] = [c.message.from, c.message.to].map((end) =>
      'box' in end ? b.sequence?.participants.find((p) => p.id === end.box)?.text ?? '' : a.elements.get(`${end.key}: participant`)?.texts[0] ?? end.key);
    return `a message ${c.message.text ? `${quote(c.message.text)} ` : ''}from ${quote(from)} to ${quote(to)} is added`;
  }
  if (c.type === 'addLine') {
    const [from, to] = [c.line.from, c.line.to].map((end) =>
      'box' in end ? b.boxes.find((s) => s.id === end.box)?.text ?? '' : Object.values(BOX_ROLE).map((r) => a.elements.get(`${end.key}: ${r}`)?.texts[0]).find(Boolean) ?? end.key);
    return `a line between ${quote(from)} and ${quote(to)} is added`;
  }
  if (c.type === 'deleteBox') return `${inWords(c.name, a)} is deleted`;
  if (c.type === 'delete') return `${inWords(c.name, a).replace(/^the (?:arrow|line) of /, '')} is deleted`;
  if (LISTS.has(a.elements.get(c.name)?.role ?? '')) {
    const [was, now] = [c.was, c.now].map((t) => t.split('\n').map(squashed).filter(Boolean));
    const list = (/** @type {string[]} */ lines) => lines.slice(0, 5).map(quote).join(', ') + (lines.length > 5 ? '…' : '');
    const [gone, come] = [was.filter((l) => !now.includes(l)), now.filter((l) => !was.includes(l))];
    if (gone.length + come.length === 0) return `${inWords(c.name, a)} are in another order`;
    return `${inWords(c.name, a)}: ${[gone.length > 0 ? `${list(gone)} is gone` : '', come.length > 0 ? `${list(come)} is new` : ''].filter(Boolean).join(', ')}`;
  }
  return c.now.trim() ? `${inWords(c.name, a)} now reads ${quote(c.now)}` : `the text of ${inWords(c.name, a)} is deleted`;
}

/**
 * What changed between two states of a drawing whose shapes are named, in words.
 * @param {ShapeText[]} was @param {ShapeText[]} is @returns {string[]}
 */
export function elementChanges(was, is) {
  const [a, b] = [byElement(was), byElement(is)];
  return changesBetween(a, b).map((c) => describe(c, a, b));
}

/**
 * Whether the drawing made from a merged source says what the edited one does. Not byte by byte: a text retyped in
 * Word is wrapped otherwise once drawn, a participant renamed on one head is on both, and what follows a deleted
 * message is numbered again.
 * @param {ShapeText[]} merged @param {ShapeText[]} wanted
 */
export function saysTheSame(merged, wanted) {
  const [a, b] = [merged, wanted].map((shapes) => {
    const drawing = byElement(shapes);
    numberAdditions(drawing, shapes);
    /** @type {Map<string, string[]>} */
    const out = new Map();
    /** @type {Map<string, string>} */
    const renumbered = new Map();
    for (const [family, { main, others }] of Object.entries(FAMILIES)) {
      const keys = new Set([...drawing.elements.values()].filter((e) => e.role === main || others.includes(e.role)).map((e) => Number(e.key)));
      [...keys].sort((x, y) => x - y).forEach((key, i) => renumbered.set(`${family} ${key}`, String(i + 1)));
    }
    for (const { key, role, texts } of drawing.elements.values()) {
      if (role === 'message number') continue;
      const family = Object.entries(FAMILIES).find(([, f]) => f.main === role || f.others.includes(role))?.[0];
      const name = `${(family && renumbered.get(`${family} ${key}`)) ?? key}: ${role}`;
      const own = texts.map((t) => (LISTS.has(role) ? t.split('\n').map(squashed).filter(Boolean).join('\n') : squashed(t)));
      // An arrow is one line or several, as its way round the boxes needs: a longer text elsewhere may change that.
      if (own.some(Boolean) || !/^(?:message|relation|transition)/.test(role) || role === main(role)) out.set(name, own.some(Boolean) ? own : ['']);
    }
    return { out, heads: drawing.sequence?.participants.map((p) => squashed(p.text)) ?? [], texts: drawing.texts.map(squashed), lines: drawing.lines, attached: drawing.attached.length };
  });
  // A box or an arrow added in Word has no name there; the one drawn from the source has.
  const isNew = (/** @type {string} */ name, /** @type {RegExp} */ role) => role.test(name) && !b.out.has(name);
  b.texts = b.texts.filter((text) => {
    const at = a.texts.indexOf(text);
    if (at >= 0) return a.texts.splice(at, 1).length === 0;
    const drawn = [...a.out].find(([name, texts]) => isNew(name, /: (?:class|state|entity)$/) && texts.join(' ') === text);
    return !drawn || !a.out.delete(drawn[0]);
  });
  for (const text of b.heads) {
    const drawn = [...a.out].find(([name, texts]) => isNew(name, /: participant$/) && texts.join(' ') === text);
    if (!drawn) return false;
    for (const role of ['participant', 'participant below', 'lifeline']) a.out.delete(drawn[0].replace(/participant$/, role));
  }
  for (const name of [...a.out.keys()].filter((n) => isNew(n, /: (?:transition|relation)$/)).slice(0, b.attached)) {
    a.out.delete(name);
    b.lines--;
  }
  if (a.out.size !== b.out.size || a.lines !== b.lines || a.texts.join('\n') !== b.texts.join('\n')) return false;
  for (const [name, texts] of a.out) {
    const wantedTexts = b.out.get(name);
    if (!wantedTexts || wantedTexts.length !== texts.length) return false;
    if (/: participant(?: below)?$/.test(name)) {
      const key = name.replace(/: participant(?: below)?$/, '');
      const heads = [`${key}: participant`, `${key}: participant below`].flatMap((n) => b.out.get(n) ?? []);
      if (!heads.includes(texts[0])) return false;
    } else if (texts.join('\n') !== wantedTexts.join('\n')) return false;
  }
  return true;
}
/**
 * The messages added to a sequence drawing, as elements numbered between those they are between.
 * @param {ReturnType<typeof byElement>} drawing @param {ShapeText[]} shapes
 */
function numberAdditions({ elements, sequence }, shapes) {
  const arrows = shapes.flatMap((s) => {
    const name = nameOf(s.name);
    return name?.role === 'message arrow' && s.box ? [{ key: Number(name.key), y: s.box.y }] : [];
  });
  sequence?.messages.forEach((message, i) => {
    const key = String(Math.max(0, ...arrows.filter((a) => a.y < message.top).map((a) => a.key)) + (i + 1) / (sequence.messages.length + 1));
    elements.set(`${key}: message arrow`, { key, role: 'message arrow', texts: [''] });
    if (message.text) elements.set(`${key}: message`, { key, role: 'message', texts: [message.text] });
  });
}

/** @param {string} role */
const main = (role) => familyOf(role)?.main;

/** @param {string} source @param {Edit[]} edits */
function edited(source, edits) {
  let out = source;
  for (const e of [...edits].sort((x, y) => y.start - x.start || y.end - x.end)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return out;
}

/** The edit taking a statement out, its line with it when nothing else is on it. @param {string} source @param {{ start: number, end: number }} s @returns {Edit} */
function removal(source, s) {
  let { start, end } = s;
  while (start > 0 && /[ \t]/.test(source[start - 1])) start--;
  while (end < source.length && /[ \t;]/.test(source[end])) end++;
  if ((start > 0 && source[start - 1] !== '\n') || (end < source.length && source[end] !== '\n')) return { start: s.start, end, text: '' };
  return end < source.length ? { start, end: end + 1, text: '' } : { start: Math.max(0, start - 1), end, text: '' };
}

/**
 * The edits making a box's list say `now`: a line changed in place, added after the one before it, or taken out.
 * @param {string} source @param {import('./element-scan.mjs').Lines} lines @param {string[]} was @param {string[]} now
 * @returns {Edit[] | null}
 */
function listEdits(source, { items, write }, was, now) {
  const hunks = diff(was, now);
  if (!hunks || items.length !== was.length) return null;
  /** @type {Edit[]} */
  const edits = [];
  for (const h of hunks) {
    const paired = Math.min(h.aEnd - h.aStart, h.bEnd - h.bStart);
    for (let i = 0; i < paired; i++) {
      const item = items[h.aStart + i];
      const text = write(now[h.bStart + i], item);
      if (text === null) return null;
      edits.push({ start: item.start, end: item.end, text });
    }
    for (let i = h.aStart + paired; i < h.aEnd; i++) edits.push(removal(source, items[i]));
    /** @type {string[]} */
    const added = [];
    for (let i = h.bStart + paired; i < h.bEnd; i++) {
      const text = write(now[i], undefined);
      if (text === null) return null;
      added.push(text);
    }
    if (added.length === 0) continue;
    const after = h.aStart + paired - 1;
    const near = items[Math.max(0, after)];
    const lineStart = source.lastIndexOf('\n', near.start - 1) + 1;
    // What starts the line of the member beside it: its indentation, or `Order : ` for a member outside a body.
    const head = source.slice(lineStart, near.start);
    if (after >= 0) edits.push({ start: near.end, end: near.end, text: added.map((l) => `\n${head}${l}`).join('') });
    else edits.push({ start: lineStart, end: lineStart, text: added.map((l) => `${head}${l}\n`).join('') });
  }
  return edits;
}

/**
 * What the source should say once a change is made, by element.
 * @param {Map<string, string>} texts @param {Change} c @param {string} role
 */
function expected(texts, c, role) {
  const out = new Map(texts);
  if (c.type === 'text') {
    if (c.now.trim()) out.set(c.name, c.now);
    else out.delete(c.name);
  }
  if (c.type === 'deleteBox') {
    const key = c.name.slice(0, c.name.lastIndexOf(': '));
    for (const name of texts.keys()) if (name === `${key} is in` || (name.startsWith(`${key}: `) && IN_BOX.has(name.slice(key.length + 2)))) out.delete(name);
  }
  if (c.type !== 'delete') return out;
  const family = familyOf(role);
  const gone = Number(c.name.slice(0, c.name.indexOf(':')));
  for (const r of family ? [family.main, ...family.others] : []) {
    let n = gone;
    for (; [...out.keys()].some((name) => name.endsWith(`: ${r}`) && Number(name.slice(0, name.indexOf(':'))) > n); n++) {
      const next = out.get(`${n + 1}: ${r}`);
      if (next === undefined) out.delete(`${n}: ${r}`);
      else out.set(`${n}: ${r}`, next);
    }
    out.delete(`${n}: ${r}`);
  }
  return out;
}

/** @param {Map<string, string>} a @param {Map<string, string>} b */
const sameTexts = (a, b) => a.size === b.size && [...a].every(([name, text]) => squashed(b.get(name) ?? '') === squashed(text));

/**
 * How a source of one of the four types is read, in its language.
 * @typedef {{ type: import('./element-scan.mjs').ElementType, plantUml: boolean, texts: (source: string) => Map<string, string>, scan: (source: string) => import('./element-scan.mjs').ElementScan,
 *   sequence: (source: string) => ReturnType<typeof parseSequence>['ast'] | null }} Reader `sequence`: the whole of a sequence, null for another type.
 */

/** @param {string} source @param {string} language The fence's. @returns {Reader | null} */
function readerOf(source, language) {
  const type = elementType(source);
  if (type) return { type, plantUml: false, texts: (s) => elementTexts(s, type), scan: (s) => scanElements(s, type), sequence: (s) => (type === 'sequence' ? parseSequence(s).ast : null) };
  return plantUmlReader(source, language);
}

/**
 * The author's diagram with what was done to its drawing in Word, or null when it is not one of the four types.
 * @param {string} source @param {ShapeText[]} was What it was drawn as. @param {ShapeText[]} is What it is now.
 * @param {string} language `mermaid`, `plantuml` or `puml`.
 * @returns {Merged | null}
 */
export function mergeElements(source, was, is, language) {
  const reader = readerOf(source, language);
  if (!reader) return null;
  const [a, b] = [byElement(was), byElement(is)];
  const changes = changesBetween(a, b);
  const number = (/** @type {Change} */ c) => (c.type === 'delete' ? Number(c.name.slice(0, c.name.indexOf(':'))) : Infinity);
  // What is deleted last, from the end: the numbers of what comes before stay right.
  const ordered = [...changes.filter((c) => c.type === 'text'), ...changes.filter((c) => c.type === 'delete').sort((x, y) => number(y) - number(x))];
  const problems = changes.filter((c) => c.type === 'other').map((c) => describe(c, a, b));
  let out = source;
  let applied = 0;
  let texts = reader.texts(source);
  /** The elements deleted from the source. @type {Set<string>} */
  const gone = new Set();
  for (const c of ordered) {
    const next = c.type !== 'text' && c.type !== 'delete' ? null : attempt(out, texts, c, reader, a.elements.get(c.name)?.role ?? '');
    if (!next) {
      problems.push(describe(c, a, b));
      continue;
    }
    ({ source: out, texts } = next);
    applied++;
    if (c.type === 'delete') gone.add(c.name);
  }
  // The boxes, once their arrows are: a composite state waits for those inside it.
  let waiting = changes.flatMap((c) => (c.type === 'deleteBox' ? [c] : []));
  for (let before = Infinity; waiting.length > 0 && waiting.length < before; ) {
    before = waiting.length;
    waiting = waiting.filter((c) => {
      const next = stillTied(c.name, texts) ? null : attempt(out, texts, c, reader, '');
      if (next) {
        ({ source: out, texts } = next);
        applied++;
      }
      return !next;
    });
  }
  for (const c of waiting) problems.push(`${describe(c, a, b)}${stillTied(c.name, texts)}`);
  // What is added, at the end: the boxes, then the arrows, which may join them.
  /** The ids of the boxes added, by their shape's. @type {Map<string, string>} */
  const ids = new Map();
  for (const kind of ['addBox', 'addLine']) {
    for (const c of changes) {
      if (c.type !== kind) continue;
      const next = c.type === 'addBox' ? addedBox(out, texts, c, reader, ids) : c.type === 'addLine' ? addedLine(out, texts, c.line, reader, ids) : null;
      if (!next) {
        problems.push(describe(c, a, b));
        continue;
      }
      ({ source: out, texts } = next);
      applied++;
    }
  }
  // In a sequence, where the drawing puts it: the participants, then the messages, the last first, so that the place of
  // the others stays right.
  const messages = changes.filter((c) => c.type === 'addMessage').reverse();
  if (messages.length > 0 || changes.some((c) => c.type === 'addParticipant')) {
    const heights = heightsLeft(reader.sequence(source)?.items ?? [], is, gone);
    for (const c of [...changes.filter((d) => d.type === 'addParticipant'), ...messages]) {
      const next = c.type === 'addParticipant' ? addedParticipant(out, c, reader, ids) : addedMessage(out, c.message, heights, reader, ids);
      if (next === null) problems.push(describe(c, a, b));
      else {
        out = next;
        applied++;
      }
    }
  }
  return { source: out, applied, problems };
}

/**
 * What keeps a box in the source, in words: what is still drawn that names it, or nothing to say.
 * @param {string} name @param {Map<string, string>} texts What the source says.
 */
function stillTied(name, texts) {
  const key = name.slice(0, name.lastIndexOf(': '));
  const ties = [...texts].filter(([other, text]) => /^\d+: (?:relation|transition|note line)$/.test(other) && (text === key || text.split(' ').includes(key)));
  const inside = [...texts].filter(([other, text]) => other.endsWith(' is in') && text.replace(/\/\d+$/, '') === key);
  if (ties.length > 0) return ', but not the arrows or notes tied to it';
  return inside.length > 0 ? ', but not all the states inside it' : '';
}

/**
 * Where the items of a sequence still in the source are in the drawing.
 * @param {ReturnType<typeof parseSequence>['ast']['items']} items As the author wrote them. @param {ShapeText[]} shapes
 * @param {Set<string>} gone The messages and notes deleted since.
 */
function heightsLeft(items, shapes, gone) {
  let [messages, notes] = [0, 0];
  const kept = items.map((item) => !gone.has(item.type === 'message' ? `${++messages}: message arrow` : item.type === 'note' ? `${++notes}: note` : ''));
  return heightsOf(items, shapes, nameOf).filter((_, i) => kept[i]);
}

/**
 * The source with a participant added as the last column, declared before anything names it: ahead of the first item, or
 * once all the others are known when the author leaves them undeclared.
 * @param {string} source @param {{ id: string, text: string }} box @param {Reader} reader @param {Map<string, string>} ids
 * @returns {string | null}
 */
function addedParticipant(source, { id: shape, text }, reader, ids) {
  const before = reader.sequence(source);
  if (!before) return null;
  const id = newId(text, new Set(source.match(/[\p{L}\p{N}_]+/gu) ?? []));
  const statement = `participant ${id}`;
  const { items = [] } = reader.scan(source);
  const last = before.participants[before.participants.length - 1]?.id ?? '';
  const met = before.items.findIndex((i) => ('actors' in i ? i.actors : 'actor' in i ? [i.actor] : 'from' in i ? [i.from, i.to] : []).includes(last));
  for (const at of before.items.length === 0 ? [null] : [-1, met]) {
    const declared = at === null ? appended(source, statement) : insertedAfter(source, items, at, statement);
    const read = declared === null ? null : reader.sequence(declared);
    if (declared === null || !read || !isOneParticipantMore(before, read, id)) continue;
    const done = saying(declared, `${id}: participant`, id, text, reader);
    if (done !== null) ids.set(shape, id);
    return done;
  }
  return null;
}

/**
 * The source with a message added where the drawing has it.
 * @param {string} source @param {import('./sequence-add.mjs').AddedMessage} message
 * @param {Array<number | undefined>} heights Where the drawing has the items of the source, those added since left out.
 * @param {Reader} reader @param {Map<string, string>} ids The ids given to the participants added, by shape.
 * @returns {string | null}
 */
function addedMessage(source, message, heights, reader, ids) {
  const before = reader.sequence(source);
  const at = slotOf(heights, message);
  if (!before || at === null) return null;
  const [from, to] = [message.from, message.to].map((end) => ('box' in end ? ids.get(end.box) : before.participants.find((p) => squashed(p.id) === end.key)?.id));
  if (from === undefined || to === undefined) return null;
  const { items = [] } = reader.scan(source);
  const statement = messageStatement(from, to, message, message.text && 'x', reader.plantUml);
  const typeAt = (/** @type {number} */ i) => before.items[i]?.type ?? '';
  const opens = /^block(?:Start|Else)$/.test(typeAt(at)) && !/^block(?:End|Else)$/.test(typeAt(at + 1));
  const after = before.items.length === 0 ? appended(source, statement) : insertedAfter(source, items, at, statement, opens, [...ids.values()]);
  const read = after === null ? null : reader.sequence(after);
  if (after === null || !read || !isOneMessageMore(before, read, at, { from, to, both: message.both, dashed: message.dashed })) return null;
  return saying(after, `${read.items.slice(0, at + 2).filter((i) => i.type === 'message').length}: message`, message.text && 'x', message.text, reader);
}

/**
 * A source whose new element says what Word does, spelt as any other text is.
 * @param {string} source @param {string} name @param {string} was @param {string} now @param {Reader} reader
 * @returns {string | null}
 */
const saying = (source, name, was, now, reader) =>
  now === was ? source : attempt(source, reader.texts(source), { type: 'text', name, was, now }, reader, '')?.source ?? null;

/**
 * The source with a box added: declared by its id alone, then given its text as any other box is.
 * @param {string} source @param {Map<string, string>} texts @param {{ id: string, text: string }} box @param {Reader} reader
 * @param {Map<string, string>} ids The ids given, by shape: this one's is added.
 * @returns {{ source: string, texts: Map<string, string> } | null}
 */
function addedBox(source, texts, { id: shape, text }, reader, ids) {
  if (reader.type === 'sequence') return null;
  // An id is taken wherever the source has the word: more than enough, and no list of what declares one.
  const id = newId(text, new Set(source.match(/[\p{L}\p{N}_]+/gu) ?? []));
  const name = `${id}: ${BOX_ROLE[reader.type]}`;
  const declared = appended(source, boxStatement(reader.type, id, reader.plantUml));
  const read = reader.texts(declared);
  if (!sameTexts(new Map([...texts, [name, id]]), read)) return null;
  const done = text === id ? { source: declared, texts: read } : attempt(declared, read, { type: 'text', name, was: id, now: text }, reader, BOX_ROLE[reader.type]);
  if (done) ids.set(shape, id);
  return done;
}

/**
 * The source with an arrow added.
 * @param {string} source @param {Map<string, string>} texts @param {import('./element-add.mjs').AddedLine} line @param {Reader} reader
 * @param {Map<string, string>} ids The ids given to the boxes added, by shape.
 * @returns {{ source: string, texts: Map<string, string> } | null}
 */
function addedLine(source, texts, line, reader, ids) {
  if (reader.type === 'sequence') return null;
  const [from, to] = [line.from, line.to].map((end) => ('box' in end ? ids.get(end.box) : end.key));
  const statement = from !== undefined && to !== undefined ? arrowStatement(reader.type, from, to, line) : null;
  if (!statement) return null;
  const after = appended(source, statement);
  const read = reader.texts(after);
  const come = [...read].filter(([name]) => !texts.has(name));
  if (come.length !== 1 || !/: (?:transition|relation)$/.test(come[0][0]) || !sameTexts(new Map([...texts, come[0]]), read)) return null;
  const ends = come[0][1].split(' ');
  return [ends[0], ends[ends.length - 1]].sort().join(' ') === [from, to].sort().join(' ') ? { source: after, texts: read } : null;
}

/**
 * A text retyped in Word, with the author's line breaks: a line of the drawing that ends where the text was wrapped for
 * its width goes on with the next, one typed in Word is a new line.
 * @param {string} own What the source says. @param {string} was The same as drawn. @param {string} now
 */
function unwrapped(own, was, now) {
  const [written, drawn, typed] = [own, was, now].map((t) => t.split('\n').map((l) => l.trim()));
  // The author's line each drawn one belongs to.
  /** @type {number[]} */
  const lineOf = [];
  let taken = '';
  for (const line of drawn) {
    const at = lineOf.length === 0 ? 0 : lineOf[lineOf.length - 1];
    const whole = lineOf.length > 0 && taken === squashed(written[at] ?? '');
    lineOf.push(whole ? at + 1 : at);
    taken = whole ? squashed(line) : squashed(`${taken} ${line}`);
  }
  const hunks = diff(drawn, typed);
  // A word cut in two to fit: which line is whose cannot be told.
  if (!hunks || lineOf[lineOf.length - 1] !== written.length - 1 || taken !== squashed(written[written.length - 1])) {
    return typed.join(drawn.length > written.length ? ' ' : '\n').trim();
  }
  /** @type {Array<number | undefined>} */
  const typedLineOf = [];
  let from = 0;
  for (const h of [...hunks, { aStart: drawn.length, aEnd: drawn.length, bStart: typed.length, bEnd: typed.length }]) {
    for (; from < h.aStart; from++) typedLineOf.push(lineOf[from]);
    for (let i = 0; i < h.bEnd - h.bStart; i++) typedLineOf.push(h.aStart + i < h.aEnd ? lineOf[h.aStart + i] : undefined);
    from = h.aEnd;
  }
  return typed.reduce((out, line, i) => (i === 0 ? line : `${out}${typedLineOf[i] !== undefined && typedLineOf[i] === typedLineOf[i - 1] ? ' ' : '\n'}${line}`), '').trim();
}

/**
 * One change made in the source, or null when it cannot be, or would change something else.
 * @param {string} source @param {Map<string, string>} texts What it says. @param {Extract<Change, { type: 'text' | 'delete' | 'deleteBox' }>} c
 * @param {Reader} reader @param {string} role
 * @returns {{ source: string, texts: Map<string, string> } | null}
 */
function attempt(source, texts, c, reader, role) {
  const scan = reader.scan(source);
  /** @type {Edit[] | null} */
  let edits = null;
  let wanted = c;
  if (c.type === 'delete') {
    const statement = scan.statements.get(c.name);
    return statement ? withoutStatement(source, texts, c, statement, reader, role) : null;
  } else if (c.type === 'deleteBox') {
    const parts = scan.boxes.get(c.name) ?? [];
    // A line inside a body already taken out goes with it.
    const outer = parts.filter((p) => !parts.some((o) => o !== p && o.start <= p.start && o.end >= p.end));
    edits = outer.length > 0 ? outer.map((p) => ('text' in p ? p : removal(source, p))) : null;
  } else {
    const own = texts.get(c.name);
    // What the drawing said is not what the source says: a text cut short, or a shape this does not understand.
    if (own === undefined || squashed(own) !== squashed(c.was)) return null;
    const list = scan.lines.get(c.name);
    if (list) {
      const [before, now] = [own, c.now].map((t) => t.split('\n').map(squashed).filter(Boolean));
      wanted = { ...c, now: now.join('\n') };
      edits = listEdits(source, list, before, now);
    } else {
      const place = scan.places.get(c.name);
      const now = unwrapped(own, c.was, c.now);
      if (squashed(now) === squashed(own) && now.split('\n').length === own.split('\n').length) return null;
      wanted = { ...c, now };
      const edit = now ? place?.write(now) : place?.drop;
      edits = edit ? [edit] : null;
    }
  }
  if (!edits) return null;
  const after = edited(source, edits);
  const read = reader.texts(after);
  return sameTexts(expected(texts, wanted, role), read) ? { source: after, texts: read } : null;
}

/**
 * The source without the statement of a message, relation, transition or note. When that statement is what made a box
 * appear, or come where it does, the box is named in its place.
 * @param {string} source @param {Map<string, string>} texts @param {Extract<Change, { type: 'delete' }>} c
 * @param {{ start: number, end: number }} statement @param {Reader} reader @param {string} role
 * @returns {{ source: string, texts: Map<string, string> } | null}
 */
function withoutStatement(source, texts, c, statement, reader, role) {
  const wanted = expected(texts, c, role);
  const boxRole = reader.type === 'sequence' ? 'participant' : BOX_ROLE[reader.type];
  const number = c.name.slice(0, c.name.indexOf(':'));
  const words = [texts.get(c.name), texts.get(`${number}: note line`)].flatMap((t) => t?.split(' ') ?? []);
  // `LINE-ITEM` is a name in a Mermaid ER diagram alone.
  const isId = (/** @type {string} */ id) => PLAIN_ID.test(reader.type === 'er' && !reader.plantUml ? id.replace(/-/g, '_') : id);
  const named = [...new Set(words)].filter((id) => isId(id) && texts.has(`${id}: ${boxRole}`)).slice(0, 2);
  const indent = /^[ \t]*/.exec(source.slice(source.lastIndexOf('\n', statement.start - 1) + 1))?.[0] ?? '';
  for (const ids of [[], ...named.map((id) => [id]), ...(named.length === 2 ? [named] : [])]) {
    const edit = ids.length === 0 ? removal(source, statement) : { ...statement, text: ids.map((id) => bareStatement(reader.type, id, reader.plantUml)).join(`\n${indent}`) };
    /** @type {string | null} */
    let out = edited(source, [edit]);
    for (const id of ids) {
      // What it says may have been written there too: `p[Person] ||--|| CUSTOMER : is`.
      const name = `${id}: ${boxRole}`;
      const [now, own] = [out === null ? undefined : reader.texts(out).get(name), wanted.get(name)];
      if (out !== null && now !== undefined && own !== undefined) out = saying(out, name, now, own, reader);
    }
    const read = out === null ? null : reader.texts(out);
    if (out !== null && read && sameTexts(wanted, read)) return { source: out, texts: read };
  }
  return null;
}
