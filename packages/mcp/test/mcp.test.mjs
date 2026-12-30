import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, symlink, writeFile, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import AdmZip from 'adm-zip';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { JobTimeoutError, runJob } from '../src/run-job.mjs';
import { createServer, resolveOutputPath, ToolInputError } from '../src/server.mjs';

const HANG = fileURLToPath(new URL('./hang-runner.mjs', import.meta.url));
const hasPandoc = spawnSync('pandoc', ['--version']).status === 0;

async function connect(config) {
  const server = createServer(config);
  const client = new Client({ name: 'test', version: '0' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}

async function tmpRoot() {
  return mkdtemp(join(tmpdir(), 'md2nd-mcp-'));
}

test('runJob kills a job that passes its deadline, and what it started', async () => {
  const pidFile = join(await tmpRoot(), 'pid');
  const started = Date.now();
  await assert.rejects(runJob({ tool: 'x', args: { pidFile } }, { timeoutMs: 1000, runnerPath: HANG }), JobTimeoutError);
  assert.ok(Date.now() - started < 5000);
  const pid = Number(await readFile(pidFile, 'utf8'));
  await new Promise((r) => setTimeout(r, 300));
  assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
});

test('render_diagram reports the type and warnings, and the fragment only on request', async () => {
  const client = await connect({ root: await tmpRoot() });
  const plain = await client.callTool({ name: 'render_diagram', arguments: { source: 'flowchart TD\n A --> B' } });
  assert.notEqual(plain.isError, true);
  const summary = JSON.parse(plain.content[0].text);
  assert.equal(summary.kind, 'shapes');
  assert.equal(summary.fragment, undefined);
  assert.ok(summary.fragmentLength > 0);
  const full = await client.callTool({
    name: 'render_diagram',
    arguments: { source: 'flowchart TD\n A --> B', includeFragment: true },
  });
  assert.match(JSON.parse(full.content[0].text).fragment, /<w:p[ >]/);
});

test('render_diagram turns DiagramTooLargeError into a tool error naming the limit', async () => {
  const client = await connect({ root: await tmpRoot() });
  const edges = Array.from({ length: 900 }, (_, i) => ` n${i} --> n${i + 1}`).join('\n');
  const res = await client.callTool({ name: 'render_diagram', arguments: { source: `flowchart TD\n${edges}` } });
  assert.equal(res.isError, true);
  assert.match(res.content[0].text, /^DiagramTooLargeError:/);
});

test('a render that passes its deadline is a tool error, not a hung server', async () => {
  const client = await connect({ root: await tmpRoot(), renderTimeoutMs: 300, runnerPath: HANG });
  const res = await client.callTool({ name: 'render_diagram', arguments: { source: 'flowchart TD\n A --> B' } });
  assert.equal(res.isError, true);
  assert.match(res.content[0].text, /^JobTimeoutError:/);
  // The server still answers afterwards.
  const again = await client.callTool({ name: 'render_diagram', arguments: { source: 'flowchart TD\n A --> B' } });
  assert.match(again.content[0].text, /JobTimeoutError/);
});

test('resolveOutputPath refuses escapes, symlinked directories and non-.docx names', async () => {
  const root = await tmpRoot();
  const outside = await tmpRoot();
  await symlink(outside, join(root, 'link'));
  await assert.rejects(resolveOutputPath('../x.docx', root), ToolInputError);
  await assert.rejects(resolveOutputPath('/etc/x.docx', root), ToolInputError);
  await assert.rejects(resolveOutputPath('link/x.docx', root), ToolInputError);
  await assert.rejects(resolveOutputPath('x.txt', root), ToolInputError);
  await mkdir(join(root, 'sub'));
  assert.match(await resolveOutputPath('sub/x.docx', root), /sub[\\/]x\.docx$/);
});

test('convert_document refuses a path outside the root without running anything', async () => {
  const client = await connect({ root: await tmpRoot() });
  const res = await client.callTool({ name: 'convert_document', arguments: { markdown: '# t', outputPath: '../x.docx' } });
  assert.equal(res.isError, true);
  assert.match(res.content[0].text, /^ToolInputError:/);
});

test('convert_document writes a .docx under the root and never overwrites', { skip: !hasPandoc }, async () => {
  const root = await tmpRoot();
  const client = await connect({ root });
  const args = { markdown: '# T\n\n```mermaid\nflowchart TD\n A --> B\n```\n', outputPath: 'out/r.docx' };
  const res = await client.callTool({ name: 'convert_document', arguments: args });
  assert.notEqual(res.isError, true, res.content[0].text);
  const info = JSON.parse(res.content[0].text);
  assert.ok((await stat(info.outputPath)).size > 1000);
  assert.equal((await readFile(info.outputPath)).subarray(0, 2).toString(), 'PK');
  const second = await client.callTool({ name: 'convert_document', arguments: args });
  assert.equal(second.isError, true);
  await writeFile(join(root, 'keep.txt'), 'x');
});

test('convert_document is always sandboxed: an image under the root is not read', { skip: !hasPandoc }, async () => {
  const root = await tmpRoot();
  // A 1x1 PNG: without the sandbox, Pandoc would embed it.
  await writeFile(join(root, 'secret.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
  const client = await connect({ root });
  const args = { markdown: '# T\n\n![x](secret.png)\n', outputPath: 'img.docx' };
  const res = await client.callTool({ name: 'convert_document', arguments: args });
  assert.notEqual(res.isError, true, res.content[0].text);
  const info = JSON.parse(res.content[0].text);
  assert.ok(info.warnings.some((w) => w.includes('image not embedded (sandbox')), info.warnings.join('\n'));
  assert.ok(!(await readFile(info.outputPath)).includes(Buffer.from('word/media/')));
});

test('convert_document is always sandboxed: a bibliography the Markdown names is not read; references: still cite', { skip: !hasPandoc }, async () => {
  const root = await tmpRoot();
  // Pandoc 3.1.3's own --sandbox lets citeproc read this file (and download a csl: URL); the filter must not.
  await writeFile(join(root, 'secret.bib'), '@misc{secret, title={Secret title}, year={2026}}\n');
  const client = await connect({ root });
  const markdown = [
    '---',
    'bibliography: secret.bib',
    'references:',
    '- id: lamport',
    '  type: book',
    '  author: [{family: Lamport, given: Leslie}]',
    '  title: A Document Preparation System',
    '  issued: {date-parts: [[1986]]}',
    '---',
    '',
    'See [@secret] and [@lamport].',
    '',
  ].join('\n');
  const res = await client.callTool({ name: 'convert_document', arguments: { markdown, outputPath: 'cite.docx' } });
  assert.notEqual(res.isError, true, res.content[0].text);
  const info = JSON.parse(res.content[0].text);
  assert.ok(info.warnings.some((w) => w.includes('sandbox mode reads no bibliography') && w.includes('secret.bib')), info.warnings.join('\n'));
  const docx = await readFile(info.outputPath);
  const documentXml = new AdmZip(docx).readAsText('word/document.xml');
  assert.ok(!documentXml.includes('Secret title'));
  assert.ok(documentXml.includes('(Lamport 1986)'));
});

test('convert_document writes a .pdf under the same rules: sandboxed, under the root, never over a file', { skip: !hasPandoc, timeout: 180_000 }, async (t) => {
  const root = await tmpRoot();
  await writeFile(join(root, 'secret.bib'), '@misc{secret, title={Secret title}, year={2026}}\n');
  const client = await connect({ root });
  const markdown = '---\nbibliography: secret.bib\n---\n\n# T\n\n[@secret] ![x](secret.png)\n\n```mermaid\nflowchart TD\n A --> B\n```\n';
  const args = { markdown, outputPath: 'out/r.pdf' };
  const res = await client.callTool({ name: 'convert_document', arguments: args });
  if (res.isError && res.content[0].text.includes('none was found')) return t.skip('needs Chrome, Edge or Chromium');
  assert.notEqual(res.isError, true, res.content[0].text);
  const info = JSON.parse(res.content[0].text);
  assert.equal((await readFile(info.outputPath)).subarray(0, 5).toString(), '%PDF-');
  assert.ok(info.warnings.some((w) => w.includes('sandbox mode reads no bibliography')), info.warnings.join('\n'));
  assert.ok(info.warnings.some((w) => w.includes('1 image(s) left out')), info.warnings.join('\n'));
  const second = await client.callTool({ name: 'convert_document', arguments: args });
  assert.equal(second.isError, true);
});

test('convert_document writes a .pptx under the same rules: the whole document as slides, no picture read', { skip: !hasPandoc }, async () => {
  const root = await tmpRoot();
  await writeFile(join(root, 'secret.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
  const client = await connect({ root });
  const markdown = '# T\n\n## One\n\nProse. ![x](secret.png)\n\n### Two\n\nMore.\n\n## Flow\n\n```mermaid\nflowchart TD\n A --> B\n```\n';
  const call = async (outputPath, more = {}) => client.callTool({ name: 'convert_document', arguments: { markdown, outputPath, ...more } });
  const slidesOf = async (res) => {
    assert.notEqual(res.isError, true, res.content[0].text);
    const info = JSON.parse(res.content[0].text);
    const zip = new AdmZip(await readFile(info.outputPath));
    return { info, names: zip.getEntries().map((e) => e.entryName), slides: zip.getEntries().filter((e) => /^ppt\/slides\/slide\d+\.xml$/.test(e.entryName)).map((e) => e.getData().toString('utf8')) };
  };
  const deck = await slidesOf(await call('out/d.pptx'));
  assert.equal(deck.slides.length, 3);
  assert.ok(deck.slides.join('').includes('Prose.') && deck.slides.join('').includes('<p:cxnSp>'));
  assert.ok(!deck.names.some((n) => n.startsWith('ppt/media/')), deck.names.join('\n'));
  assert.ok(deck.info.warnings.some((w) => w.includes('sandbox mode reads no image') && w.includes('secret.png')), deck.info.warnings.join('\n'));
  assert.equal((await call('out/d.pptx')).isError, true, 'an existing file was replaced');
  assert.ok((await slidesOf(await call('out/deeper.pptx', { slideLevel: 3 }))).slides.length > 3);
});

test('convert_document writes a .drawio without Pandoc: the diagrams, one page each, warnings placed', async () => {
  const root = await tmpRoot();
  const client = await connect({ root });
  const markdown = '# Flow\n\nProse.\n\n```mermaid\nflowchart TD\n A["<img src=x>"] --> B\n```\n\n# Share\n\n```mermaid\npie\n "a": 1\n```\n';
  const args = { markdown, outputPath: 'out/d.drawio' };
  const res = await client.callTool({ name: 'convert_document', arguments: args });
  assert.notEqual(res.isError, true, res.content[0].text);
  const info = JSON.parse(res.content[0].text);
  const file = await readFile(info.outputPath, 'utf8');
  assert.deepEqual([...file.matchAll(/<diagram id="[^"]+" name="([^"]+)">/g)].map((m) => m[1]), ['Flow', 'Share']);
  assert.ok(!file.includes('Prose') && !file.includes('<img') && !file.includes('&lt;img'));
  assert.deepEqual(info.diagnostics.map((d) => [d.diagram, d.line]), [[2, 12]]);
  const second = await client.callTool({ name: 'convert_document', arguments: args });
  assert.equal(second.isError, true);
  const none = await client.callTool({ name: 'convert_document', arguments: { markdown: '# t', outputPath: 'none.drawio' } });
  assert.match(none.content[0].text, /^ConversionError: no diagram/);
});
