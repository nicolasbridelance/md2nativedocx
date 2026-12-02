#!/usr/bin/env node
/**
 * Bundles `@md2nativedocx/clipboard` ("Copy for Word": a diagram as HTML with VML that Word pastes as
 * native shapes) into dist/clipboard.cjs, a CommonJS module the extension `require()`s on first use, like
 * dist/analysis.cjs (scripts/bundle-analysis.mjs). It carries the core's translators and fast-xml-parser.
 */

import { build } from 'esbuild';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { npmPackagesInBundle, renderNotices } from '../../../scripts/third-party-licenses.mjs';

const extensionRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const entry = join(extensionRoot, '..', 'clipboard', 'dist', 'index.js');
const outfile = join(extensionRoot, 'dist', 'clipboard.cjs');

if (!existsSync(entry)) {
  console.error(`packages/clipboard is not built (missing ${entry}) — run \`npm run build\` at the repo root first.`);
  process.exit(1);
}

const { metafile } = await build({ entryPoints: [entry], outfile, bundle: true, platform: 'node', format: 'cjs', target: 'node18', metafile: true, legalComments: 'none' });

const licensesDir = join(extensionRoot, 'dist', 'licenses');
mkdirSync(licensesDir, { recursive: true });
writeFileSync(
  join(licensesDir, 'clipboard.txt'),
  renderNotices("Third-party code inside dist/clipboard.cjs (Copy for Word). This project's own code is CC0 1.0.", npmPackagesInBundle(metafile, process.cwd())),
);

// Self-check: a broken bundle must fail here, not when someone first copies a diagram.
const { diagramToClipboard } = createRequire(import.meta.url)(outfile);
const copy = diagramToClipboard('flowchart LR\n  A --> B');
if (!/<v:group id="md2n" editas="canvas"/.test(copy.html) || !/<o:r /.test(copy.html)) throw new Error('clipboard bundle self-check failed');
