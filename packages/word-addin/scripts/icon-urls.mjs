#!/usr/bin/env node
/**
 * Gives every image URL of manifest.xml a `?v=` taken from the image's own bytes.
 *
 * Office keeps each add-in image in its cache under its URL (`Wef\Resources` on Windows) and does not
 * fetch it again when the manifest's version changes: seen on 2026-12-06 in Word 16.0.20625, where the
 * coloured ribbon icons of manifest 1.2.2.0 still showed grey, Word asking the server for none of them.
 * A URL that changes with the image is the one thing that makes Office fetch it, for a sideloaded add-in
 * as for one installed from the store. The server ignores the query (dev-server.mjs reads the path,
 * GitHub Pages too).
 *
 * Run by scripts/build-icons.mjs after it writes the icons; alone it stamps the committed images:
 *
 *   node packages/word-addin/scripts/icon-urls.mjs
 *
 * test/icon-urls.test.mjs fails when an image and its URL no longer agree.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The image URLs the manifest serves from this package's assets/, with their path inside assets/. */
const IMAGE_URL = /(https:\/\/localhost:3000\/word\/assets\/)([\w/.-]+\.png)(\?v=[0-9a-f]+)?/g;

/** Eight hex digits of the image's SHA-256: enough to tell two versions of one icon apart. */
export function imageVersion(bytes) {
  return createHash('sha256').update(bytes).digest('hex').slice(0, 8);
}

/**
 * The manifest with each `assets/…png` URL carrying the version of the image it names.
 * `readAsset(path)` returns the bytes of assets/<path>.
 */
export function stampImageUrls(manifest, readAsset) {
  return manifest.replace(IMAGE_URL, (_, base, path) => `${base}${path}?v=${imageVersion(readAsset(path))}`);
}

/** Every `assets/…png` URL of the manifest, with the version it carries (or null). */
export function imageUrls(manifest) {
  return [...manifest.matchAll(IMAGE_URL)].map((m) => ({ path: m[2], version: m[3] ? m[3].slice(3) : null }));
}

const here = dirname(fileURLToPath(import.meta.url));
export const MANIFEST_PATH = join(here, '..', 'manifest.xml');
export const ASSETS_DIR = join(here, '..', 'assets');

/** Stamps manifest.xml in place; returns how many URLs it holds. */
export function stampManifest() {
  const before = readFileSync(MANIFEST_PATH, 'utf8');
  const after = stampImageUrls(before, (path) => readFileSync(join(ASSETS_DIR, path)));
  if (after !== before) writeFileSync(MANIFEST_PATH, after);
  return imageUrls(after).length;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(`manifest.xml: ${stampManifest()} image URLs stamped`);
}
