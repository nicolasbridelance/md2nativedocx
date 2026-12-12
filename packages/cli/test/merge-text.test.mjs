import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diff, mergeText, pairTexts } from '../src/merge/text-merge.mjs';
import { diagramFences, frontMatterOf, markdownBlocks } from '../src/merge/markdown-blocks.mjs';

test('diff: the shortest edit, in order', () => {
  assert.deepEqual(diff([...'abcd'], [...'abxd']), [{ aStart: 2, aEnd: 3, bStart: 2, bEnd: 3 }]);
  assert.deepEqual(diff([...'ab'], [...'ab']), []);
});

test('mergeText: an edit goes into the author\'s spelling, the rest untouched', () => {
  const source = 'Ce document décrit\nle __processus__ de commande, voir l\'annexe...';
  const base = 'Ce document décrit le **processus** de commande, voir l’annexe…';
  const merge = (/** @type {string} */ theirs) => mergeText(source, base, theirs);
  assert.deepEqual(merge(base.replace('processus', 'circuit')), { text: source.replace('processus', 'circuit'), applied: 1, conflicts: [] });
  assert.equal(merge(base.replace('commande,', 'commande urgente,')).text, source.replace('commande,', 'commande urgente,'));
  assert.equal(merge(base.replace('document décrit', 'texte décrit')).text, source.replace('document', 'texte'));
  assert.equal(merge(base.replace(' de commande', '')).text, source.replace(' de commande', ''));
});

test('mergeText: the end of the source stays', () => {
  assert.equal(mergeText('un  deux\n', 'un deux', 'un trois').text, 'un  trois\n');
  assert.equal(mergeText('un  deux\n', 'un deux', 'un deux trois').text, 'un  deux trois\n');
});

test('mergeText: an edit on a citation is a conflict, the others are made', () => {
  const merged = mergeText('Selon [@smith2020], le coût baisse.', 'Selon (Smith 2020), le coût baisse.', 'Selon (Smith 2021), le prix baisse.');
  assert.equal(merged.text, 'Selon [@smith2020], le prix baisse.');
  assert.equal(merged.conflicts.length, 1);
  assert.match(merged.conflicts[0].theirs, /2021/);
});

test('pairTexts: equal texts, then nearly the same ones', () => {
  assert.deepEqual([...pairTexts(['a b c d', 'x y', 'fin'], ['a b c e', 'neuf', 'fin'])], [0, -1, 2]);
});

test('markdownBlocks: lists, fences, divs, comments, headings and captions', () => {
  const source = `---
title: T
---

# Un
Suite.

- a

- b

  c

\`\`\`mermaid
flowchart TD

  a
\`\`\`

: Légende

<!-- deux

lignes -->

::: note
x

y
:::

[^1]: Note.
`;
  const front = frontMatterOf(source);
  assert.equal(front, '---\ntitle: T\n---\n');
  const blocks = markdownBlocks(source, front.length);
  assert.deepEqual(blocks.map((b) => b.text.split('\n')[0]), ['# Un', 'Suite.', '- a', '```mermaid', '<!-- deux', '::: note', '[^1]: Note.']);
  for (const b of blocks) {
    assert.equal(source.slice(b.start, b.end), b.text);
    assert.equal(source.split('\n')[b.line], b.text.split('\n')[0]);
  }
});

test('diagramFences: attributes, other languages, and one in a list', () => {
  const fences = diagramFences('```{.mermaid #fig:a caption="Un \\"b\\""}\nx\n```\n\n```js\n```\n\n- p\n\n  ~~~ plantuml\n  y\n  ~~~\n');
  assert.deepEqual(fences.map((f) => [f.language, f.label, f.caption, f.body]), [
    ['mermaid', 'fig:a', 'Un "b"', 'x\n'],
    ['plantuml', undefined, undefined, '  y\n'],
  ]);
});
