/**
 * The Pandoc release the browser converter serves: the official `pandoc.wasm` from Pandoc's own release
 * assets (GPL-2.0-or-later), pinned by SHA-256. `scripts/fetch-pandoc.mjs` downloads and checks it at
 * build time; the page checks the hash again before running it. To move to a new Pandoc release, change
 * all the values together, move the old ones to {@link EARLIER_RELEASES} when a published Obsidian plugin
 * still asks for them, and run the smoke test (`npm run smoke -w packages/web`).
 */
export const PANDOC_RELEASE = {
  version: '3.15',
  /** The folder of the site it is served from: one per version, so that a new release never replaces it. */
  folder: 'pandoc/3.15',
  /** The release asset that holds `pandoc.wasm`, `COPYING.md` and `COPYRIGHT`. */
  assetUrl: 'https://github.com/jgm/pandoc/releases/download/3.15/pandoc-3.15-wasm.zip',
  assetSha256: '0a8b2878dd7eb446387f52fc3b2fc5a51c2ce507c745a49900e597c13958b27c',
  wasmSha256: '9b21b471b5d6b6e8f9bc874f306218c6716a517a75b8945c34b1e8cf221d9ec6',
  /** Uncompressed size: the page shows download progress against it. */
  wasmBytes: 64267606,
  /** Pandoc's source for this release, served next to the binary (GPL-2.0 section 3). */
  sourceUrl: 'https://github.com/jgm/pandoc/archive/refs/tags/3.15.tar.gz',
};

/**
 * Releases the site no longer runs but still serves: an Obsidian plugin downloads the exact engine whose
 * SHA-256 it was built with, so taking one away breaks every new install of that plugin version. 3.14 is at
 * the address the plugins up to 0.1.4 ask for, which had no version in its path.
 */
export const EARLIER_RELEASES = [
  {
    version: '3.14',
    folder: 'pandoc',
    assetUrl: 'https://github.com/jgm/pandoc/releases/download/3.14/pandoc-3.14-wasm.zip',
    assetSha256: '84e1023db1892cfdeb9ee518b8d95e6f6c667bbde7c99f24ec889a2099367ee5',
    wasmSha256: 'ecd6fe2ec6a0f6a7ed6240f4df1d8aa4c6b42872cba0bf8d8b0c02f121dcd9ec',
    wasmBytes: 62515002,
    sourceUrl: 'https://github.com/jgm/pandoc/archive/refs/tags/3.14.tar.gz',
  },
];
