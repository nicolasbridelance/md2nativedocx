import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, loadSettings, sanitizeSettings, saveSettings } from '../src/settings.mjs';
import { summary, textFor } from '../src/pane-text.mjs';

/** A Storage stand-in over a Map. */
function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, String(v)), map };
}

test('defaults are the VS Code extension’s, the pane following Word, the ribbon’s icon style', () => {
  assert.deepEqual({ ...DEFAULTS }, { smartArt: true, smartArtStyle: 'colorful', nativeCharts: true, theme: 'word', iconStyle: 'C' });
  assert.deepEqual(loadSettings(memoryStorage()), { ...DEFAULTS });
  assert.deepEqual(loadSettings(null), { ...DEFAULTS });
});

test('saved settings come back', () => {
  const storage = memoryStorage();
  const chosen = { smartArt: false, smartArtStyle: 'intense', nativeCharts: false, theme: 'dark', iconStyle: 'A' };
  assert.equal(saveSettings(storage, chosen), true);
  assert.deepEqual(loadSettings(storage), chosen);
});

test('an unexpected stored value falls back to its default, never reaches the converter or a style', () => {
  const storage = memoryStorage({
    'md2nativedocx.word.settings': JSON.stringify({ smartArt: 'yes', smartArtStyle: 'red"/><x', nativeCharts: 1, theme: 'url(evil)', iconStyle: '../../x', extra: true }),
  });
  assert.deepEqual(loadSettings(storage), { ...DEFAULTS });
});

test('a stored text that is not JSON, or a storage that throws, gives the defaults', () => {
  assert.deepEqual(loadSettings(memoryStorage({ 'md2nativedocx.word.settings': '{not json' })), { ...DEFAULTS });
  assert.deepEqual(loadSettings({ getItem: () => { throw new Error('blocked'); } }), { ...DEFAULTS });
  assert.equal(saveSettings({ setItem: () => { throw new Error('quota'); } }, { ...DEFAULTS }), false);
  assert.equal(saveSettings(null, { ...DEFAULTS }), false);
});

test('only the known keys are kept', () => {
  assert.deepEqual(Object.keys(sanitizeSettings({ ...DEFAULTS, other: 1 })).sort(), Object.keys(DEFAULTS).sort());
});

test('summary: the button’s verb, the count, and the breakdown when it says something', () => {
  const fr = textFor('fr-FR');
  const en = textFor('en-US');
  const none = { shapes: 0, smartart: 0, chart: 0, code: 0 };
  assert.equal(summary(fr, 'paste', none, 0), 'Collé.');
  assert.equal(summary(fr, 'paste', { ...none, shapes: 2 }, 2), 'Collé : 2 diagrammes.');
  assert.equal(summary(fr, 'paste', { ...none, smartart: 2, chart: 1 }, 3), 'Collé : 3 diagrammes (2 SmartArt, 1 graphique Word).');
  assert.equal(summary(fr, 'insert', { ...none, shapes: 1, code: 1 }, 2), 'Inséré : 2 diagrammes (1 en formes, 1 laissé en code).');
  assert.equal(summary(en, 'open', { ...none, chart: 2 }, 2), 'Opened in a new document: 2 diagrams (2 Word charts).');
  assert.equal(summary(en, 'paste', undefined, 1), 'Pasted: 1 diagram.');
});

test('Word’s display language picks French for any fr-*, English otherwise', () => {
  assert.equal(textFor('fr-CA').lang, 'fr');
  assert.equal(textFor('de-DE').lang, 'en');
  assert.equal(textFor(undefined).lang, 'en');
});
