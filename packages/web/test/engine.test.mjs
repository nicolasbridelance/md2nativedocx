import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ODT_DRAWING_EXTENT, setDocumentLanguage, resourceFiles } from '../src/engine.mjs';
import { resolveMaxDrawingExtentEmu } from '../../cli/src/referenceDocBuilder.mjs';

test('a .odt diagram gets the same room as in the CLI (A4, the bundled reference.odt)', () => {
  assert.deepEqual({ ...ODT_DRAWING_EXTENT }, resolveMaxDrawingExtentEmu({ pageSize: 'A4' }));
});

test('a language tag becomes the document language when the Markdown sets none', () => {
  const ast = { meta: { title: { t: 'MetaInlines', c: [] } } };
  setDocumentLanguage(ast, 'fr-FR');
  assert.deepEqual(ast.meta.lang, { t: 'MetaString', c: 'fr-FR' });
  assert.ok(ast.meta.title, 'other metadata kept');
  const bare = {};
  setDocumentLanguage(bare, 'zh-Hans-CN');
  assert.deepEqual(bare, { meta: { lang: { t: 'MetaString', c: 'zh-Hans-CN' } } });
});

test('a tag without a region gets its likely one, as in the CLI (Word reads zh as English)', () => {
  for (const [given, written] of [['fr', 'fr-FR'], ['zh', 'zh-CN'], ['en-gb', 'en-GB']]) {
    const ast = { meta: {} };
    setDocumentLanguage(ast, given);
    assert.deepEqual(ast.meta.lang, { t: 'MetaString', c: written }, given);
  }
});

test("the Markdown's own lang wins", () => {
  const ast = { meta: { lang: { t: 'MetaInlines', c: [{ t: 'Str', c: 'de-DE' }] } } };
  setDocumentLanguage(ast, 'fr-FR');
  assert.deepEqual(ast.meta.lang, { t: 'MetaInlines', c: [{ t: 'Str', c: 'de-DE' }] });
});

test("with override (a paste into a document), the destination's language replaces the Markdown's", () => {
  const ast = { meta: { lang: { t: 'MetaInlines', c: [{ t: 'Str', c: 'de-DE' }] }, title: { t: 'MetaInlines', c: [] } } };
  setDocumentLanguage(ast, 'fr', { override: true });
  assert.deepEqual(ast.meta.lang, { t: 'MetaString', c: 'fr-FR' });
  assert.ok(ast.meta.title, 'other metadata kept');
  const kept = { meta: { lang: { t: 'MetaString', c: 'de-DE' } } };
  setDocumentLanguage(kept, 'fr-FR"/><w:x', { override: true });
  assert.deepEqual(kept.meta.lang, { t: 'MetaString', c: 'de-DE' }, 'a value that is not a tag replaces nothing');
});

test('anything but a language tag is ignored', () => {
  for (const value of [undefined, '', 'fr_FR', 'fr-FR"/><w:x', 'f', 'fr--FR', 'fr FR', 42]) {
    const ast = { meta: {} };
    setDocumentLanguage(ast, /** @type {string} */ (value));
    assert.deepEqual(ast.meta, {}, String(value));
  }
});

test("a caller's resources go to Pandoc, never under the name of one of the converter's own files", () => {
  const png = new Uint8Array([1, 2, 3]);
  assert.deepEqual(resourceFiles({ resources: { 'md2n-image-1.png': png } }), { 'md2n-image-1.png': png });
  assert.deepEqual(resourceFiles({}), {});
  for (const name of ['reference.docx', 'reference.odt', 'callouts.lua', 'citations.lua', 'output.docx', 'md2nativedocx.opendocument']) {
    assert.throws(() => resourceFiles({ resources: { [name]: png } }), /reserved/, name);
  }
});
