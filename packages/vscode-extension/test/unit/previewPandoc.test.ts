import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pandocArguments, PreviewPandocError } from '../../src/previewPandoc';

const at = (name: string): string => `/private/${name}`;

test('the preview engine options become an argument array, always sandboxed', () => {
  assert.deepEqual(pandocArguments({ from: 'markdown+mark', to: 'json', columns: 1, filters: ['criticmarkup.lua', 'crossrefs.lua'] }, at), [
    '--sandbox',
    '--from',
    'markdown+mark',
    '--to',
    'json',
    '--columns=1',
    '--lua-filter',
    '/private/criticmarkup.lua',
    '--lua-filter',
    '/private/crossrefs.lua',
  ]);
  assert.deepEqual(pandocArguments({ from: 'json', to: 'html', 'html-math-method': { method: 'mathml' } }, at), ['--sandbox', '--from', 'json', '--to', 'html', '--mathml']);
  assert.deepEqual(pandocArguments({ to: 'html', standalone: true, template: 'md2n-title-block.html' }, at), [
    '--sandbox',
    '--to',
    'html',
    '--standalone',
    '--template',
    '/private/md2n-title-block.html',
  ]);
});

test('the one document an engine may read is its own, and comes last', () => {
  assert.deepEqual(pandocArguments({ from: 'docx', to: 'json', 'input-files': ['input.docx'], wrap: 'none' }, at), [
    '--sandbox',
    '--from',
    'docx',
    '--to',
    'json',
    '--wrap=none',
    '/private/input.docx',
  ]);
  for (const files of [['C:\\secret.docx'], ['../input.docx'], ['input.docx', 'other.docx'], []]) {
    assert.throws(() => pandocArguments({ 'input-files': files }, at), PreviewPandocError, String(files));
  }
});

test('an option the preview does not use is refused, not dropped', () => {
  assert.throws(() => pandocArguments({ to: 'html', 'resource-path': ['/'] }, at), PreviewPandocError);
  assert.throws(() => pandocArguments({ columns: 72 }, at), PreviewPandocError);
  assert.throws(() => pandocArguments({ 'html-math-method': { method: 'mathjax', url: 'https://example.com' } }, at), PreviewPandocError);
});

test('a filter or template name cannot point outside the private folder', () => {
  for (const name of ['../evil.lua', '/etc/evil.lua', 'C:\\evil.lua', 'evil.lua --lua-filter x', 'evil.sh', 42]) {
    assert.throws(() => pandocArguments({ filters: [name] }, at), PreviewPandocError, String(name));
  }
  for (const name of ['../evil.html', '/etc/evil.html', 'C:\\evil.html', 'https://example.com/t.html', 'evil.lua', 42]) {
    assert.throws(() => pandocArguments({ template: name }, at), PreviewPandocError, String(name));
  }
});
