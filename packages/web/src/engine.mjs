/**
 * Markdown to `.docx`, `.odt`, `.pptx` or `.drawio` with `pandoc.wasm` and the core, without a server or a
 * subprocess. No DOM here: the page runs it in a Web Worker, the CI smoke test under Node.
 *
 * 1. A diagram pasted without its fence, or fenced with apostrophes, is repaired (diagram-input.mjs), and
 *    Quarto's ```{mermaid} cells become Pandoc's ```{.mermaid} (cli/src/quartoFences.mjs), CriticMarkup
 *    delimiters are marked for criticmarkup.lua (cli/src/criticMarkup.mjs); Pandoc reads the Markdown into its JSON AST.
 * 2. Each diagram block is rendered by `renderDiagram()` and put back as a raw OOXML block.
 * 3. Pandoc writes the `.docx` from the AST, with the project's `reference.docx`.
 * 4. The CLI's own post-processing steps (namespaces, drawing ids, SmartArt and chart parts) run on the
 *    archive in memory (AGENTS.md rule 7: Pandoc writes the package, the steps stay on the allowlist).
 *
 * For a `.odt` (ADR 0013), as in the CLI: each diagram is rendered by `renderDiagramOdf()` as a raw
 * `opendocument` block, its automatic styles go to the template through the `md2n-automatic-styles`
 * metadata, and Pandoc writes the package with the project's template and `reference.odt`. Nothing touches
 * the `.odt` afterwards (rule 7).
 *
 * With a `.docx` comes its "Copy for Word" form (clipboard-document.mjs): the same AST written by Pandoc
 * as HTML, diagrams as VML shapes, for pasting into a document the person already has.
 *
 * A `.pptx` is the CLI's: the whole document as slides Pandoc writes (ADR 0019, cli/src/deck/buildDeck.mjs), or, for a
 * Markdown of diagrams only, one slide per diagram built by `@md2nativedocx/pptx` without Pandoc (ADR 0010).
 *
 * A `.drawio` file is a source too, for a `.docx` or a `.odt` (ADR 0017): its pages are drawn by the CLI's
 * drawioMarkdown.mjs as a document that holds only them, which then takes the same path.
 */

import { detectDiagramType, renderDiagram, renderDiagramOdf, DiagramTooLargeError, buildDiagramTooLargeNoteXml, buildOdfDiagramTooLargeNote } from '@md2nativedocx/core';
// Not exported by @md2nativedocx/cli (its public entry point is convert(), which runs Pandoc as a
// process); the browser converter is built from the same monorepo, so it imports the modules directly.
import { postProcessPackage, injectSmartArtIntoPackage } from '../../cli/src/postprocess.mjs';
import { injectChartsIntoPackage } from '../../cli/src/chartParts.mjs';
import { injectDiagramSourcesIntoPackage } from '../../cli/src/diagramSourceParts.mjs';
import { newSourceId, sourceMark } from '../../cli/src/word/diagram-source.mjs';
import { memoryPartsSource } from '../../cli/src/docxPackage.mjs';
import { markCriticMarkup } from '../../cli/src/criticMarkup.mjs';
import { withDollarDelimiters } from '../../cli/src/texDelimiters.mjs';
import { rewriteQuartoDiagramCells } from '../../cli/src/quartoFences.mjs';
import { closeMermaidFences, unclosedFenceWarnings } from '../../cli/src/unclosedFences.mjs';
import { documentLanguageTag, isRightToLeftLanguage } from '../../cli/src/documentLanguage.mjs';
import { HEADER_FOOTER_KEYS, TITLE_PAGE_BREAK_XML, headerFooterPlan } from '../../cli/src/headerFooter.mjs';
import { patchReferencePackage, resolveMaxDrawingExtentEmu } from '../../cli/src/referencePackage.mjs';
import { cellDrawingWidth, diagramSourcesOf, replaceDiagramBlocks } from './diagram-blocks.mjs';
import { drawioDocument } from '../../cli/src/drawioDocument.mjs';
import { drawioMarkdown } from '../../cli/src/drawioMarkdown.mjs';
import { streamInflater } from '../../cli/src/word/docx-file.mjs';
import { buildDeck } from '../../cli/src/deck/buildDeck.mjs';
import { checkedPictureType, PictureRefused } from '../../cli/src/pictureCheck.mjs';
import { diagramTypeCounts } from './feedback-report.mjs';
import { namesFile, picturesForWord, placePictures } from './pictures.mjs';
import { repairDiagramInput } from './diagram-input.mjs';
import { clipboardDocument } from './clipboard-document.mjs';
import { openZip, storedZip, deflatedZip } from './zip.mjs';
// The deck builder without its Node zip writer (packages/pptx/src/write-pptx.ts), built before the site.
import { exportPptxParts, coreBridgeProvider } from '../../pptx/dist/export-pptx.js';
import { extractMermaidBlocks, holdsOnlyDiagrams } from '../../pptx/dist/markdown-blocks.js';

/**
 * The text width the core assumes for a `.docx` when no `drawingExtent` is given (6.5 in, the core's
 * default `maxDrawingCx`), and the Lua bridge's `TEXT_WIDTH_DEFAULT_EMU`.
 */
const DOCX_TEXT_WIDTH_DEFAULT_EMU = 6.5 * 914400;

/**
 * The text area of the bundled `reference.odt` (A4, 2.54 cm margins) less a heading's room, in EMU: what
 * the CLI passes for a `.odt` (`resolveMaxDrawingExtentEmu({ pageSize: 'A4' })`, which reads files and so
 * cannot run here). test/engine.test.mjs checks that the two agree.
 */
export const ODT_DRAWING_EXTENT = Object.freeze({ cx: 5731510, cy: 8040370 });

/**
 * `ast` with `lang` in its metadata when the Markdown sets none, or whatever it sets when `override`:
 * Pandoc's `.docx` writer puts it in the document's default run properties, the language Word checks the
 * text in (and the `.odt` writer in the default style's). The tag goes through the CLI's rule
 * ({@link documentLanguageTag}: `fr` becomes `fr-FR`); a value that is not a language tag is ignored, so
 * nothing but a tag reaches Pandoc.
 * @param {{ meta?: Record<string, unknown> }} ast Pandoc's JSON AST, changed in place.
 * @param {string | undefined} lang
 * @param {{ override?: boolean }} [how] `override`: replace the Markdown's own `lang`.
 */
export function setDocumentLanguage(ast, lang, { override = false } = {}) {
  const tag = documentLanguageTag(lang);
  if (tag === undefined) return;
  if (!override && ast.meta && Object.prototype.hasOwnProperty.call(ast.meta, 'lang')) return;
  ast.meta = { ...ast.meta, lang: { t: 'MetaString', c: tag } };
}

/**
 * `ast` with `dir: rtl` in its metadata when the Markdown declares a right-to-left language (`lang: ar`, `he`,
 * `fa`, `ur`…; {@link isRightToLeftLanguage}) and sets no `dir:` of its own. Without it Pandoc's Word writer
 * lays the paragraphs out left to right, and Word aligns Arabic text to the left with its punctuation on the
 * wrong side (checked in Word on 2026-12-16). `dir: ltr` keeps a document left to right. Run before
 * {@link setDocumentLanguage}, so only the Markdown's own `lang:` counts, never the page's default. The Lua
 * filter does the same for the CLI (`md2nativedocx.lua`, `direction_filter`).
 * @param {{ meta?: Record<string, any> }} ast Pandoc's JSON AST, changed in place.
 */
export function setDocumentDirection(ast) {
  const meta = ast.meta ?? {};
  if (Object.prototype.hasOwnProperty.call(meta, 'dir')) return;
  if (!isRightToLeftLanguage(metaText(meta.lang))) return;
  ast.meta = { ...meta, dir: { t: 'MetaString', c: 'rtl' } };
}

/** A metadata value's text (a string or inlines of words), as `pandoc.utils.stringify` gives it; '' for anything else. */
function metaText(value) {
  if (value?.t === 'MetaString') return String(value.c);
  if (value?.t !== 'MetaInlines') return '';
  return value.c.map((/** @type {any} */ inline) => (inline.t === 'Str' ? inline.c : inline.t === 'Space' ? ' ' : '')).join('');
}

/**
 * @typedef {object} ConvertOptions
 * @property {'docx' | 'odt' | 'pptx' | 'drawio'} [format] The document to write (default `docx`).
 * @property {string} [title] The document title: stored in a `.pptx`'s properties, and the page's name in a
 *   `.drawio` for a lone diagram with neither a title nor a heading.
 * @property {boolean} [smartArt] SmartArt where a diagram fits one (default `true`, as in the CLI).
 * @property {string} [smartArtStyle] The SmartArt look (`subtle` by default, as in the CLI); the core
 *   checks it against its list and falls back to the default for any other value.
 * @property {boolean} [nativeCharts] Word charts for pie, xychart and radar (default `true`).
 * @property {boolean} [toc] A table of contents after the title.
 * @property {{ cx: number, cy: number }} [drawingExtent] For a `.docx`: the largest drawing, in EMU, when the
 *   content goes into a page other than the bundled `reference.docx`'s (the Word add-in passes the text area
 *   of the section it pastes into). Without it, the core's default, which is that page's.
 * @property {boolean} [clipboardCopy] For a `.docx`: also write its "Copy for Word" form (default `true`).
 *   The Word add-in, which inserts the `.docx` itself, turns it off.
 * @property {boolean} [markSources] For a `.docx` the caller inserts into Word itself: each diagram drawn is followed by
 *   `sourceMark()` (packages/cli/src/word/diagram-source.mjs), and its source is in the result's `sources`. The Word
 *   add-in ties the two in the document. `diagramSource` then does not apply.
 * @property {boolean} [diagramSource] For a `.docx`: keep each diagram's text in the document (ADR 0018), in a custom XML
 *   part Word does not show, as the CLI does (default `true`).
 * @property {string} [lang] For a `.docx`, `.odt` or `.pptx`: the document's language (a BCP 47 tag such as `fr-FR`)
 *   when the Markdown sets none in its metadata, for Word's spelling and grammar; otherwise the bundled
 *   reference document's, `en-US`. The page passes the browser's language or the one chosen in its options,
 *   the Word add-in Word's editing language for a new document.
 * @property {Record<string, Uint8Array>} [resources] Files the Markdown's images name, put in pandoc.wasm's
 *   file system for the write pass, under the names the Markdown uses (a name or a relative path, see
 *   wasi.mjs). Only what the caller chose to hand over: the Obsidian plugin reads them from the vault. A name taken by the converter's own files is refused.
 * @property {Array<{ path: string, data: Blob }>} [pictures] For a `.docx`, `.odt` or `.pptx`: pictures the person gave, found by
 *   the Markdown's image paths (pictures.mjs). The site's; the result's `missingPictures` names those not given.
 * @property {boolean} [mark] Read `==text==` as highlighted text (Pandoc's `mark` extension), as Obsidian writes it.
 * @property {string} [destinationLang] For a `.docx` inserted into an existing document (the Word add-in's
 *   paste): that document's language, which wins over `lang` and over the Markdown's own. The
 *   pasted text takes it from the destination's styles anyway; with it, so do the styles the paste brings
 *   in (Word bakes the package's default language into them: a table came out in English in a French
 *   document) and the text of SmartArt graphics and charts.
 *
 * @typedef {'read' | 'diagrams' | 'write' | 'finish'} ConvertStep
 * @typedef {(step: ConvertStep, detail?: { done?: number, total?: number }) => void} ProgressListener
 *
 * @typedef {object} ConvertResult
 * @property {Uint8Array} document The `.docx`, `.odt`, `.pptx` or `.drawio` file.
 * @property {string[]} warnings For the person converting: diagrams drawn approximately, images left out…
 * @property {number} diagrams How many diagram blocks the document had (pages, for a `.drawio`).
 * @property {number} [slides] For a `.pptx`: how many slides it has.
 * @property {Record<string, number>} types Those blocks per type (`detectDiagramType`), for the feedback report.
 * @property {DiagramKinds} [kinds] For a `.docx`: what those blocks became, for a summary such as the Word
 *   add-in's "3 diagrams (2 SmartArt, 1 Word chart)".
 *
 * @property {string[]} [missingPictures] With `pictures`: the files the Markdown's images name that are not among them.
 * @property {string[]} [sources] With `markSources`: the sources of the diagrams drawn, in the order of their marks.
 *
 * @typedef {object} DiagramKinds
 * @property {number} shapes Editable Word shapes (and a too-large diagram's note).
 * @property {number} smartart SmartArt graphics.
 * @property {number} chart Native Word charts.
 * @property {number} code Left as source code: the core could not read them.
 * @property {{ html: string, text: string, warnings: string[] }} [copy] For a `.docx`: the clipboard form, `text/html`
 *   (diagrams as native shapes) and `text/plain` (the Markdown), with what is true of the copy only, not of the file.
 */

/** The callout filter's name in pandoc.wasm's file system: the CLI's `callouts.lua`, the same file. */
export const CALLOUTS_FILTER = 'callouts.lua';
/**
 * The caption and cross-reference filter, the CLI's `crossrefs.lua`. Run on the first pass too, where it wraps a
 * captioned diagram block so that its label and caption outlive the block's replacement by its drawing.
 */
export const CROSSREFS_FILTER = 'crossrefs.lua';
/**
 * The CriticMarkup filter, the CLI's `criticmarkup.lua`. On the first pass it turns the delimiters
 * `markCriticMarkup` marked into revision and comment spans; on the others it writes them for the format.
 */
export const CRITIC_FILTER = 'criticmarkup.lua';
/**
 * The citation filter, the CLI's `citations.lua`: Pandoc's citeproc from `references:` in the front matter. Here
 * it reads no bibliography or style file the document names (pandoc.wasm has none to read), with a warning.
 */
export const CITATIONS_FILTER = 'citations.lua';

/**
 * The equation filter, the CLI's `equations.lua`: a formula in a ` ```math ` or ` ```latex ` block. On the first pass
 * only, which hands the others Pandoc's own `Math`.
 */
export const EQUATIONS_FILTER = 'equations.lua';

/**
 * The code block filter, the CLI's `codeblocks.lua`: each block's language and start, and what a list item or a
 * quotation holds, kept in the `.docx` for the way back. Only when the `.docx` is written.
 */
export const CODE_FILTER = 'codeblocks.lua';

/** The page break filter, the CLI's `pagebreaks.lua`: `\newpage` as each format's own break. Run when writing. */
export const PAGE_BREAKS_FILTER = 'pagebreaks.lua';

/** The slide deck's reading filter, the CLI's `deck.lua`, which runs those above but the last two. */
export const DECK_FILTER = 'deck.lua';

/** Whether a list holds a quotation or a div, which may be a callout. @param {any} node @param {boolean} [inList] @returns {boolean} */
function hasBlockInList(node, inList = false) {
  if (Array.isArray(node)) return node.some((item) => hasBlockInList(item, inList));
  if (node === null || typeof node !== 'object') return false;
  if (inList && (node.t === 'BlockQuote' || node.t === 'Div')) return true;
  return hasBlockInList(node.c, inList || node.t === 'BulletList' || node.t === 'OrderedList');
}

/** The template that makes Pandoc print a document's metadata as JSON, its values as plain text (as the CLI reads it). */
const META_TEMPLATE = 'meta.plain';

/** The names of the converter's own files in pandoc.wasm's file system, which no resource may take. */
const OWN_FILES = new Set(['reference.docx', 'reference.odt', 'md2nativedocx.opendocument', 'output.docx', 'output.odt', CALLOUTS_FILTER, CROSSREFS_FILTER, CRITIC_FILTER, CITATIONS_FILTER, EQUATIONS_FILTER, CODE_FILTER]);

/**
 * The caller's resources, checked: a name of the converter's own files would replace a filter or the reference
 * document, so it is refused rather than silently overwritten.
 * @param {ConvertOptions} options
 * @returns {Record<string, Uint8Array>}
 */
export function resourceFiles(options) {
  const resources = options.resources ?? {};
  for (const name of Object.keys(resources)) {
    if (OWN_FILES.has(name)) throw new Error(`resource name reserved by the converter: ${name}`);
  }
  return resources;
}

/**
 * Pandoc's own messages worth showing: what it could not do, not what it loaded. A Lua filter's warning (a
 * reference to a missing label, from crossrefs.lua, which has no stderr in pandoc.wasm), or its note, is shown as the filter
 * wrote it, without Pandoc's "Scripting warning at <file> line…" prefix. Pandoc's messages about its own words
 * (`Abstract`, `Figure`, `Table`) are left out: it writes them for every `.docx` in a language it has no
 * translation file for, `zh-CN` included, whether or not the document uses the word; crossrefs.lua gives the
 * Chinese ones the document shows.
 */
export function pandocWarnings(warnings) {
  return warnings
    .filter((w) => w.verbosity === 'WARNING' || w.verbosity === 'ERROR' || w.type === 'ScriptingInfo')
    .filter((w) => w.type !== 'CouldNotLoadTranslations' && w.type !== 'NoTranslation')
    .map((w) => {
      if (w.type === 'CouldNotFetchResource') return `image not included (no file or URL is read here): ${w.resource ?? w.pretty ?? ''}`;
      if ((w.type === 'ScriptingWarning' || w.type === 'ScriptingInfo') && typeof w.message === 'string') return w.message;
      return w.pretty ?? String(w.type);
    });
}

/**
 * The Markdown as the converter reads it: a diagram pasted without its fence repaired, Quarto's diagram cells
 * made Pandoc's, with the notes and unclosed-fence warnings for the person (step 1 of the module comment).
 * @param {string} input
 * @returns {{ markdown: string, warnings: string[] }}
 */
export function prepareMarkdown(input) {
  const repaired = repairDiagramInput(input);
  const written = rewriteQuartoDiagramCells(repaired.markdown);
  return { markdown: closeMermaidFences(written).text, warnings: [...repaired.notes, ...unclosedFenceWarnings(written)] };
}

/**
 * What Pandoc is asked to read prepared Markdown ({@link prepareMarkdown}): the arguments of
 * {@link PandocRunner}'s `convert`, for {@link readMarkdown} and for the live preview, whose runner may
 * answer later (preview-engine.mjs).
 * @param {{ criticFilter: string, crossrefsFilter: string }} assets
 * @param {string} markdown
 * @param {ConvertOptions} options
 * @returns {[Record<string, unknown>, string, Record<string, string>]}
 */
export function readRequest(assets, markdown, options) {
  return [
    // columns: 1 makes every table full width, its columns in proportion to the dashes of its `|---|` line,
    // instead of an automatic layout Word on the web shrinks until words break. Same as the CLI's
    // TABLE_WIDTH_ARGS (packages/cli/src/convert.mjs): keep the two in step.
    { from: options.mark ? 'markdown+mark' : 'markdown', to: 'json', columns: 1, filters: [CRITIC_FILTER, EQUATIONS_FILTER, CROSSREFS_FILTER] },
    markCriticMarkup(withDollarDelimiters(markdown)),
    { [CRITIC_FILTER]: assets.criticFilter, [EQUATIONS_FILTER]: assets.equationsFilter, [CROSSREFS_FILTER]: assets.crossrefsFilter },
  ];
}

/**
 * Pandoc's answer to {@link readRequest} as its JSON AST, with the document's direction and language set.
 * @param {{ stdout: string, stderr: string, warnings?: any[] }} read
 * @param {ConvertOptions} options
 * @param {string[]} warnings Receives Pandoc's warnings.
 */
export function readResult(read, options, warnings) {
  if (!read.stdout) throw new Error(read.stderr.trim() || 'Pandoc could not read the Markdown');
  const ast = JSON.parse(read.stdout);
  warnings.push(...pandocWarnings(read.warnings ?? []));
  setDocumentDirection(ast);
  if (options.destinationLang) setDocumentLanguage(ast, options.destinationLang, { override: true });
  else setDocumentLanguage(ast, options.lang);
  return ast;
}

/**
 * Pandoc's JSON AST of prepared Markdown ({@link prepareMarkdown}), with the document's language set: the
 * first pass every output shares.
 * @param {PandocRunner} pandoc
 * @param {{ criticFilter: string, crossrefsFilter: string }} assets
 * @param {string} markdown
 * @param {ConvertOptions} options
 * @param {string[]} warnings Receives Pandoc's warnings.
 */
export function readMarkdown(pandoc, assets, markdown, options, warnings) {
  return readResult(pandoc.convert(...readRequest(assets, markdown, options)), options, warnings);
}

/**
 * @typedef {{ convert: (options: Record<string, unknown>, stdin: string, files?: Record<string, Uint8Array | string>) => { stdout: string, stderr: string, warnings: any[], output?: Uint8Array } }} PandocRunner
 */

/**
 * @param {PandocRunner} pandoc
 *   A started `pandoc.wasm` (pandoc-wasm.mjs).
 * @param {{ referenceDocx: Uint8Array, referenceOdt: Uint8Array, odtTemplate: string, calloutsFilter: string, crossrefsFilter: string, criticFilter: string, citationsFilter: string, equationsFilter: string, codeFilter: string, pageBreaksFilter: string, referencePptx?: Uint8Array, deckFilter?: string, deckMediaFilter?: string }} assets
 *   The CLI's bundled `reference.docx`, `reference.odt`, `reference.pptx` and `md2nativedocx.opendocument` template
 *   (packages/cli/assets), and the filters the CLI runs (packages/pandoc-filter), run here as is by pandoc.wasm.
 *   The last three only for a `.pptx`, which the Word add-in does not write.
 */
export function createConverter(pandoc, assets) {
  /**
   * @param {string | { drawio: Uint8Array }} input Markdown, or a `.drawio` file's bytes (to `docx` or `odt` only).
   * @param {ConvertOptions} [options]
   * @param {ProgressListener} [onProgress]
   * @returns {Promise<ConvertResult>}
   */
  return async function convertMarkdown(input, options = {}, onProgress = () => {}) {
    if (typeof input !== 'string') return convertDrawio(input.drawio, options, onProgress);
    const { markdown, warnings } = prepareMarkdown(input);
    if (options.format === 'pptx' && holdsOnlyDiagrams(markdown)) {
      const sources = extractMermaidBlocks(markdown).map((block) => block.text);
      const deck = await writePptx(markdown, options, sources.length, onProgress);
      return { document: deck.document, diagrams: sources.length, slides: deck.slides, types: diagramTypeCounts(sources, detectDiagramType), warnings: [...warnings, ...deck.warnings] };
    }

    if (options.format === 'drawio') {
      const drawn = writeDrawio(markdown, options, onProgress);
      return { document: drawn.document, diagrams: drawn.sources.length, types: diagramTypeCounts(drawn.sources, detectDiagramType), warnings: [...warnings, ...drawn.warnings] };
    }

    onProgress('read');
    const ast = readMarkdown(pandoc, assets, markdown, options, warnings);
    /** @type {{ missingPictures?: string[] }} */
    const found = {};
    /** @type {Record<string, Uint8Array>} */
    let given = {};
    /** @type {Record<string, string>} */
    let pictureNames = {};
    if (options.pictures) {
      const { resources, names, missing } = await placePictures(ast, options.pictures);
      options = { ...options, resources: { ...options.resources, ...resources } };
      found.missingPictures = missing;
      given = resources;
      pictureNames = names;
    }

    const sources = diagramSourcesOf(ast);
    const types = diagramTypeCounts(sources, detectDiagramType);
    const total = sources.length;
    onProgress('diagrams', { done: 0, total });
    let done = 0;
    const counted = () => {
      done += 1;
      onProgress('diagrams', { done, total });
    };
    if (options.format === 'pptx') return { ...(await writeDeck(ast, options, pictureNames, warnings, counted, onProgress)), ...found, types, warnings };
    if (options.format === 'odt') return { ...writeOdt(ast, options, warnings, counted, onProgress), ...found, types, warnings };
    if (options.clipboardCopy === false) return { ...(await writeDocx(ast, options, warnings, counted, onProgress)), ...found, types, warnings };
    const forCopy = structuredClone(ast);
    const docx = await writeDocx(ast, options, warnings, counted, onProgress);
    // Captions and references as text in the clipboard's HTML (crossrefs.lua writes no field there), callouts as
    // coloured tables (callouts.lua), revisions as underline and strike-through (criticmarkup.lua).
    const pictures = await picturesForWord(forCopy, given);
    const copy = clipboardDocument(forCopy, (pandocOptions, stdin) =>
      pandoc.convert({ ...pandocOptions, filters: [CALLOUTS_FILTER, CROSSREFS_FILTER, CITATIONS_FILTER, CRITIC_FILTER] }, stdin, {
        [CALLOUTS_FILTER]: assets.calloutsFilter,
        [CROSSREFS_FILTER]: assets.crossrefsFilter,
        [CITATIONS_FILTER]: assets.citationsFilter,
        [CRITIC_FILTER]: assets.criticFilter,
      }),
      pictures.keepImage,
    );
    return { ...docx, ...found, types, copy: { html: pictures.fill(copy.html), text: markdown, warnings: [...copy.warnings, ...pictures.warnings] }, warnings };
  };

  /**
   * A `.drawio` file, each page as native shapes. The Markdown made of it is read as it is: none of the repairs a
   * person's text gets ({@link prepareMarkdown}).
   * @param {Uint8Array} bytes
   * @param {ConvertOptions} options
   * @param {ProgressListener} onProgress
   * @returns {Promise<ConvertResult>} `diagrams`: the pages drawn.
   */
  async function convertDrawio(bytes, options, onProgress) {
    const format = options.format ?? 'docx';
    if (format !== 'docx' && format !== 'odt') throw new Error(`a .drawio file converts to "docx" or "odt", not to "${format}"`);
    onProgress('read');
    const extent = format === 'odt' ? ODT_DRAWING_EXTENT : options.drawingExtent;
    const { markdown, automaticStyles, problems, pageCount } = await drawioMarkdown(bytes, { format, inflate: streamInflater, maxDrawingCx: extent?.cx, maxDrawingCy: extent?.cy });
    onProgress('diagrams', { done: pageCount, total: pageCount });
    const warnings = [...problems];
    const ast = readMarkdown(pandoc, assets, markdown, options, warnings);
    const written = format === 'odt' ? writeOdt(ast, options, warnings, () => {}, onProgress, automaticStyles) : await writeDocx(ast, options, warnings, () => {}, onProgress);
    return { document: written.document, diagrams: pageCount, types: {}, warnings };
  }

  /**
   * The header and footer variables of the front matter (ADR 0021: `headertext`, `footertext`, `page-numbering`,
   * `titlepage`), read by Pandoc as plain text exactly as the CLI reads them (`convert.mjs`, `headerFooterMeta`),
   * then taken out of the metadata: Pandoc would otherwise keep each as a custom document property (the CLI's
   * `md2nativedocx.lua` does the same). `null`, and no Pandoc run, when the front matter has none of them.
   * @param {{ meta?: Record<string, unknown> }} ast changed in place
   * @returns {Record<string, unknown> | null}
   */
  function takeHeaderFooterMeta(ast) {
    const meta = ast.meta ?? {};
    if (!HEADER_FOOTER_KEYS.some((key) => Object.prototype.hasOwnProperty.call(meta, key))) return null;
    const read = pandoc.convert({ from: 'json', to: 'plain', standalone: true, template: META_TEMPLATE }, JSON.stringify(ast), { [META_TEMPLATE]: '$meta-json$' });
    const values = JSON.parse(read.stdout || '{}');
    for (const key of HEADER_FOOTER_KEYS) delete meta[key];
    return values !== null && typeof values === 'object' && !Array.isArray(values) ? values : {};
  }

  /**
   * The reference document for this `.docx`: the bundled one, with the header, footer and page number the front
   * matter asks for (the CLI's `patchReferencePackage`, on the bytes here), and with `titlepage: true` the body
   * opened on page 2. A header or footer pins the page to A4 (`w:sectPr`), so `extent` is then that page's text
   * area, as in the CLI. Inserted into a document that exists (`markSources`, the Word add-in), the content keeps that
   * document's header and footer, so the variables are only reported.
   * @returns {Promise<{ bytes: Uint8Array, extent: { cx: number, cy: number } | null }>}
   */
  async function docxReference(ast, options, warnings) {
    const bundled = { bytes: assets.referenceDocx, extent: null };
    const values = takeHeaderFooterMeta(ast);
    if (values === null) return bundled;
    if (options.markSources) {
      warnings.push('headertext, footertext, page-numbering and titlepage are ignored: the document inserted into keeps its own header and footer');
      return bundled;
    }
    const { plan, warnings: planWarnings } = headerFooterPlan(values, { language: options.lang });
    warnings.push(...planWarnings);
    if (plan === null) return bundled;
    if (plan.titlePage && ast.meta?.title !== undefined) ast.blocks.unshift({ t: 'RawBlock', c: ['openxml', TITLE_PAGE_BREAK_XML] });
    const reference = await openZip(assets.referenceDocx);
    patchReferencePackage(reference.pkg, { headerFooter: plan });
    return { bytes: await reference.toBytes(), extent: resolveMaxDrawingExtentEmu({ headerFooter: plan }) };
  }

  /**
   * The callouts inside list items as Pandoc tables, by `callouts.lua` (which says why), before the widths of a list's
   * tables are computed. No Pandoc run for a document without a quotation or a div in a list.
   */
  function calloutsOfListsAsTables(ast) {
    if (!hasBlockInList(ast.blocks)) return ast;
    const run = pandoc.convert({ from: 'json', to: 'json', filters: [CALLOUTS_FILTER] }, JSON.stringify(ast), { [CALLOUTS_FILTER]: assets.calloutsFilter });
    if (!run.stdout) throw new Error(run.stderr.trim() || 'Pandoc could not read the callouts');
    return JSON.parse(run.stdout);
  }

  /** Diagrams as DrawingML, SmartArt and charts; Pandoc writes the `.docx`, the CLI's steps finish it. */
  async function writeDocx(ast, options, warnings, counted, onProgress) {
    ast = calloutsOfListsAsTables(ast);
    const reference = await docxReference(ast, options, warnings);
    const extent = options.drawingExtent ?? reference.extent;
    /** @type {Array<{ kind: 'smartart' | 'chart', id: string }>} */
    const parts = [];
    /** @type {DiagramKinds} */
    const kinds = { shapes: 0, smartart: 0, chart: 0, code: 0 };
    /** @type {string[]} */
    const drawn = [];
    const renderOptions = {
      smartArt: options.smartArt !== false,
      ...(options.smartArtStyle ? { smartArtStyle: options.smartArtStyle } : {}),
      nativeCharts: options.nativeCharts !== false,
      newPartId: () => crypto.randomUUID(),
      ...(extent ? { maxDrawingCx: extent.cx, maxDrawingCy: extent.cy } : {}),
    };
    const found = replaceDiagramBlocks(ast, (source, block, cellShare) => {
      let fragment;
      try {
        // In a table cell with a width, the cell's share of the text width (the core's default width
        // when the page gave none), as the Lua bridge's --cell-width does.
        const cellOptions =
          cellShare === undefined
            ? renderOptions
            : { ...renderOptions, maxDrawingCx: cellDrawingWidth(renderOptions.maxDrawingCx ?? DOCX_TEXT_WIDTH_DEFAULT_EMU, cellShare) };
        const result = renderDiagram(source, cellOptions);
        warnings.push(...result.metadata.warnings);
        parts.push(...result.parts);
        kinds[result.kind] += 1;
        fragment = result.fragment;
        if (options.markSources || options.diagramSource !== false) fragment += sourceMark(drawn.push(source) - 1);
      } catch (err) {
        if (err instanceof DiagramTooLargeError) {
          // Deliberate fallback, as in the CLI: a visible note, the rest of the document converts.
          warnings.push(err.message);
          kinds.shapes += 1;
          fragment = buildDiagramTooLargeNoteXml(err);
          if (options.markSources || options.diagramSource !== false) fragment += sourceMark(drawn.push(source) - 1);
        } else {
          // As in the CLI, a diagram the core cannot read stays as its source code, with a warning.
          warnings.push(`diagram left as code: ${err instanceof Error ? err.message : String(err)}`);
          kinds.code += 1;
          return block;
        }
      } finally {
        counted();
      }
      return { t: 'RawBlock', c: ['openxml', fragment] };
    }, extent?.cx ?? DOCX_TEXT_WIDTH_DEFAULT_EMU);

    onProgress('write');
    const pandocOptions = { from: 'json', to: 'docx', 'output-file': 'output.docx', 'reference-doc': 'reference.docx', filters: [CALLOUTS_FILTER, CROSSREFS_FILTER, CITATIONS_FILTER, CRITIC_FILTER, PAGE_BREAKS_FILTER, CODE_FILTER] };
    if (options.toc) Object.assign(pandocOptions, { toc: true, 'toc-depth': 3 });
    const written = pandoc.convert(pandocOptions, JSON.stringify(ast), {
      ...resourceFiles(options),
      'reference.docx': reference.bytes,
      [CALLOUTS_FILTER]: assets.calloutsFilter,
      [CROSSREFS_FILTER]: assets.crossrefsFilter,
      [CITATIONS_FILTER]: assets.citationsFilter,
      [CRITIC_FILTER]: assets.criticFilter,
      [CODE_FILTER]: assets.codeFilter,
      [PAGE_BREAKS_FILTER]: assets.pageBreaksFilter,
    });
    if (!written.output || written.output.length === 0) throw new Error(written.stderr.trim() || 'Pandoc wrote no document');
    warnings.push(...pandocWarnings(written.warnings));

    onProgress('finish');
    const archive = await openZip(written.output);
    postProcessPackage(archive.pkg, { toc: Boolean(options.toc), emojiFont: true });
    const source = memoryPartsSource(parts);
    injectSmartArtIntoPackage(archive.pkg, source);
    injectChartsIntoPackage(archive.pkg, source, storedZip);
    // The add-in ties the marks to their sources itself, through Office.js; a file gets them in its package.
    if (!options.markSources) {
      const sourceFor = (/** @type {string} */ key) => {
        const text = /^\d+$/.test(key) ? drawn[Number(key)] : undefined;
        return text === undefined ? null : { id: newSourceId(), source: text };
      };
      injectDiagramSourcesIntoPackage(archive.pkg, sourceFor, () => crypto.randomUUID());
    }
    return { document: await archive.toBytes(), diagrams: found, kinds, ...(options.markSources ? { sources: drawn } : {}) };
  }

  /**
   * The whole document as slides (ADR 0019), by the CLI's own steps: what the filters settle, the layout, the slides
   * Pandoc writes, the diagrams put in them.
   * @param {any} ast
   * @param {ConvertOptions} options
   * @param {Record<string, string>} names The path the document gives each picture `placePictures()` renamed.
   * @param {string[]} warnings
   * @param {() => void} counted
   * @param {ProgressListener} onProgress
   */
  async function writeDeck(ast, options, names, warnings, counted, onProgress) {
    if (!assets.referencePptx || !assets.deckFilter || !assets.deckMediaFilter) throw new Error('this converter was started without what a .pptx needs');
    const settled = pandoc.convert({ from: 'json', to: 'json', filters: [DECK_FILTER] }, JSON.stringify(ast), {
      [DECK_FILTER]: assets.deckFilter,
      [CRITIC_FILTER]: assets.criticFilter,
      [CALLOUTS_FILTER]: assets.calloutsFilter,
      [EQUATIONS_FILTER]: assets.equationsFilter,
      [CROSSREFS_FILTER]: assets.crossrefsFilter,
      [CITATIONS_FILTER]: assets.citationsFilter,
    });
    if (!settled.stdout) throw new Error(settled.stderr.trim() || 'Pandoc could not read the document');
    warnings.push(...pandocWarnings(settled.warnings));
    const resources = options.resources ?? {};
    const deck = await buildDeck(JSON.parse(settled.stdout), {
      run: pandoc.convert,
      open: openZip,
      referenceDeck: assets.referencePptx,
      mediaFilter: assets.deckMediaFilter,
      picture(src) {
        const data = Object.hasOwn(resources, src) ? resources[src] : undefined;
        if (!data) {
          // A file nobody gave is among `missingPictures`; anything else is an address, never fetched.
          if (!options.pictures || !namesFile(src)) warnings.push(`image not included (no file or URL is read here): ${src.slice(0, 200)}`);
          return null;
        }
        const name = names[src] ?? src;
        try {
          checkedPictureType(data);
        } catch (err) {
          if (!(err instanceof PictureRefused)) throw err;
          warnings.push(`image not in the slides (${err.message}): ${name.slice(0, 200)}`);
          return null;
        }
        return { data, name };
      },
      onDiagram: counted,
      onWrite: () => onProgress('write'),
    });
    onProgress('finish');
    warnings.push(...pandocWarnings(deck.written.warnings ?? []), ...deck.problems.map((p) => (p.diagram === undefined ? p.message : `diagram ${p.diagram}: ${p.message}`)));
    return { document: deck.document, diagrams: deck.diagramCount, slides: deck.slideCount };
  }

  /** A Markdown of diagrams only (ADR 0010): one slide per diagram, titled with the heading before it. */
  async function writePptx(markdown, options, total, onProgress) {
    onProgress('read');
    let done = 0;
    onProgress('diagrams', { done, total });
    const result = await exportPptxParts(markdown, {
      title: options.title ?? 'md2nativedocx',
      fragmentProvider: async (text, area) => {
        try {
          return await coreBridgeProvider(text, area);
        } finally {
          done += 1;
          onProgress('diagrams', { done, total });
        }
      },
    });
    onProgress('write');
    const document = await deflatedZip(result.parts.map((part) => [part.name, part.content]));
    onProgress('finish');
    return { document, slides: result.slideCount, warnings: result.warnings };
  }

  /**
   * One draw.io page per diagram (ADR 0020), named after the heading before it; the rest of the Markdown is left out, as
   * in the CLI, whose module this is. No Pandoc.
   */
  function writeDrawio(markdown, options, onProgress) {
    onProgress('read');
    const blocks = extractMermaidBlocks(markdown);
    if (blocks.length === 0) throw new Error('No diagram found: a .drawio file holds diagrams only.');
    onProgress('diagrams', { done: 0, total: blocks.length });
    const { document, problems } = drawioDocument(blocks, { fallbackName: options.title });
    onProgress('diagrams', { done: blocks.length, total: blocks.length });
    onProgress('write');
    const bytes = new TextEncoder().encode(document);
    onProgress('finish');
    return { document: bytes, sources: blocks.map((block) => block.text), warnings: problems.map((p) => `diagram ${p.diagram} (${p.page}): ${p.message}`) };
  }

  /**
   * Flowcharts as ODF shapes (other types become a note, as in the CLI); Pandoc writes the whole `.odt`.
   * `drawnStyles`: the automatic styles of drawings already in `ast` (a `.drawio` file's pages).
   */
  function writeOdt(ast, options, warnings, counted, onProgress, drawnStyles = []) {
    if (takeHeaderFooterMeta(ast) !== null) {
      warnings.push('headertext, footertext, page-numbering and titlepage are not written in a .odt yet; the page is numbered as usual');
    }
    /** @type {string[]} */
    const styles = [...drawnStyles];
    let index = 0;
    const found = replaceDiagramBlocks(ast, (source, block, cellShare) => {
      index += 1;
      // The Lua filter's prefixes: unique per diagram, so their styles and shape names never collide.
      const idPrefix = `md2n${index}`;
      let rendered;
      try {
        const result = renderDiagramOdf(source, {
          idPrefix,
          maxDrawingCx: cellShare === undefined ? ODT_DRAWING_EXTENT.cx : cellDrawingWidth(ODT_DRAWING_EXTENT.cx, cellShare),
          maxDrawingCy: ODT_DRAWING_EXTENT.cy,
        });
        warnings.push(...result.metadata.warnings);
        rendered = result;
      } catch (err) {
        if (err instanceof DiagramTooLargeError) {
          warnings.push(err.message);
          rendered = buildOdfDiagramTooLargeNote(err, idPrefix);
        } else {
          warnings.push(`diagram left as code: ${err instanceof Error ? err.message : String(err)}`);
          return block;
        }
      } finally {
        counted();
      }
      styles.push(...rendered.automaticStyles);
      return { t: 'RawBlock', c: ['opendocument', rendered.fragment] };
    });
    if (styles.length > 0) {
      ast.meta['md2n-automatic-styles'] = { t: 'MetaList', c: styles.map((style) => ({ t: 'MetaInlines', c: [{ t: 'RawInline', c: ['opendocument', style] }] })) };
    }

    onProgress('write');
    const pandocOptions = {
      from: 'json',
      to: 'odt',
      'output-file': 'output.odt',
      'reference-doc': 'reference.odt',
      template: 'md2nativedocx.opendocument',
      filters: [CALLOUTS_FILTER, CROSSREFS_FILTER, CITATIONS_FILTER, CRITIC_FILTER, PAGE_BREAKS_FILTER],
    };
    if (options.toc) Object.assign(pandocOptions, { toc: true, 'toc-depth': 3 });
    const written = pandoc.convert(pandocOptions, JSON.stringify(ast), {
      ...resourceFiles(options),
      'reference.odt': assets.referenceOdt,
      'md2nativedocx.opendocument': assets.odtTemplate,
      [CALLOUTS_FILTER]: assets.calloutsFilter,
      [CROSSREFS_FILTER]: assets.crossrefsFilter,
      [CITATIONS_FILTER]: assets.citationsFilter,
      [CRITIC_FILTER]: assets.criticFilter,
      [PAGE_BREAKS_FILTER]: assets.pageBreaksFilter,
    });
    if (!written.output || written.output.length === 0) throw new Error(written.stderr.trim() || 'Pandoc wrote no document');
    warnings.push(...pandocWarnings(written.warnings));
    onProgress('finish');
    return { document: written.output, diagrams: found };
  }
}
