import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDiagram } from '../../src/index.js';

// TODO R2.3: warn when the page-fit scale shrinks node text below 7 pt.

const wide = (n: number): string => {
  let src = 'flowchart LR\n';
  for (let i = 0; i < n; i++) src += `A${i}[Step number ${i}] --> A${i + 1}[Step number ${i + 1}]\n`;
  return src;
};

test('a small diagram gives no small-font warning', () => {
  const { metadata } = renderDiagram('flowchart TD\n  A --> B', { smartArt: false });
  assert.ok(!metadata.warnings.some((w) => w.includes('hard to read')));
});

test('a very wide diagram warns with the effective size and a suggestion', () => {
  const { metadata } = renderDiagram(wide(40), { smartArt: false });
  const w = metadata.warnings.find((x) => x.includes('hard to read'));
  assert.ok(w, metadata.warnings.join('|'));
  assert.match(w, /node text is [\d.]+ pt \(below 7 pt/);
  assert.match(w, /TB/);
  assert.doesNotMatch(w, /LR/);
});

test('a very tall diagram is told to go horizontal, not vertical again', () => {
  // A merge keeps it out of SmartArt; the LibreOffice padding squares its frame, which must not flip the advice.
  let src = 'flowchart TD\n';
  for (let i = 1; i < 30; i++) src += `  S${i}[Step ${i}] --> S${i + 1}[Step ${i + 1}]\n`;
  src += '  S1 --> S30\n';
  const { metadata } = renderDiagram(src, { smartArt: false });
  const w = metadata.warnings.find((x) => x.includes('hard to read'));
  assert.ok(w, metadata.warnings.join('|'));
  assert.match(w, /horizontal direction \(LR\)/);
  assert.doesNotMatch(w, /TB/);
});

test('link labels too small to read warn while the boxes are still readable', () => {
  // Codex's first document (2026-12-27): a height cap left "Yes" and "No" at 5.5 pt, with no warning.
  const source =
    'flowchart TD\n A[Submit ticket] --> B{QA sign-off?}\n B -- Yes --> C{Manager approval?}\n B -- No --> D[Hold and revise]\n C -- No --> D\n C -- Yes --> E[Deploy in window]';
  const capped = renderDiagram(source, { maxDrawingCy: 3_600_000 }).metadata;
  assert.equal(capped.textFit?.readable, true);
  assert.match(capped.warnings.join('|'), /the text on its links is 5(\.5)? pt \(below 6 pt, hard to read\)\. Try a horizontal direction/);
  assert.deepEqual(renderDiagram(source).metadata.warnings, []);
  assert.deepEqual(renderDiagram(source.replace(/-- (Yes|No) -->/g, '-->'), { maxDrawingCy: 3_600_000 }).metadata.warnings, []);
});

test('metadata.textFit says whether the node text stays readable, and a larger area can make it so', () => {
  const source = 'flowchart LR\n' + Array.from({ length: 7 }, (_, i) => `N${i}[Processing step ${i}] --> N${i + 1}[Processing step ${i + 1}]`).join('\n');
  const narrow = renderDiagram(source, { maxDrawingCx: 5_700_000 }).metadata.textFit;
  const wide = renderDiagram(source, { maxDrawingCx: 40_000_000 }).metadata.textFit;
  assert.equal(narrow?.readable, false);
  assert.equal(wide?.readable, true);
  assert.ok(wide.nodeTextPt > narrow.nodeTextPt);
  assert.equal(renderDiagram('pie\n "a" : 1').metadata.textFit, undefined);
});
