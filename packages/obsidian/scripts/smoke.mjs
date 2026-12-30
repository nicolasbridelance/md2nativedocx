// Smoke test of the plugin's conversion path under Node, with the real pandoc.wasm and no Obsidian: the note of
// test/fixtures/vault goes through prepareNote() and the browser converter's engine, as the plugin's worker runs
// it, to a .docx, a .odt and a .pptx, and what Obsidian's syntax became is checked in each. The vault is read here with
// node:fs by a stand-in for the plugin's VaultAccess (which uses Obsidian's vault API, never fs).
// Needs packages/web/dist/pandoc/<version>/pandoc.wasm (npm run build:site -w packages/web) and Node 24+ with
// --experimental-wasm-exnref. Usage: node --experimental-wasm-exnref scripts/smoke.mjs [out.docx [out.odt [out.pptx]]]
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepareNote } from '../src/obsidian-markdown.mjs';
import { vaultRelativePath } from '../src/vault-path.mjs';
import { startPandoc } from '../../web/src/pandoc-wasm.mjs';
import { PANDOC_RELEASE } from '../../web/src/pandoc-release.mjs';
import { createConverter } from '../../web/src/engine.mjs';
import { openZip } from '../../web/src/zip.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const fail = (message) => {
  console.error(`obsidian smoke: FAIL ${message}`);
  process.exit(1);
};

const root = here('../test/fixtures/vault');
const all = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else all.push(relative(root, full).replace(/\\/g, '/'));
  }
};
walk(root);
const fileOf = (path) => {
  const name = path.replace(/^.*\//, '');
  const dot = name.lastIndexOf('.');
  return { path, basename: name.slice(0, dot), extension: name.slice(dot + 1).toLowerCase() };
};
/** As the plugin: relative to the note, then Obsidian-like resolution by name. */
const vault = {
  resolve(link, from) {
    const rel = vaultRelativePath(link, from);
    if (rel !== null && all.includes(rel)) return fileOf(rel);
    const byName = all.find((p) => p === link || p === `${link}.md` || p.endsWith(`/${link}`) || p.endsWith(`/${link}.md`));
    return byName ? fileOf(byName) : null;
  },
  readText: async (file) => readFileSync(join(root, file.path), 'utf8'),
  readBinary: async (file) => new Uint8Array(readFileSync(join(root, file.path))),
};

const wasm = here(`../../web/dist/${PANDOC_RELEASE.folder}/pandoc.wasm`);
if (!existsSync(wasm)) fail('no pandoc.wasm: run npm run build:site -w packages/web first');
const pandoc = await startPandoc(await WebAssembly.compile(readFileSync(wasm)));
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

const notePath = 'notes/Projet.md';
const prepared = await prepareNote(readFileSync(join(root, notePath), 'utf8'), notePath, vault);
for (const warning of prepared.warnings) console.log(`obsidian smoke: note warning: ${warning}`);
if (Object.keys(prepared.resources).length !== 1) fail(`expected 1 image, got ${Object.keys(prepared.resources).length}`);
const options = { mark: true, resources: prepared.resources, clipboardCopy: false, lang: 'fr-FR' };

const docx = await convert(prepared.markdown, { ...options, format: 'docx' });
for (const warning of docx.warnings) console.log(`obsidian smoke: docx warning: ${warning}`);
const { pkg } = await openZip(docx.document);
const xml = pkg.readText('word/document.xml');
const text = xml.replace(/<[^>]+>/g, '');
if (docx.diagrams !== 1 || /flowchart|```/.test(text)) fail('the Mermaid diagram was not drawn');
if (!pkg.names().some((n) => /^word\/media\/.+\.png$/.test(n))) fail('the embedded image is not in the .docx');
if (!/<w:highlight w:val="yellow"/.test(xml) || !text.includes('Point clé')) fail('==highlight== is not highlighted');
if (/\[\[|\]\]|%%|\^intro/.test(text)) fail('Obsidian syntax left in the text');
if (/Note privée|Brouillon/.test(text)) fail('a %% comment was exported');
if (!text.includes('plan annexe') || !text.includes('Annexe &gt; Détails')) fail('a wikilink was not written as its text');
if (!text.includes('Les détails, avec un lien vers Projet.') || text.includes('Pas inclus')) fail('the embedded section is wrong');
if (/TargetMode="External"/.test(pkg.readText('word/_rels/document.xml.rels'))) fail('external relationship');
console.log(`obsidian smoke: .docx ok (${docx.document.length} bytes)`);

const odt = await convert(prepared.markdown, { ...options, format: 'odt' });
for (const warning of odt.warnings) console.log(`obsidian smoke: odt warning: ${warning}`);
const odtZip = await openZip(odt.document);
const content = odtZip.pkg.readText('content.xml');
if (!odtZip.pkg.names().some((n) => /^Pictures\/.+\.png$/.test(n))) fail('the embedded image is not in the .odt');
if (!content.includes('Point clé') || /\[\[|%%/.test(content.replace(/<[^>]+>/g, ''))) fail('.odt text wrong');
console.log(`obsidian smoke: .odt ok (${odt.document.length} bytes)`);

const pptx = await convert(prepared.markdown, { ...options, format: 'pptx' });
for (const warning of pptx.warnings) console.log(`obsidian smoke: pptx warning: ${warning}`);
const { pkg: deck } = await openZip(pptx.document);
const slides = deck.names().filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).map((n) => deck.readText(n)).join('');
if (deck.names().filter((n) => n.startsWith('ppt/media/')).length !== 1) fail('the embedded image is not alone in the .pptx');
if (pptx.diagrams !== 1 || !slides.includes('<p:cxnSp>')) fail('the Mermaid diagram was not drawn on a slide');
if (!slides.includes('Point clé') || /\[\[|%%|Note privée/.test(slides.replace(/<[^>]+>/g, ''))) fail('.pptx text wrong');
console.log(`obsidian smoke: .pptx ok (${pptx.slides} slides, ${pptx.document.length} bytes)`);

if (process.argv[2]) writeFileSync(process.argv[2], docx.document);
if (process.argv[3]) writeFileSync(process.argv[3], odt.document);
if (process.argv[4]) writeFileSync(process.argv[4], pptx.document);
