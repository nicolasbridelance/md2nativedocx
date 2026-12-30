/**
 * A self-contained copy of the CLI, for places with no npm around them: the `.vsix` (dist/vendor/,
 * packages/vscode-extension/scripts/bundle-cli.mjs) and the plugin for AI agents (scripts/build-plugin.mjs).
 *
 * Two esbuild bundles, matching the two Node entry points the pipeline spawns as subprocesses (CLI -> pandoc
 * -> Lua filter -> core bridge): bundling cannot reach across those boundaries. The layout is the one the
 * unmodified path resolution of packages/cli and packages/pandoc-filter expects:
 *
 *   bin/md2nativedocx.mjs        the CLI; finds ../assets/ and ../package.json (`--version`)
 *   pandoc-filter/*.lua          the filters; the CLI asks Node for `@md2nativedocx/pandoc-filter/…`, which the
 *                                bundle answers with this folder (no `node_modules`: installers and git skip it)
 *   pandoc-filter/bin/           the core bridge, where md2nativedocx.lua looks for it
 *   assets/, package.json
 *
 * Text files are written with LF, so that the same sources give the same bytes on every system.
 */
import { build } from 'esbuild';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { npmPackagesInBundle, renderNotices } from './third-party-licenses.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const cliDir = join(repoRoot, 'packages', 'cli');
const filterDir = join(repoRoot, 'packages', 'pandoc-filter');

const copyText = (from, to) => writeFileSync(to, readFileSync(from, 'utf8').replace(/\r\n/g, '\n'));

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
const banner = {
  js: [
    "import { createRequire as __md2nativedocxCreateRequire } from 'node:module';",
    'const require = __md2nativedocxCreateRequire(import.meta.url);',
    "const __md2nativedocxResolve = (specifier) => new URL(specifier.replace('@md2nativedocx/', '../'), import.meta.url).href;",
  ].join('\n'),
};

/**
 * Writes the copy under `outDir`, replacing what is there, and the notices of the third-party code in it under
 * `licensesDir`; then converts a diagram with it, so that a broken bundle fails here and not where it is installed.
 * Needs the built packages (`npm run build`) and Pandoc.
 * @param {{ outDir: string, licensesDir: string }} options
 */
export async function vendorCli({ outDir, licensesDir }) {
  for (const built of [join(repoRoot, 'packages', 'core', 'dist', 'index.js'), join(cliDir, 'dist', 'pdf-engine.mjs')]) {
    if (!existsSync(built)) throw new Error(`missing ${built}: run \`npm run build\` at the repository root first`);
  }
  rmSync(outDir, { recursive: true, force: true });
  const cliOut = join(outDir, 'bin', 'md2nativedocx.mjs');
  const filterOut = join(outDir, 'pandoc-filter');
  // Relative to the repository, whoever calls: esbuild writes these paths in comments.
  const common = { absWorkingDir: repoRoot, metafile: true, bundle: true, platform: 'node', format: 'esm', target: 'node18' };
  const bundles = [
    await build({ ...common, entryPoints: [join(cliDir, 'bin', 'md2nativedocx.mjs')], outfile: cliOut, banner, define: { 'import.meta.resolve': '__md2nativedocxResolve' } }),
    await build({ ...common, entryPoints: [join(filterDir, 'bin', 'md2nativedocx-core.mjs')], outfile: join(filterOut, 'bin', 'md2nativedocx-core.mjs') }),
  ];

  // The CLI's own name and version (not those of what carries it), for `--version`.
  const { name, version } = JSON.parse(readFileSync(join(cliDir, 'package.json'), 'utf8'));
  writeFileSync(join(outDir, 'package.json'), `${JSON.stringify({ name, version, private: true }, null, 2)}\n`);

  // md2nativedocx.lua loads the others from its own directory.
  for (const file of ['md2nativedocx.lua', 'callouts.lua', 'crossrefs.lua', 'criticmarkup.lua', 'citations.lua', 'equations.lua', 'codeblocks.lua', 'pagebreaks.lua', 'deck.lua', 'deck-media.lua']) copyText(join(filterDir, file), join(filterOut, file));
  mkdirSync(join(outDir, 'assets'), { recursive: true });
  for (const file of ['reference.docx', 'reference.odt', 'reference.pptx', 'md2nativedocx.opendocument']) copyFileSync(join(cliDir, 'assets', file), join(outDir, 'assets', file));

  // The notices of the npm packages esbuild put into the two bundles (MIT, ISC and BSD ask for them to travel
  // with every copy), read from the bundles themselves, so a new dependency cannot ship without one.
  const bundled = new Map();
  for (const { metafile } of bundles) for (const p of npmPackagesInBundle(metafile, repoRoot)) bundled.set(`${p.name}@${p.version}`, p);
  mkdirSync(licensesDir, { recursive: true });
  writeFileSync(
    join(licensesDir, 'vendor.txt'),
    renderNotices(
      "Third-party code inside the bundled CLI and diagram engine. This project's own code is CC0 1.0.",
      [...bundled.values()].sort((a, b) => a.name.localeCompare(b.name)),
    ).replace(/\r\n/g, '\n'),
  );
  // The PDF engine is itself a bundle (packages/cli/scripts/build-pdf-engine.mjs): it comes with its own notices.
  copyText(join(cliDir, 'dist', 'THIRD_PARTY_NOTICES.txt'), join(licensesDir, 'vendor-pdf-engine.txt'));

  smokeTest(cliOut);
  return { version };
}

/** `--help` alone does not exercise the Lua filter -> core bridge hop: convert a real diagram too. */
function smokeTest(cli) {
  execFileSync(process.execPath, [cli, '--help']);
  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-bundle-smoke-'));
  try {
    writeFileSync(join(dir, 'smoke.md'), 'Text, so that a deck goes through Pandoc too.\n\n```mermaid\nflowchart LR\n  A --> B\n```\n');
    for (const output of ['smoke.docx', 'smoke.odt', 'smoke.pptx']) {
      execFileSync(process.execPath, [cli, join(dir, 'smoke.md'), '-o', join(dir, output)], { stdio: 'pipe' });
      if (!existsSync(join(dir, output))) throw new Error(`the bundled CLI ran without error but wrote no ${output}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
