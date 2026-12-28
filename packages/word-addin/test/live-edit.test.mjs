import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockMarks, literalLines, exactLine, lineDelta, splicedLine } from '../src/live-edit.mjs';

test('block marks: headings, bullets, numbers, quotes, task items', () => {
  assert.deepEqual(blockMarks('## Title'), { prefix: '## ', quote: '', kind: 'heading' });
  assert.deepEqual(blockMarks('  - item'), { prefix: '  - ', quote: '', kind: 'bullet' });
  assert.deepEqual(blockMarks('- [x] done'), { prefix: '- [x] ', quote: '', kind: 'bullet' });
  assert.deepEqual(blockMarks('12. item'), { prefix: '12. ', quote: '', kind: 'ordered' });
  assert.deepEqual(blockMarks('> > - quoted'), { prefix: '> > - ', quote: '> > ', kind: 'bullet' });
  assert.deepEqual(blockMarks('plain text'), { prefix: '', quote: '', kind: 'plain' });
  assert.equal(blockMarks('#hashtag').kind, 'plain');
});

test('a typed character lands at its place, the marks around it kept', () => {
  assert.equal(splicedLine('## Hello world', 'Hello world', 'Hello, world'), '## Hello, world');
  assert.equal(splicedLine('- **bold** text', 'bold text', 'bold texts'), '- **bold** texts');
  assert.equal(splicedLine('A [link](https://example.com/x) here', 'A link here', 'A linked here'), 'A [linked](https://example.com/x) here');
  assert.equal(splicedLine('Start', 'Start', 'A Start'), 'A Start');
});

test('a deletion removes the characters, not the marks between them', () => {
  assert.equal(splicedLine('one *two* three', 'one two three', 'one tw three'), 'one *tw* three');
  assert.equal(splicedLine('> quote here', 'quote here', 'quote'), '> quote');
});

test('typed Markdown characters are escaped as Pandoc writes them', () => {
  assert.equal(splicedLine('a b', 'a b', 'a * b'), 'a \\* b');
  assert.equal(splicedLine('x', 'x', 'x [y]'), 'x \\[y\\]');
});

test('spacing Pandoc dropped from the line takes no room', () => {
  assert.equal(splicedLine('hello', 'hello ', 'hello w'), 'hello w');
  assert.equal(splicedLine('a b', 'a  b', 'a  bc'), 'a bc');
});

test('no splice where it cannot be exact', () => {
  assert.equal(splicedLine('text\\', 'text', 'texts'), null, 'a line break');
  assert.equal(splicedLine('text', 'text', 'te\vxt'), null, 'a break typed');
  assert.equal(splicedLine('text', 'other', 'others'), null, 'the text is not in the line');
  assert.equal(splicedLine('text', 'text', ''), null, 'emptied: the paragraph leaves the Markdown');
  assert.equal(splicedLine('same', 'same', 'same'), 'same');
});

test('the exact line keeps the line\'s list and quote marks, and a heading its own', () => {
  assert.equal(exactLine('3. old', '1. **new**\n'), '3. **new**');
  assert.equal(exactLine('    - old', '- new'), '    - new');
  assert.equal(exactLine('> plain', 'new *text*'), '> new *text*');
  assert.equal(exactLine('## old', '## new'), '## new');
  assert.equal(exactLine('old', 'new'), 'new');
});

test('no exact line when the block changes or is not one line', () => {
  assert.equal(exactLine('old', '## now a heading'), null);
  assert.equal(exactLine('- item', '1. now numbered'), null);
  assert.equal(exactLine('- item', ''), null);
  assert.equal(exactLine('text', '---\ntitle: x\n---'), null);
});

test('lines of fenced code blocks', () => {
  const lines = ['a', '```js', 'code', '```', 'b', '~~~~', '```', '~~~~', 'c'];
  assert.deepEqual([...literalLines(lines)], [1, 2, 3, 5, 6, 7]);
});

test('a definition read alone is no longer a definition: its line waits for the whole reading', () => {
  assert.equal(exactLine(': Its text', 'Its new text'), null);
});

test('the front matter is not Markdown text either: no change is spliced into YAML', () => {
  assert.deepEqual([...literalLines(['---', 'title: A', '---', '', 'text', '```', 'code', '```'])], [0, 1, 2, 5, 6, 7]);
});

test('the delta replaces only the lines that differ', () => {
  assert.deepEqual(lineDelta(['a', 'b', 'c'], ['a', 'B', 'c']), { start: 1, removed: 1, added: ['B'] });
  assert.deepEqual(lineDelta(['a', 'c'], ['a', 'b', 'c']), { start: 1, removed: 0, added: ['b'] });
  assert.deepEqual(lineDelta(['a', 'b', 'c'], ['a', 'c']), { start: 1, removed: 1, added: [] });
  assert.deepEqual(lineDelta(['a'], ['a']), { start: 1, removed: 0, added: [] });
  assert.deepEqual(lineDelta(['x', 'x'], ['x', 'x', 'x']), { start: 2, removed: 0, added: ['x'] });
});
