#!/usr/bin/env node
/**
 * The core bridge and the core in one file. The filter starts the bridge once per diagram, and Node then loads the
 * core's two hundred modules each time: 0.7 to 1.5 s on Windows, against 0.2 s for one file.
 *
 * `prepack` writes it to `dist/`, `postpack` removes it (`--clean`): it exists in the published package only, where
 * `md2nativedocx.lua` prefers it to `bin/`. In this repository the filter keeps running the sources, so a change to
 * the core is never hidden by an older bundle. scripts/test-roundtrip.mjs makes its own copy for each run.
 */
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(packageRoot, '..', '..');
const outDir = join(packageRoot, 'dist');

/**
 * Needs the built core (`npm run build`).
 * @param {string} outfile
 * @returns {Promise<import('esbuild').Metafile>} its paths are relative to the repository
 */
export async function bundleBridge(outfile) {
  const { build } = await import('esbuild');
  const { metafile } = await build({
    entryPoints: [join(packageRoot, 'bin', 'md2nativedocx-core.mjs')],
    outfile, absWorkingDir: repoRoot, metafile: true, bundle: true, platform: 'node', format: 'esm', target: 'node18', logLevel: 'error',
  });
  return metafile;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  rmSync(outDir, { recursive: true, force: true });
  if (!process.argv.includes('--clean')) {
    if (!existsSync(join(repoRoot, 'packages', 'core', 'dist', 'index.js'))) {
      console.error('missing packages/core/dist: run `npm run build` at the repository root first.');
      process.exit(1);
    }
    const { npmPackagesInBundle, renderNotices } = await import('../../../scripts/third-party-licenses.mjs');
    const metafile = await bundleBridge(join(outDir, 'md2nativedocx-core.mjs'));
    writeFileSync(
      join(outDir, 'THIRD_PARTY_NOTICES.txt'),
      renderNotices("Third-party code inside md2nativedocx-core.mjs. This project's own code is CC0 1.0.", npmPackagesInBundle(metafile, repoRoot)),
    );
  }
}
