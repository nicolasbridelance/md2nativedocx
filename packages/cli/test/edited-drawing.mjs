/** Drawings edited as Word would, for the tests of the merge (`merge-elements.test.mjs`, `merge-plantuml.test.mjs`). */

import assert from 'node:assert/strict';
import { renderDiagram } from '@md2nativedocx/core';
import { saysTheSame } from '../src/merge/element-edit.mjs';
import { mergeDiagram } from '../src/merge/flowchart-edit.mjs';
import { canvasShapes } from '../src/word/word-flowchart.mjs';

/** A diagram as drawn in Word, its XML edited. @param {string} source @param {(xml: string) => string} [edit] */
export const drawn = (source, edit = (xml) => xml) => {
  const xml = edit(renderDiagram(source, { smartArt: false }).fragment);
  return { kind: /** @type {const} */ ('other'), exact: xml.replace(/<[^>]*>/g, ''), shapes: canvasShapes(xml, new Map()) };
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
