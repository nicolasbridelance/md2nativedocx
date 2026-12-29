import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WAY_BACK_NOTES, wayBackNotes } from '../src/way-back-notes.mjs';

/** @type {import('../../cli/src/word/word-beyond.mjs').Beyond[]} */
const beyond = [
  { kind: 'field', name: 'DATE', places: ['Printed on'], count: 1 },
  { kind: 'merged', places: ['North', 'North', '', 'South'], count: 4 },
  { kind: 'field', places: ['Total $& 2'], count: 1 },
  { kind: 'endnote', places: ['a', 'b', 'c', 'd'], count: 4 },
  { kind: 'control', places: ['x'], count: 1 },
  { kind: 'object', places: ['y'], count: 1 },
  { kind: 'unknown', name: 'w:ruby', places: [''], count: 1 },
];
const none = { unsafeLinks: 0, images: 0, drawings: 0, looseEnds: 0, tablesFlattened: 0, revisions: 0, comments: 0 };

test('what Markdown has no words for: one note per kind, the fields together, with the first places', () => {
  assert.deepEqual(wayBackNotes({ wayBack: WAY_BACK_NOTES.en }, { ...none, beyond }), [
    '4 tables had merged cells, which Markdown does not have: each cell is written apart (“North”, “South”).',
    '1 form control (check box, list or date) became the text it shows (“x”).',
    '4 endnotes became footnotes (“a”, “b”, “c”…).',
    '2 fields that Word updates (DATE, calculation) became the text they show (“Printed on”, “Total $& 2”).',
    '1 object of another program (a worksheet, for example) was left out (“y”).',
    '1 element this version does not know (w:ruby) may have been left out.',
  ]);
});

test('the quotes of French never part from their text', () => {
  assert.match(wayBackNotes({ wayBack: WAY_BACK_NOTES.fr }, { ...none, beyond })[0], /\(«\u00a0North\u00a0», «\u00a0South\u00a0»\)\.$/);
});

test('every language says each kind, its count, its names and its places, and can leave the places out', () => {
  for (const [lang, wayBack] of Object.entries(WAY_BACK_NOTES)) {
    const notes = wayBackNotes({ wayBack }, { ...none, beyond });
    assert.equal(notes.length, 6, lang);
    assert.match(notes[0], /4.*North.*South/, lang);
    assert.match(notes[3], /DATE.*Printed on/, lang);
    assert.match(notes[5], /w:ruby/, lang);
    const without = wayBackNotes({ wayBack }, { ...none, beyond }, { quoting: false });
    assert.equal(without.length, 6, lang);
    assert.doesNotMatch(without.join(' '), /North|Printed/, lang);
    assert.ok(notes.concat(without).every((note) => !/undefined/.test(note)), lang);
  }
});
