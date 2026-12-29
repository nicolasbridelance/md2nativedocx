import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { closeMermaidFences, unclosedFenceWarnings } from '../src/unclosedFences.mjs';

/** The lines of the fences left open. @param {string} text */
const findUnclosedMermaidFenceLines = (text) => closeMermaidFences(text).closed.map((c) => c.line);

const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'md2nativedocx.mjs');

test('a closed mermaid block is not reported', () => {
  assert.deepEqual(findUnclosedMermaidFenceLines('# T\n\n```mermaid\ngraph TD\n A-->B\n```\n\ntext\n'), []);
});

test('an unclosed mermaid block is reported at its opening line (1-based)', () => {
  assert.deepEqual(findUnclosedMermaidFenceLines('# T\n\n```mermaid\ngraph TD\n A-->B\n\n## Next\n'), [3]);
});

test('a later ```mermaid line starts another block, both left open', () => {
  assert.deepEqual(findUnclosedMermaidFenceLines('```mermaid\ngraph TD\n A-->B\n\n```mermaid\ngraph TD\n C-->D\n'), [1, 5]);
});

test('a mermaid fence shown inside a longer fence, or another unclosed code block, is not ours to report', () => {
  assert.deepEqual(findUnclosedMermaidFenceLines('````md\n```mermaid\ngraph TD\n````\n'), []);
  assert.deepEqual(findUnclosedMermaidFenceLines('```js\nlet a\n\n```mermaid\ngraph TD\n'), []);
});

test('CRLF sources and a closed block followed by an unclosed one', () => {
  assert.deepEqual(findUnclosedMermaidFenceLines('```mermaid\r\ngraph TD\r\n```\r\n\r\n```mermaid\r\ngraph TD\r\n'), [5]);
});

test('the fence is closed at the end, or before what is not the diagram, and the other lines keep their numbers', () => {
  const close = (/** @type {string} */ s) => closeMermaidFences(s).text;
  assert.equal(close('```mermaid\ngraph TD\n A-->B'), '```mermaid\ngraph TD\n A-->B\n```\n');
  assert.equal(close('```mermaid\r\ngraph TD\r\n'), '```mermaid\r\ngraph TD\r\n```\r\n');
  for (const next of ['## Suite', 'Un texte qui suit le schéma.', '- un point', '| a | b |', '~~~js\nlet a\n~~~', '这是图表后面的文字。']) {
    assert.equal(close(`\`\`\`mermaid\ngraph TD\n A-->B\n\n${next}\n`), `\`\`\`mermaid\ngraph TD\n A-->B\n\`\`\`\n${next}\n`, next);
  }
  assert.equal(close('- a\n\n  ```mermaid\n  graph TD\n   A-->B\n'), '- a\n\n  ```mermaid\n  graph TD\n   A-->B\n  ```\n');
});

test('lines of a diagram after a blank line stay in it', () => {
  for (const line of ['B->>A: Comment vas-tu ce matin ?', 'Note over A: Il attend la réponse.', '    A --> B', 'section Une partie du projet', 'Alice[Un texte assez long.]']) {
    assert.deepEqual(closeMermaidFences(`\`\`\`mermaid\nx\n\n${line}`).closed, [{ line: 1, end: 4 }], line);
  }
});

test('a text whose blocks are all closed is given back as it is', () => {
  const text = 'a\r\n```mermaid\ngraph TD\n```\nb';
  assert.equal(closeMermaidFences(text).text, text);
});

test('warning text names the line and where the block was closed', () => {
  const [w] = unclosedFenceWarnings('```mermaid\ngraph TD\n');
  assert.match(w, /^warning: line 1: .*never closed: read as if it ended after line 2\./);
});

test('CLI: an unclosed block is flagged in the stderr and the .log, and the export still succeeds', () => {
  const dir = mkdtempSync(join(tmpdir(), 'unclosed-'));
  try {
    writeFileSync(join(dir, 'doc.md'), '# T\n\n```mermaid\ngraph TD\n  A --> B\n');
    const run = spawnSync('node', [cli, 'doc.md', '-o', 'doc.docx'], { cwd: dir, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stderr, /md2nativedocx: warning: line 3: the ```mermaid block is never closed/);
    const log = readFileSync(join(dir, 'doc.log'), 'utf8');
    assert.match(log, /Warnings: 1/);
    assert.match(log, /line 3: the ```mermaid block is never closed/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
