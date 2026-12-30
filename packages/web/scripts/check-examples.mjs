// Converts every page's example (src/site-pages.mjs, src/examples.mjs), every example of the home page's "Try it"
// buttons (src/home-showcase.mjs) in its format, and every sample document "Load an example" draws (src/samples.mjs)
// in .docx and .pptx,
// with the real pandoc.wasm, and fails unless each produces what the page announces: every diagram
// drawn, no warning, nothing left as code. Needs Node 24+ with --experimental-wasm-exnref, like smoke.mjs.
// Usage: node --experimental-wasm-exnref scripts/check-examples.mjs [output folder]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startPandoc } from '../src/pandoc-wasm.mjs';
import { PANDOC_RELEASE } from '../src/pandoc-release.mjs';
import { createConverter } from '../src/engine.mjs';
import { openZip } from '../src/zip.mjs';
import { EXAMPLES } from '../src/examples.mjs';
import { PAGES, LANGUAGES } from '../src/site-pages.mjs';
import { TRIES } from '../src/home-showcase.mjs';
import { SAMPLES, exampleMenu } from '../src/samples.mjs';
import { drawioExample } from '../src/drawio-example.mjs';
import { drawioExampleOf } from '../src/i18n.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const out = process.argv[2];
// MD2NATIVEDOCX_LANGS=fr,en checks only those languages, while one is being written.
const ONLY = process.env.MD2NATIVEDOCX_LANGS?.split(',');
if (out) mkdirSync(out, { recursive: true });

const pandoc = await startPandoc(await WebAssembly.compile(readFileSync(here(`../dist/${PANDOC_RELEASE.folder}/pandoc.wasm`))));
const convert = createConverter(pandoc, {
  referenceDocx: readFileSync(here('../../cli/assets/reference.docx')),
  referenceOdt: readFileSync(here('../../cli/assets/reference.odt')),
  odtTemplate: readFileSync(here('../../cli/assets/md2nativedocx.opendocument'), 'utf8'),
  calloutsFilter: readFileSync(here('../../pandoc-filter/callouts.lua'), 'utf8'),
  crossrefsFilter: readFileSync(here('../../pandoc-filter/crossrefs.lua'), 'utf8'),
  criticFilter: readFileSync(here('../../pandoc-filter/criticmarkup.lua'), 'utf8'),
  citationsFilter: readFileSync(here('../../pandoc-filter/citations.lua'), 'utf8'),
  equationsFilter: readFileSync(here('../../pandoc-filter/equations.lua'), 'utf8'),
  pageBreaksFilter: readFileSync(here('../../pandoc-filter/pagebreaks.lua'), 'utf8'),
  codeFilter: readFileSync(here('../../pandoc-filter/codeblocks.lua'), 'utf8'),
  referencePptx: readFileSync(here('../../cli/assets/reference.pptx')),
  deckFilter: readFileSync(here('../../pandoc-filter/deck.lua'), 'utf8'),
  deckMediaFilter: readFileSync(here('../../pandoc-filter/deck-media.lua'), 'utf8'),
});

/** The text a reader sees in each format's main XML parts, tags removed. */
async function visibleText(format, document) {
  const { pkg } = await openZip(document);
  const parts = { docx: ['word/document.xml'], odt: ['content.xml'], pptx: pkg.names().filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)) }[format];
  return parts.map((part) => pkg.readText(part).replace(/<[^>]+>/g, ' ')).join(' ');
}

// Each page's example (the PDF page's as the .docx whose preview the browser prints), then each example the home
// page's "Try it" buttons load (home-showcase.mjs), then each
// sample document, in both formats of the pages that draw them.
const cases = [
  ...PAGES.filter((page) => page.source !== 'drawio').map((page) => ({ id: page.id, format: page.format === 'pdf' ? 'docx' : page.format ?? 'docx', examples: EXAMPLES[page.id] })),
  ...Object.entries(TRIES).map(([id, t]) => ({ id: `try-${id}`, format: t.format ?? 'docx', examples: t.examples })),
  ...SAMPLES.en.flatMap((_, n) =>
    ['docx', 'pptx'].map((format) => ({ id: `sample-${n + 1}`, format, examples: Object.fromEntries(LANGUAGES.map((l) => [l, SAMPLES[l][n]])) })),
  ),
  // The short documents the same button offers by name.
  ...exampleMenu('en').entries.filter((e) => e.index === null).flatMap(({ id }) =>
    ['docx', 'pptx'].map((format) => ({ id: `job-${id}`, format, examples: Object.fromEntries(LANGUAGES.map((l) => [l, exampleMenu(l).entries.find((e) => e.id === id).text])) })),
  ),
];

let failures = 0;
for (const { id, format, examples } of cases) {
  for (const lang of ONLY ?? LANGUAGES) {
    const markdown = examples[lang];
    // A fence is ```mermaid, or ```{.mermaid #fig:… caption="…"} for a numbered figure.
    const expected = (markdown.match(/^```(?:(?:mermaid|plantuml)\s*|\{\.(?:mermaid|plantuml)\b.*\})$/gm) ?? []).length;
    const result = await convert(markdown, { format, title: id });
    const text = await visibleText(format, result.document);
    const problems = [];
    if (result.diagrams !== expected) problems.push(`${result.diagrams} of ${expected} diagrams drawn`);
    if (result.warnings.length) problems.push(`warnings: ${result.warnings.join(' | ')}`);
    if (/```|@startuml|flowchart (?:LR|TD)|sequenceDiagram/.test(text)) problems.push('a diagram was left as code');
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${id} (${lang}, .${format})${problems.length ? `: ${problems.join('; ')}` : ''}`);
    failures += problems.length ? 1 : 0;
    if (out) writeFileSync(`${out}/${id}.${lang}.${format}`, result.document);
  }
}
// The draw.io page's example, a file, in the two formats the page offers: its two pages drawn, each label there.
for (const lang of ONLY ?? LANGUAGES) {
  const { file, pages, ...labels } = drawioExampleOf(lang);
  for (const format of ['docx', 'odt']) {
    const result = await convert({ drawio: new TextEncoder().encode(drawioExample(lang).xml) }, { format });
    const text = await visibleText(format, result.document);
    const problems = [];
    if (result.diagrams !== pages.length) problems.push(`${result.diagrams} of ${pages.length} pages drawn`);
    if (result.warnings.length) problems.push(`warnings: ${result.warnings.join(' | ')}`);
    const missing = [...pages, ...Object.values(labels)].filter((label) => !text.includes(label));
    if (missing.length) problems.push(`missing: ${missing.join(', ')}`);
    console.log(`${problems.length ? 'FAIL' : 'ok  '} drawio-to-word (${lang}, .${format})${problems.length ? `: ${problems.join('; ')}` : ''}`);
    failures += problems.length ? 1 : 0;
    if (out) writeFileSync(`${out}/drawio-to-word.${lang}.${format}`, result.document);
  }
}
if (failures) process.exit(1);
