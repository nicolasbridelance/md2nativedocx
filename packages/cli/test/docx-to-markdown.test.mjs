import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { convert } from '@md2nativedocx/cli';
import { crc32, storedZip, writeArchive } from '../src/word/stored-zip.mjs';
import { flatOpcFromDocx, readDocxEntries, WordFileRefusedError, WordFileTooLargeError, WORD_FILE_LIMITS } from '../src/word/docx-file.mjs';
import { docxToMarkdown } from '../src/docxToMarkdown.mjs';

const CLI = fileURLToPath(new URL('../bin/md2nativedocx.mjs', import.meta.url));
const enc = new TextEncoder();

const TYPES =
  '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="png" ContentType="image/png"/>' +
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';

/** A small package; `extra` adds entries. @param {Array<[string, string | Uint8Array]>} [extra] */
const pkg = (extra = []) =>
  storedZip([
    ['[Content_Types].xml', TYPES],
    ['_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>'],
    ['word/document.xml', '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body/></w:document>'],
    ...extra,
  ]);

/** Offset of the first central directory header of an archive written by `writeArchive`. @param {Uint8Array} zip */
const centralAt = (zip) => new DataView(zip.buffer, zip.byteOffset).getUint32(zip.length - 22 + 16, true);

test('readDocxEntries: reads a plain archive, directories left out', () => {
  const entries = readDocxEntries(pkg([['word/media/', '']]));
  assert.deepEqual([...entries.keys()].sort(), ['[Content_Types].xml', '_rels/.rels', 'word/document.xml']);
});

test('readDocxEntries: above confirmAbove, refused unless allowed; above refuseAbove, refused for good', () => {
  const zip = storedZip([['a.xml', 'x'.repeat(120)]]);
  assert.throws(
    () => readDocxEntries(zip, { limits: { confirmAbove: 100, refuseAbove: 150, maxEntries: 10 } }),
    (err) => err instanceof WordFileTooLargeError && err.canOverride && /--allow-large-input/.test(err.message),
  );
  assert.equal(readDocxEntries(zip, { allowLarge: true, limits: { confirmAbove: 100, refuseAbove: 150, maxEntries: 10 } }).size, 1);
  const big = storedZip([['a.xml', 'x'.repeat(200)]]);
  assert.throws(
    () => readDocxEntries(big, { allowLarge: true, limits: { confirmAbove: 100, refuseAbove: 150, maxEntries: 10 } }),
    (err) => err instanceof WordFileTooLargeError && !err.canOverride,
  );
});

test('readDocxEntries: counts the bytes really inflated, not the size the header announces', () => {
  const content = new Uint8Array(1024 * 1024); // 1 MB of zeros deflates to about a kilobyte
  const zip = writeArchive([{ name: 'bomb.xml', method: 8, crc: crc32(content), size: 10, compressed: deflateRawSync(content) }]);
  assert.ok(zip.length < 4096);
  assert.throws(
    () => readDocxEntries(zip, { limits: { confirmAbove: 64 * 1024, refuseAbove: 128 * 1024, maxEntries: 10 } }),
    WordFileTooLargeError,
  );
  // Within the limits, a header that lies about the size is a damaged entry.
  assert.throws(() => readDocxEntries(zip), (err) => err instanceof WordFileRefusedError && /damaged/.test(err.message));
});

test('readDocxEntries: the default limits are ADR 0014 §B', () => {
  assert.deepEqual({ ...WORD_FILE_LIMITS }, { confirmAbove: 50 * 1024 * 1024, refuseAbove: 200 * 1024 * 1024, maxEntries: 10_000 });
});

test('readDocxEntries: refuses encryption, ZIP64, multi-disk, too many entries, bad names, non-ZIP input', () => {
  const encrypted = pkg();
  encrypted[centralAt(encrypted) + 8] |= 0x01;
  assert.throws(() => readDocxEntries(encrypted), /encrypted/);

  const zip64 = pkg();
  new DataView(zip64.buffer).setUint32(centralAt(zip64) + 24, 0xffffffff, true);
  assert.throws(() => readDocxEntries(zip64), /ZIP64/);

  const multiDisk = pkg();
  new DataView(multiDisk.buffer).setUint16(multiDisk.length - 22 + 4, 1, true);
  assert.throws(() => readDocxEntries(multiDisk), /multi-disk/);

  assert.throws(() => readDocxEntries(pkg(), { limits: { ...WORD_FILE_LIMITS, maxEntries: 2 } }), /more than 2 entries/);
  for (const name of ['../evil.xml', '/abs.xml', 'word\\x.xml', 'word/./x.xml', 'C:/x.xml', 'word//x.xml']) {
    assert.throws(() => readDocxEntries(storedZip([[name, 'x']])), WordFileRefusedError, name);
  }
  assert.throws(() => readDocxEntries(storedZip([['a.xml', 'x'], ['a.xml', 'y']])), /twice/);
  assert.throws(() => readDocxEntries(enc.encode('# not a zip')), /not a ZIP archive/);
});

test('flatOpcFromDocx: XML parts as XML, others in base64, content types from overrides then defaults', () => {
  const flat = flatOpcFromDocx(pkg([['word/media/a.png', new Uint8Array([1, 2, 3])], ['stray.bin', 'not a part']]));
  assert.match(flat, /<pkg:part pkg:name="\/word\/document.xml" pkg:contentType="application\/vnd.openxmlformats-officedocument.wordprocessingml.document.main\+xml"><pkg:xmlData><w:document /);
  assert.match(flat, /pkg:name="\/word\/media\/a.png" pkg:contentType="image\/png"><pkg:binaryData>AQID<\/pkg:binaryData>/);
  assert.doesNotMatch(flat, /stray\.bin/);
  assert.doesNotMatch(flat, /<pkg:xmlData><\?xml/);
});

test('flatOpcFromDocx: refuses declarations, missing parts and non-UTF-8 XML', () => {
  const doctype = storedZip([
    ['[Content_Types].xml', TYPES],
    ['word/document.xml', '<?xml version="1.0"?><!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><x>&e;</x>'],
  ]);
  assert.throws(() => flatOpcFromDocx(doctype), /document type or entities/);
  assert.throws(() => flatOpcFromDocx(storedZip([['word/document.xml', '<x/>']])), /no \[Content_Types\]\.xml/);
  assert.throws(() => flatOpcFromDocx(storedZip([['[Content_Types].xml', TYPES]])), /no word\/document\.xml/);
  assert.throws(() => flatOpcFromDocx(pkg([['word/styles.xml', new Uint8Array([0x3c, 0xff, 0xfe])]])), /not UTF-8/);
});

const RICH = [
  '---',
  'title: Round trip',
  '---',
  '',
  'Some **bold** text with a footnote[^1].',
  '',
  '> [!WARNING]',
  '> Mind the gap.',
  '',
  'This is {++added++} and {--removed--} with {>>a remark<<}.',
  '',
  '```mermaid',
  'flowchart LR',
  '  A[Start] --> B[End]',
  '```',
  '',
  '[^1]: The note.',
  '',
].join('\n');

test('docxToMarkdown: a document md2nativedocx wrote comes back as Markdown', async () => {
  const { document } = await convert(RICH);
  const { markdown, report } = await docxToMarkdown(document);
  assert.match(markdown, /^---\ntitle: Round trip\n---/);
  assert.match(markdown, /> \[!WARNING\]\n> Mind the gap\./);
  assert.match(markdown, /\{\+\+ ?added ?\+\+\}/);
  assert.match(markdown, /\{-- ?removed ?--\}/);
  assert.match(markdown, /\{>> ?a remark ?<<\}/);
  assert.match(markdown, /```mermaid\nflowchart LR\n[\s\S]*"Start"[\s\S]*"End"[\s\S]*```/);
  assert.match(markdown, /\[\^1\]: The note\./);
  assert.equal(report.revisions, 2);
  assert.equal(report.comments, 1);
});

test('CLI: .docx to .md, refusals and usage errors', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'md2n-docx2md-'));
  try {
    writeFileSync(join(dir, 'in.docx'), (await convert(RICH)).document);
    const ok = spawnSync(process.execPath, [CLI, 'in.docx', '-o', 'out.md'], { cwd: dir, encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /Wrote out\.md/);
    assert.match(readFileSync(join(dir, 'out.md'), 'utf8'), /```mermaid/);

    writeFileSync(join(dir, 'fake.docx'), '# not a Word file');
    const refused = spawnSync(process.execPath, [CLI, 'fake.docx', '-o', 'fake.md'], { cwd: dir, encoding: 'utf8' });
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /refused: it is not a ZIP archive/);
    assert.ok(!existsSync(join(dir, 'fake.md')));

    writeFileSync(join(dir, 'notes.txt'), 'x');
    const wrongInput = spawnSync(process.execPath, [CLI, 'notes.txt', '-o', 'notes.md'], { cwd: dir, encoding: 'utf8' });
    assert.equal(wrongInput.status, 2);
    assert.match(wrongInput.stderr, /needs a \.docx input/);

    const unknown = spawnSync(process.execPath, [CLI, 'in.docx', '-o', 'x.md', '--toc'], { cwd: dir, encoding: 'utf8' });
    assert.equal(unknown.status, 2);

    const missing = spawnSync(process.execPath, [CLI, 'nope.docx', '-o', 'nope.md'], { cwd: dir, encoding: 'utf8' });
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /not found/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI help names the way back from Word', () => {
  const help = execFileSync(process.execPath, [CLI, '--help'], { encoding: 'utf8' });
  assert.match(help, /<input\.docx> -o <output\.md>/);
  assert.match(help, /--allow-large-input/);
});

test('docxToMarkdown: captions come back as cross-references, or a warning says why not', async () => {
  const { document } = await convert('| a |\n|---|\n| 1 |\n\n: Costs {#tbl:costs}\n\nSee @tbl:costs.\n');
  const { markdown, warnings } = await docxToMarkdown(document);
  if (/@tbl:costs/.test(markdown)) {
    assert.deepEqual(warnings, []);
    assert.match(markdown, /: Costs \{#tbl:costs\}/);
  } else {
    // Pandoc before 3.8.3 (3.1.3 is the CLI's minimum and CI's) reads the .docx without the caption bookmarks.
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /captions and cross-references came back as text/);
  }
});
