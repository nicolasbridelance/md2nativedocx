import { test } from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import { convert, docxToMarkdown } from '@md2nativedocx/cli';
import { withPageBreakMarkers, withPageBreaks } from '../src/word/word-page-breaks.mjs';

const BREAK = '<w:br w:type="page"/>';
const run = (text) => `<w:r><w:t>${text}</w:t></w:r>`;
const p = (content, properties = '') => `<w:p>${properties}${content}</w:p>`;
const pPr = (inside) => `<w:pPr>${inside}</w:pPr>`;

/** The body's paragraphs after marking, each as its text, a page break written `|`. */
function marked(...paragraphs) {
  const { xml, prefix } = withPageBreakMarkers(`<w:document><w:body>${paragraphs.join('')}</w:body></w:document>`);
  return [...xml.matchAll(/<w:p>[\s\S]*?<\/w:p>/g)].map((m) => {
    const text = [...m[0].matchAll(/<w:t>([^<]*)<\/w:t>/g)].map((t) => t[1]).join('');
    return prefix && text === `${prefix}Z` ? '|' : text;
  }).filter((text) => text !== '');
}

test('a page break is marked where the page starts', () => {
  assert.deepEqual(marked(p(run('a')), p(`<w:r>${BREAK}</w:r>`), p(run('b'))), ['a', '|', 'b']);
  assert.deepEqual(marked(p(run('a')), p(`<w:r>${BREAK}</w:r>${run('b')}`)), ['a', '|', 'b']);
  assert.deepEqual(marked(p(`${run('a')}<w:r>${BREAK}</w:r>`), p(run('b'))), ['a', '|', 'b']);
  // In the middle of a paragraph, it is cut in two, the run's formatting kept.
  assert.deepEqual(marked(p(`<w:r><w:rPr><w:b/></w:rPr><w:t>a</w:t>${BREAK}<w:t>b</w:t></w:r>${run('c')}`)), ['a', '|', 'bc']);
  assert.deepEqual(marked(p(`<w:r><w:t>a</w:t>${BREAK}<w:t>b</w:t>${BREAK}<w:t>c</w:t></w:r>`)), ['a', '|', 'b', '|', 'c']);
  assert.deepEqual(marked(p(run('a')), p(run('b'), pPr('<w:pageBreakBefore/>'))), ['a', '|', 'b']);
});

test('a heading or a list item is not cut in two', () => {
  const inside = `<w:r><w:t>a</w:t>${BREAK}<w:t>b</w:t></w:r>`;
  assert.deepEqual(marked(p(inside, pPr('<w:pStyle w:val="Heading1"/>'))), ['ab', '|']);
  assert.deepEqual(marked(p(inside, pPr('<w:numPr><w:ilvl w:val="0"/><w:numId w:val="3"/></w:numPr>'))), ['ab', '|']);
});

test('what starts no page is left alone', () => {
  const title = p('', pPr('<w:pageBreakBefore/><w:spacing w:line="20" w:lineRule="exact"/>'));
  assert.deepEqual(marked(p(run('a')), title, p(run('b'))), ['a', 'b']);
  assert.deepEqual(marked(p(run('a'), pPr('<w:pageBreakBefore/>'))), ['a']);
  assert.deepEqual(marked(p(run('a')), p(run('b'), pPr('<w:pageBreakBefore w:val="0"/>'))), ['a', 'b']);
  assert.deepEqual(marked(p(run('a')), p(`<w:del><w:r>${BREAK}</w:r></w:del>${run('b')}`)), ['a', 'b']);
  assert.deepEqual(marked(p(run('a')), p('<w:r><w:br/></w:r>'), p(run('b'))), ['a', 'b']);
  assert.deepEqual(marked(`<w:tbl><w:tr><w:tc>${p(`<w:r>${BREAK}</w:r>`)}</w:tc></w:tr></w:tbl>`), []);
});

test('a marker comes back as \\newpage, and nothing else does', () => {
  const para = (text) => ({ t: 'Para', c: [{ t: 'Str', c: text }] });
  assert.deepEqual(withPageBreaks([para('MDNDXPAGEZ'), para('a')], 'MDNDXPAGE'), [{ t: 'RawBlock', c: ['gfm', '\\newpage\n'] }, para('a')]);
  assert.deepEqual(withPageBreaks([para('Z')], ''), [para('Z')]);
});

test('\\newpage is a page break in Word and in LibreOffice, and comes back', async () => {
  const markdown = 'Before.\n\n\\newpage\n\nAfter.\n';
  const { document } = await convert(markdown);
  assert.match(new AdmZip(Buffer.from(document)).readAsText('word/document.xml'), /<w:br w:type="page"\s*\/>/);
  assert.equal((await docxToMarkdown(document)).markdown, markdown);
  const odt = new AdmZip(Buffer.from((await convert('a\n\n\\pagebreak\n\nb\n', { format: 'odt' })).document)).readAsText('content.xml');
  assert.match(odt, /<text:p text:style-name="md2nPageBreak"\s*\/>/);
  assert.match(odt, /fo:break-before="page"/);
});

test('raw markup Word and LibreOffice have no place for is said, once per kind', async () => {
  const markdown = [
    'A <kbd>key</kbd>, <KBD>again</KBD>, <small>small</small>, <b>never closed.<!-- one -->',
    '<!-- two\nlines -->',
    'Some \\vspace{1cm} space[^n].',
    '\\begin{center}\nlost\n\\end{center}',
    '```{=rtf}\nx\n```',
    '[^n]: <big>In a note.</big>',
  ].join('\n\n');
  for (const format of /** @type {const} */ (['docx', 'odt'])) {
    const { warnings, notes, document } = await convert(markdown, { format });
    assert.deepEqual(warnings, [
      'warning: HTML tags left out, the document has no place for them (text between tags is kept): <kbd>, <small>, <b>, <big>',
      'warning: raw TeX left out, only equations and \\newpage are read: \\vspace, \\begin{center}',
      'warning: raw content for another format left out: rtf',
    ]);
    assert.deepEqual(notes.map(({ message }) => message), ['2 HTML comment(s) left out of the document']);
    // An author's note to themselves never reaches the file.
    const text = new AdmZip(Buffer.from(document)).readAsText(format === 'docx' ? 'word/document.xml' : 'content.xml');
    assert.doesNotMatch(text, /two\nlines/);
  }
});

test('nothing is said of raw markup that is read', async () => {
  const markdown = '\\newpage\n\n| A |\n|---|\n| one<br><b>two</b> |\n\n<div>In a div.</div>\n\n$x^2$\n\n> [!NOTE]\n> Kept.\n\n{++added++}\n\n```mermaid\nflowchart LR\n  A["a<br/>b"] --> B\n```\n\n`<kbd>` in code\n';
  for (const format of /** @type {const} */ (['docx', 'odt'])) {
    const { warnings, notes } = await convert(markdown, { format });
    assert.deepEqual([...warnings, ...notes.map(({ message }) => message)].filter((message) => /left out/.test(message)), [], format);
  }
});
