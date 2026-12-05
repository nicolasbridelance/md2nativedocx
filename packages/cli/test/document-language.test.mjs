import { test } from 'node:test';
import assert from 'node:assert/strict';
import { documentLanguageTag } from '../src/documentLanguage.mjs';

test('documentLanguageTag(): a tag with a region is kept, its case normalised', () => {
  assert.equal(documentLanguageTag('fr-FR'), 'fr-FR');
  assert.equal(documentLanguageTag('fr-ca'), 'fr-CA');
  assert.equal(documentLanguageTag(' en-GB '), 'en-GB');
  assert.equal(documentLanguageTag('zh-Hans-CN'), 'zh-Hans-CN');
});

test('documentLanguageTag(): a tag without a region gets its likely one (Word reads zh as English)', () => {
  assert.equal(documentLanguageTag('fr'), 'fr-FR');
  assert.equal(documentLanguageTag('zh'), 'zh-CN');
  assert.equal(documentLanguageTag('zh-Hant'), 'zh-TW');
  assert.equal(documentLanguageTag('pt'), 'pt-BR');
  assert.equal(documentLanguageTag('ja'), 'ja-JP');
});

test('documentLanguageTag(): anything else is not a tag', () => {
  for (const value of [undefined, null, 42, '', ' ', 'f', 'fr_FR', 'fr-', 'fr FR', 'fr"', 'fr-FR\nlang: x', '<a>', 'françe']) {
    assert.equal(documentLanguageTag(value), undefined, String(value));
  }
});
