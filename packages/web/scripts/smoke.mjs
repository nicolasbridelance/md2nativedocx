// Smoke test of the browser converter's engine under Node, with the real pandoc.wasm: converts
// test/fixtures/smoke.md and checks what Word needs (every diagram drawn, SmartArt and chart parts wired,
// the archive readable), then the same Markdown as a .odt and as a .pptx. Needs Node 24+ with --experimental-wasm-exnref (pandoc.wasm uses WebAssembly
// exception handling). Usage: node --experimental-wasm-exnref scripts/smoke.mjs [out.docx [out.odt [out.pptx [copy.html [out.drawio [whole.pptx]]]]]]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startPandoc } from '../src/pandoc-wasm.mjs';
import { PANDOC_RELEASE } from '../src/pandoc-release.mjs';
import { createConverter } from '../src/engine.mjs';
import { createPreviewer } from '../src/preview-engine.mjs';
import { checkWord } from '../src/word-check.mjs';
import { keptDrawer, readDiagram, rememberingDrawer } from '../src/word-diagram.mjs';
import { pictureAddresses } from '../src/pictures.mjs';
import { openZip } from '../src/zip.mjs';
import { markdownFromWord } from '../../cli/src/word/word-markdown.mjs';
import { flatOpcFromDocx, streamInflater } from '../../cli/src/word/docx-file.mjs';
import { namedPictures } from '../../cli/src/word/word-pictures.mjs';
import { readSourcePart } from '../../cli/src/word/diagram-source.mjs';
import { keptDiagramSources } from '../../cli/src/word/kept-diagrams.mjs';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const fail = (message) => {
  console.error(`smoke: FAIL ${message}`);
  process.exit(1);
};

const t0 = performance.now();
const module = await WebAssembly.compile(readFileSync(here(`../dist/${PANDOC_RELEASE.folder}/pandoc.wasm`)));
const pandoc = await startPandoc(module);
console.log(`smoke: pandoc.wasm ready in ${Math.round(performance.now() - t0)} ms`);

const filters = {
  calloutsFilter: readFileSync(here('../../pandoc-filter/callouts.lua'), 'utf8'),
  crossrefsFilter: readFileSync(here('../../pandoc-filter/crossrefs.lua'), 'utf8'),
  criticFilter: readFileSync(here('../../pandoc-filter/criticmarkup.lua'), 'utf8'),
  citationsFilter: readFileSync(here('../../pandoc-filter/citations.lua'), 'utf8'),
  equationsFilter: readFileSync(here('../../pandoc-filter/equations.lua'), 'utf8'),
  pageBreaksFilter: readFileSync(here('../../pandoc-filter/pagebreaks.lua'), 'utf8'),
  codeFilter: readFileSync(here('../../pandoc-filter/codeblocks.lua'), 'utf8'),
};
const convert = createConverter(pandoc, {
  referenceDocx: readFileSync(here('../../cli/assets/reference.docx')),
  referenceOdt: readFileSync(here('../../cli/assets/reference.odt')),
  odtTemplate: readFileSync(here('../../cli/assets/md2nativedocx.opendocument'), 'utf8'),
  ...filters,
  referencePptx: readFileSync(here('../../cli/assets/reference.pptx')),
  deckFilter: readFileSync(here('../../pandoc-filter/deck.lua'), 'utf8'),
  deckMediaFilter: readFileSync(here('../../pandoc-filter/deck-media.lua'), 'utf8'),
});
const markdown = readFileSync(here('../test/fixtures/smoke.md'), 'utf8');
const steps = [];
const t1 = performance.now();
const result = await convert(markdown, { toc: true }, (step) => steps.push(step));
console.log(`smoke: converted in ${Math.round(performance.now() - t1)} ms, ${result.diagrams} diagrams, ${result.document.length} bytes`);
for (const warning of result.warnings) console.log(`smoke: warning: ${warning}`);

if (result.diagrams !== 5) fail(`expected 5 diagram blocks, got ${result.diagrams}`);
for (const step of ['read', 'diagrams', 'write', 'finish']) if (!steps.includes(step)) fail(`no "${step}" progress step`);
const archive = await openZip(result.document);
const { pkg } = archive;
const names = pkg.names();
const documentXml = pkg.readText('word/document.xml');
if (/SMARTART_PLACEHOLDER|CHART_PLACEHOLDER/.test(documentXml)) fail('a placeholder was left in document.xml');
if (/```|mermaid/i.test(documentXml.replace(/<[^>]+>/g, ''))) fail('a diagram was left as code');
if (!names.some((n) => /^word\/diagrams\/data\d+\.xml$/.test(n))) fail('no SmartArt part');
if (!names.some((n) => /^word\/charts\/chart\d+\.xml$/.test(n))) fail('no chart part');
if (!names.some((n) => /^word\/embeddings\/.+\.xlsx$/.test(n))) fail('no embedded workbook');
if (!/<w:updateFields/.test(pkg.readText('word/settings.xml'))) fail('table of contents not wired');
if (/TargetMode="External"/.test(pkg.readText('word/_rels/document.xml.rels'))) fail('external relationship');
// CriticMarkup: Word revisions and a comment, the delimiters gone.
if (!/<w:ins [^>]*w:author=/.test(documentXml) || !/<w:del [^>]*w:author=/.test(documentXml)) fail('CriticMarkup: no Word revision');
if (!names.includes('word/comments.xml') || !pkg.readText('word/comments.xml').includes('À revoir.')) fail('CriticMarkup: no Word comment');
if (/\{\+\+|\{--|\{==|\{>>/.test(documentXml)) fail('CriticMarkup: a delimiter was left in the text');
// Equations written in a code block (equations.lua), LaTeX that is no formula left as code.
if ((documentXml.match(/<m:oMath>/g) ?? []).length !== 5 || !documentXml.includes('Kept as code')) fail('equations: the math block, the latex block, $…$, \\(…\\) and \\[…\\] are not five Word equations');
if (result.warnings.some((w) => w.includes('TeX math'))) fail('equations: a warning for LaTeX kept as code');
// Inline equations there and back: read in GitHub's form too, written `$…$` whatever this Pandoc's own form is.
const formulas = 'Costs $`F_{1}`$ over $n$ orders.\n\n| Size |\n|------|\n| $`|x|`$ |\n';
const formulasIn = async (/** @type {string} */ text) => {
  const { document } = await convert(text, { clipboardCopy: false });
  const equations = ((await openZip(document)).pkg.readText('word/document.xml').match(/<m:oMath>/g) ?? []).length;
  return { equations, markdown: markdownFromWord(pandoc.convert, await flatOpcFromDocx(document, { inflate: streamInflater })).markdown };
};
const once = await formulasIn(formulas);
const twice = await formulasIn(once.markdown);
if (once.equations !== 3 || twice.equations !== 3) fail(`inline equations: ${once.equations} then ${twice.equations}, not 3:\n${once.markdown}`);
if (once.markdown.includes('$`') || !once.markdown.includes('$n$')) fail(`inline equations not written between dollars:\n${once.markdown}`);
// Code blocks there and back: each with its language, two in a row still two (codeblocks.lua, word-code.mjs).
const codeBlocks = '```python\nx = 1\n```\n\n```c#\nvar a;\n```\n\n```\nplain\n```\n';
const codeBack = (await formulasIn(codeBlocks)).markdown;
if (codeBack !== codeBlocks) fail(`code blocks changed on the way back from Word:\n${codeBack}`);
// A list item keeps its table and its diagram, a quotation its list and the quotation inside it (codeblocks.lua, word-nesting.mjs).
const nested = '1.  One:\n\n    | A   | B   |\n    |-----|-----|\n    | 1   | 2   |\n\n    ```mermaid\n    flowchart LR\n      A --> B\n    ```\n\n2.  Two.\n\n> Said:\n>\n> - a\n> - b\n>\n> > Inside.\n';
const nestedBack = (await formulasIn(nested)).markdown;
// The diagram is read from its drawing here, with ids of its own: only its place counts.
const placeOnly = (/** @type {string} */ text) => text.replace(/(    ```mermaid\n)(?: {4}(?!```).*\n)+/, '$1');
if (placeOnly(nestedBack) !== placeOnly(nested)) fail(`blocks left their list item or quotation on the way back from Word:\n${nestedBack}`);
// A list's marker and its blank lines, the caption of a table without a number, a callout in its item (word-lists.mjs).
const lists = 'a.  One.\n\n    > [!NOTE]\n    > In the item.\n\nb.  Two.\n\nBetween.\n\n- Loose.\n\n- Still.\n\n| A   | B   |\n|-----|-----|\n| 1   | 2   |\n\n: The results.\n';
const listsBack = (await formulasIn(lists)).markdown;
if (listsBack !== lists) fail(`lists or a caption changed on the way back from Word:\n${listsBack}`);
const listsPackage = (await openZip((await convert(lists, { clipboardCopy: false })).document)).pkg.readText('word/document.xml');
if (!/<w:tblStyle w:val="CalloutNote"\s*\/>\s*<w:tblW w:type="pct" w:w="46\d\d"\s*\/>[\s\S]{0,60}<w:tblInd w:w="720"/.test(listsPackage)) fail('a callout in a list item does not follow its indent');
// Citations: citeproc from `references:`, the bibliography file the document names not read (with a warning).
if (!documentXml.includes('(Lamport 1986)') || !documentXml.includes('A Document Preparation System')) fail('citation not resolved');
if (!result.warnings.some((w) => w.includes('not-read.bib'))) fail('no warning for the bibliography file not read');
// Raw markup Word has no place for (pagebreaks.lua): said, a comment too, and nothing said of what is read.
const raw = (await convert('A <kbd>key</kbd>.<!-- private -->\n\n\\newpage\n', { clipboardCopy: false })).warnings;
if (raw.length !== 2 || !raw[0].endsWith(': <kbd>') || !raw[1].startsWith('1 HTML comment')) fail(`raw markup left out is not said: ${JSON.stringify(raw)}`);
const workbookBytes = archive.bytes(/** @type {string} */ (names.find((n) => n.endsWith('.xlsx'))));
if (!workbookBytes) fail('embedded workbook unreadable');
const workbook = await openZip(/** @type {Uint8Array} */ (workbookBytes));
if (!/<sheetData>.*<row r="2">/.test(workbook.pkg.readText('xl/worksheets/sheet1.xml'))) fail('embedded workbook has no data');

if (process.argv[2]) writeFileSync(process.argv[2], result.document);

// Copy for Word: every diagram as a VML canvas, nothing Word could fetch when it pastes.
const copy = result.copy;
if (!copy) fail('no clipboard form with the .docx');
const canvases = (copy.html.match(/<v:group id="md2n\d+" editas="canvas"/g) ?? []).length;
if (canvases !== 5) fail(`clipboard: expected 5 diagram canvases, got ${canvases}`);
if (!copy.html.includes('<!--StartFragment-->')) fail('clipboard: no fragment markers');
if (/<img|<script|<iframe|\ssrc=/i.test(copy.html)) fail('clipboard: an image, a script or a source URL in the HTML');
if (copy.text !== markdown) fail('clipboard: the plain text is not the Markdown');
if (!/border-left:3pt solid #1F5FAD;background:#DCE8F7/.test(copy.html) || copy.html.includes('[!NOTE]')) fail('clipboard: the callout is not a coloured table');
if (!/<w:tblStyle w:val="CalloutNote"\/>/.test(documentXml)) fail('callout: no callout table in the .docx');
if (!/<u>ajout<\/u>/.test(copy.html) || !/<del>retrait<\/del>|<s>retrait<\/s>/.test(copy.html)) fail('clipboard: CriticMarkup not shown as underline and strike-through');
if (process.argv[5]) writeFileSync(process.argv[5], copy.html);

// The Word add-in's call: no clipboard form, and the drawings within the text area of the page it pastes
// into, here a narrow one (300 pt) that every diagram of the fixture would overflow at the default size.
// SmartArt frames keep their 6 in whatever the area (TODO.md, Word add-in).
const narrow = { cx: 300 * 12700, cy: 600 * 12700 };
const pasted = await convert(markdown, { clipboardCopy: false, drawingExtent: narrow });
if (pasted.copy) fail('add-in: a clipboard form was written with clipboardCopy: false');
const pastedXml = (await openZip(pasted.document)).pkg.readText('word/document.xml');
const inlines = [...pastedXml.matchAll(/<wp:inline\b[\s\S]*?<\/wp:inline>/g)].map((m) => m[0]);
const extents = inlines
  .filter((xml) => !xml.includes('dgm:relIds'))
  .map((xml) => /<wp:extent cx="(\d+)" cy="(\d+)"/.exec(xml))
  .map((m) => ({ cx: Number(m?.[1]), cy: Number(m?.[2]) }));
if (extents.length < 3) fail(`add-in: expected at least 3 drawings other than SmartArt, got ${extents.length}`);
const tooWide = extents.filter((e) => !(e.cx <= narrow.cx && e.cy <= narrow.cy));
if (tooWide.length > 0) fail(`add-in: drawings larger than the area given: ${JSON.stringify(tooWide)}`);

// .odt: the flowchart drawn as ODF shapes with its styles in content.xml, the other types left as a note.
const t2 = performance.now();
const odt = await convert(markdown, { format: 'odt' });
console.log(`smoke: .odt in ${Math.round(performance.now() - t2)} ms, ${odt.document.length} bytes`);
const odtArchive = await openZip(odt.document);
const content = odtArchive.pkg.readText('content.xml');
if (odtArchive.pkg.readText('mimetype') !== 'application/vnd.oasis.opendocument.text') fail('.odt: wrong mimetype');
if (!/<draw:custom-shape[^>]*draw:id="md2n1-/.test(content)) fail('.odt: the flowchart was not drawn as shapes');
if (!/<draw:connector/.test(content)) fail('.odt: no connector');
if (!/<style:style style:name="md2n1/.test(content)) fail('.odt: diagram styles missing from office:automatic-styles');
if (/```|flowchart LR/.test(content.replace(/<[^>]+>/g, ''))) fail('.odt: a diagram was left as code');
if (/xlink:href="(?:https?|file):|office:scripts|script:event-listener/.test(content)) fail('.odt: link or script in content.xml');
if (!/<office:annotation office:name="md2n-comment-1">[\s\S]*À revoir\.[\s\S]*<office:annotation-end office:name="md2n-comment-1"\/>/.test(content)) fail('.odt: CriticMarkup comment not an annotation');
if (process.argv[3]) writeFileSync(process.argv[3], odt.document);

// A Chinese browser's language: no warning of Pandoc's about its own words, the abstract titled, Word's tag kept.
const chinese = await convert('---\ntitle: T\nabstract: AAA\n---\n\nText.\n', { lang: 'zh-CN', clipboardCopy: false });
if (chinese.warnings.length > 0) fail(`zh-CN: unexpected warnings: ${chinese.warnings.join(' | ')}`);
const chinesePkg = (await openZip(chinese.document)).pkg;
if (!chinesePkg.readText('word/document.xml').includes('>摘要<')) fail('zh-CN: the abstract has no title');
if (!chinesePkg.readText('word/styles.xml').includes('w:eastAsia="zh-CN"')) fail('zh-CN: the document language is not zh-CN');

// Header, footer and title page from the front matter (ADR 0021), as in the CLI: the bundled reference document
// patched (parts, relationships, `w:sectPr` pinned to A4, whose text width then bounds the diagrams), the body opened
// on page 2, the keys out of the custom document properties; in a .odt and in the add-in's paste, a warning.
const withHeader = `---\ntitle: Rapport\nlang: fr-FR\nheadertext: [ "Rapport & co", "Confidentiel" ]\npage-numbering: "1 / 1"\ntitlepage: true\n---\n\n${markdown.replace(/^---\n[\s\S]*?\n---\n/, '')}`;
const headed = await convert(withHeader, { clipboardCopy: false });
const headedPkg = (await openZip(headed.document)).pkg;
const headedNames = headedPkg.names();
for (const part of ['word/header1.xml', 'word/footer1.xml', 'word/header2.xml', 'word/footer2.xml']) if (!headedNames.includes(part)) fail(`header: missing ${part}`);
if (!headedPkg.readText('word/header1.xml').includes('Rapport &amp; co')) fail('header: text not escaped or missing');
if (!/ NUMPAGES /.test(headedPkg.readText('word/footer1.xml')) || !headedPkg.readText('word/footer1.xml').includes(' sur ')) fail('header: "Page X sur Y" footer missing');
const headedXml = headedPkg.readText('word/document.xml');
if (!/<w:titlePg\s*\/>/.test(headedXml) || !/<w:pgSz w:w="11906"/.test(headedXml)) fail('header: sectPr not pinned to A4 with a title page');
if (!/<w:pageBreakBefore\s*\/>/.test(headedXml)) fail('header: title page break missing');
const custom = headedNames.includes('docProps/custom.xml') ? headedPkg.readText('docProps/custom.xml') : '';
if (/headertext|page-numbering|titlepage/.test(custom)) fail('header: a key was kept as a document property');
const a4Width = 9026 * 635;
const headedTooWide = [...headedXml.matchAll(/<wp:inline\b[\s\S]*?<\/wp:inline>/g)]
  .filter((m) => !m[0].includes('dgm:relIds'))
  .map((m) => Number(/<wp:extent cx="(\d+)"/.exec(m[0])?.[1]))
  .filter((cx) => !(cx <= a4Width));
if (headedTooWide.length > 0) fail(`header: drawings wider than the A4 text area: ${headedTooWide.join(', ')}`);
const headedOdt = await convert(withHeader, { format: 'odt' });
if (!headedOdt.warnings.some((w) => w.startsWith('headertext, footertext, page-numbering and titlepage are not written in a .odt'))) fail('header: no warning in a .odt');
if (/headertext|titlepage/.test((await openZip(headedOdt.document)).pkg.readText('meta.xml'))) fail('header: a key was kept in the .odt metadata');
const headedPaste = await convert(withHeader, { clipboardCopy: false, markSources: true });
if (!headedPaste.warnings.some((w) => w.includes('keeps its own header and footer'))) fail('header: no warning on a paste into a document');
console.log('smoke: header, footer and title page ok');

// .pptx (ADR 0019): the whole document as slides, its diagrams as shapes, no placeholder left, a picture given kept.
const slidesOf = async (/** @type {Uint8Array} */ bytes) => {
  const { pkg: deckPkg } = await openZip(bytes);
  const slides = deckPkg.names().filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).map((n) => deckPkg.readText(n)).join('');
  return { names: deckPkg.names(), slides, text: slides.replace(/<[^>]+>/g, ' '), rels: deckPkg.names().filter((n) => n.endsWith('.rels')).map((n) => deckPkg.readText(n)).join('') };
};
const dot = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
const t4 = performance.now();
const wholeDeck = await convert(`${markdown}\n![Un point](img/le%20point.png)\n\n![Absente](absente.png)\n\n![Du web](https://example.com/x.png)\n`, {
  format: 'pptx',
  lang: 'fr-FR',
  pictures: [{ path: 'le point.png', data: new Blob([dot], { type: 'image/png' }) }],
});
console.log(`smoke: .pptx of the whole document in ${Math.round(performance.now() - t4)} ms, ${wholeDeck.slides} slides, ${wholeDeck.document.length} bytes`);
for (const warning of wholeDeck.warnings) console.log(`smoke: warning: ${warning}`);
const onSlides = await slidesOf(wholeDeck.document);
if (wholeDeck.diagrams !== 5) fail(`.pptx: expected 5 diagrams, got ${wholeDeck.diagrams}`);
for (const text of ['Browser converter smoke test', 'Texte avec', 'deux', 'Une remarque.', 'Lamport 1986', 'Début', 'Alice', 'Racine', 'Animal', 'Absente', 'Du web']) if (!onSlides.text.includes(text)) fail(`.pptx: "${text}" is on no slide`);
if (!onSlides.slides.includes('<a:tbl>')) fail('.pptx: no table');
if (!onSlides.slides.includes('<p:cxnSp>')) fail('.pptx: no connector');
if (/md2n-[0-9a-f]{8}-/.test(onSlides.slides + onSlides.rels)) fail('.pptx: a placeholder was left');
if (onSlides.names.filter((n) => n.startsWith('ppt/media/')).length !== 1 || !onSlides.slides.includes('descr="le-point.png"')) fail(`.pptx: not one picture: ${onSlides.names.filter((n) => n.startsWith('ppt/media/')).join(', ')}`);
if (/TargetMode="External"/.test(onSlides.rels)) fail('.pptx: external relationship');
if (JSON.stringify(wholeDeck.missingPictures) !== '["absente.png"]') fail(`.pptx: missing pictures ${JSON.stringify(wholeDeck.missingPictures)}`);
if (!wholeDeck.warnings.some((w) => w.includes('https://example.com/x.png')) || !wholeDeck.warnings.some((w) => w.includes('not-read.bib'))) fail('.pptx: a web picture or a bibliography left out without a word');
if (process.argv[7]) writeFileSync(process.argv[7], wholeDeck.document);

// A Markdown of diagrams only (ADR 0010): one slide per diagram.
const diagramsOnly = [...markdown.matchAll(/^```(?:mermaid|plantuml)\r?\n[\s\S]*?^```(?=\r?$)/gm)].map(([block]) => block).join('\n\n');
const deck = await convert(diagramsOnly, { format: 'pptx', title: 'Smoke' });
console.log(`smoke: .pptx with ${deck.slides} slides, ${deck.document.length} bytes`);
for (const warning of deck.warnings) console.log(`smoke: warning: ${warning}`);
if (deck.diagrams !== 5 || deck.slides !== 5) fail(`.pptx: expected 5 slides, got ${deck.slides}`);
const deckArchive = await openZip(deck.document);
const deckNames = deckArchive.pkg.names();
for (const part of ['[Content_Types].xml', 'ppt/presentation.xml', 'ppt/slides/slide5.xml']) if (!deckNames.includes(part)) fail(`.pptx: missing ${part}`);
if (!/<p:sp>/.test(deckArchive.pkg.readText('ppt/slides/slide1.xml'))) fail('.pptx: no shape on the first slide');
if (process.argv[4]) writeFileSync(process.argv[4], deck.document);
// .drawio: one page per diagram, plain XML, the text around them left out.
const drawio = await convert(markdown, { format: 'drawio', title: 'Smoke' });
const drawioXml = new TextDecoder().decode(drawio.document);
if (drawio.diagrams !== 5 || (drawioXml.match(/<diagram /g) ?? []).length !== 5) fail(`.drawio: expected 5 pages, got ${drawio.diagrams}`);
if (!/<mxCell id="n1"/.test(drawioXml) || !/<mxCell id="e1"[^>]* source="/.test(drawioXml)) fail('.drawio: the flowchart was not drawn');
console.log(`smoke: .drawio with ${drawio.diagrams} pages, ${drawio.document.length} bytes`);
if (process.argv[6]) writeFileSync(process.argv[6], drawio.document);
// A .drawio file as a source (ADR 0017): two pages of native shapes in Word and in LibreOffice, the one shape not drawn as
// itself told, no other format.
const drawing = readFileSync(here('../../../test-corpus/drawio-import/shapes.drawio'));
for (const format of /** @type {const} */ (['docx', 'odt'])) {
  const made = await convert({ drawio: drawing }, { format, lang: 'fr' });
  if (made.diagrams !== 2 || made.warnings.length !== 1) fail(`.drawio to .${format}: ${made.diagrams} pages, ${made.warnings.join('; ')}`);
  const xml = (await openZip(made.document)).pkg.readText(format === 'odt' ? 'content.xml' : 'word/document.xml');
  if ((xml.match(format === 'odt' ? /<draw:connector\b/g : /<a:stCxn\b/g) ?? []).length === 0) fail(`.drawio to .${format}: no attached connector`);
  if (format === 'odt') {
    const [styles, body] = xml.split('</office:automatic-styles>');
    for (const [, name] of (body ?? '').matchAll(/draw:style-name="(drawio-[^"]+)"/g)) if (!styles?.includes(`style:name="${name}"`)) fail(`.drawio to .odt: style ${name} missing`);
  }
}
if (await convert({ drawio: drawing }, { format: 'pptx' }).then(() => true, () => false)) fail('.drawio to .pptx was not refused');
if (await convert({ drawio: new TextEncoder().encode('<!DOCTYPE x><mxfile/>') }).then(() => true, () => false)) fail('a .drawio with a document type was not refused');
console.log('smoke: .drawio as a source ok');
// Live preview: sections drawn alone and kept while their text does not change, diagrams as SVG, nothing
// that could run or reach outside the frame, footnotes numbered across the document by the whole reading.
const previewer = createPreviewer(pandoc, filters);
const twoSections = `${markdown}\n## Suite\n\nUne note[^n] et une autre[^m].\n\n[^n]: Première.\n[^m]: Seconde.\n`;
const t3 = performance.now();
const first = await previewer.sections(twoSections);
console.log(`smoke: preview of ${first.length} sections in ${Math.round(performance.now() - t3)} ms`);
// The front matter's title block first, then the two sections.
if (first.length !== 3) fail(`preview: expected the title block and 2 sections, got ${first.length}`);
if (first[0]?.line !== 0 || !/class="md2n-title">Browser converter smoke test</.test(first[0]?.html ?? '')) fail(`preview: no title block: ${first[0]?.html?.slice(0, 160)}`);
const firstHtml = first.map((s) => s.html ?? '').join('');
for (const s of first) if (!new RegExp(`^<(?:div|section)\\b[^>]*class="md2n-section(?: md2n-title-block)?" data-line="${s.line}"\\s+data-key="${s.key}"`).test(s.html ?? '')) fail(`preview: section at line ${s.line} not wrapped: ${s.html?.slice(0, 120)}`);
const svgs = firstHtml.match(/<svg[^>]*class="md2n-diagram"/g) ?? [];
if (svgs.length < 4) fail(`preview: expected the diagrams as SVG, got ${svgs.length}`);
if (/<script|\son[a-z]+=|<img\b|<iframe|(?:src|href)="(?:https?:|file:|\/\/)/i.test(firstHtml.replace(/href="#[^"]*"/g, ''))) fail('preview: script, image or outside reference in the HTML');
const edited = twoSections.replace('Une note[^n]', 'Une note modifiée[^n]');
const second = await previewer.sections(edited, {}, new Set(first.map((s) => s.key)));
for (const i of [0, 1]) if (second[i]?.html !== undefined || second[i]?.key !== first[i]?.key) fail('preview: an unchanged section was drawn again');
if (second[2]?.html === undefined || second[2]?.key === first[2]?.key) fail('preview: the edited section was not drawn again');
const whole = await previewer.whole(edited);
if ((whole.match(/class="md2n-section"/g) ?? []).length !== 2) fail('preview: the whole reading lost its sections');
if (!whole.startsWith('<div class="md2n-section md2n-title-block"')) fail('preview: the whole reading lost its title block');
// A title block that could run or fetch nothing, its authors as the .docx shows them, a one-line abstract as a paragraph.
const titled = await previewer.sections('---\ntitle: "A <script>x</script> ![i](https://example.com/i.png) & B"\nauthor:\n  - Ada\n  - name: Map\ndate: 2026\nabstract: Court.\n---\n');
const block = titled[0]?.html ?? '';
if (titled.length !== 1 || /<script|<img\b|example\.com/.test(block) || !/class="md2n-title">A[\s\S]*i &amp; B</.test(block)) fail(`preview: title block not cleaned: ${block}`);
if ((block.match(/class="md2n-author"/g) ?? []).length !== 1 || !/class="md2n-abstract"><p>Court\.<\/p>/.test(block)) fail(`preview: authors or abstract not as in Word: ${block}`);
if ((await previewer.sections('---\nlang: fr\n---\n\nTexte.\n')).length !== 1) fail('preview: a title block drawn for a front matter without title');
// Right to left, as Pandoc's Word writer makes it under dir: rtl: each section, the title block and the whole reading.
const rtlMarkdown = '---\ntitle: تقرير\ndir: rtl\n---\n\n# مقدمة\n\nنص.\n';
const rtl = await previewer.sections(rtlMarkdown);
if (rtl.length !== 2 || !rtl.every((s) => /^<(?:div|section)\b[^>]*class="md2n-section[^>]*\bdir="rtl"/.test(s.html ?? ''))) fail(`preview: a dir: rtl document not shown right to left: ${rtl.map((s) => s.html).join('')}`);
if ((await previewer.whole(rtlMarkdown)).match(/\bdir="rtl"/g)?.length !== 2) fail('preview: the whole reading of a dir: rtl document lost its direction');
if ((await previewer.sections('# Title\n\nText.\n'))[0]?.html?.includes('dir=')) fail('preview: a direction given to a document that sets none');
if (!/Première[\s\S]*Seconde/.test(whole) || !/Lamport/.test(whole)) fail('preview: footnotes or bibliography missing from the whole reading');

// Pictures the person gave (pictures.mjs): in the .docx and the .odt whatever path the Markdown writes, the missing
// ones told; in the preview as addresses the page replaces, never read by anything else.
const given = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const giving = { clipboardCopy: false, pictures: [{ path: 'projet/img/plan été.png', data: new Blob([given], { type: 'image/png' }) }] };
const named = 'Voir ![un](../img/plan%20été.png) et ![deux](<C:\\img\\plan été.png>).\n\n![Absente](clip.mp4)\n\n![Web](https://example.com/x.png)\n';
const withPicture = await convert(named, giving);
const pictureZip = await openZip(withPicture.document);
const media = pictureZip.pkg.names().filter((n) => n.startsWith('word/media/'));
if (media.length !== 1 || !given.equals(Buffer.from(pictureZip.bytes(media[0]) ?? []))) fail(`given pictures: not in the .docx: ${media}`);
if ((pictureZip.pkg.readText('word/document.xml').match(/<pic:pic\b/g) ?? []).length !== 2) fail('given pictures: not shown twice in the .docx');
if (/md2n-picture/.test(pictureZip.pkg.readText('word/document.xml'))) console.log('smoke: note: the generated picture name is in document.xml');
if (JSON.stringify(withPicture.missingPictures) !== '["clip.mp4"]') fail(`given pictures: wrong missing list: ${JSON.stringify(withPicture.missingPictures)}`);
const pictureCopy = (await convert(named, { pictures: giving.pictures })).copy?.html ?? '';
const copied = [...pictureCopy.matchAll(/\ssrc="([^"]*)"/g)].map(([, source]) => source);
if (copied.length !== 2 || copied.some((source) => source !== `data:image/png;base64,${given.toString('base64')}`)) fail(`given pictures: wrong addresses in the copy for Word: ${copied.map((s) => s.slice(0, 60))}`);
const odtPicture = await openZip((await convert(named, { ...giving, format: 'odt' })).document);
if (!odtPicture.pkg.names().some((n) => /^Pictures\/.+\.png$/.test(n))) fail('given pictures: not in the .odt');
const drawnPictures = await createPreviewer(pandoc, filters).sections(named, { keepImage: pictureAddresses(giving.pictures.map(({ path }) => path)), imagesKey: '1' });
const drawnHtml = drawnPictures.map((s) => s.html).join('');
if ((drawnHtml.match(/<img[^>]*src="md2n-picture:0"/g) ?? []).length !== 2 || (drawnHtml.match(/<img[^>]*src="md2n-missing:[0-9a-f]+"/g) ?? []).length !== 1) fail(`given pictures: wrong addresses in the preview: ${drawnHtml}`);
if (/example\.com|<video|<embed/.test(drawnHtml)) fail('given pictures: something other than a given picture in the preview');
console.log('smoke: given pictures ok');

// Pictures, both ways (ADR 0014 §C): a Word document's come out beside its Markdown, under a folder name full of
// what a link has to escape, and go back into the document made from that Markdown.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const illustrated = await convert('# Plan\n\n![Le plan](plan.png)\n', { clipboardCopy: false, resources: { 'plan.png': png } });
const folder = 'été 100% (1) #2-images';
const pictures = namedPictures(folder);
const back = markdownFromWord(pandoc.convert, await flatOpcFromDocx(illustrated.document, { inflate: streamInflater }), { pictures: pictures.store });
if (pictures.images.length !== 1 || !png.equals(pictures.images[0].data)) fail('pictures: not given back as they were');
if (back.report.images !== 0 || !/!\[Le plan\]\(\S+-images\/image-1\.png\)/.test(back.markdown)) fail(`pictures: not named in the Markdown: ${back.markdown}`);
for (const format of /** @type {const} */ (['docx', 'odt'])) {
  const again = await convert(back.markdown, { format, clipboardCopy: false, resources: { [`${folder}/image-1.png`]: pictures.images[0].data } });
  const media = (await openZip(again.document)).pkg.names().filter((n) => /\.png$/i.test(n) && !/thumbnail/i.test(n));
  if (again.warnings.length > 0 || media.length !== 1) fail(`pictures: lost on the way to .${format}: ${again.warnings.join('; ')}`);
}

// The front matter of a .docx dropped on the page: what the document says of itself, as it was written.
const front = '---\ntitle: Le rapport\nlang: fr-FR\nheadertext:\n- Ada\n- Brouillon\npage-numbering: 1 / 1\ntitlepage: true\nabstract: Ce que ça dit.\n---\n\nTexte.\n';
const frontDocument = (await convert(front, { clipboardCopy: false })).document;
const frontBack = markdownFromWord(pandoc.convert, await flatOpcFromDocx(frontDocument, { inflate: streamInflater }), { whole: true });
if (frontBack.markdown.trim() !== front.trim() || frontBack.report.headersLeft) fail(`front matter not read back:\n${frontBack.markdown}`);
// What Markdown has no words for is in the report the page and the add-in write their notes from, the live Markdown's too.
const beyondFlat = await flatOpcFromDocx(readFileSync(here('../../cli/test/fixtures/word-beyond.docx')), { inflate: streamInflater });
for (const how of [{ whole: true }, { whole: true, paragraphs: true, cache: {} }]) {
  const kinds = markdownFromWord(pandoc.convert, beyondFlat, how).report.beyond?.map((b) => b.kind).sort().join(' ');
  if (kinds !== 'control endnote field merged') fail(`what Markdown has no words for is not said: ${kinds}`);
}
// The add-in's live Markdown, which "Copy all" copies, has it too; an empty document stays empty, whatever its language.
const frontFlat = await flatOpcFromDocx(frontDocument, { inflate: streamInflater });
const liveFront = markdownFromWord(pandoc.convert, frontFlat, { whole: true, textLanguage: 'fr-FR', paragraphs: true, cache: {} });
if (liveFront.markdown !== frontBack.markdown) fail(`front matter not in the live Markdown:\n${liveFront.markdown}`);
const emptyFlat = await flatOpcFromDocx((await convert('', { clipboardCopy: false })).document, { inflate: streamInflater });
const emptyBack = markdownFromWord(pandoc.convert, emptyFlat, { whole: true, textLanguage: 'fr-FR' }).markdown;
if (emptyBack.trim()) fail(`an empty document did not stay empty:\n${emptyBack}`);

// The add-in's diagram editor: each drawing marked with its source, one diagram drawn alone, and a source read from a
// drawing, the kept one brought up to date with what was typed in Word.
const FLOW = 'flowchart TD\n  %% kept\n  A[Start] --> B{OK?}\n  B -->|no| A\n  B -->|yes| C[End]\n  C --> A';
const SEQUENCE = 'sequenceDiagram\n  Alice->>Bob: Hello';
const marked = await convert(`\`\`\`mermaid\n${FLOW}\n\`\`\`\n\n\`\`\`mermaid\n%%| label: fig-a\n${SEQUENCE}\n\`\`\`\n`, { clipboardCopy: false, markSources: true });
const markedXml = (await openZip(marked.document)).pkg.readText('word/document.xml');
if (marked.sources?.length !== 2 || !/<\/w:p><!--md2n-source:0-->[\s\S]*<\/w:p><!--md2n-source:1-->/.test(markedXml)) fail(`diagram sources not marked: ${marked.sources?.length}`);
// A file the site writes keeps them in its own package, as the CLI does (ADR 0018); diagramSource: false keeps none.
const twoDiagrams = `\`\`\`mermaid\n${FLOW}\n\`\`\`\n\n\`\`\`mermaid\n%%| label: fig-a\n${SEQUENCE}\n\`\`\`\n`;
const keptDocument = (await convert(twoDiagrams, { clipboardCopy: false })).document;
const keptPkg = (await openZip(keptDocument)).pkg;
const keptParts = keptPkg.names().filter((n) => /^customXml\/item\d+\.xml$/.test(n)).sort().map((n) => readSourcePart(keptPkg.readText(n)));
const keptTags = [...keptPkg.readText('word/document.xml').matchAll(/<w:tag w:val="md2nativedocx:([0-9a-f]{16})"/g)].map((m) => m[1]);
if (JSON.stringify(keptParts.map((p) => p?.source)) !== JSON.stringify(marked.sources) || JSON.stringify(keptTags) !== JSON.stringify(keptParts.map((p) => p?.id)))
  fail(`diagram sources not kept in the file: ${JSON.stringify(keptParts)} ${JSON.stringify(keptTags)}`);
if (/md2n-source/.test(keptPkg.readText('word/document.xml'))) fail('a source mark was left in the file');
const unkeptPkg = (await openZip((await convert(twoDiagrams, { clipboardCopy: false, diagramSource: false })).document)).pkg;
if (unkeptPkg.names().some((n) => n.startsWith('customXml/')) || /md2n-source|<w:sdt\b/.test(unkeptPkg.readText('word/document.xml'))) fail('diagramSource: false kept a source');
// That file read back, as the page does with a .docx (ADR 0018 point 6): each diagram as its kept text.
const keptFlat = await flatOpcFromDocx(keptDocument, { inflate: streamInflater });
const keptRead = await keptDiagramSources(keptFlat, keptDrawer(convert), { allowLarge: true });
const keptBack = markdownFromWord(pandoc.convert, keptFlat, { kept: keptRead.sources });
if (keptBack.report.keptSources !== 2 || !keptBack.markdown.includes(FLOW) || !keptBack.markdown.includes(SEQUENCE) || keptRead.applied || keptRead.notCarried.length) {
  fail(`kept sources not read back: ${JSON.stringify({ report: keptBack.report, applied: keptRead.applied, notCarried: keptRead.notCarried })}\n${keptBack.markdown}`);
}
// The Word add-in's Copy and Save as .md: getOoxml() has no custom XML part, Office.js gives them beside it.
const withoutParts = keptFlat.replace(/<pkg:part\b[^>]*pkg:name="\/customXml\/[^"]*"[^>]*>[\s\S]*?<\/pkg:part>/g, '');
if ((await keptDiagramSources(withoutParts, keptDrawer(convert), { allowLarge: true })).sources.size !== 0) fail('custom XML parts not taken out of the flat OPC');
const keptGiven = await keptDiagramSources(withoutParts, keptDrawer(convert), {
  allowLarge: true,
  sourceParts: keptPkg.names().filter((n) => /^customXml\/item\d+\.xml$/.test(n)).map((n) => keptPkg.readText(n)),
});
const givenBack = markdownFromWord(pandoc.convert, withoutParts, { kept: keptGiven.sources });
if (givenBack.markdown !== keptBack.markdown || givenBack.report.keptSources !== 2) fail(`kept sources given beside the content not read back:\n${givenBack.markdown}`);
// The add-in's live Markdown, which "Copy all" copies: the same diagrams, drawn once for as long as they do not change.
const liveDrawer = rememberingDrawer(keptDrawer(convert));
const liveCache = {};
const liveParts = { allowLarge: true, sourceParts: keptPkg.names().filter((n) => /^customXml\/item\d+\.xml$/.test(n)).map((n) => keptPkg.readText(n)) };
for (const reading of ['first', 'next']) {
  const started = performance.now();
  const liveKept = await keptDiagramSources(withoutParts, liveDrawer.draw, liveParts);
  liveDrawer.settle();
  const live = markdownFromWord(pandoc.convert, withoutParts, { kept: liveKept.sources, paragraphs: true, cache: liveCache });
  console.log(`smoke: ${reading} live reading in ${Math.round(performance.now() - started)} ms`);
  if (live.markdown !== keptBack.markdown || live.report.keptSources !== 2) fail(`live Markdown, ${reading} reading:\n${live.markdown}`);
}
// The add-in's check of the open document (ADR 0023): what `--check` says of the same files (packages/cli/test/check-docx.test.mjs).
const engine = { convert, pandoc, filters: { 'criticmarkup.lua': filters.criticFilter, 'equations.lua': filters.equationsFilter, 'crossrefs.lua': filters.crossrefsFilter } };
const wordFile = (/** @type {string} */ name) => flatOpcFromDocx(readFileSync(here(`../../cli/test/fixtures/${name}.docx`)), { inflate: streamInflater });
for (const [name, content, options] of /** @type {const} */ ([['a document of this project', withoutParts, liveParts], ['a document of Word', await wordFile('word-plain'), {}]])) {
  const started = performance.now();
  const check = await checkWord(engine, content, options);
  console.log(`smoke: ${name} checked in ${Math.round(performance.now() - started)} ms`);
  if (check.empty || check.differs || check.authorsLost || check.lost.beyond?.length || check.lost.drawings || check.lost.images) fail(`${name} does not conform: ${JSON.stringify(check)}`);
}
const beyond = await checkWord(engine, await wordFile('word-beyond'));
if (beyond.lost.beyond?.map((b) => b.kind).sort().join() !== 'control,endnote,field,merged' || beyond.lost.drawings !== 1 || beyond.differs) fail(`the check of word-beyond.docx: ${JSON.stringify(beyond)}`);
const alone = previewer.diagram(FLOW);
if (alone.error || !alone.html.includes('<svg')) fail(`diagram preview: ${alone.error}`);
if (!previewer.diagram('not a diagram').empty || alone.empty) fail('diagram preview: a source the core cannot draw not told from one it can');
for (const source of [FLOW, SEQUENCE]) {
  const one = await convert(`\`\`\`mermaid\n${source}\n\`\`\`\n`, { clipboardCopy: false });
  const word = await flatOpcFromDocx(one.document, { inflate: streamInflater });
  const same = await readDiagram({ convert, pandoc }, word, source);
  if (same.source !== source || same.applied || same.problems.length) fail(`diagram source: an untouched drawing read as changed: ${JSON.stringify(same)}`);
  const typed = await readDiagram({ convert, pandoc }, word.replaceAll('>End<', '>Finish<').replaceAll('>Hello<', '>Bye<'), source);
  if (typed.source !== source.replace('End', 'Finish').replace('Hello', 'Bye') || typed.applied !== 1 || typed.problems.length) fail(`diagram source: ${JSON.stringify(typed)}`);
  const unkept = await readDiagram({ convert, pandoc }, word, null);
  if (source === FLOW ? !/^flowchart/.test(unkept.source ?? '') : unkept.source !== null) fail(`diagram source without one kept: ${unkept.source}`);
}

console.log('smoke: OK');
