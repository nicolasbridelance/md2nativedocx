#!/usr/bin/env node
/**
 * Bundles `pdf-engine/engine.mjs` into `dist/pdf-engine.mjs`, the only built file of this package. The core stays
 * an import: it is a dependency of the package. The license notices of the npm code inside go next to it.
 */

import { build } from 'esbuild';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { npmPackagesInBundle, renderNotices } from '../../../scripts/third-party-licenses.mjs';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const packages = join(packageRoot, '..');
const outDir = join(packageRoot, 'dist');
const outfile = join(outDir, 'pdf-engine.mjs');

for (const built of [join(packages, 'core', 'dist', 'index.js'), join(packages, 'clipboard', 'dist', 'index.js'), join(packages, 'pptx', 'dist', 'export-pptx.js')]) {
  if (!existsSync(built)) {
    console.error(`missing ${built} — run \`npm run build\` at the repo root first.`);
    process.exit(1);
  }
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
const { metafile } = await build({
  entryPoints: [join(packageRoot, 'pdf-engine', 'engine.mjs')],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
  external: ['@md2nativedocx/core'],
  loader: { '.css': 'text' },
  metafile: true,
  legalComments: 'none',
});
writeFileSync(
  join(outDir, 'THIRD_PARTY_NOTICES.txt'),
  renderNotices("Third-party code inside pdf-engine.mjs. This project's own code is CC0 1.0.", npmPackagesInBundle(metafile, process.cwd())),
);

// Self-check: a broken bundle fails here, not at someone's first PDF.
const { createPreviewer, previewCss } = await import(pathToFileURL(outfile).href);
if (typeof createPreviewer !== 'function' || !previewCss.includes('@media print')) throw new Error('PDF engine bundle self-check failed');
