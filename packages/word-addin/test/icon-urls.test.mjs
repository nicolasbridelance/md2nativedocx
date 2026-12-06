import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ASSETS_DIR, MANIFEST_PATH, imageUrls, imageVersion, stampImageUrls } from '../scripts/icon-urls.mjs';

test('every image URL of manifest.xml carries the version of the image it names', () => {
  const urls = imageUrls(readFileSync(MANIFEST_PATH, 'utf8'));
  assert.ok(urls.length > 0);
  for (const { path, version } of urls) {
    assert.equal(version, imageVersion(readFileSync(join(ASSETS_DIR, path))), `${path}: run scripts/icon-urls.mjs`);
  }
});

test('stamping replaces an old version, adds a missing one and leaves other URLs alone', () => {
  const bytes = { 'a.png': Buffer.from('new'), 'icons/b.png': Buffer.from('b') };
  const manifest = [
    '<bt:Image DefaultValue="https://localhost:3000/word/assets/a.png?v=00000000"/>',
    '<bt:Image DefaultValue="https://localhost:3000/word/assets/icons/b.png"/>',
    '<SourceLocation DefaultValue="https://localhost:3000/word/pane.html"/>',
  ].join('\n');
  const stamped = stampImageUrls(manifest, (p) => bytes[p]);
  assert.deepEqual(imageUrls(stamped), [
    { path: 'a.png', version: imageVersion(bytes['a.png']) },
    { path: 'icons/b.png', version: imageVersion(bytes['icons/b.png']) },
  ]);
  assert.match(stamped, /word\/pane\.html"/);
  assert.equal(stampImageUrls(stamped, (p) => bytes[p]), stamped);
});
