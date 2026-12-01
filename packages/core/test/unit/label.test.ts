import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLabel } from '../../src/parser/label.js';

test('a plain label keeps its Markdown markers literal; a backtick string reads them', () => {
  assert.deepEqual(parseLabel('**a**').runs, [{ text: '**a**' }]);
  assert.deepEqual(parseLabel('`**a** _b_`').runs, [{ text: 'a', bold: true }, { text: ' ' }, { text: 'b', italic: true }]);
});

test('markdown: true reads Markdown without backticks, and a newline is a line break', () => {
  const { text, runs } = parseLabel('**a**\nb', { markdown: true });
  assert.equal(text, 'a b');
  assert.deepEqual(runs, [{ text: 'a', bold: true }, { break: true }, { text: 'b' }]);
});

test('outside Markdown a newline is not a break (only <br/> is)', () => {
  assert.deepEqual(parseLabel('a<br>b').runs, [{ text: 'a' }, { break: true }, { text: 'b' }]);
});

test('an underscore inside a word opens no emphasis (CommonMark), one at a word boundary does', () => {
  assert.deepEqual(parseLabel('snake_case_name', { markdown: true }).runs, [{ text: 'snake_case_name' }]);
  assert.deepEqual(parseLabel('my__dunder__var', { markdown: true }).runs, [{ text: 'my__dunder__var' }]);
  assert.deepEqual(parseLabel('an _it_ word', { markdown: true }).runs, [{ text: 'an ' }, { text: 'it', italic: true }, { text: ' word' }]);
  assert.deepEqual(parseLabel('é_x_é', { markdown: true }).runs, [{ text: 'é_x_é' }]);
});

test('HTML formatting tags are read as Mermaid draws them; an unknown tag stays as written', () => {
  const { text, runs } = parseLabel('a <b>bold</b> <i>it</i> <code>c</code> <small>s</small> List<Item> <name>');
  assert.equal(text, 'a bold it c s List<Item> <name>');
  assert.deepEqual(runs, [
    { text: 'a ' },
    { text: 'bold', bold: true },
    { text: ' ' },
    { text: 'it', italic: true },
    { text: ' c s List<Item> <name>' },
  ]);
  // Attributes, upper case and a tag spanning a line break.
  assert.deepEqual(parseLabel("<STRONG>x<br>y</STRONG> <span style='color:red'>z</span> <codex>").runs, [
    { text: 'x', bold: true },
    { break: true },
    { text: 'y', bold: true },
    { text: ' z <codex>' },
  ]);
});

test('escapedNewlines: a literal \\n breaks the line, except inside a Markdown string', () => {
  assert.deepEqual(parseLabel(String.raw`one\ntwo`, { escapedNewlines: true }).runs, [{ text: 'one' }, { break: true }, { text: 'two' }]);
  assert.equal(parseLabel(String.raw`one\ntwo`).text, String.raw`one\ntwo`);
  assert.equal(parseLabel(String.raw`${'`'}one\ntwo${'`'}`, { escapedNewlines: true }).text, String.raw`one\ntwo`);
});
