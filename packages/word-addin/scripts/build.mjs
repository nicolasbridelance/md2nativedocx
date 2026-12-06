// Builds the Word add-in's pages into packages/word-addin/dist/, served under /word/ next to the browser
// converter's site (packages/web/dist/), whose worker, pandoc.wasm and reference.docx the pane uses.
// Needs packages/core built first, and packages/web built (npm run build:site -w packages/web) to run it.
// With --site (npm run build:site, what the Pages workflow runs): the published add-in, without the ADR 0008
// spike harness, and dist/manifest.xml pointing at SITE_URL, the manifest the store and an administrator
// install. Without it: the dev build, served by dev-server.mjs and sideloaded from manifest.xml (localhost).
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildInfoDefine } from '../../web/scripts/build-info-define.mjs';
import { build } from 'esbuild';
import { npmPackagesInBundle, renderNotices } from '../../../scripts/third-party-licenses.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const dist = here('../dist');
const site = process.argv.includes('--site');
/** Where the published add-in lives: under /word/ of the converter's site (UX_SPEC D8). */
const SITE_URL = 'https://md2nativedocx.com/word/';
const DEV_URL = 'https://localhost:3000/word/';

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// define: the core's version and the commit, for the feedback report (packages/web/src/build-info.mjs).
const common = { bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true, sourcemap: true, legalComments: 'none', logLevel: 'warning', metafile: true, define: buildInfoDefine() };
const bundles = [await build({ ...common, entryPoints: [here('../src/pane.mjs')], outfile: `${dist}/pane.js` })];
// The ADR 0008 spike harness (function commands and their pane), kept for development, never published.
const spikes = site ? [] : ['commands', 'taskpane'];
for (const name of spikes) bundles.push(await build({ ...common, entryPoints: [here(`../src/${name}.js`)], outfile: `${dist}/${name}.js` }));
const bundled = new Map();
for (const { metafile } of bundles) for (const p of npmPackagesInBundle(metafile, process.cwd())) bundled.set(`${p.name}@${p.version}`, p);
writeFileSync(
  `${dist}/THIRD_PARTY_NOTICES.txt`,
  renderNotices("Third-party code inside the add-in's scripts. The add-in's own code is public domain (CC0 1.0).", [...bundled.values()].sort((a, b) => a.name.localeCompare(b.name))),
);

for (const file of ['pane.html', 'pane.css', 'shortcuts.json', ...spikes.map((name) => `${name}.html`)]) copyFileSync(here(`../src/${file}`), `${dist}/${file}`);
cpSync(here('../assets'), `${dist}/assets`, { recursive: true });
if (site) {
  // The one manifest, with its URLs moved from the dev server to the site: nothing else differs.
  const manifest = readFileSync(here('../manifest.xml'), 'utf8');
  const published = manifest.replaceAll(DEV_URL, SITE_URL);
  if (published.includes('localhost')) throw new Error('word-addin: manifest.xml names localhost outside the /word/ URLs');
  writeFileSync(`${dist}/manifest.xml`, published);
}
console.log(`word-addin: built dist/${site ? ` for ${SITE_URL}` : ''}`);
