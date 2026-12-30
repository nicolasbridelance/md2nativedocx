import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withDollarDelimiters, withPlainBrackets } from '../src/texDelimiters.mjs';

const cases = (pairs) => {
  for (const [text, expected] of pairs) assert.equal(withDollarDelimiters(text), expected);
};
const unchanged = (texts) => cases(texts.map((text) => [text, text]));

test('a formula between LaTeX delimiters is put between dollars', () => {
  cases([
    ['Let \\(a^2\\) and \\( n \\), \\(f(x)\\).', 'Let $a^2$ and $n$, $f(x)$.'],
    ['- \\(n\\) is the count', '- $n$ is the count'],
    ['函数\\(x\\)的', '函数$x$的'],
    ['\\[ \\sum_{i=1}^n i \\]', '$$ \\sum_{i=1}^n i $$'],
    ['\\[\r\nE = mc^2\r\n\\]\r\n', '$$\r\nE = mc^2\r\n$$\r\n'],
    ['\\[ \\begin{aligned} a &= b \\\\[2pt] c &= d \\end{aligned} \\]', '$$ \\begin{aligned} a &= b \\\\[2pt] c &= d \\end{aligned} $$'],
    ['\\[E=mc^2\\]', '$$E=mc^2$$'],
    ['\\[ \\text{total energy} = 3 \\]', '$$ \\text{total energy} = 3 $$'],
    ['> \\[\n> a = b\n> \\]', '> $$\n> a = b\n> $$'],
    ['1. x\n\n   \\[\n   a = b\n   \\]', '1. x\n\n   $$\n   a = b\n   $$'],
    ['a \\(x\n\\) b', 'a $x$\n b'],
    ['\\(a\\ \\)', '$a\\ {}$'],
  ]);
});

test('an escaped bracket or parenthesis stays one', () => {
  unchanged([
    '\\[note\\]', '\\[ x \\] a task', '\\[ \\] a task', '\\[1\\]', '\\[see the value = 3\\]', '\\[key=value\\]', '\\[a=b\\] in a sentence',
    '\\[x_1\\](https://example.com)', '\\(see below\\)', '\\(rate\\)', '\\(1\\) First point', '\\[C:\\\\Temp\\]',
    '\\[\\\\alpha\\]', 'https://en.wikipedia.org/wiki/Set_\\(a\\)', '\\(中文\\)', '\\(costs $5\\)', '\\\\(x\\\\)', '\\(x', 'x\\)',
    '\\(a\n\nb\\)',
  ]);
});

test('code, comments and equations already written are left alone', () => {
  unchanged([
    '`\\(x\\)` and ``a ` \\(x\\)``', '```\n\\(x\\)\n```', '- a\n\n  ~~~tex\n  \\[ x = 1 \\]\n  ~~~\n', '    \\(x\\)', '<!-- \\(x\\) -->',
    '$$ \\text{\\(x\\)} $$', '- a\n\n      \\(x\\)', '```\n\\(x\\)',
  ]);
});

test('text read from Word is written so that it is not taken for a formula', () => {
  for (const text of ['\\[a = b\\]', '\\(a\\) first', '\\[ x^2 \\] and \\[ c=d \\]']) {
    const written = withPlainBrackets(text);
    assert.notEqual(written, text);
    assert.equal(withDollarDelimiters(written), written);
  }
  assert.equal(withPlainBrackets('\\[note\\] \\(rate\\)'), '\\[note\\] \\(rate\\)');
});

test('the time taken does not grow with the square of the text', () => {
  const started = performance.now();
  for (const piece of ['\\(', '\\[', '\\(a\\]', '`a``b', '$$\\(', '<!--', '\\(a\\) ']) withDollarDelimiters(piece.repeat(100_000));
  for (const piece of ['a', ' ', 'a ', '\\\\', '\n>']) withDollarDelimiters(`\\(x${piece.repeat(100_000)}x\\)`);
  assert.ok(performance.now() - started < 5000);
});
