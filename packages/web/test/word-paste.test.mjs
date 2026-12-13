import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pastedAt, staysPlain } from '../src/word-paste.mjs';

test('Markdown, a diagram or a single line kept in Word stays as it was pasted; prose does not', () => {
  for (const text of ['un mot', '# Titre\n\nTexte', 'a\n- b', 'flowchart LR\n  A --> B', 'voir [x](y)\net z', 'const a = 1;\nconst b = 2;']) assert.equal(staysPlain(text), true, text);
  assert.equal(staysPlain('Un paragraphe.\nUn autre.'), false);
});

test('a pasted text is found where it was put, or where it moved, and not when it is ambiguous or edited', () => {
  assert.equal(pastedAt('ab XY', 'XY', 3), 3);
  assert.equal(pastedAt('plus ab XY', 'XY', 3), 8);
  assert.equal(pastedAt('XY plus XY', 'XY', 4), -1);
  assert.equal(pastedAt('ab X-Y', 'XY', 3), -1);
});
