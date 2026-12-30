// Builds the Obsidian plugin into packages/obsidian/dist/: main.js, manifest.json, styles.css, the three files
// Obsidian installs. The worker (src/worker.mjs: the browser converter's engine, the core, the reference documents
// and the filters) is bundled first and goes into main.js as text, started from a Blob URL; pandoc.wasm is not in
// the plugin, it is downloaded once from the project's site (src/engine-loader.mjs).
//
// Obsidian installs nothing beside those three files, so the license notices of the bundled third-party code go at
// the top of main.js, read from what the build really included (scripts/third-party-licenses.mjs fails the build
// on a license outside its allowlist), with the notice of the .odt template derived from Pandoc's.
// Needs the workspaces built first (`npm run build` at the root): it bundles core, pptx and clipboard output.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { buildInfoDefine } from '../../web/scripts/build-info-define.mjs';
import { npmPackagesInBundle, renderNotices } from '../../../scripts/third-party-licenses.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const dist = here('../dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const common = { bundle: true, platform: 'browser', target: 'es2022', minify: true, legalComments: 'none', logLevel: 'warning', metafile: true };

const worker = await build({
  ...common,
  entryPoints: [here('../src/worker.mjs')],
  format: 'iife',
  write: false,
  define: buildInfoDefine(),
  loader: { '.docx': 'binary', '.odt': 'binary', '.pptx': 'binary', '.opendocument': 'text', '.lua': 'text' },
});
const workerSource = worker.outputFiles[0].text;

/** `md2nativedocx:worker-source`: the worker bundle as a string for main.js. */
const workerSourcePlugin = {
  name: 'worker-source',
  setup(b) {
    b.onResolve({ filter: /^md2nativedocx:worker-source$/ }, (args) => ({ path: args.path, namespace: 'worker-source' }));
    b.onLoad({ filter: /.*/, namespace: 'worker-source' }, () => ({ contents: `export const workerSource = ${JSON.stringify(workerSource)};`, loader: 'js' }));
  },
};

const notices = (packages) => {
  const pandocTemplate = readFileSync(here('../../cli/THIRD_PARTY_NOTICES.md'), 'utf8').replace(/^# .*\n+Everything in this package is CC0-1.0 except the file below.\n+/, '');
  const text = renderNotices(
    'md2nativedocx for Obsidian. The plugin\'s own code is public domain (CC0 1.0). It contains the third-party code\n'
      + 'below. Pandoc (GPL-2.0-or-later), which the plugin runs, is not in this file: it is downloaded from\n'
      + 'https://md2nativedocx.com/pandoc/, where its license and source are served next to it.\n\n'
      + pandocTemplate.trim(),
    packages,
  );
  return text
    .split('\n')
    .map((line) => `// ${line}`.trimEnd())
    .join('\n');
};

const main = await build({
  ...common,
  entryPoints: [here('../src/main.mjs')],
  format: 'cjs',
  outfile: `${dist}/main.js`,
  external: ['obsidian', 'electron'],
  plugins: [workerSourcePlugin],
  write: false,
});

const bundled = new Map();
for (const { metafile } of [worker, main]) for (const p of npmPackagesInBundle(metafile, process.cwd())) bundled.set(`${p.name}@${p.version}`, p);
const banner = notices([...bundled.values()].sort((a, b) => a.name.localeCompare(b.name)));
writeFileSync(`${dist}/main.js`, `${banner}\n${main.outputFiles[0].text}`);
copyFileSync(here('../../../manifest.json'), `${dist}/manifest.json`);
copyFileSync(here('../styles.css'), `${dist}/styles.css`);
console.log(`obsidian: dist/main.js ${Math.round((banner.length + main.outputFiles[0].contents.length) / 1024)} KB, ${bundled.size} third-party packages noticed`);
