import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MESSAGES, pluginLanguage } from '../src/i18n.mjs';
import { prepareNote } from '../src/obsidian-markdown.mjs';

/** Every key of a messages object, nested ones as `a.b`, with what it is. */
function shape(messages, prefix = '') {
  return Object.entries(messages).flatMap(([key, value]) =>
    value !== null && typeof value === 'object' ? shape(value, `${prefix}${key}.`) : [[`${prefix}${key}`, typeof value === 'function' ? `function/${value.length}` : typeof value]],
  );
}

test('every language has the keys of English, each of the same kind', () => {
  const english = shape(MESSAGES.en);
  for (const [language, messages] of Object.entries(MESSAGES)) assert.deepEqual(shape(messages), english, language);
});

test('every message is written, and every argument appears in its text', () => {
  const walk = (messages, language, prefix = '') => {
    for (const [key, value] of Object.entries(messages)) {
      if (value !== null && typeof value === 'object') walk(value, language, `${prefix}${key}.`);
      else if (typeof value === 'string') assert.ok(value.trim() !== '', `${language} ${prefix}${key}`);
      else {
        const args = Array.from({ length: value.length }, (_, i) => `«arg${i}»`);
        const text = value(...args);
        for (const arg of args) assert.ok(text.includes(arg), `${language} ${prefix}${key} drops ${arg}: ${text}`);
      }
    }
  };
  for (const [language, messages] of Object.entries(MESSAGES)) walk(messages, language);
});

test("the plugin speaks Obsidian's language when it has it, English otherwise", () => {
  assert.equal(pluginLanguage('fr'), 'fr');
  assert.equal(pluginLanguage('de'), 'de');
  assert.equal(pluginLanguage('es'), 'es');
  assert.equal(pluginLanguage('ru'), 'ru');
  assert.equal(pluginLanguage('zh'), 'zh');
  assert.equal(pluginLanguage('pt-BR'), 'en');
  assert.equal(pluginLanguage('zh-TW'), 'en');
  assert.equal(pluginLanguage('en-GB'), 'en');
  assert.equal(pluginLanguage(null), 'en');
  assert.equal(pluginLanguage(''), 'en');
});

test("a note's warnings come in the language given", async () => {
  const nothing = { resolve: () => null, readText: async () => '', readBinary: async () => new Uint8Array() };
  const { warnings } = await prepareNote('![[Absente]]', 'n.md', nothing, MESSAGES.fr.noteWarnings);
  assert.deepEqual(warnings, ['introuvable dans le coffre, laissé sous forme de nom : ![[Absente]]']);
});
