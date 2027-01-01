/** Drawings edited as Word would, for the tests of the merge (`merge-elements.test.mjs`, `merge-plantuml.test.mjs`). */

import assert from 'node:assert/strict';
import { renderDiagram } from '@md2nativedocx/core';
import { saysTheSame } from '../src/merge/element-edit.mjs';
import { mergeDiagram } from '../src/merge/flowchart-edit.mjs';
import { drawingsOf } from '../src/word/word-markdown.mjs';

/** A diagram as drawn in Word, its XML edited, read as the merge reads a document's drawings. @param {string} source @param {(xml: string) => string} [edit] */
export const drawn = (source, edit = (xml) => xml) => {
  const xml = edit(renderDiagram(source, { smartArt: false }).fragment);
  const drawings = drawingsOf([{ name: 'word/document.xml', data: `<w:document><w:body>${xml}</w:body></w:document>` }]);
  assert.equal(drawings.length, 1);
  return drawings[0];
};
/** The shape with a name. @param {string} xml @param {string} name @param {(shape: string) => string} edit */
export const onShape = (xml, name, edit) => {
  let met = 0;
  const out = xml.replace(/<wps:wsp>[\s\S]*?<\/wps:wsp>/g, (shape) => (shape.includes(`name="${name}"`) ? (met++, edit(shape)) : shape));
  assert.ok(met > 0, `no shape named ${name}`);
  return out;
};
/** A shape's text retyped. @param {string} name @param {string} was @param {string} now */
export const retyped = (name, was, now) => (/** @type {string} */ xml) =>
  onShape(xml, name, (shape) => {
    assert.ok(shape.includes(`>${was}<`), `${name} does not say ${was}`);
    return shape.replace(`>${was}<`, `>${now}<`);
  });
/** Shapes deleted. @param {string[]} names */
export const deleted = (...names) => (/** @type {string} */ xml) => names.reduce((out, name) => onShape(out, name, () => ''), xml);
/** A line added under another in a list. @param {string} name @param {string} after @param {string} line */
export const lineAfter = (name, after, line) => (/** @type {string} */ xml) =>
  onShape(xml, name, (shape) => shape.replace(new RegExp(`<w:p>(?:(?!</w:p>)[\\s\\S])*>${after.replace(/[+()*?[\]]/g, '\\$&')}<[\\s\\S]*?</w:p>`), (p) => p + p.replace(`>${after}<`, `>${line}<`)));

/** A box drawn in Word. @param {number} id @param {string} text @param {{ x: number, y: number, w: number, h: number }} [at] */
export const boxAdded = (id, text, { x, y, w, h } = { x: 0, y: 0, w: 9, h: 9 }) => (/** @type {string} */ xml) =>
  xml.replace('</wpc:wpc>', `<wps:wsp><wps:cNvPr id="${id}" name="Rectangle ${id}"/><wps:cNvSpPr/><wps:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"/><a:ln><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln></wps:spPr><wps:txbx><w:txbxContent><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:txbxContent></wps:txbx><wps:bodyPr/></wps:wsp></wpc:wpc>`);
/**
 * An arrow drawn in Word and attached, to shapes named or by id.
 * @param {string | number} from @param {string | number} to @param {{ head?: string, tail?: string, dashed?: boolean }} [how]
 */
export const arrowAdded = (from, to, { head = '', tail = 'triangle', dashed = false } = {}) => (/** @type {string} */ xml) => {
  const idOf = (/** @type {string | number} */ end) => (typeof end === 'number' ? end : new RegExp(`<wps:cNvPr id="(\\d+)" name="${end}"`).exec(xml)?.[1]);
  const ends = `${dashed ? '<a:prstDash val="dash"/>' : ''}${head ? `<a:headEnd type="${head}"/>` : ''}${tail ? `<a:tailEnd type="${tail}"/>` : ''}`;
  return xml.replace('</wpc:wpc>', `<wps:wsp><wps:cNvPr id="950" name="Straight Arrow Connector 950"/><wps:cNvCnPr><a:stCxn id="${idOf(from)}" idx="2"/><a:endCxn id="${idOf(to)}" idx="0"/></wps:cNvCnPr><wps:spPr><a:ln>${ends}</a:ln></wps:spPr><wps:bodyPr/></wps:wsp></wpc:wpc>`);
};

/** The frame of a shape named, or given by its id. @param {string} xml @param {string | number} shape */
const frameOf = (xml, shape) => {
  const own = (xml.match(/<wps:wsp>[\s\S]*?<\/wps:wsp>/g) ?? []).find((s) => s.includes(typeof shape === 'number' ? `<wps:cNvPr id="${shape}"` : `name="${shape}"`));
  const m = /<a:off x="(-?\d+)" y="(-?\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"/.exec(own ?? '');
  assert.ok(m, `no shape ${shape}`);
  const [x, y, w, h] = m.slice(1).map(Number);
  return { x, y, w, h };
};
/**
 * A line drawn in Word and attached to nothing, from the middle of a shape to that of another, `part` of the way down
 * between two others (the bottom of `above`, the top of `below`).
 * @param {{ from: string | number, to: string | number, above: string, below: string, part?: number, head?: string, tail?: string, dashed?: boolean,
 *   turned?: boolean, short?: number, slant?: number, id?: number }} how `turned`: written by a half-turn; `short`: how much of it is missing.
 */
export const lineDrawn = ({ from, to, above, below, part = 0.5, head = '', tail = 'triangle', dashed = false, turned = false, short = 0, slant = 0, id = 950 }) => (/** @type {string} */ xml) => {
  const [a, b] = [from, to].map((s) => frameOf(xml, s)).map((f) => f.x + f.w / 2);
  const [up, down] = [frameOf(xml, above), frameOf(xml, below)];
  const y = Math.round(up.y + up.h + (down.y - up.y - up.h) * part - slant / 2);
  const turn = turned ? ` rot="10800000"${a > b ? '' : ' flipH="1"'}` : a > b ? ' flipH="1"' : '';
  const ends = `${dashed ? '<a:prstDash val="dash"/>' : ''}${head ? `<a:headEnd type="${head}"/>` : ''}${tail ? `<a:tailEnd type="${tail}"/>` : ''}`;
  return xml.replace('</wpc:wpc>', `<wps:wsp><wps:cNvPr id="${id}" name="Straight Arrow Connector ${id}"/><wps:cNvCnPr/><wps:spPr><a:xfrm${turn}><a:off x="${Math.round(Math.min(a, b))}" y="${y}"/><a:ext cx="${Math.round(Math.abs(b - a) * (1 - short))}" cy="${slant}"/></a:xfrm><a:prstGeom prst="straightConnector1"/><a:ln>${ends}</a:ln></wps:spPr><wps:bodyPr/></wps:wsp></wpc:wpc>`);
};
/** A text box without a frame, drawn just above the last line drawn. @param {string} text */
export const textDrawn = (text) => (/** @type {string} */ xml) => {
  const { x, y, w } = frameOf(xml, 950);
  return boxAdded(960, text, { x: x + Math.round(w / 4), y: y - 130000, w: Math.round(w / 2), h: 120000 })(xml).replace(/<a:ln><a:solidFill><a:srgbClr val="000000"\/><\/a:solidFill><\/a:ln>(?=(?:(?!<wps:wsp>)[\s\S])*$)/, '<a:ln><a:noFill/></a:ln>');
};

/**
 * The source once merged; checked as `mergeWordEdits` does, by drawing it again.
 * @param {string} source @param {...(xml: string) => string} edits
 */
export function merged(source, ...edits) {
  const theirs = drawn(source, (xml) => edits.reduce((out, edit) => edit(out), xml));
  const result = mergeDiagram(source, drawn(source), theirs, /^\s*@start/.test(source) ? 'plantuml' : 'mermaid');
  if (result.problems.length === 0) assert.ok(saysTheSame(/** @type {any} */ (drawn(result.source).shapes), /** @type {any} */ (theirs.shapes)), `not what Word says:\n${result.source}`);
  return result;
}
/** @param {string} source @param {string} expected @param {...(xml: string) => string} edits */
export function carries(source, expected, ...edits) {
  const { source: out, problems } = merged(source, ...edits);
  assert.deepEqual(problems, []);
  assert.equal(out, expected);
}
/** @param {string} source @param {RegExp} says @param {...(xml: string) => string} edits */
export function reports(source, says, ...edits) {
  const { source: out, problems } = merged(source, ...edits);
  assert.equal(out, source);
  assert.equal(problems.length, 1, problems.join(' | '));
  assert.match(problems[0], says);
}
