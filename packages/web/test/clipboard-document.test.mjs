import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipboardDocument, removeExternalContent } from '../src/clipboard-document.mjs';

const str = (s) => ({ t: 'Str', c: s });
const para = (...inlines) => ({ t: 'Para', c: inlines });

test('images become their description and raw markup is dropped, with one warning each', () => {
  const ast = {
    blocks: [
      para(str('before'), { t: 'Image', c: [['', [], []], [str('a'), { t: 'Space' }, str('cat')], ['https://example.com/cat.png', '']] }, str('after')),
      { t: 'RawBlock', c: ['html', '<iframe src="https://example.com"></iframe>'] },
      para({ t: 'RawInline', c: ['html', '<img src="https://example.com/x.png">'] }, str('text')),
    ],
  };
  const warnings = [];
  removeExternalContent(ast, warnings);
  assert.deepEqual(ast.blocks, [para(str('before'), str('a'), { t: 'Space' }, str('cat'), str('after')), para(str('text'))]);
  assert.equal(warnings.length, 2);
  assert.doesNotMatch(JSON.stringify(ast), /example\.com/);
});

test('diagram blocks reach Pandoc as VML, and the result is a Word clipboard document', () => {
  const ast = {
    meta: {},
    blocks: [para(str('intro')), { t: 'CodeBlock', c: [['', ['mermaid'], []], 'flowchart LR\n A[One] --> B[Two]'] }],
  };
  let seen;
  const fakePandoc = (options, stdin) => {
    seen = { options, ast: JSON.parse(stdin) };
    return { stdout: '<p>intro</p>\n' + seen.ast.blocks[1].c[1], stderr: '' };
  };
  const { html, warnings } = clipboardDocument(ast, fakePandoc);
  assert.equal(seen.options.to, 'html');
  assert.deepEqual(seen.ast.blocks[1].t, 'RawBlock');
  assert.equal(seen.ast.blocks[1].c[0], 'html');
  assert.match(html, /<p class=MsoNormal>intro<\/p>/);
  assert.match(html, /<v:group id="md2n1" editas="canvas"/);
  assert.match(html, /<o:r id="V:Rulemd2n11" type="connector"/);
  assert.match(html, /<!--StartFragment-->/);
  assert.match(html, /border-collapse:collapse/);
  assert.deepEqual(warnings, []);
});
