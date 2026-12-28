import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparable, lineOfParagraph, mapParagraphs, paragraphOfLine } from '../src/live-map.mjs';

const markdown = [
  '# Report', //                        0
  '', //                                1
  'First **paragraph**, with a [link](https://example.com).', // 2
  '', //                                3
  '- one', //                           4
  '- two', //                           5
  '', //                                6
  '| Name | Value |', //                 7
  '|------|-------|', //                 8
  '| a    | 1     |', //                 9
  '', //                               10
  'Report', //                         11
].join('\n');

test('only letters and digits are compared, Markdown marks, punctuation and spacing left out', () => {
  assert.equal(comparable('## A  *b*, 	[c](d)'), 'abcd');
  assert.equal(comparable('A b, C d'), 'abcd');
  assert.equal(comparable('Ключ: 值 2'), 'ключ值2');
});

test('each paragraph is found on its line, in order, a table cell on its row', () => {
  const lines = mapParagraphs(['Report', 'First paragraph, with a link.', 'one', 'two', 'Name', 'Value', 'a', '1', 'Report'], markdown);
  assert.deepEqual(lines, [0, 2, 4, 5, 7, 7, 9, 9, 11]);
});

test('the same text twice: the second paragraph is looked for after the first', () => {
  assert.deepEqual(mapParagraphs(['Report', 'Report'], markdown), [0, 11]);
});

test('an empty paragraph or text not in the Markdown has no line, and does not stop the ones after it', () => {
  const lines = mapParagraphs(['Report', '', 'nowhere to be found', 'one'], markdown);
  assert.deepEqual(lines, [0, -1, -1, 4]);
  assert.equal(lineOfParagraph(lines, 2), 0, 'the closest paragraph before it that was found');
  assert.equal(lineOfParagraph([-1, -1], 1), -1);
});

test('a line leads to the first paragraph on it, else the last one before it', () => {
  const lines = [0, 2, 4, 5, 7, 7, 9, 9, 11];
  assert.equal(paragraphOfLine(lines, 7), 4);
  assert.equal(paragraphOfLine(lines, 8), 5);
  assert.equal(paragraphOfLine(lines, 1), 0);
  assert.equal(paragraphOfLine([3], 1), -1);
});

test('in the front matter, only what the body shows is a paragraph: not a header with the same words', () => {
  const front = [
    '---', //                      0
    'title: The report', //        1
    'date: 2026', //               2
    'lang: en', //                 3
    'headertext:', //              4
    '- Introduction', //           5
    'footertext: Conclusion', //   6
    'abstract: |', //              7
    '  First line.', //            8
    '', //                         9
    '  Second line.', //          10
    '---', //                     11
    '', //                        12
    '# Introduction', //          13
    '', //                        14
    'Conclusion', //              15
  ].join('\n');
  assert.deepEqual(mapParagraphs(['The report', '2026', 'First line.', 'Second line.', 'Introduction', 'Conclusion'], front), [1, 2, 8, 10, 13, 15]);
  assert.deepEqual(mapParagraphs(['Date', 'Introduction'], front), [-1, 13], 'a key is not text of the body');
});
