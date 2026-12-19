#!/usr/bin/env node
/**
 * Vendors a self-contained copy of the CLI into dist/vendor/, for packaging
 * into the .vsix. Installed from the Marketplace, the extension lives in its
 * own isolated folder with no npm workspace around it, so `resolveCliBin()`
 * (src/exportService.ts) cannot rely on `require.resolve('@md2nativedocx/cli/...')`
 * the way it does in the monorepo dev setup.
 *
 * Two esbuild bundles, matching the two Node entry points the pipeline
 * actually spawns as subprocesses (extension -> CLI -> pandoc -> Lua filter
 * -> core bridge). Bundling can't reach across those subprocess boundaries,
 * so this vendors each entry's own require/import graph and reproduces the
 * relative layout the existing (unmodified) path-resolution code already
 * expects:
 *   - bin/md2nativedocx.mjs's FILTER_CANDIDATES looks for
 *     ../node_modules/@md2nativedocx/pandoc-filter/md2nativedocx.lua next to
 *     itself.
 *   - md2nativedocx.lua's own default looks for bin/md2nativedocx-core.mjs
 *     next to itself.
 * Reproducing those exact relative paths under dist/vendor/ means zero
 * changes to packages/cli or packages/pandoc-filter.
 */
import { build } from 'esbuild';
import { existsSync, mkdirSync, copyFileSync, readFileSync, rmSync, mkdtempSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { npmPackagesInBundle, renderNotices } from '../../../scripts/third-party-licenses.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const extensionRoot = dirname(here);
const repoRoot = join(extensionRoot, '..', '..');
const vendorDir = join(extensionRoot, 'dist', 'vendor');

const cliEntry = join(repoRoot, 'packages', 'cli', 'bin', 'md2nativedocx.mjs');
const coreBridgeEntry = join(repoRoot, 'packages', 'pandoc-filter', 'bin', 'md2nativedocx-core.mjs');
const luaFilter = join(repoRoot, 'packages', 'pandoc-filter', 'md2nativedocx.lua');
const referenceDoc = join(repoRoot, 'packages', 'cli', 'assets', 'reference.docx');
// The .odt pair (ADR 0013), found by convert.mjs at ../assets/ relative to the bundled CLI, like
// reference.docx. The derived template's BSD-3 notice is in this extension's THIRD_PARTY_NOTICES.md.
const odtAssets = ['reference.odt', 'md2nativedocx.opendocument'].map((name) => join(repoRoot, 'packages', 'cli', 'assets', name));
const coreDist = join(repoRoot, 'packages', 'core', 'dist', 'index.js');

if (!existsSync(coreDist)) {
  console.error(`packages/core is not built (missing ${coreDist}) — run \`npm run build\` at the repo root first.`);
  process.exit(1);
}

rmSync(vendorDir, { recursive: true, force: true });

const cliOut = join(vendorDir, 'bin', 'md2nativedocx.mjs');
const pandocFilterDir = join(vendorDir, 'node_modules', '@md2nativedocx', 'pandoc-filter');
const coreBridgeOut = join(pandocFilterDir, 'bin', 'md2nativedocx-core.mjs');
const luaOut = join(pandocFilterDir, 'md2nativedocx.lua');
// Mirrors bin/md2nativedocx.mjs's REFERENCE_DOC_PATH ('../assets/reference.docx' relative to
// itself), same reasoning as luaOut mirroring FILTER_CANDIDATES above.
const referenceDocOut = join(vendorDir, 'assets', 'reference.docx');

// `adm-zip` (added 2026-09-08 to replace the unzip/zip shell-outs, see
// zipUtils.mjs) is a CJS package. Bundling a CJS dependency tree into ESM
// output leaves its own internal `require("fs")`/`require("path")` calls in
// the bundle rather than resolving them at bundle time; the target `.mjs`
// module has no ambient `require`, so those crashed at runtime with
// "Dynamic require of ... is not supported" (esbuild's own shim's error for
// a `require()` call it couldn't satisfy) — caught by this script's own
// end-to-end smoke test below, not by any unit test. Standard esbuild fix
// for this exact CJS-into-ESM scenario: inject a real `require` in scope via
// `createRequire`, so those leftover calls resolve normally.
const requireShimBanner = {
  js: "import { createRequire as __md2nativedocxCreateRequire } from 'node:module';\nconst require = __md2nativedocxCreateRequire(import.meta.url);",
};

const cliBundle = await build({
  entryPoints: [cliEntry],
  outfile: cliOut,
  metafile: true,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
  banner: requireShimBanner,
});

const coreBridgeBundle = await build({
  entryPoints: [coreBridgeEntry],
  outfile: coreBridgeOut,
  metafile: true,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
});

// `md2nativedocx --version` reads `../package.json` relative to the bundled bin: give it the CLI's own
// name and version (not the extension's), nothing else.
{
  const cliPkg = JSON.parse(readFileSync(join(repoRoot, 'packages', 'cli', 'package.json'), 'utf8'));
  writeFileSync(join(vendorDir, 'package.json'), `${JSON.stringify({ name: cliPkg.name, version: cliPkg.version, private: true }, null, 2)}
`);
}

// The license notices of the npm packages esbuild put into the two bundles (MIT, ISC and BSD ask for them to
// travel with every copy). Read from the bundles themselves, so a new dependency cannot ship without one.
{
  const bundled = new Map();
  for (const { metafile } of [cliBundle, coreBridgeBundle]) {
    for (const p of npmPackagesInBundle(metafile, process.cwd())) bundled.set(`${p.name}@${p.version}`, p);
  }
  const licensesDir = join(extensionRoot, 'dist', 'licenses');
  mkdirSync(licensesDir, { recursive: true });
  writeFileSync(
    join(licensesDir, 'vendor.txt'),
    renderNotices(
      "Third-party code inside dist/vendor/ (the bundled CLI and diagram engine). This project's own code is CC0 1.0.",
      [...bundled.values()].sort((a, b) => a.name.localeCompare(b.name)),
    ),
  );
}

// The PDF engine is itself a bundle (packages/cli/scripts/build-pdf-engine.mjs): it comes with its own notices.
copyFileSync(join(repoRoot, 'packages', 'cli', 'dist', 'THIRD_PARTY_NOTICES.txt'), join(extensionRoot, 'dist', 'licenses', 'vendor-pdf-engine.txt'));

mkdirSync(pandocFilterDir, { recursive: true });
copyFileSync(luaFilter, luaOut);
// md2nativedocx.lua loads callouts.lua, crossrefs.lua, criticmarkup.lua and citations.lua from its own directory.
for (const name of ['callouts.lua', 'crossrefs.lua', 'criticmarkup.lua', 'citations.lua']) copyFileSync(join(dirname(luaFilter), name), join(dirname(luaOut), name));

mkdirSync(dirname(referenceDocOut), { recursive: true });
copyFileSync(referenceDoc, referenceDocOut);
for (const asset of odtAssets) copyFileSync(asset, join(dirname(referenceDocOut), asset.split(/[\\/]/).pop()));

// Self-check: a broken bundle (a missed import, a wrong relative path) must
// fail this script, not surface later as a silent MODULE_NOT_FOUND inside a
// packaged extension nobody rebuilds. `--help` alone doesn't exercise the
// Lua filter -> core bridge hop, so also run one real diagram through it.
execFileSync('node', [cliOut, '--help'], { encoding: 'utf8' });

const smokeDir = mkdtempSync(join(tmpdir(), 'md2nativedocx-bundle-smoke-'));
try {
  const input = join(smokeDir, 'smoke.md');
  const output = join(smokeDir, 'smoke.docx');
  writeFileSync(input, '```mermaid\nflowchart LR\n  A --> B\n```\n');
  execFileSync('node', [cliOut, input, '-o', output], { encoding: 'utf8' });
  if (!existsSync(output)) {
    throw new Error('vendored CLI ran without error but produced no .docx');
  }
  const odt = join(smokeDir, 'smoke.odt');
  execFileSync('node', [cliOut, input, '-o', odt], { encoding: 'utf8' });
  if (!existsSync(odt)) {
    throw new Error('vendored CLI ran without error but produced no .odt');
  }
} finally {
  rmSync(smokeDir, { recursive: true, force: true });
}

console.log(`Vendored CLI bundle ready: ${vendorDir}`);
