/**
 * The messages and participants added in Word to a sequence drawing, and where they go in its source (ADR 0015).
 *
 * Word attaches nothing to a lifeline, so an arrow says what it joins by where it is: the two lifelines its ends are on,
 * and its height among the messages, notes and blocks. This project names every arrow it draws there, and gives no head
 * to its other lines: an arrow with a head and no name of ours was drawn by the person. Whatever leaves a doubt (an end
 * away from any lifeline, an activation beside it, which no shape places) is not guessed, and the change is reported.
 */

/**
 * @typedef {import('./element-edit.mjs').ShapeText} ShapeText
 * @typedef {NonNullable<ShapeText['box']>} Box
 * @typedef {ReturnType<typeof import('@md2nativedocx/core/internals').parseSequence>['ast']} Ast
 * @typedef {(name: string) => { key: string, role: string } | null} NameOf
 * @typedef {{ key: string } | { box: string }} End A participant of the source, or one added: by its shape's id.
 * @typedef {{ from: End, to: End, both: boolean, dashed: boolean, text: string, top: number, bottom: number }} AddedMessage
 * @typedef {{ messages: AddedMessage[], participants: Array<{ id: string, text: string }>, boxes: Set<ShapeText>, lines: number }} Additions
 *   `boxes`, `lines`: the shapes that draw them, and how many lines are among these.
 */

/** How far from a lifeline an end may be, as a part of the narrowest gap between two: past an activation bar (5 px of 140), short of a doubt. */
const REACH = 0.15;
/** How far above its arrow the middle of a message's text may be, in the same measure: about four lines. */
const ABOVE = 0.4;

const middle = (/** @type {Box} */ b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/**
 * What was added to a drawing of a sequence; null for a drawing of anything else.
 * @param {ShapeText[]} shapes @param {NameOf} nameOf @param {ShapeText[]} boxes The boxes no name of ours says anything about.
 * @returns {Additions | null}
 */
export function sequenceAdditions(shapes, nameOf, boxes) {
  /** @type {Array<{ end: End, x: number, top: number }>} */
  const columns = [];
  /** @type {number[]} */
  const arrows = [];
  for (const { name, box } of shapes) {
    const own = nameOf(name);
    if (!own || !box) continue;
    if (own.role === 'lifeline') columns.push({ end: { key: own.key }, x: middle(box).x, top: box.y });
    else if (own.role === 'message arrow') arrows.push(box.y);
  }
  if (columns.length === 0) return null;
  /** @type {Additions} */
  const added = { messages: [], participants: [], boxes: new Set(), lines: 0 };
  const own = shapes.filter((s) => s.line && s.box && !nameOf(s.name));
  const top = Math.min(...columns.map((c) => c.top));
  const last = Math.max(...columns.map((c) => c.x));
  const gapOf = () => {
    const xs = columns.map((c) => c.x).sort((a, b) => a - b);
    return Math.min(...xs.slice(1).map((x, i) => x - xs[i]));
  };

  // A framed text in the row of the heads, past the last one: a participant, with the line drawn under it if there is one.
  // Between two others its column would have to be made room for in the source: not guessed.
  const heads = boxes.filter((b) => b.id !== undefined && b.framed && b.box && middle(b.box).y < top && b.box.x > last);
  for (const head of heads.sort((a, b) => /** @type {Box} */ (a.box).x - /** @type {Box} */ (b.box).x)) {
    const { x } = middle(/** @type {Box} */ (head.box));
    const { w } = /** @type {Box} */ (head.box);
    const id = /** @type {string} */ (head.id);
    added.participants.push({ id, text: head.text });
    added.boxes.add(head);
    columns.push({ end: { box: id }, x, top });
    const life = own.find(({ box, start, end }) => box && !start && !end && box.h > 4 * box.w && Math.abs(middle(box).x - x) < w / 4);
    if (life) added.lines++;
  }

  const gap = gapOf();
  if (!(gap > 0) || !Number.isFinite(gap)) return added;
  const columnAt = (/** @type {number} */ x) => columns.find((c) => Math.abs(c.x - x) <= gap * REACH);
  /** @type {AddedMessage[]} */
  const found = [];
  for (const { box, start, end, dashed, leftwards } of own) {
    if (!box || (!start && !end) || leftwards === undefined) continue;
    const [left, right] = [columnAt(box.x), columnAt(box.x + box.w)];
    if (!left || !right || left === right || box.y <= Math.max(left.top, right.top)) continue;
    // The head is at the receiver, whichever end the person drew first.
    const rightwards = start && end ? true : leftwards !== end;
    const [from, to] = rightwards ? [left.end, right.end] : [right.end, left.end];
    found.push({ from, to, both: start === true && end === true, dashed: dashed === true, text: '', top: box.y, bottom: box.y + box.h });
    const message = found[found.length - 1];
    const span = { left: box.x, right: box.x + box.w };
    const texts = boxes.filter((b) => {
      if (!b.box || added.boxes.has(b)) return false;
      const { x, y } = middle(b.box);
      const height = message.top - y;
      // Its own: no other arrow is between them, which would be the one it is written on.
      return x > span.left && x < span.right && height > -gap * REACH && height < gap * ABOVE && !arrows.some((a) => a > y && a < message.top);
    });
    if (texts.length === 1) {
      message.text = texts[0].text;
      added.boxes.add(texts[0]);
    }
    added.lines++;
  }
  // Two arrows at one height: which comes first is not said.
  added.messages = found.sort((a, b) => a.top - b.top);
  return added;
}

/**
 * Where the items of a source are in its drawing, top to bottom; undefined for one no shape places.
 * @param {Ast['items']} items @param {ShapeText[]} shapes @param {NameOf} nameOf
 * @returns {Array<number | undefined>}
 */
export function heightsOf(items, shapes, nameOf) {
  /** @type {Map<string, Box>} */
  const placed = new Map();
  for (const { name, box } of shapes) {
    const own = nameOf(name);
    const key = own && `${own.key}: ${own.role}`;
    if (key && box && !placed.has(key)) placed.set(key, box);
  }
  const topOf = (/** @type {string} */ name) => placed.get(name)?.y;
  let [messages, notes, blocks] = [0, 0, 0];
  /** @type {Array<{ index: number, dividers: number }>} */
  const open = [];
  return items.map((item) => {
    if (item.type === 'message') return topOf(`${++messages}: message arrow`);
    if (item.type === 'note') return topOf(`${++notes}: note`);
    if (item.type === 'blockStart') {
      open.push({ index: ++blocks, dividers: 0 });
      return topOf(`${blocks}: block kind`);
    }
    const block = open[open.length - 1];
    if (item.type === 'blockElse') return block && topOf(`${block.index}.${++block.dividers}: block`);
    if (item.type !== 'blockEnd') return undefined;
    open.pop();
    // The frame starts where its tag does: nothing else tells whose it is.
    const tag = block && placed.get(`${block.index}: block kind`);
    const near = (/** @type {number} */ a, /** @type {number} */ b) => tag !== undefined && Math.abs(a - b) < tag.h / 4;
    const frames = tag ? shapes.filter((s) => !s.line && !s.text && s.box && near(s.box.x, tag.x) && near(s.box.y, tag.y) && s.box.h > tag.h) : [];
    return frames.length === 1 && frames[0].box ? frames[0].box.y + frames[0].box.h : undefined;
  });
}

/**
 * The item a message drawn from `top` to `bottom` comes after, -1 for the first place; null when the drawing does not say.
 * @param {Array<number | undefined>} heights @param {{ top: number, bottom: number }} message
 */
export function slotOf(heights, { top, bottom }) {
  const at = heights.map((y) => y !== undefined && y < top).lastIndexOf(true);
  const below = heights.slice(at + 1);
  // The next item is one no shape places (an activation), or an item was moved past another: a doubt.
  if (below.length > 0 && below[0] === undefined) return null;
  return [...heights.slice(0, at + 1).map((y) => y === undefined || y < top), ...below.map((y) => y === undefined || y > bottom)].every(Boolean) ? at : null;
}

/** A name as it is written in a statement. @param {string} id @param {boolean} plantUml */
const written = (id, plantUml) => (plantUml && !/^[\p{L}\p{N}_.]+$/u.test(id) ? `"${id}"` : id);

/**
 * The statement of a message that says `text`, or nothing.
 * @param {string} from @param {string} to @param {Pick<AddedMessage, 'both' | 'dashed'>} message @param {string} text @param {boolean} plantUml
 */
export function messageStatement(from, to, { both, dashed }, text, plantUml) {
  const body = dashed ? '--' : '-';
  const arrow = plantUml ? `${both ? '<' : ''}${body}>` : `${both ? '<<' : ''}${body}>>`;
  const [a, b] = [written(from, plantUml), written(to, plantUml)];
  // Mermaid wants the `:` even before nothing.
  return plantUml ? `${a} ${arrow} ${b}${text && ` : ${text}`}` : `${a}${arrow}${b}:${text && ` ${text}`}`;
}

/**
 * A source with a statement on a line of its own, after the item there (-1: before the first), indented as the item beside it;
 * `opens`: that item opens a block, so the one after it is the model; `declared`: the participants added, whose declarations
 * there stay ahead of what may name them.
 * @param {string} source @param {Array<import('./element-scan.mjs').Span | undefined>} items Where each item is. @param {number} at @param {string} statement @param {boolean} [opens] @param {string[]} [declared]
 * @returns {string | null}
 */
export function insertedAfter(source, items, at, statement, opens = false, declared = []) {
  const beside = items[Math.max(at, 0)];
  if (!beside) return null;
  const lineStartOf = (/** @type {number} */ from) => source.lastIndexOf('\n', from - 1) + 1;
  const lineStart = lineStartOf(beside.start);
  const model = (opens && items[at + 1]) || beside;
  const indent = /^[ \t]*/.exec(source.slice(lineStartOf(model.start)))?.[0] ?? '';
  if (at < 0) return `${source.slice(0, lineStart)}${indent}${statement}\n${source.slice(lineStart)}`;
  let { end } = beside;
  for (;;) {
    const line = /^\n[ \t]*participant[ \t]([^\n]*)/.exec(source.slice(end));
    if (!line || !declared.some((id) => line[1].split(/\s+/).includes(id))) break;
    end += line[0].length;
  }
  return `${source.slice(0, end)}\n${indent}${statement}${source.slice(end)}`;
}

/** What a sequence says, without the numbers `autonumber` gives. @param {Ast} ast */
const said = (ast) => JSON.stringify([ast.title, ast.participants, ast.boxes, ast.items.map((item) => ({ ...item, number: undefined }))]);

/**
 * Whether a source is another with one message more, after the item there, and nothing else.
 * @param {Ast} before @param {Ast} after @param {number} at @param {{ from: string, to: string, both: boolean, dashed: boolean }} message
 */
export function isOneMessageMore(before, after, at, { from, to, both, dashed }) {
  const item = after.items[at + 1];
  if (item?.type !== 'message' || item.from !== from || item.to !== to || item.both !== both || item.dashed !== dashed || item.head !== 'arrow') return false;
  if (item.activate || item.deactivate) return false;
  return said({ ...after, items: after.items.filter((_, i) => i !== at + 1) }) === said(before);
}

/** Whether a source is another with one participant more, the last, and nothing else. @param {Ast} before @param {Ast} after @param {string} id */
export function isOneParticipantMore(before, after, id) {
  const last = after.participants[after.participants.length - 1];
  return last?.id === id && !last.actor && last.kind === undefined && said({ ...after, participants: after.participants.slice(0, -1) }) === said(before);
}
