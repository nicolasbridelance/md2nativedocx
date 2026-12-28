#!/usr/bin/env node
/**
 * Builds the live preview (previewPanel.ts) into dist/preview/, from the site's own engine and page
 * (packages/web/src: preview-engine.mjs, preview-page.mjs, preview.css):
 * - engine.cjs: the engine, CommonJS, which the extension `require()`s on first use (like dist/clipboard.cjs);
 * - webview.js: the webview's script (preview/webview.mjs with preview-page.mjs), for the browser;
 * - preview.css: the page's style, as on the site; bar.css: the bar above it (preview/bar.css);
 * - the Lua filters the engine runs (packages/pandoc-filter), read by the extension and handed to Pandoc.
 */

import { build } from 'esbuild';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { npmPackagesInBundle, renderNotices } from '../../../scripts/third-party-licenses.mjs';

const extensionRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const packages = join(extensionRoot, '..');
const outDir = join(extensionRoot, 'dist', 'preview');

for (const built of [join(packages, 'core', 'dist', 'index.js'), join(packages, 'clipboard', 'dist', 'index.js')]) {
  if (!existsSync(built)) {
    console.error(`missing ${built} — run \`npm run build\` at the repo root first.`);
    process.exit(1);
  }
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const engine = await build({
  entryPoints: [join(extensionRoot, 'preview', 'engine.mjs')],
  outfile: join(outDir, 'engine.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  metafile: true,
  legalComments: 'none',
});
const webview = await build({
  entryPoints: [join(extensionRoot, 'preview', 'webview.mjs')],
  outfile: join(outDir, 'webview.js'),
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: 'chrome114',
  metafile: true,
  legalComments: 'none',
});
copyFileSync(join(packages, 'web', 'src', 'preview.css'), join(outDir, 'preview.css'));
copyFileSync(join(extensionRoot, 'preview', 'bar.css'), join(outDir, 'bar.css'));
for (const name of ['callouts.lua', 'crossrefs.lua', 'criticmarkup.lua', 'citations.lua', 'equations.lua', 'pagebreaks.lua']) copyFileSync(join(packages, 'pandoc-filter', name), join(outDir, name));

const licensesDir = join(extensionRoot, 'dist', 'licenses');
mkdirSync(licensesDir, { recursive: true });
writeFileSync(
  join(licensesDir, 'preview.txt'),
  renderNotices(
    "Third-party code inside dist/preview/engine.cjs and dist/preview/webview.js (the live preview). This project's own code is CC0 1.0.",
    npmPackagesInBundle({ inputs: { ...engine.metafile.inputs, ...webview.metafile.inputs } }, process.cwd()),
  ),
);

// Self-check: a broken bundle must fail here, not when someone first opens the preview.
const { createPreviewer, needsWholeDocument } = createRequire(import.meta.url)(join(outDir, 'engine.cjs'));
if (typeof createPreviewer !== 'function' || needsWholeDocument('text[^1]') !== true) throw new Error('preview bundle self-check failed');
