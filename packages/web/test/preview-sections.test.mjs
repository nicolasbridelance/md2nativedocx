import { test } from 'node:test';
import assert from 'node:assert/strict';
import { needsWholeDocument, splitSections } from '../src/preview-sections.mjs';
import { pageFit } from '../src/preview-page.mjs';

const lines = (split) => split.sections.map((s) => s.line);

test('a document is cut at each heading, each section with its first line', () => {
  const split = splitSections('Intro.\n\n# One\n\nText.\n\n## Two\n\nMore.\n');
  assert.deepEqual(lines(split), [0, 2, 6]);
  assert.equal(split.sections[1]?.text, '# One\n\nText.\n');
  assert.equal(split.frontMatter, '');
});

test('an underlined heading starts its section on its text line', () => {
  const split = splitSections('Intro.\n\nTitle\n=====\n\nText.\n\nSub\n---\n');
  assert.deepEqual(lines(split), [0, 2, 7]);
});

test('a dash line under a paragraph line that follows text is no heading', () => {
  // "b" is the paragraph's second line: the dashes make the whole paragraph a heading for Pandoc, or a rule;
  // either way, cutting before "b" would split the paragraph.
  assert.deepEqual(lines(splitSections('a\nb\n---\n')), [0]);
});

test('the front matter is kept apart, and the blank lines after it make no section', () => {
  const split = splitSections('---\ntitle: T\nlang: fr\n---\n\n\n# One\n\nText.\n');
  assert.equal(split.frontMatter, '---\ntitle: T\nlang: fr\n---\n');
  assert.deepEqual(lines(split), [6]);
});

test('an unclosed front matter is ordinary text', () => {
  const split = splitSections('---\ntitle: T\n\n# One\n');
  assert.equal(split.frontMatter, '');
  assert.deepEqual(lines(split), [0, 3]);
});

test('a heading inside a code block or a ::: div does not cut', () => {
  const md = '# A\n\n```\n# not a heading\n```\n\n::: note\n# inside\n:::\n\n# B\n';
  const split = splitSections(md);
  assert.deepEqual(lines(split), [0, 10]);
  assert.equal(split.openFence, '');
  assert.equal(split.openDivs, 0);
});

test('a longer fence is closed only by a fence of its kind and length', () => {
  const md = '# A\n\n````md\n```\n# still code\n```\n````\n\n# B\n';
  assert.deepEqual(lines(splitSections(md)), [0, 8]);
  assert.equal(splitSections('# A\n\n~~~\n```\n# code\n').openFence, '~~~');
});

test('what is being typed is reported open: a fence or divs not closed yet', () => {
  const split = splitSections('# A\n\n```mermaid\nflowchart LR\n# B\n');
  assert.deepEqual(lines(split), [0]);
  assert.equal(split.openFence, '```');
  assert.equal(splitSections('::: a\n::: b\ntext\n').openDivs, 2);
});

test('footnote and link definitions are gathered for every section, a note with its indented lines', () => {
  const md = '# A\n\nSee[^1] and [site].\n\n# B\n\n[^1]: The note.\n\n    Its second paragraph.\n[site]: https://example.org\n\nAfter.\n';
  const split = splitSections(md);
  assert.equal(split.definitions, '[^1]: The note.\n\n    Its second paragraph.\n[site]: https://example.org');
  assert.deepEqual(lines(split), [0, 4]);
});

test('empty and blank documents have no section', () => {
  assert.deepEqual(splitSections('').sections, []);
  assert.deepEqual(splitSections('\n  \n\n').sections, []);
});

test('numbered things across the document ask for a whole reading, plain text does not', () => {
  for (const md of ['A note[^1].', 'As [@knuth] says.', 'See @fig:flow.', '![x](a.png){#fig:flow}', '---\nreferences:\n- id: a\n---\n', '%%| label: fig-a\n']) {
    assert.equal(needsWholeDocument(md), true, md);
  }
  for (const md of ['# Title\n\nPlain text, an e-mail: a@b.org, [a link](https://x.org).', '']) {
    assert.equal(needsWholeDocument(md), false, md);
  }
});

test('the page fits the frame: zoomed out down to 0.75, then narrower instead of smaller', () => {
  assert.deepEqual(pageFit(1000), { zoom: 1, width: null });
  assert.deepEqual(pageFit(816), { zoom: 1, width: null });
  assert.deepEqual(pageFit(612), { zoom: 0.75, width: null });
  const narrow = pageFit(400);
  assert.equal(narrow.zoom, 0.75);
  assert.equal(narrow.width, 533);
  assert.ok((narrow.width ?? 0) * narrow.zoom <= 400, 'the zoomed page fits the room');
  assert.deepEqual(pageFit(0), { zoom: 1, width: null });
  assert.deepEqual(pageFit(Number.NaN), { zoom: 1, width: null });
});
