import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestedFormat } from '../src/format-choice.mjs';

test('a diagram alone, or diagrams under headings, suggest a deck', () => {
  assert.equal(suggestedFormat('flowchart LR\n  A --> B\n'), 'pptx');
  assert.equal(suggestedFormat('```mermaid\npie\n "a" : 1\n```\n'), 'pptx');
  assert.equal(suggestedFormat('---\ntitle: Deck\n---\n# One\n\n```mermaid\nflowchart LR\n A-->B\n```\n\n## Two\n~~~plantuml\nA -> B\n~~~\n'), 'pptx');
});

test('any text to read, code or no diagram at all suggest a Word document', () => {
  assert.equal(suggestedFormat('# Report\n\nSome text.\n\n```mermaid\nflowchart LR\n A-->B\n```\n'), 'docx');
  assert.equal(suggestedFormat('```mermaid\nflowchart LR\n A-->B\n```\n\n```js\nlet a\n```\n'), 'docx');
  assert.equal(suggestedFormat('# Only a title\n'), 'docx');
  assert.equal(suggestedFormat(''), 'docx');
});

test('a fence inside a diagram block does not end the scan early', () => {
  assert.equal(suggestedFormat('````mermaid\nflowchart LR\n A["```"] --> B\n````\n'), 'pptx');
});
