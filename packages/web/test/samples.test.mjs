import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectDiagramType } from '@md2nativedocx/core';
import { SAMPLES, SAMPLE_PAGES, drawSample, exampleMenu } from '../src/samples.mjs';
import { LANGUAGES } from '../src/i18n.mjs';
import { PAGES } from '../src/site-pages.mjs';

/** The first line of each Mermaid block, the diagram's keyword (`flowchart LR`, `pie showData`…). */
const keywords = (markdown) => [...markdown.matchAll(/^```mermaid\n(.*)$/gm)].map((m) => m[1].split(/\s+/)[0]);

test('every language holds the same documents, in the same order, with the same diagrams', () => {
  for (const lang of LANGUAGES) {
    assert.equal(SAMPLES[lang].length, SAMPLES.en.length, lang);
    SAMPLES[lang].forEach((doc, n) => assert.deepEqual(keywords(doc), keywords(SAMPLES.en[n] ?? ''), `${lang} #${n + 1}`));
  }
});

test('together the documents draw the 33 Mermaid types the engine knows, each one once', () => {
  const blocks = SAMPLES.en.flatMap((doc) => [...doc.matchAll(/^```mermaid\n([\s\S]*?)^```$/gm)].map((m) => m[1] ?? ''));
  for (const block of blocks) assert.notEqual(detectDiagramType(block).type, 'unknown', block.split('\n')[0]);
  // By their Mermaid keyword (swimlane-beta is drawn by the flowchart engine, yet a type of its own): every one
  // once, but the flowchart twice (left to right with classes, top to bottom with subgraphs).
  const words = SAMPLES.en.flatMap(keywords);
  assert.equal(words.filter((w) => w === 'flowchart').length, 2);
  assert.equal(new Set(words).size, 33);
  assert.equal(words.length, 34);
});

test('the Arabic documents read right to left', () => {
  for (const doc of [...SAMPLES.ar, ...exampleMenu('ar').entries.map((e) => e.text)]) assert.match(doc, /^---\n(?:.*\n)*?dir: rtl\n/);
});

test('the list names every document once, the same ones in every language', () => {
  const english = exampleMenu('en').entries;
  assert.equal(new Set(english.map((e) => e.text)).size, english.length);
  assert.deepEqual(english.map((e) => e.index).filter((i) => i !== null).sort(), [0, 1, 2, 3, 4, 5]);
  for (const lang of LANGUAGES) {
    const { random, entries } = exampleMenu(lang);
    assert.ok(random, lang);
    entries.forEach((entry, n) => {
      assert.ok(entry.label && entry.text, `${lang} ${entry.id}`);
      assert.deepEqual(keywords(entry.text), keywords(english[n]?.text ?? ''), `${lang} ${entry.id}`);
    });
  }
});

test('the pages that draw a sample are pages of the site, Word, PowerPoint or PDF', () => {
  for (const id of SAMPLE_PAGES) assert.ok(PAGES.some((p) => p.id === id && p.format !== 'odt'), id);
});

test('no document comes back before all were shown, nor twice in a row across rounds', () => {
  for (const seed of [0, 0.3, 0.6, 0.99]) {
    let left = [];
    let last = null;
    const shown = [];
    for (let i = 0; i < 18; i++) {
      ({ index: last, left } = drawSample(left, 6, last, () => (seed + i * 0.37) % 1));
      shown.push(last);
    }
    for (let round = 0; round < 3; round++) assert.deepEqual([...shown.slice(round * 6, round * 6 + 6)].sort(), [0, 1, 2, 3, 4, 5], String(shown));
    for (let i = 1; i < shown.length; i++) assert.notEqual(shown[i], shown[i - 1], String(shown));
  }
});

test('a stored round gone stale starts a new one', () => {
  assert.deepEqual(drawSample([7, -1, 2.5, 'x', 3, 3], 6, null, () => 0), { index: 3, left: [] });
  const { index, left } = drawSample([9], 6, 2, () => 0);
  assert.notEqual(index, 2);
  assert.equal(left.length, 5);
});
