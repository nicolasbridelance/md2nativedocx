/**
 * The boxes and arrows added in Word to a class, state or ER drawing: which ones say enough to be written, and the
 * statements that declare them (ADR 0015).
 *
 * This project attaches no line of these drawings to anything (`packages/core/src/diagrams`), so a line attached at both
 * ends was drawn by the person, and says what it joins. Everything else added stays a change that is only reported: a
 * line attached to nothing or at one end, a relation of an ER diagram (the drawing gives no cardinality). What is added to a
 * sequence diagram is read otherwise (`sequence-add.mjs`).
 */

/**
 * @typedef {import('./element-edit.mjs').ShapeText} ShapeText
 * @typedef {'class' | 'state' | 'er'} BoxType
 * @typedef {{ key: string } | { box: string }} End An element of the source, or a box added: by its shape's id.
 * @typedef {{ from: End, to: End, start: boolean, end: boolean, dashed: boolean }} AddedLine
 */

/** The role of a type's boxes. @type {Readonly<Record<BoxType, string>>} */
export const BOX_ROLE = Object.freeze({ class: 'class', state: 'state', er: 'entity' });
/** The roles whose shapes are inside a box, or the box. */
export const IN_BOX = new Set(['class', 'annotation', 'attributes', 'methods', 'state', 'description', 'entity']);
/** An id written as it is in the four syntaxes. */
export const PLAIN_ID = /^[\p{L}_][\p{L}\p{N}_]*$/u;

/** Whether the middle of a shape is inside another. @param {NonNullable<ShapeText['box']>} outer @param {NonNullable<ShapeText['box']>} inner */
export const holds = (outer, inner) => {
  const [x, y] = [inner.x + inner.w / 2 - outer.x, inner.y + inner.h / 2 - outer.y];
  return x >= 0 && y >= 0 && x <= outer.w && y <= outer.h;
};

/**
 * What an end of a line is attached to, or null.
 * @param {string | undefined} id @param {ShapeText[]} shapes
 * @param {(name: string) => { key: string, role: string } | null} nameOf @param {ShapeText[]} boxes The boxes added.
 * @returns {End | null}
 */
function endAt(id, shapes, nameOf, boxes) {
  const met = id ? shapes.filter((s) => s.id === id) : [];
  if (met.length !== 1) return null;
  if (boxes.includes(met[0])) return { box: /** @type {string} */ (id) };
  const name = nameOf(met[0].name);
  if (name) return IN_BOX.has(name.role) ? { key: name.key } : null;
  // The frame of a box is named by its text, which two boxes may share: it is the box whose texts are inside it. One
  // that holds several (a composite state), or none since it was moved away from them, is not guessed.
  const frame = met[0].box;
  const keys = new Set(shapes.flatMap((s) => {
    const inside = nameOf(s.name);
    return inside && IN_BOX.has(inside.role) && frame && s.box && holds(frame, s.box) ? [inside.key] : [];
  }));
  return keys.size === 1 ? { key: [...keys][0] } : null;
}

/**
 * The lines the person attached at both ends, each with the shape that draws it.
 * @param {ShapeText[]} shapes @param {(name: string) => { key: string, role: string } | null} nameOf
 * @param {ShapeText[]} boxes The boxes added.
 * @returns {Array<AddedLine & { shape: ShapeText }>}
 */
export function attachedLines(shapes, nameOf, boxes) {
  return shapes.flatMap((shape) => {
    if (!shape.line || nameOf(shape.name)) return [];
    const [from, to] = [endAt(shape.from, shapes, nameOf, boxes), endAt(shape.to, shapes, nameOf, boxes)];
    if (!from || !to) return [];
    return [{ shape, from, to, start: shape.start === true, end: shape.end === true, dashed: shape.dashed === true }];
  });
}

/**
 * The statement declaring a box whose text is still its id. For a state, in the form that has a place for a text: given
 * one, `state id` would take a second line.
 * @param {BoxType} type @param {string} id @param {boolean} plantUml
 */
export const boxStatement = (type, id, plantUml) => (type === 'state' ? `state "${id}" as ${id}` : type === 'er' && !plantUml ? id : `${BOX_ROLE[type]} ${id}`);

/**
 * The statement naming a box that what is left of the source must still show, and nothing else of it: what it says may be
 * written elsewhere.
 * @param {BoxType | 'sequence'} type @param {string} id @param {boolean} plantUml
 */
export const bareStatement = (type, id, plantUml) => (type === 'sequence' ? `participant ${id}` : type === 'state' ? `state ${id}` : boxStatement(type, id, plantUml));

/**
 * The statement of an arrow, or null when the syntax has none that says the same.
 * @param {BoxType} type @param {string} from @param {string} to @param {Pick<AddedLine, 'start' | 'end' | 'dashed'>} line
 */
export function arrowStatement(type, from, to, { start, end, dashed }) {
  if (type === 'er' || !PLAIN_ID.test(from) || !PLAIN_ID.test(to)) return null;
  const [a, b] = start && !end ? [to, from] : [from, to];
  // A transition goes one way: a line without a head, or with two, is none.
  if (type === 'state') return start === end ? null : `${a} --> ${b}`;
  const body = dashed ? '..' : '--';
  return `${a} ${start && end ? '<' : ''}${body}${start || end ? '>' : ''} ${b}`;
}

/** A source with a statement of its own line at the end of the diagram, indented as its last one. @param {string} source @param {string} statement */
export function appended(source, statement) {
  const lines = source.trimEnd().split('\n');
  const close = /^\s*@end/.test(lines[lines.length - 1]) ? lines.pop() : undefined;
  const top = lines.slice(1).find((l) => l.trim() && !/^\s*(?:%%|'|@start|---)/.test(l));
  const indent = /^[ \t]*/.exec(top ?? (close === undefined ? '  ' : ''))?.[0] ?? '';
  const tail = source.slice(source.trimEnd().length);
  return [...lines, indent + statement, ...(close === undefined ? [] : [close])].join('\n') + tail;
}
