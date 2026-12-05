// Builds the Word add-in's pages into packages/word-addin/dist/, served under /word/ next to the browser
// converter's site (packages/web/dist/), whose worker, pandoc.wasm and reference.docx the pane uses.
// Needs packages/core built first, and packages/web built (npm run build:site -w packages/web) to run it.
import { copyFileSync, cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildInfoDefine } from '../../web/scripts/build-info-define.mjs';
import { build } from 'esbuild';
import { npmPackagesInBundle, renderNotices } from '../../../scripts/third-party-licenses.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const dist = here('../dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// define: the core's version and the commit, for the feedback report (packages/web/src/build-info.mjs).
const common = { bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true, sourcemap: true, legalComments: 'none', logLevel: 'warning', metafile: true, define: buildInfoDefine() };
const bundles = [
  await build({ ...common, entryPoints: [here('../src/pane.mjs')], outfile: `${dist}/pane.js` }),
  // The ADR 0008 spike harness (function commands and their pane), kept while the add-in is built.
  await build({ ...common, entryPoints: [here('../src/commands.js')], outfile: `${dist}/commands.js` }),
  await build({ ...common, entryPoints: [here('../src/taskpane.js')], outfile: `${dist}/taskpane.js` }),
  // The keyboard-shortcut spike (manifest-spike-shortcuts.xml).
  await build({ ...common, entryPoints: [here('../src/shortcuts.js')], outfile: `${dist}/shortcuts.js` }),
];
const bundled = new Map();
for (const { metafile } of bundles) for (const p of npmPackagesInBundle(metafile, process.cwd())) bundled.set(`${p.name}@${p.version}`, p);
writeFileSync(
  `${dist}/THIRD_PARTY_NOTICES.txt`,
  renderNotices("Third-party code inside the add-in's scripts. The add-in's own code is public domain (CC0 1.0).", [...bundled.values()].sort((a, b) => a.name.localeCompare(b.name))),
);

for (const file of ['pane.html', 'pane.css', 'functions.html', 'commands.html', 'taskpane.html', 'shortcuts.html', 'shortcuts.json']) copyFileSync(here(`../src/${file}`), `${dist}/${file}`);
cpSync(here('../assets'), `${dist}/assets`, { recursive: true });
console.log('word-addin: built dist/');
