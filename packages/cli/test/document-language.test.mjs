import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { documentLanguageTag, isRightToLeftLanguage, RTL_LANGUAGES, RTL_SCRIPTS } from '../src/documentLanguage.mjs';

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

test('isRightToLeftLanguage(): a right-to-left language, or a tag naming a right-to-left script', () => {
  for (const tag of ['ar', 'ar-SA', 'AR-eg', 'he', 'he-IL', 'iw', 'fa-IR', 'ur', 'ps', 'yi', 'ckb', 'arz', 'az-Arab', 'pa-Arab-PK', 'ar_SA', ' ar ']) {
    assert.equal(isRightToLeftLanguage(tag), true, tag);
  }
  for (const tag of ['en', 'fr-FR', 'zh-Hant-TW', 'ar-Latn', 'ku', 'pa', 'az', 'tr', 'arabic', 'a', '', 'ar"', undefined, null, 42]) {
    assert.equal(isRightToLeftLanguage(tag), false, String(tag));
  }
});

test('RTL_LANGUAGES: every language listed is written in a right-to-left script', () => {
  for (const language of RTL_LANGUAGES) {
    const script = new Intl.Locale(language).maximize().script?.toLowerCase();
    assert.ok(script && RTL_SCRIPTS.includes(script), `${language}: ${script}`);
  }
});

test('the Lua filter lists the same right-to-left languages and scripts (preview and document agree)', () => {
  const lua = readFileSync(fileURLToPath(new URL('../../pandoc-filter/md2nativedocx.lua', import.meta.url)), 'utf8');
  const list = (name) => [...new RegExp(`local ${name} = \\{([^}]*)\\}`).exec(lua)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(list('RTL_LANGUAGES'), [...RTL_LANGUAGES]);
  assert.deepEqual(list('RTL_SCRIPTS'), [...RTL_SCRIPTS]);
});
