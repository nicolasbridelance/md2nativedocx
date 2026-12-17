import { test } from 'node:test';
import assert from 'node:assert/strict';
import { instantPreviewPath, showsInstantPreview } from '../src/instant-preview.mjs';
import { EXAMPLES } from '../src/examples.mjs';

const example = EXAMPLES['markdown-to-word'].fr;

test('the instant preview stands in only for the example itself, with SmartArt as drawn', () => {
  assert.equal(showsInstantPreview(example, example, { smartArt: true, lang: 'de-DE' }), true);
  assert.equal(showsInstantPreview(`${example}\nencore`, example, { smartArt: true }), false);
  assert.equal(showsInstantPreview(example, example, { smartArt: false }), false);
});

test('each page and language has its own file, at the site root', () => {
  assert.equal(instantPreviewPath('mermaid-to-word', 'ar'), 'instant/mermaid-to-word.ar.html');
});
