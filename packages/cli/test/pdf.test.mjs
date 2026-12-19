import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { convert, ConversionError } from '../src/convert.mjs';
import { findBrowser } from '../src/browserPrint.mjs';
import { encodeFrame, frameReader } from '../src/devTools.mjs';
import { printablePage, withSafeLinks } from '../src/pdf.mjs';

const CLI = fileURLToPath(new URL('../bin/md2nativedocx.mjs', import.meta.url));

const hasBrowser = (() => {
  try {
    return Boolean(findBrowser());
  } catch {
    return false;
  }
})();
const hasPandoc = (() => {
  try {
    execFileSync('pandoc', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();
/** A browser with a new profile takes up to 20 s to start on a busy machine. */
const PRINTS = { skip: !(hasBrowser && hasPandoc) && 'needs Pandoc and Chrome, Edge or Chromium', timeout: 180_000 };

test('withSafeLinks: only web, mail, phone and internal targets stay', () => {
  const kept = '<a href="https://e.com/?a=1&amp;b=2" class="uri">x</a> <a href="#fn1">1</a> <a href="mailto:a@b.c">m</a> <a href="TEL:1">t</a>';
  assert.deepEqual(withSafeLinks(kept), { html: kept, dropped: 0 });
  const bad = ['javascript:alert(1)', 'java&#10;script:x', 'file:///etc/passwd', 'guide.md', '\\\\server\\share', 'data:text/html,x', ' https:x'];
  for (const target of bad) {
    assert.deepEqual(withSafeLinks(`<a title="a > b" href="${target}">x</a>`), { html: '<a title="a > b">x</a>', dropped: 1 }, target);
  }
  const text = '<p title="x">href="file:x" &lt;a href="file:y"&gt;</p>';
  assert.deepEqual(withSafeLinks(text), { html: text, dropped: 0 }, 'text is not a tag');
});

test('devTools frames: whole messages come out, however they are cut, at every length form', () => {
  /** @type {string[]} */
  const got = [];
  const read = frameReader((text) => got.push(text));
  const frame = (/** @type {number} */ first, /** @type {string} */ text) => {
    const payload = Buffer.from(text);
    const head = payload.length < 126 ? Buffer.from([first, payload.length]) : Buffer.alloc(payload.length < 65536 ? 4 : 10);
    if (head.length === 4) head.writeUInt16BE(payload.length, 2);
    if (head.length === 10) head.writeBigUInt64BE(BigInt(payload.length), 2);
    if (head.length > 2) head.set([first, head.length === 4 ? 126 : 127]);
    return Buffer.concat([head, payload]);
  };
  const messages = ['é', 'b'.repeat(300), 'c'.repeat(70_000)];
  // The second in two fragments, a ping between them; everything handed over in pieces of 7 bytes.
  const stream = Buffer.concat([frame(0x81, messages[0]), frame(0x01, messages[1].slice(0, 200)), frame(0x89, 'ping'), frame(0x80, messages[1].slice(200)), frame(0x81, messages[2])]);
  for (let i = 0; i < stream.length; i += 7) read(stream.subarray(i, i + 7));
  assert.deepEqual(got, messages);

  for (const text of messages) {
    const sent = encodeFrame(text);
    const short = sent[1] & 0x7f;
    const at = short === 127 ? 10 : short === 126 ? 4 : 2;
    assert.equal(sent[1] & 0x80, 0x80, 'masked');
    const body = Buffer.from(sent.subarray(at + 4)).map((byte, i) => byte ^ sent[at + (i % 4)]);
    assert.equal(Buffer.from(body).toString('utf8'), text);
  }
});

test('printablePage: nothing can run or be fetched, names are escaped, the page is the one asked for', () => {
  const layout = { pageSize: 'A4', orientation: /** @type {const} */ ('landscape') };
  const page = printablePage({ body: '<p>x</p>', css: 'p{}', title: '</title><script>"', lang: 'fr"><script>', layout });
  assert.match(page, /content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"/);
  assert.doesNotMatch(page, /<script|<\/title><|fr">/);
  const [, width, height] = /@page \{ size: ([\d.]+)pt ([\d.]+)pt; margin: 72pt 72pt 72pt 72pt; \}/.exec(page) ?? [];
  assert.equal(Math.round(Number(width)), 842);
  assert.equal(Math.round(Number(height)), 595);
});

test('a browser that is missing or fails is reported, with nothing written', { skip: !hasPandoc }, async () => {
  const failed = (/** @type {string} */ stage, /** @type {RegExp} */ message) => (/** @type {unknown} */ err) =>
    err instanceof ConversionError && err.stage === stage && message.test(err.message);
  await assert.rejects(convert('x', { format: 'pdf', browserBin: join(tmpdir(), 'no-such-browser') }), failed('setup', /browser not found/));
  // Node refuses the browser's options and exits: a browser that prints nothing.
  await assert.rejects(convert('x', { format: 'pdf', browserBin: process.execPath }), failed('print', /did not start \(exit 9\)/));
});

test('CLI: what does not apply to a .pdf is a usage error, before any work', () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2n-pdf-'));
  try {
    writeFileSync(join(dir, 'in.md'), 'x');
    const run = spawnSync(process.execPath, [CLI, 'in.md', '-o', 'out.pdf', '--reference-doc', 'in.md'], { cwd: dir, encoding: 'utf8' });
    assert.equal(run.status, 2);
    assert.match(run.stderr, /--reference-doc does not apply to a \.pdf output/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI: a .pdf is written, what it leaves out is said with its place, and its page does not stay', PRINTS, () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2n-pdf-'));
  try {
    const source = [
      '---\nlang: fr\nfootertext: Bas de page\n---',
      '# Titre',
      'Un [lien](https://example.com), un [voisin](autre.md), une ![image](x.png).',
      '```mermaid\nflowchart LR\n  A --> B\n```',
      '```mermaid\nflowchart LR\n  A --> B\n  click A foo\n```',
    ].join('\n\n');
    writeFileSync(join(dir, 'in.md'), source);
    const run = spawnSync(process.execPath, [CLI, 'in.md', '-o', 'out.pdf', '--toc'], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, MD2NATIVEDOCX_PAGE_SIZE: 'A4', TMPDIR: dir, TEMP: dir, TMP: dir },
    });
    assert.equal(run.status, 0, run.stderr);
    const pdf = readFileSync(join(dir, 'out.pdf'), 'latin1');
    assert.match(pdf, /^%PDF-/);
    const box = /\/MediaBox ?\[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf);
    assert.deepEqual([Math.round(Number(box?.[1])), Math.round(Number(box?.[2]))], [595, 842]);
    assert.match(pdf, /\/URI \(https:\/\/example\.com\/?\)/);
    assert.doesNotMatch(pdf, /autre\.md/);

    const log = readFileSync(join(dir, 'out.log'), 'utf8');
    assert.match(log, /- a table of contents is not written in a PDF yet/);
    assert.match(log, /- headertext, footertext, page-numbering and titlepage are not written/);
    assert.match(log, /- diagram 2, line 15: Interactive directives/);
    assert.match(log, /- image not in the PDF \(file not found\): x\.png/);
    assert.match(log, /- 1 link\(s\) kept as text/);
    assert.doesNotMatch(log, /Word compatibility/);
    // The temporary folder is this one: the document never stays there, whatever Windows still holds of the profile.
    const left = readdirSync(dir, { recursive: true }).map(String);
    assert.ok(!left.some((name) => name.endsWith('page.html')), left.join('\n'));
  } finally {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // Windows still holds files of the browser's profile: the system's temporary folder keeps them.
    }
  }
});
