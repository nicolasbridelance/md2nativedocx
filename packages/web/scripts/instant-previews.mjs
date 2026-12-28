// The instant preview (live-preview.mjs): the preview of each page's example, in each language, drawn at
// build time by the live preview's own code and the same pinned pandoc.wasm, so that a page shows the Word
// document its example becomes before the engine has been downloaded. Written as dist/instant/<page>.<lang>.html,
// fetched by the page only while its editor holds that example. Run by build.mjs once Pandoc is in dist/, in
// a Node process of its own because pandoc.wasm needs --experimental-wasm-exnref on Node 24.
// Usage: node --experimental-wasm-exnref scripts/instant-previews.mjs <dist>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startPandoc } from '../src/pandoc-wasm.mjs';
import { PANDOC_RELEASE } from '../src/pandoc-release.mjs';
import { createPreviewer } from '../src/preview-engine.mjs';
import { EXAMPLES } from '../src/examples.mjs';
import { INSTANT_OPTIONS, instantPreviewPath } from '../src/instant-preview.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const dist = process.argv[2];
if (!dist) throw new TypeError('usage: instant-previews.mjs <dist>');

const pandoc = await startPandoc(await WebAssembly.compile(readFileSync(join(dist, PANDOC_RELEASE.folder, 'pandoc.wasm'))));
const filter = (name) => readFileSync(here(`../../pandoc-filter/${name}.lua`), 'utf8');
const previewer = createPreviewer(pandoc, {
  calloutsFilter: filter('callouts'),
  crossrefsFilter: filter('crossrefs'),
  criticFilter: filter('criticmarkup'),
  citationsFilter: filter('citations'),
  equationsFilter: filter('equations'),
  pageBreaksFilter: filter('pagebreaks'),
});

mkdirSync(join(dist, 'instant'), { recursive: true });
let count = 0;
for (const [pageId, byLanguage] of Object.entries(EXAMPLES)) {
  for (const [lang, markdown] of Object.entries(byLanguage)) {
    // The document's language is the page's, the one most of its readers' browsers give
    // (instant-preview.mjs says why another is acceptable).
    const html = await previewer.whole(markdown, { ...INSTANT_OPTIONS, lang });
    if (!html.includes('class="md2n-section')) throw new Error(`instant preview of ${pageId} (${lang}): no section drawn`);
    writeFileSync(join(dist, instantPreviewPath(pageId, lang)), html);
    count += 1;
  }
}
console.log(`web: ${count} instant previews in dist/instant/`);
