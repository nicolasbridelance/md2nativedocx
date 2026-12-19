import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { convert } from '../src/convert.mjs';
import { findBrowser } from '../src/browserPrint.mjs';
import { PICTURE_LIMITS, pictureSize } from '../src/pictureCheck.mjs';
import { pictureReader } from '../src/pdfPictures.mjs';

/** A red PNG pixel. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64');
const ADDRESS = `data:image/png;base64,${PNG.toString('base64')}`;
const onWindows = process.platform === 'win32';

/** The same PNG announcing another size: only its header is read here. @param {number} width @param {number} height */
function pngOf(width, height) {
  const png = Buffer.from(PNG);
  png.writeUInt32BE(width, 16);
  png.writeUInt32BE(height, 20);
  return png;
}

/** @param {(dir: string) => void | Promise<void>} run */
async function inFolder(run) {
  const dir = mkdtempSync(join(tmpdir(), 'md2n-pictures-'));
  try {
    await run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('pictureReader: a picture of the disk is read however the Markdown names it', () =>
  inFolder((dir) => {
    mkdirSync(join(dir, 'doc'));
    writeFileSync(join(dir, 'doc', 'a b.png'), PNG);
    writeFileSync(join(dir, 'doc', '100%.png'), PNG);
    writeFileSync(join(dir, 'up.png'), PNG);
    const reader = pictureReader(join(dir, 'doc'));
    const targets = ['a b.png', 'a%20b.png', './a%20b.png', '100%.png', '../up.png', join(dir, 'doc', 'a b.png'), pathToFileURL(join(dir, 'doc', 'a b.png')).href];
    for (const target of targets) assert.equal(reader.read(target), ADDRESS, target);
    assert.deepEqual(reader.refused, []);
    assert.deepEqual([...reader.outside], ['../up.png'], 'only what is outside the folder is named');
  }));

test('pictureReader: a folder reached through a link is still the document\'s', () =>
  inFolder((dir) => {
    mkdirSync(join(dir, 'real'));
    writeFileSync(join(dir, 'real', 'a.png'), PNG);
    symlinkSync(join(dir, 'real'), join(dir, 'linked'), 'junction');
    const reader = pictureReader(join(dir, 'linked'));
    assert.equal(reader.read('a.png'), ADDRESS);
    assert.equal(reader.read(join(dir, 'linked', 'a.png')), ADDRESS);
    assert.deepEqual([...reader.outside], []);
  }));

test('pictureReader: what is not a bitmap of a bounded size is refused, with its reason', () =>
  inFolder((dir) => {
    writeFileSync(join(dir, 'key.png'), '-----BEGIN PRIVATE KEY-----');
    writeFileSync(join(dir, 'draw.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><script>x</script></svg>');
    writeFileSync(join(dir, 'cut.png'), PNG.subarray(0, 18));
    writeFileSync(join(dir, 'empty.png'), '');
    writeFileSync(join(dir, 'bomb.png'), pngOf(60_000, 60_000));
    writeFileSync(join(dir, 'large.png'), PNG);
    truncateSync(join(dir, 'large.png'), PICTURE_LIMITS.bytes + 1);
    mkdirSync(join(dir, 'folder.png'));
    /** @type {Array<[string, RegExp]>} */
    const cases = [
      ['key.png', /not a PNG, JPEG/],
      ['draw.svg', /not a PNG, JPEG/],
      ['empty.png', /not a PNG, JPEG/],
      ['cut.png', /damaged/],
      ['bomb.png', /more than 120 million pixels/],
      ['large.png', /larger than 20 MB/],
      ['folder.png', /not a file/],
      ['none.png', /file not found/],
      ['a\0.png', /not a path/],
      ['https://example.com/a.png', /web address/],
      ['HTTP://example.com/a.png', /web address/],
      ['data:image/png;base64,AAAA', /written inside the Markdown/],
    ];
    for (const [target, reason] of cases) {
      const reader = pictureReader(dir);
      assert.equal(reader.read(target), undefined, target);
      assert.match(reader.refused[0] ?? '', reason, target);
    }
  }));

test('pictureReader: the pictures together are bounded, one shown twice counted twice', () =>
  inFolder((dir) => {
    const size = 15 * 1024 * 1024;
    writeFileSync(join(dir, 'a.png'), PNG);
    truncateSync(join(dir, 'a.png'), size);
    const reader = pictureReader(dir);
    const fit = Math.floor(PICTURE_LIMITS.totalBytes / size);
    for (let i = 0; i < fit; i++) assert.ok(reader.read('a.png'), `picture ${i + 1}`);
    assert.equal(reader.read('a.png'), undefined);
    assert.match(reader.refused[0], /together pass 100 MB/);
  }));

test('pictureReader: a network share is refused without being contacted', { skip: !onWindows && 'Windows paths' }, () =>
  inFolder((dir) => {
    // 192.0.2.1 answers nobody: contacting it would take seconds.
    const targets = ['\\\\192.0.2.1\\s\\a.png', '//192.0.2.1/s/a.png', '/\\192.0.2.1/s/a.png', '%5C%5C192.0.2.1%5Cs%5Ca.png', 'file://192.0.2.1/s/a.png', '\\\\?\\UNC\\192.0.2.1\\s\\a.png', '\\\\.\\pipe\\a'];
    const started = performance.now();
    for (const target of targets) {
      const reader = pictureReader(dir);
      assert.equal(reader.read(target), undefined, target);
      assert.match(reader.refused[0], /network share/, target);
    }
    assert.ok(performance.now() - started < 1000);
  }));

test('pictureReader: a symbolic link is read before it is followed', (t) =>
  inFolder((dir) => {
    writeFileSync(join(dir, 'a.png'), PNG);
    try {
      symlinkSync('a.png', join(dir, 'link.png'));
      symlinkSync('loop.png', join(dir, 'loop.png'));
      if (onWindows) symlinkSync('\\\\192.0.2.1\\s\\a.png', join(dir, 'share.png'), 'file'); // without the type, Node itself contacts the share
    } catch (err) {
      if (/** @type {NodeJS.ErrnoException} */ (err).code !== 'EPERM') throw err;
      t.skip('this Windows account may not create symbolic links');
      return;
    }
    const reader = pictureReader(dir);
    assert.equal(reader.read('link.png'), ADDRESS);
    assert.equal(reader.read('loop.png'), undefined);
    assert.match(reader.refused[0], /too many symbolic links/);
    if (!onWindows) return;
    assert.equal(reader.read('share.png'), undefined);
    assert.match(reader.refused[1], /link to a network share/);
  }));

test('pictureSize: the size each format announces; a cut header has none', () => {
  const bytes = (/** @type {string} */ hex) => Buffer.from(hex.replace(/ /g, ''), 'hex');
  const riff = (/** @type {string} */ chunk, /** @type {string} */ rest) => Buffer.concat([Buffer.from(`RIFF....WEBP${chunk}`, 'latin1'), bytes(rest)]);
  const size = { width: 300, height: 200 };
  /** @type {Array<[string, Buffer]>} */
  const files = [
    ['png', pngOf(300, 200)],
    ['gif', Buffer.concat([Buffer.from('GIF89a'), bytes('2c01 c800')])],
    ['bmp', Buffer.concat([Buffer.from('BM'), bytes('00000000 00000000 00000000 28000000 2c010000 38ffffff')])],
    ['webp', riff('VP8X', '0a000000 00000000 2b0100 c70000')],
    ['webp', riff('VP8 ', '00000000 000000 9d012a 2c01 c800')],
    ['webp', riff('VP8L', '00000000 2f 2bc13100')],
    // An EXIF segment first, then the frame.
    ['jpg', bytes('ffd8 ffe1 0004 0000 ffff c2 000b 08 00c8 012c 01 011100')],
  ];
  for (const [format, data] of files) assert.deepEqual(pictureSize(data, format), size, `${format} ${data.toString('latin1', 12, 16)}`);
  for (const [format, data] of files) assert.equal(pictureSize(data.subarray(0, 9), format), null, `${format}, cut`);
});

const can = (() => {
  try {
    execFileSync('pandoc', ['--version'], { stdio: 'ignore' });
    return Boolean(findBrowser());
  } catch {
    return false;
  }
})();

test('PDF: the pictures are in it, not under the sandbox; what is left out is said', { skip: !can && 'needs Pandoc and a browser', timeout: 180_000 }, () =>
  inFolder(async (dir) => {
    mkdirSync(join(dir, 'doc'));
    writeFileSync(join(dir, 'up.png'), PNG);
    writeFileSync(join(dir, 'doc', 'a.png'), PNG);
    writeFileSync(join(dir, 'doc', 'key.png'), 'secret');
    const source = [
      '![Une figure](a.png){#fig:a width=50% srcset="https://example.com/x.png" onerror="alert(1)"}',
      'Voir @fig:a, ![haut](../up.png) et ![clé](key.png).',
      'md2n-picture-0. reste du texte.',
    ].join('\n\n');
    const pictures = (/** @type {Buffer} */ pdf) => (pdf.toString('latin1').match(/\/Subtype ?\/Image/g) ?? []).length;
    const [open, closed] = await Promise.all([
      convert(source, { format: 'pdf', cwd: join(dir, 'doc') }),
      convert(source, { format: 'pdf', cwd: join(dir, 'doc'), sandbox: true }),
    ]);
    assert.ok(pictures(open.document) >= 1);
    assert.deepEqual(open.warnings.length, 1, open.warnings.join('\n'));
    assert.match(open.warnings[0], /image not in the PDF \(not a PNG.*\): key\.png/);
    assert.deepEqual(open.notes.map((n) => n.message), ["image taken from outside the document's folder: ../up.png"]);
    assert.equal(pictures(closed.document), 0);
    assert.match(closed.warnings.join('\n'), /3 image\(s\) left out of the PDF \(sandbox mode/);
    assert.deepEqual(closed.notes, []);
  }));
