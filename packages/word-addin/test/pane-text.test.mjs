import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PANE_TEXTS, checkResult, markdownFileName, savedLine, summary, textFor, wayBackNotes } from '../src/pane-text.mjs';

/** A value's shape: its keys, and theirs for nested objects, functions and arrays (with their length) as such. */
const shape = (value) =>
  typeof value === 'function' ? 'function'
  : Array.isArray(value) ? `array ${value.length}`
  : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, shape(value[k])]))
  : typeof value;

test('the six languages of the VS Code extension, every one with all the pane’s words', () => {
  assert.deepEqual(Object.keys(PANE_TEXTS).sort(), ['de', 'en', 'es', 'fr', 'ru', 'zh']);
  for (const [lang, t] of Object.entries(PANE_TEXTS)) assert.deepEqual(shape(t), shape(PANE_TEXTS.en), lang);
});

test('Word’s display language picks the pane’s language, English when it has none', () => {
  assert.equal(textFor('fr-CA').lang, 'fr');
  assert.equal(textFor('de-AT').lang, 'de');
  assert.equal(textFor('es-MX').lang, 'es');
  assert.equal(textFor('ru-RU').lang, 'ru');
  assert.equal(textFor('zh-CN').lang, 'zh-CN');
  assert.equal(textFor('zh-TW').lang, 'en', 'Traditional Chinese readers get English, not Simplified');
  assert.equal(textFor('it-IT').lang, 'en');
  assert.equal(textFor(undefined).lang, 'en');
});

test('summary: each language’s own punctuation and plurals', () => {
  const none = { shapes: 0, smartart: 0, chart: 0, code: 0 };
  const zh = textFor('zh-CN');
  assert.equal(summary(zh, 'paste', none, 0), '已粘贴。');
  assert.equal(summary(zh, 'paste', { ...none, smartart: 2, chart: 1 }, 3), '已粘贴：3 个图表（2 个 SmartArt，1 个 Word 图表）。');
  const ru = textFor('ru-RU');
  assert.equal(summary(ru, 'paste', { ...none, shapes: 1 }, 1), 'Вставлено: 1 диаграмма.');
  assert.equal(summary(ru, 'paste', { ...none, shapes: 3 }, 3), 'Вставлено: 3 диаграммы.');
  assert.equal(summary(ru, 'insert', { ...none, shapes: 4, code: 1 }, 5), 'Вставлено: 5 диаграмм (фигурами: 4, оставлено кодом: 1).');
  assert.equal(ru.notes(21), '21 примечание');
  assert.equal(ru.notes(12), '12 примечаний');
  assert.equal(summary(textFor('de-DE'), 'open', { ...none, chart: 2 }, 2), 'In einem neuen Dokument geöffnet: 2 Diagramme (2 Word-Diagramme).');
  assert.equal(summary(textFor('es-ES'), 'insert', { ...none, shapes: 1, code: 1 }, 2), 'Insertado: 2 diagramas (1 como formas, 1 dejado como código).');
});

test('the check of a document: a verdict, one note per point, pictures told apart', () => {
  const lost = { unsafeLinks: 0, images: 0, drawings: 0, looseEnds: 0, tablesFlattened: 0, revisions: 0, comments: 0 };
  const nothing = { empty: false, lost, differs: null, authorsLost: 0, pictures: 0 };
  for (const t of Object.values(PANE_TEXTS)) {
    assert.deepEqual(checkResult(t, nothing), { kept: true, message: t.check.kept, notes: [] }, t.lang);
    assert.deepEqual(checkResult(t, { ...nothing, pictures: 2 }), { kept: true, message: t.check.kept, notes: [t.check.pictures(2)] }, t.lang);
    const some = checkResult(t, { ...nothing, lost: { ...lost, beyond: [{ kind: 'control', places: ['Done ☐'], count: 1 }] }, differs: { before: 'a'.repeat(500), after: '' }, authorsLost: 2 });
    assert.equal(some.kept, false, t.lang);
    assert.match(some.message, /3/, t.lang);
    assert.equal(some.notes.length, 3, t.lang);
    assert.match(some.notes[0], /Done ☐/, t.lang);
    assert.ok(some.notes[1].includes(`${'a'.repeat(160)}…`) && some.notes[1].includes(t.check.nothing) && !some.notes[1].includes('a'.repeat(161)), t.lang);
    assert.match(some.notes[2], /2/, t.lang);
  }
});

test('copy as Markdown: "Copied." alone, then one note per kind of thing not kept as it was', () => {
  const none = { shapes: 0, smartart: 0, chart: 0, code: 0 };
  assert.equal(summary(textFor('fr-FR'), 'copy', none, 0), 'Copié.');
  assert.deepEqual(wayBackNotes(textFor('en-US'), { unsafeLinks: 0, images: 0, drawings: 0, looseEnds: 0, tablesFlattened: 0, revisions: 0, comments: 0 }), []);
  const notes = wayBackNotes(textFor('en-US'), { unsafeLinks: 1, images: 0, drawings: 3, looseEnds: 0, tablesFlattened: 1, revisions: 2, comments: 1 });
  assert.equal(notes.length, 5);
  assert.match(notes[0], /^1 link kept its text/);
  assert.match(notes[1], /^3 drawings .* became \[drawing: …\]/);
  assert.match(notes[2], /^1 table had a cell with a list/);
  assert.match(notes[3], /^2 tracked changes are written as CriticMarkup/);
  assert.match(notes[4], /^1 comment is written as CriticMarkup/);
  for (const t of Object.values(PANE_TEXTS)) {
    assert.equal(wayBackNotes(t, { unsafeLinks: 2, images: 2, drawings: 2, looseEnds: 2, tablesFlattened: 2, revisions: 2, comments: 2 }).length, 7, t.lang);
    assert.match(t.tooLargeNever(250, 200), /250.*200/, t.lang);
  }
});

test('save as .md: the document’s name with .md, "Saved" or "Downloaded" with it', () => {
  const at = new Date(2026, 11, 10, 14, 32);
  assert.equal(markdownFileName('C:\\Users\\x\\smoke.docx', '# T', 'Document', at), 'smoke 2026-12-10 14-32.md');
  assert.equal(markdownFileName('https://d.docs.live.net/abc/Mon%20rapport.docx?web=1', '', 'Document', at), 'Mon rapport 2026-12-10 14-32.md');
  assert.equal(markdownFileName('/Users/x/Notes.DOCM', '', 'Document', at), 'Notes 2026-12-10 14-32.md');
  assert.equal(markdownFileName('', '# Compte rendu du 3 mars\n\nTexte', 'Document', at), 'Compte rendu du 3 mars.md', 'a document never saved is named after its text, as Word does');
  assert.equal(markdownFileName('', '', 'Document', at), 'Document.md', 'nothing to name it after');
  assert.equal(markdownFileName(undefined, '', 'Dokument', at), 'Dokument.md');
  assert.equal(markdownFileName('https://x/a%3Ab%22c.docx', '', 'Document', at), 'a b c 2026-12-10 14-32.md', 'characters Windows refuses');
  assert.equal(markdownFileName('https://x/%E0%A4%A.docx', '', 'Document', at), '%E0%A4%A 2026-12-10 14-32.md', 'a bad escape is kept as it is');
  assert.equal(savedLine(textFor('fr-FR'), 'smoke.md', false), `Enregistré${textFor('fr-FR').colon}smoke.md.`);
  assert.equal(savedLine(textFor('en-US'), 'smoke.md', true), 'Downloaded: smoke.md.');
  assert.equal(savedLine(textFor('zh-CN'), 'smoke.md', false), '已保存：smoke.md。');
});

test('cut as Markdown: its own verb from the button to "Cut." and in a failure', () => {
  const none = { shapes: 0, smartart: 0, chart: 0, code: 0 };
  assert.equal(summary(textFor('fr-FR'), 'cut', none, 0), 'Coupé.');
  assert.equal(summary(textFor('en-US'), 'cut', none, 0), 'Cut.');
  for (const t of Object.values(PANE_TEXTS)) {
    assert.notEqual(t.verbs.cut.button, t.verbs.copy.button, t.lang);
    assert.notEqual(t.failed('cut', 'x'), t.failed('insert', 'x'), t.lang);
    assert.notEqual(t.failed('cut', 'x'), t.failed('copy', 'x'), t.lang);
  }
});

test('the ribbon: English by default, an Override for every Office display language of the other five', () => {
  const manifest = readFileSync(fileURLToPath(new URL('../manifest.xml', import.meta.url)), 'utf8');
  assert.match(manifest, /<DefaultLocale>en-US<\/DefaultLocale>/);
  const locales = ['fr-FR', 'fr-CA', 'de-DE', 'es-ES', 'es-MX', 'ru-RU', 'zh-CN'];
  // Every element with a DefaultValue that holds words (the display name aside) and its Overrides.
  const blocks = [...manifest.matchAll(/<(Description|bt:String)\b[^>]*DefaultValue="([^"]*)"[^/]*?>([\s\S]*?)<\/\1>/g)];
  assert.ok(blocks.length >= 14, `${blocks.length} strings`);
  for (const [, tag, value, body] of blocks) {
    const found = [...body.matchAll(/Locale="([^"]+)" Value="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(found, locales, `${tag} "${value}"`);
  }
  // A string with no Override at all would show in English to everyone: none is left without one.
  assert.doesNotMatch(manifest, /<bt:String\b[^>]*\/>/);
});
