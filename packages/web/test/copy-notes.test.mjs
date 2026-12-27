import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDiagram } from '@md2nativedocx/core';
import { fragmentToVml } from '../../clipboard/dist/index.js';
import { copyNote } from '../src/copy-notes.mjs';
import { MESSAGES } from '../src/i18n.mjs';

test('the note on a flowchart with a way back is said in the language of the page', () => {
  const { fragment } = renderDiagram('flowchart TD\n A[Write] --> B{Right?}\n B -->|yes| C[Send]\n B -->|no| D[Fix]\n D --> A', { smartArt: false, nativeCharts: false });
  const { warnings } = fragmentToVml(fragment, { idPrefix: 'x' });
  assert.equal(warnings.length, 1);
  for (const [lang, t] of Object.entries(MESSAGES)) {
    assert.ok(t.copyFreeFormLinks, lang);
    assert.equal(copyNote(warnings[0], t), t.copyFreeFormLinks, lang);
  }
});

test('any other note is shown as it is', () => {
  assert.equal(copyNote('copy for Word: 1 image(s) left out', MESSAGES.fr), 'copy for Word: 1 image(s) left out');
});
