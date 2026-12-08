import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';

// citations.lua alone, as the browser converter runs it, and inside md2nativedocx.lua, as the CLI does.
const here = dirname(fileURLToPath(import.meta.url));
const filter = join(here, '..', 'citations.lua');
const fullFilter = join(here, '..', 'md2nativedocx.lua');
const coreBin = join(here, '..', 'bin', 'md2nativedocx-core.mjs');

const KNUTH_BIB = '@book{knuth, author={Donald Knuth}, title={The Art of Computer Programming}, year={1968}}\n';
const INLINE_REFERENCES = [
  'references:',
  '- id: lamport',
  '  type: book',
  '  author: [{family: Lamport, given: Leslie}]',
  '  title: A Document Preparation System',
  '  issued: {date-parts: [[1986]]}',
].join('\n');

/**
 * Plain text Pandoc wrote and what the filter said on stderr. `files` are written next to the Markdown, which
 * is Pandoc's working directory; `env` is added to the filter's environment.
 */
function run(markdown, { files = {}, env = {}, luaFilter = filter } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-citations-'));
  try {
    writeFileSync(join(dir, 'doc.md'), markdown);
    for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
    const resolvedEnv = Object.fromEntries(Object.entries(env).map(([k, v]) => [k, v.replaceAll('{dir}', dir)]));
    const result = spawnSync('pandoc', ['doc.md', '-t', 'plain', '--wrap=none', '--lua-filter', luaFilter], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, PANDOC_FILTER_CORE: coreBin, ...resolvedEnv },
    });
    assert.equal(result.status, 0, result.stderr);
    return { text: result.stdout, stderr: result.stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('references written in the front matter are cited and listed', () => {
  const { text } = run(`---\n${INLINE_REFERENCES}\n---\n\nAs shown [@lamport].\n`);
  assert.match(text, /As shown \(Lamport 1986\)\./);
  assert.match(text, /Lamport, Leslie\. 1986\. A Document Preparation System\./);
});

test('without a bibliography or references, @word is left as written (no "(word?)")', () => {
  const { text, stderr } = run('Ping @someone, see [@knuth].\n');
  assert.match(text, /Ping @someone, see \[@knuth\]\./);
  assert.doesNotMatch(stderr, /md2nativedocx:/);
});

test('outside the sandbox, the bibliography the document names is read', () => {
  const { text } = run('---\nbibliography: refs.bib\n---\n\nSee [@knuth].\n', { files: { 'refs.bib': KNUTH_BIB } });
  assert.match(text, /See \(Knuth 1968\)\./);
});

test('under the sandbox, a bibliography the document names is not read, with a warning; references: still work', () => {
  const markdown = `---\nbibliography: refs.bib\n${INLINE_REFERENCES}\n---\n\nSee [@knuth] and [@lamport].\n`;
  const { text, stderr } = run(markdown, { files: { 'refs.bib': KNUTH_BIB }, env: { MD2NATIVEDOCX_SANDBOX: '1' } });
  assert.doesNotMatch(text, /Knuth 1968/);
  assert.match(text, /\(Lamport 1986\)/);
  assert.match(stderr, /md2nativedocx: sandbox mode reads no bibliography or citation style the document names \(bibliography: refs\.bib\)/);
});

test('under the sandbox, a citation style the document names is not read (file or URL), with a warning', () => {
  // A URL here would be downloaded by citeproc under Pandoc's own --sandbox (Pandoc 3.1.3): it must never get there.
  const markdown = `---\ncsl: https://example.invalid/style.csl\ncitation-abbreviations: abbr.json\n${INLINE_REFERENCES}\n---\n\n[@lamport]\n`;
  const { text, stderr } = run(markdown, { env: { MD2NATIVEDOCX_SANDBOX: '1' } });
  assert.match(text, /\(Lamport 1986\)/);
  assert.match(stderr, /csl: https:\/\/example\.invalid\/style\.csl; citation-abbreviations: abbr\.json/);
  assert.doesNotMatch(stderr, /citations left as written/);
});

test("under the sandbox, the caller's bibliography is used instead, without a warning about the document's", () => {
  const { text, stderr } = run('---\nbibliography: other.bib\n---\n\nSee [@knuth].\n', {
    files: { 'refs.bib': KNUTH_BIB },
    env: { MD2NATIVEDOCX_SANDBOX: '1', MD2NATIVEDOCX_BIBLIOGRAPHY: join('{dir}', 'refs.bib') },
  });
  assert.match(text, /See \(Knuth 1968\)\./);
  assert.doesNotMatch(stderr, /md2nativedocx:/);
});

test("the caller's bibliography list is split on the platform's path separator", () => {
  const { text } = run('See [@knuth] and [@lamport].\n', {
    files: { 'a.bib': KNUTH_BIB, 'b.yaml': `---\n${INLINE_REFERENCES}\n---\n` },
    env: { MD2NATIVEDOCX_BIBLIOGRAPHY: [join('{dir}', 'a.bib'), join('{dir}', 'b.yaml')].join(delimiter) },
  });
  assert.match(text, /\(Knuth 1968\) and \(Lamport 1986\)/);
});

test('a bibliography that cannot be read leaves the citations as written, with a warning, and the document converts', () => {
  const { text, stderr } = run('---\nbibliography: missing.bib\n---\n\nSee [@knuth].\n');
  assert.match(text, /See \[@knuth\]\./);
  assert.match(stderr, /md2nativedocx: citations left as written: .*missing\.bib/);
});

test('in md2nativedocx.lua, a cross-reference is resolved before citeproc, never taken for a citation key', () => {
  const markdown = `---\n${INLINE_REFERENCES}\n---\n\n| a |\n|---|\n| 1 |\n\n: Data {#tbl:data}\n\nSee @tbl:data and [@lamport].\n`;
  const { text } = run(markdown, { luaFilter: fullFilter });
  assert.match(text, /See table 1 and \(Lamport 1986\)\./);
  assert.doesNotMatch(text, /tbl:data\?/);
});
