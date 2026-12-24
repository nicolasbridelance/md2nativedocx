// Puts the pinned Pandoc release, and the earlier ones published plugins still download, each into its folder of
// dist/: pandoc.wasm, its license files, and the source of
// that release (served next to the binary, GPL-2.0 section 3). The release asset is checked against its
// SHA-256 before anything is extracted, and pandoc.wasm against its own. Downloads are kept in
// packages/web/.cache/ so a rebuild does not fetch them again.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EARLIER_RELEASES, PANDOC_RELEASE } from '../src/pandoc-release.mjs';
import { openZip } from '../src/zip.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

class FetchPandocError extends Error {}

/** `url`'s bytes, from the cache directory when already downloaded. */
async function cached(url, file) {
  const path = here(`../.cache/${file}`);
  if (existsSync(path)) return readFileSync(path);
  const response = await fetch(url);
  if (!response.ok) throw new FetchPandocError(`${url}: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  mkdirSync(here('../.cache'), { recursive: true });
  writeFileSync(path, bytes);
  return bytes;
}

/** Every release the site serves, checked and written under `dist`. */
export async function fetchPandocReleases(dist) {
  for (const release of [PANDOC_RELEASE, ...EARLIER_RELEASES]) await fetchRelease(release, `${dist}/${release.folder}`);
}

async function fetchRelease(release, outDir) {
  const { version } = release;
  const asset = await cached(release.assetUrl, `pandoc-${version}-wasm.zip`);
  if (sha256(asset) !== release.assetSha256) {
    throw new FetchPandocError(`pandoc-${version}-wasm.zip does not match its pinned SHA-256: delete packages/web/.cache and check the release`);
  }
  // The asset is a known archive (its hash is pinned above), not arbitrary input.
  const archive = await openZip(new Uint8Array(asset));
  const entry = (name) => {
    const found = archive.pkg.names().find((n) => n === `pandoc-${version}-wasm/${name}`);
    const bytes = found ? archive.bytes(found) : undefined;
    if (!bytes) throw new FetchPandocError(`${name} is missing from the Pandoc release asset`);
    return bytes;
  };
  const wasm = entry('pandoc.wasm');
  if (sha256(wasm) !== release.wasmSha256 || wasm.length !== release.wasmBytes) {
    throw new FetchPandocError('pandoc.wasm does not match its pinned SHA-256 and size');
  }
  mkdirSync(outDir, { recursive: true });
  writeFileSync(`${outDir}/pandoc.wasm`, wasm);
  writeFileSync(`${outDir}/COPYING.md`, entry('COPYING.md'));
  writeFileSync(`${outDir}/COPYRIGHT`, entry('COPYRIGHT'));
  const source = await cached(release.sourceUrl, `pandoc-${version}-source.tar.gz`);
  writeFileSync(`${outDir}/pandoc-${version}-source.tar.gz`, source);
  console.log(`pandoc ${version}: pandoc.wasm ${wasm.length} bytes, source ${source.length} bytes`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await fetchPandocReleases(here('../dist'));
}
