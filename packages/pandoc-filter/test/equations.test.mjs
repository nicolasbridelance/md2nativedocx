import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const fence = (language, text) => `\`\`\`${language}\n${text}\n\`\`\`\n`;

/** The document's blocks as Pandoc's AST, after equations.lua alone, as the browser converter runs it. */
function blocks(markdown) {
  const json = execFileSync('pandoc', ['-f', 'markdown', '-t', 'json', '--lua-filter', join(here, '..', 'equations.lua')], { input: markdown, encoding: 'utf8' });
  return JSON.parse(json).blocks;
}

/** `word/document.xml` of the .docx one of the package's filters gives. */
function documentXml(markdown, filter) {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-equations-'));
  const out = join(dir, 'doc.docx');
  try {
    execFileSync('pandoc', ['-f', 'markdown', '-o', out, '--lua-filter', join(here, '..', filter)], { input: markdown });
    return execFileSync('unzip', ['-p', out, 'word/document.xml'], { encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('a math block is what $$ gives, an equation in Word', () => {
  assert.deepEqual(blocks(fence('math', 'E = \\frac{a}{b}')), blocks('$$E = \\frac{a}{b}$$\n'));
  // A blank line would be an error in a formula.
  assert.deepEqual(blocks(fence('math', 'a = b\n\n\nc = d')), blocks('$$a = b\nc = d$$\n'));
  const xml = documentXml(fence('math', 'x < \\text{"a" & b}^2'), 'equations.lua');
  assert.match(xml, /<m:oMath>/);
  assert.ok(xml.includes('&lt;'), 'text escaped by Pandoc');
});

test('a pair of HTML formatting tags is the formatting it names, whatever its attributes', () => {
  assert.deepEqual(blocks('<b>a</b> <STRONG class="x">b *c*</STRONG> <i>d</i> <em>e</em>\n'), blocks('**a** **b *c*** *d* *e*\n'));
  assert.deepEqual(blocks('H<sub>2</sub>O, 1<sup>st</sup>, <s>f</s>, <u>g</u>, <ins>h</ins>\n'), blocks('H~2~O, 1^st^, ~~f~~, [g]{.underline}, [h]{.underline}\n'));
  assert.deepEqual(blocks('<b>a <i>b</i><br>c</b>\n'), blocks('**a *b*\\\nc**\n'));
});

test('a formatting tag without its pair stays raw, for pagebreaks.lua to say, and so does every other tag', () => {
  const raw = (markdown) => [...JSON.stringify(blocks(markdown)).matchAll(/"RawInline","c":\["html","([^"]*)"\]/g)].map((m) => m[1]);
  assert.deepEqual(raw('<b>never closed\n'), ['<b>']);
  assert.deepEqual(raw('a</i> <b>x <i>y</b> z</i>\n'), ['</i>', '<i>', '</i>']);
  assert.deepEqual(raw('<kbd>key</kbd> <big>c</big> `<b>d</b>`\n'), ['<kbd>', '</kbd>', '<big>', '</big>']);
});

test('<br> is a line break between words, and nothing else is', () => {
  assert.deepEqual(blocks('a<br>b<BR />c\n'), blocks('a\\\nb\\\nc\n'));
  const cell = JSON.stringify(blocks('| A |\n|---|\n| **x**<br/>y |\n'));
  assert.ok(cell.includes('{"t":"Strong","c":[{"t":"Str","c":"x"}]},{"t":"LineBreak"},{"t":"Str","c":"y"}'), cell);
  for (const untouched of ['<br>\n', '`a<br>b`\n', 'a<broken>b\n']) assert.ok(!JSON.stringify(blocks(untouched)).includes('LineBreak'), untouched);
});

test('a latex block is an equation when the whole block is one formula', () => {
  const formulas = [
    'E = \\frac{m c^2}{\\sqrt{1 - v^2/c^2}}',
    '\\begin{align*} a &= b \\\\ c &= d \\end{align*}',
    '\\begin{equation}\\label{eq:a}\na = b\n\\end{equation}',
    '\\begin{aligned} a &= \\left[ b \\right] \\\\[4pt] c &= (d) \\end{aligned}',
    'p = 50\\% \\text{ of } n',
  ];
  for (const [i, block] of blocks(formulas.map((f) => fence('latex', f)).join('\n')).entries()) assert.equal(block.c[0].t, 'Math', formulas[i]);
});

test("GitHub's inline form is the same equation as between dollars", () => {
  const github = blocks('Costs $`F_1`$ over **$`n`$**.\n\n| a |\n|---|\n| $`x^2`$ |\n');
  assert.deepEqual(github, blocks('Costs $F_1$ over **$n$**.\n\n| a |\n|---|\n| $x^2$ |\n'));
  // Code about it stays code, and a quote inside a formula stays there.
  assert.deepEqual(blocks('`` $`x`$ ``')[0].c[0].t, 'Code');
  assert.equal(blocks('$\\text{`a\'}$')[0].c[0].c[1], "\\text{`a'}");
});

test('LaTeX shown as code stays code, and so do other languages and empty blocks', () => {
  const code = [
    '\\documentclass{article}\n\\begin{document}\nHi\n\\end{document}',
    '\\usepackage{amsmath}',
    '\\section{Intro}\nText.',
    'Text with $x^2$ inside.',
    '\\[ a = b \\]',
    '\\(a = b\\)',
    '$$a = b$$',
    '\\begin{itemize}\n\\item $a = b$\n\\end{itemize}',
    '\\begin{tabular}{ll} a & b \\end{tabular}',
    '\\newcommand{\\R}{\\mathbb{R}}',
    '\\def\\R{x}',
    '\\textbf{Important} text',
    '% the energy\nE = mc^2',
    '\\begin{tikzpicture}\\draw (0,0) -- (1,1);\\end{tikzpicture}',
    'hello world',
  ];
  const markdown = [...code.map((c) => fence('latex', c)), fence('tex', 'a = b'), fence('', 'a = b'), fence('math', ' ')].join('\n');
  const read = blocks(markdown);
  const { stderr } = spawnSync('pandoc', ['-f', 'markdown', '-t', 'json', '--lua-filter', join(here, '..', 'equations.lua')], { input: markdown, encoding: 'utf8' });
  assert.equal(stderr, '', 'no warning about a block that rightly stays code');
  assert.equal(read.length, code.length + 3);
  for (const [i, block] of read.entries()) assert.equal(block.t, 'CodeBlock', code[i] ?? `block ${i}`);
});

test('the main filter runs it: an equation, its id kept, in a list too', () => {
  const xml = documentXml('```{.math #energy}\nE = mc^2\n```\n\n- item\n\n  ```latex\n  a = b\n  ```\n', 'md2nativedocx.lua');
  assert.equal(xml.match(/<m:oMath>/g)?.length, 2);
  assert.match(xml, /w:name="_?energy"/);
});
