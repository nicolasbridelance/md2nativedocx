import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipboardDocument, removeExternalContent, withWordStyles } from '../src/clipboard-document.mjs';
import { createPreviewer } from '../src/preview-engine.mjs';

const str = (s) => ({ t: 'Str', c: s });
const image = { t: 'Image', c: [['', [], []], [{ t: 'Str', c: 'cat' }], ['https://example.com/cat.png', '']] };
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

test('the preview copies the whole document through a Pandoc that answers later, with the same filters', async () => {
  const calls = [];
  const pandoc = {
    async convert(options, stdin, files) {
      calls.push({ options, files });
      if (options.to === 'json') return { stdout: JSON.stringify({ meta: {}, blocks: [{ t: 'Para', c: [image] }, { t: 'CodeBlock', c: [['', ['mermaid'], []], 'flowchart LR\n A --> B'] }] }), stderr: '' };
      return { stdout: `<p>text</p>${JSON.parse(stdin).blocks[1].c[1]}`, stderr: '' };
    },
  };
  const { html, text, warnings } = await createPreviewer(pandoc, { calloutsFilter: 'a', crossrefsFilter: 'b', criticFilter: 'c', citationsFilter: 'd', pageBreaksFilter: 'e' }).copy('text');
  assert.equal(calls.length, 2);
  assert.equal(calls[1].options.filters.length, 5);
  for (const name of calls[1].options.filters) assert.ok(calls[1].files[name], `${name} not handed to Pandoc`);
  assert.match(html, /<v:group id="md2n1"/);
  assert.equal(text, 'text');
  assert.match(warnings.join(), /1 image\(s\) left out/);
});

test('a picture and its caption are two paragraphs, the caption in Word\'s Caption style', () => {
  assert.equal(
    withWordStyles('<figure id="a">\n<img\nsrc="x" alt="A" />\n<figcaption aria-hidden="true">Figure 1: <em>A</em></figcaption>\n</figure>\n<p>&lt;p&gt;</p>'),
    '<figure id="a">\n<p class=MsoNormal><img\nsrc="x" alt="A" /></p>\n<p class=MsoCaption>Figure 1: <em>A</em></p>\n</figure>\n<p class=MsoNormal>&lt;p&gt;</p>',
  );
  assert.equal(withWordStyles('<p>a <img src="x" /> b</p>'), '<p class=MsoNormal>a <img src="x" /><span style="mso-spacerun:yes">&nbsp;</span>b</p>');
  assert.equal(withWordStyles('<div data-md2n-caption="1">\n<p>Figure 2</p>\n</div>'), '<div data-md2n-caption="1">\n<p class=MsoCaption>Figure 2</p>\n</div>');
});

test('a page break is Word\'s own in the copy, and no raw markup left out', () => {
  const ast = { meta: {}, blocks: [{ t: 'BulletList', c: [[{ t: 'RawBlock', c: ['tex', '\\newpage'] }]] }, { t: 'RawBlock', c: ['tex', '\\vspace{1em}'] }] };
  let seen;
  const { warnings } = clipboardDocument(ast, (options, stdin) => {
    seen = JSON.parse(stdin);
    return { stdout: '<p>a</p>', stderr: '' };
  });
  assert.deepEqual(seen.blocks[0].c[0][0].c, ['html', '<br clear="all" style="mso-special-character:line-break;page-break-before:always">']);
  assert.equal(seen.blocks.length, 1);
  assert.equal(warnings.length, 1);
});
