// Builds the static site into packages/web/dist/: its pages (one per entry of src/site-pages.mjs and
// language, from the src/index.html template; one per tool of src/tools.mjs, from src/tool.html; the
// text pages of src/text-pages.mjs: commitments, enterprise, privacy, terms, legal, support, from src/text-page.html), their
// bundles (page, worker, tool page), the project's reference.docx, reference.odt and .odt template, the
// link-preview image, the fonts and the tool pages' pictures, a sitemap, the IndexNow key file, the pinned Pandoc
// release (scripts/fetch-pandoc.mjs), and each page's example already drawn as the live preview shows it
// (scripts/instant-previews.mjs). Needs packages/core built first (npm run build -w packages/core), and Node 24.
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { buildInfoDefine } from './build-info-define.mjs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { fetchPandocReleases } from './fetch-pandoc.mjs';
import { npmPackagesInBundle, renderNotices } from '../../../scripts/third-party-licenses.mjs';
import { renderTextPage, renderPage, renderSitemap, renderToolPage } from './render-page.mjs';
import { LANGUAGES, PAGES } from '../src/site-pages.mjs';
import { TOOLS } from '../src/tools.mjs';
import { TEXT_PAGES } from '../src/text-pages.mjs';
import { PANDOC_RELEASE } from '../src/pandoc-release.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const dist = here('../dist');
/**
 * Where GitHub Pages serves the site (custom domain, set in the repository's Pages settings; the old
 * nicolasbridelance.github.io/md2nativedocx/ address redirects here). The pages' canonical and og:url
 * start with it; .github/workflows/pages.yml repeats it for IndexNow.
 */
const SITE_URL = 'https://md2nativedocx.com/';
/** IndexNow key; .github/workflows/pages.yml sends the same value. */
const INDEXNOW_KEY = 'e8b16ea04357be7051163c9957036b89'; // gitleaks:allow (public by design, served by the site)

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// legalComments 'none': the license notices of the bundled packages go, whole, into THIRD_PARTY_NOTICES.txt
// below rather than as scattered comments some packages carry and others do not.
// define: the core's version and the commit, for the feedback report (src/build-info.mjs).
const common = { bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true, sourcemap: true, legalComments: 'none', logLevel: 'warning', metafile: true, define: buildInfoDefine() };
const bundles = [
  await build({ ...common, entryPoints: [here('../src/main.mjs')], outfile: `${dist}/app.js` }),
  await build({ ...common, entryPoints: [here('../src/worker.mjs')], outfile: `${dist}/worker.js` }),
  // The script of the tool pages and the text pages: only the language menu.
  await build({ ...common, entryPoints: [here('../src/tool-page.mjs')], outfile: `${dist}/tool.js` }),
];
const bundled = new Map();
for (const { metafile } of bundles) for (const p of npmPackagesInBundle(metafile, process.cwd())) bundled.set(`${p.name}@${p.version}`, p);
writeFileSync(
  `${dist}/THIRD_PARTY_NOTICES.txt`,
  renderNotices(
    "Third-party code inside this site's scripts (app.js, worker.js, tool.js). The page's own code is public domain (CC0 1.0).\n"
      + `Pandoc, which this page runs, has its own license and source next to it: ${PANDOC_RELEASE.folder}/COPYING.md, ${PANDOC_RELEASE.folder}/COPYRIGHT.\n`
      + "md2nativedocx.opendocument is Pandoc's opendocument template with one added loop: Copyright (c) 2014-2023,\n"
      + `John MacFarlane, BSD-3-Clause (the license text, and the templates' dual license, are in ${PANDOC_RELEASE.folder}/COPYRIGHT).\n`
      + 'The fonts in fonts/ are cut from IBM Plex Sans, IBM Plex Sans Arabic and IBM Plex Mono, Copyright 2017 IBM Corp.,\n'
      + 'under the SIL Open Font License 1.1, whose text is in fonts/OFL.txt.',
    [...bundled.values()].sort((a, b) => a.name.localeCompare(b.name)),
  ),
);

const template = readFileSync(here('../src/index.html'), 'utf8');
for (const page of PAGES) {
  for (const lang of LANGUAGES) {
    const folder = `${dist}/${page.path[lang]}`;
    mkdirSync(folder, { recursive: true });
    writeFileSync(`${folder}index.html`, renderPage(template, page, lang, { siteUrl: SITE_URL, pandocVersion: PANDOC_RELEASE.version, pandocFolder: PANDOC_RELEASE.folder }));
  }
}
const toolTemplate = readFileSync(here('../src/tool.html'), 'utf8');
for (const tool of TOOLS) {
  for (const lang of LANGUAGES) {
    const folder = `${dist}/${tool.path[lang]}`;
    mkdirSync(folder, { recursive: true });
    writeFileSync(`${folder}index.html`, renderToolPage(toolTemplate, tool, lang, { siteUrl: SITE_URL }));
  }
}
const textTemplate = readFileSync(here('../src/text-page.html'), 'utf8');
for (const page of TEXT_PAGES) {
  for (const lang of LANGUAGES) {
    const folder = `${dist}/${page.path[lang]}`;
    mkdirSync(folder, { recursive: true });
    writeFileSync(`${folder}index.html`, renderTextPage(textTemplate, page, lang, { siteUrl: SITE_URL }));
  }
}
// The tool pages' pictures (tools.mjs), from where they are made.
mkdirSync(`${dist}/tools`, { recursive: true });
copyFileSync(here('../../vscode-extension/docs/demo-vscode.gif'), `${dist}/tools/vscode-export.gif`);
copyFileSync(here('../src/styles.css'), `${dist}/styles.css`);
// The fonts styles.css names, with their license (made by scripts/build-fonts.py, committed).
cpSync(here('../assets/fonts'), `${dist}/fonts`, { recursive: true });
// The home page's captures of the real Word, PowerPoint and LibreOffice (home-showcase.mjs, docs/showcase/site/).
cpSync(here('../assets/showcase'), `${dist}/showcase`, { recursive: true });
// The video of a diagram edited in Word and its still image (docs/showcase/edit-src/, page-parts.mjs).
mkdirSync(`${dist}/video`, { recursive: true });
for (const lang of ['en', 'fr']) for (const ext of ['mp4', 'jpg']) copyFileSync(here(`../../../docs/showcase/edit-in-word-${lang}.${ext}`), `${dist}/video/edit-in-word-${lang}.${ext}`);
// The live preview's frame and its page style (live-preview.mjs).
copyFileSync(here('../src/preview.html'), `${dist}/preview.html`);
copyFileSync(here('../src/preview.css'), `${dist}/preview.css`);
copyFileSync(here('../../vscode-extension/icon.svg'), `${dist}/icon.svg`);
copyFileSync(here('../../cli/assets/reference.docx'), `${dist}/reference.docx`);
// The slides' (ADR 0019).
copyFileSync(here('../../cli/assets/reference.pptx'), `${dist}/reference.pptx`);
// The .odt pair, as the CLI hands it to Pandoc (ADR 0013).
copyFileSync(here('../../cli/assets/reference.odt'), `${dist}/reference.odt`);
copyFileSync(here('../../cli/assets/md2nativedocx.opendocument'), `${dist}/md2nativedocx.opendocument`);
// The callout and cross-reference filters the CLI runs, run as is by pandoc.wasm (engine.mjs).
for (const name of ['callouts.lua', 'crossrefs.lua', 'criticmarkup.lua', 'citations.lua', 'equations.lua', 'codeblocks.lua', 'pagebreaks.lua', 'deck.lua', 'deck-media.lua']) copyFileSync(here(`../../pandoc-filter/${name}`), `${dist}/${name}`);
// The link-preview image named by the page's og:image (assets/README.md says how it is made).
copyFileSync(here('../assets/og-image.png'), `${dist}/og-image.png`);
// Submitted to Google Search Console and Bing Webmaster Tools.
writeFileSync(`${dist}/sitemap.xml`, renderSitemap(SITE_URL));
// The site owns the root of its host, so its robots.txt counts: everything may be crawled, here is the map.
writeFileSync(`${dist}/robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}sitemap.xml\n`);
// Where to report a vulnerability (RFC 9116). It must carry an expiry date: a year from this build.
mkdirSync(`${dist}/.well-known`, { recursive: true });
writeFileSync(`${dist}/.well-known/security.txt`, [
  'Contact: https://github.com/nicolasbridelance/md2nativedocx/security/advisories/new',
  `Expires: ${new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString()}`,
  'Preferred-Languages: en, fr',
  `Canonical: ${SITE_URL}.well-known/security.txt`,
  'Policy: https://github.com/nicolasbridelance/md2nativedocx/blob/main/SECURITY.md',
  '',
].join('\n'));
// What the site is and where to go, in plain Markdown for AI assistants (llmstxt.org).
copyFileSync(here('../src/llms.txt'), `${dist}/llms.txt`);
// IndexNow (Bing, Yandex, Seznam, Naver…): the site proves it owns its URLs by serving this key, and the
// Pages workflow announces each deployment with it. Not a secret: anyone can read it from the site.
// Served under the site's path, so it only vouches for URLs below SITE_URL (keyLocation in pages.yml).
writeFileSync(`${dist}/${INDEXNOW_KEY}.txt`, INDEXNOW_KEY);
// GitHub Pages runs Jekyll on the site unless told not to; nothing here needs it.
writeFileSync(`${dist}/.nojekyll`, '');

await fetchPandocReleases(dist);
// Each page's example already drawn, shown while the engine downloads (src/instant-preview.mjs): drawn with
// that Pandoc, in a Node process given the WebAssembly flag pandoc.wasm needs.
execFileSync(process.execPath, ['--experimental-wasm-exnref', here('instant-previews.mjs'), dist], { stdio: 'inherit' });
console.log(`web: built dist/ with Pandoc ${PANDOC_RELEASE.version}`);
