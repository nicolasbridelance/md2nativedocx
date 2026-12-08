// Converts every page's example (src/site-pages.mjs, src/examples.mjs) in the format that page offers,
// with the real pandoc.wasm, and fails unless each produces what the page announces: every diagram
// drawn, no warning, nothing left as code. Needs Node 24+ with --experimental-wasm-exnref, like smoke.mjs.
// Usage: node --experimental-wasm-exnref scripts/check-examples.mjs [output folder]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startPandoc } from '../src/pandoc-wasm.mjs';
import { createConverter } from '../src/engine.mjs';
import { openZip } from '../src/zip.mjs';
import { EXAMPLES } from '../src/examples.mjs';
import { PAGES, LANGUAGES } from '../src/site-pages.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const out = process.argv[2];
if (out) mkdirSync(out, { recursive: true });

const pandoc = await startPandoc(await WebAssembly.compile(readFileSync(here('../dist/pandoc/pandoc.wasm'))));
const convert = createConverter(pandoc, {
  referenceDocx: readFileSync(here('../../cli/assets/reference.docx')),
  referenceOdt: readFileSync(here('../../cli/assets/reference.odt')),
  odtTemplate: readFileSync(here('../../cli/assets/md2nativedocx.opendocument'), 'utf8'),
  calloutsFilter: readFileSync(here('../../pandoc-filter/callouts.lua'), 'utf8'),
  crossrefsFilter: readFileSync(here('../../pandoc-filter/crossrefs.lua'), 'utf8'),
  criticFilter: readFileSync(here('../../pandoc-filter/criticmarkup.lua'), 'utf8'),
  citationsFilter: readFileSync(here('../../pandoc-filter/citations.lua'), 'utf8'),
});

/** The text a reader sees in each format's main XML parts, tags removed. */
async function visibleText(format, document) {
  const { pkg } = await openZip(document);
  const parts = { docx: ['word/document.xml'], odt: ['content.xml'], pptx: pkg.names().filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)) }[format];
  return parts.map((part) => pkg.readText(part).replace(/<[^>]+>/g, ' ')).join(' ');
}

let failures = 0;
for (const page of PAGES) {
  const format = page.format ?? 'docx';
  for (const lang of LANGUAGES) {
    const markdown = EXAMPLES[page.id][lang];
    const expected = (markdown.match(/^```(?:mermaid|plantuml)\s*$/gm) ?? []).length;
    const result = await convert(markdown, { format, title: page.id });
    const text = await visibleText(format, result.document);
    const problems = [];
    if (result.diagrams !== expected) problems.push(`${result.diagrams} of ${expected} diagrams drawn`);
    if (result.warnings.length) problems.push(`warnings: ${result.warnings.join(' | ')}`);
    if (/```|@startuml|flowchart (?:LR|TD)|sequenceDiagram/.test(text)) problems.push('a diagram was left as code');
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${page.id} (${lang}, .${format})${problems.length ? `: ${problems.join('; ')}` : ''}`);
    failures += problems.length ? 1 : 0;
    if (out) writeFileSync(`${out}/${page.id}.${lang}.${format}`, result.document);
  }
}
if (failures) process.exit(1);
