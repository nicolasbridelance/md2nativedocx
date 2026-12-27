import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert } from '@md2nativedocx/cli';
import { docxToMarkdown } from '../src/docxToMarkdown.mjs';
import { languageOfBookmark, withCodeLanguages, withCodeMarkers } from '../src/word/word-code.mjs';

const start = (/** @type {string} */ name) => `<w:bookmarkStart w:id="1" w:name="${name}"/>`;
const code = (/** @type {string} */ text, inside = '') => `<w:p><w:pPr><w:pStyle w:val="SourceCode"/></w:pPr>${inside}<w:r><w:t>${text}</w:t></w:r></w:p>`;
/** What Pandoc makes of paragraphs of code in a row: one block. @param {string} xml */
const read = (xml) => {
  const { xml: marked, prefix } = withCodeMarkers(xml);
  const text = [...marked.matchAll(/<w:p>([\s\S]*?)<\/w:p>/g)].map((p) => p[1].replace(/<[^>]*>/g, '')).join('\n');
  return withCodeLanguages([{ t: 'CodeBlock', c: [['', [], []], text] }], prefix).map((/** @type {any} */ b) => [b.c[0][1][0] ?? '', b.c[1]]);
};

test('a language is read only from a name codeblocks.lua writes', () => {
  assert.equal(languageOfBookmark('_md2nCode_0123abcd_python'), 'python');
  assert.equal(languageOfBookmark('_md2nCode_0123abcd_c_2b_2b'), 'c++');
  assert.equal(languageOfBookmark('_md2nCode_0123abcd'), '');
  for (const other of ['_Toc123', '_md2nCode_xyz_python', '_md2nCode_0123abcd_']) assert.equal(languageOfBookmark(other), null, other);
  // A fence's end, a line end, a brace or a space would leave the fence's line or change what it says.
  for (const hostile of ['a_60_60_60', 'a_0ab', 'a_7bb', 'a_20b', '_3cb']) assert.equal(languageOfBookmark(`_md2nCode_0123abcd_${hostile}`), '', hostile);
});

test('blocks are cut where their bookmarks are, before the paragraph as written or inside it as Word saves it', () => {
  const [a, b] = [start('_md2nCode_00000001_js'), start('_md2nCode_00000002')];
  const expected = [['js', 'one'], ['', 'two']];
  assert.deepEqual(read(a + code('one') + b + code('two')), expected);
  assert.deepEqual(read(code('one', a) + code('two', b)), expected);
});

test('a paragraph added in Word stays in its block; code without a bookmark, and a bookmark on text, are left as they are', () => {
  assert.deepEqual(read(code('one', start('_md2nCode_00000001_js')) + code('added')), [['js', 'one\nadded']]);
  assert.deepEqual(read(code('typed') + code('one', start('_md2nCode_00000001_js'))), [['', 'typed'], ['js', 'one']]);
  assert.deepEqual(read(code('typed')), [['', 'typed']]);
  const prose = `${start('_md2nCode_00000001_js')}<w:p><w:r><w:t>prose</w:t></w:r></w:p>`;
  assert.equal(withCodeMarkers(prose).xml, prose);
});

test('languages and blocks survive the way to Word and back, a hostile language does not reach the XML', async () => {
  const markdown = '```python\nx = 1\n\ny = 2\n```\n\n```c#\nvar a;\n```\n\n> [!NOTE]\n> See.\n>\n> ```js\n> let b;\n> ```\n';
  const { document } = await convert(markdown);
  assert.equal((await docxToMarkdown(document)).markdown, markdown);

  const hostile = await convert('``` {.a"/><w:evil/>}\nz\n```\n\n``` {class="b&quot;<w:evil/>"}\nz\n```\n');
  const back = (await docxToMarkdown(hostile.document)).markdown;
  assert.ok(!/evil/.test(back.split('\n').filter((l) => l.startsWith('```')).join()), back);
});
