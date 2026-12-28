/**
 * The live preview: Markdown to the HTML of the document the converter writes, refreshed while the person
 * types. No DOM here: the page runs it in its Web Worker, next to the converter, the tests under Node.
 *
 * The same first pass as the `.docx` ({@link readMarkdown}: diagram fences repaired, CriticMarkup marked,
 * cross-references wrapped, the document's language set), then Pandoc writes HTML with the filters the
 * `.docx` runs, as "Copy for Word" does: callouts as coloured boxes, captions and references as text,
 * revisions as underline and strike-through. Each diagram is drawn as SVG from the core's own output
 * (`@md2nativedocx/clipboard`): its shapes, or for a SmartArt the drawing the core pre-renders for Word, so
 * the preview shows what Word receives. A native chart is shown as the shapes the core draws from the same
 * data.
 *
 * To follow typing in a long document, the work is cut by section (preview-sections.mjs):
 * - {@link Previewer.sections}: each section read and written on its own, kept while its text does not change.
 *   Typing in one section costs that section, whatever the document's length.
 * - {@link Previewer.whole}: the whole document read and written once, each section in a fenced div, which numbers footnotes,
 *   citations and cross-references across the document as the `.docx` does. The page asks for it when the
 *   person pauses, for a document that has any.
 * The front matter's title block (title, subtitle, authors, date, abstract), which the `.docx` shows above the
 * text, comes first as a section of its own at line 0, written by Pandoc from {@link TITLE_TEMPLATE}.
 * Both wrap each section in an element `class="md2n-section" data-line="N" data-key="K"` (a `<section>` when
 * it starts with a heading, a `<div>` otherwise, as Pandoc writes them): its first line in the
 * Markdown, for the page to keep the editor and the preview at the same place, and its key, for the page to
 * replace only the sections that changed. A key is a digest of the text: letters and digits only.
 *
 * Nothing the Markdown says may make the preview reach outside the page, run anything or style the page
 * around it: raw HTML and images are left out as in "Copy for Word" (`removeExternalContent`); the page
 * shows the result in a frame of its own whose policy allows no script and no request (preview.html), VS Code
 * in a webview whose policy allows only its own script.
 *
 * Pandoc is whatever runner it is given: `pandoc.wasm`, which answers at once (the site),
 * or the Pandoc program run as a process, which answers later (the VS Code extension); hence the promises.
 */

import { renderDiagram, DiagramTooLargeError, buildDiagramTooLargeNoteXml } from '@md2nativedocx/core';
// Private package of the same monorepo (not on npm), built before the site.
import { fragmentToSvg, smartArtToSvg } from '../../clipboard/dist/index.js';
import { clipboardRequest, removeExternalContent } from './clipboard-document.mjs';
import { replaceDiagramBlocks } from './diagram-blocks.mjs';
import { CALLOUTS_FILTER, CITATIONS_FILTER, CRITIC_FILTER, CROSSREFS_FILTER, PAGE_BREAKS_FILTER, prepareMarkdown, readRequest, readResult } from './engine.mjs';
import { repairDiagramInput } from './diagram-input.mjs';
import { splitSections } from './preview-sections.mjs';

/**
 * @typedef {object} PreviewOptions
 * @property {boolean} [smartArt] Show as SmartArt the diagrams that become one in the `.docx` (default `true`).
 * @property {string} [smartArtStyle] The SmartArt look, as in the converter's options.
 * @property {string} [lang] The document's language when the Markdown sets none.
 * @property {boolean} [mark] Read `==text==` as highlighted text.
 * @property {(source: string) => string | undefined} [keepImage] The address to write for an image the caller has read
 *   itself, `undefined` to leave it out. Default: every image is left out.
 * @property {string} [imagesKey] Changes whenever `keepImage` may answer otherwise, or the images it names change.
 *
 * @typedef {object} PreviewSection
 * @property {string} key Changes when, and only when, the section's HTML may change.
 * @property {number} line The section's first line in the Markdown, from 0.
 * @property {string} [html] The section's element (`class="md2n-section" data-line="…" data-key="…"`); absent for a
 *   section the page already shows (its key is in `known`).
 *
 * @typedef {object} Previewer
 * @property {(markdown: string, options?: PreviewOptions, known?: ReadonlySet<string>) => Promise<PreviewSection[]>} sections
 * @property {(markdown: string, options?: PreviewOptions) => Promise<string>} whole
 * @property {(markdown: string, options?: PreviewOptions) => Promise<{ html: string, text: string, warnings: string[] }>} copy
 *   The whole document's "Copy for Word" form (clipboard-document.mjs), as the converter writes it with a `.docx`.
 * @property {(markdown: string, options?: PreviewOptions) => Promise<PrintedDocument>} print The document as `whole`
 *   writes it, with what a file made from it must report (the PDF of `packages/cli`, ADR 0022).
 * @property {(source: string, options?: PreviewOptions) => DrawnDiagram} diagram One diagram alone, for an editor of it.
 *
 * @typedef {{ html: string, warnings: string[], empty?: boolean, error?: string }} DrawnDiagram `empty`: the core ignored every
 *   line, with a warning for each, and drew nothing; `error`: why it does not draw it at all.
 *
 * @typedef {object} PrintedDocument
 * @property {string} html
 * @property {Record<string, any>} meta The document's metadata, as Pandoc read it.
 * @property {DrawnDiagram[]} diagrams Each diagram, in document order.
 * @property {number} images Images left out, their description kept.
 * @property {number} raw Pieces of raw HTML or other raw markup left out.
 * @property {string[]} warnings What was repaired on the way (a diagram without its fence).
 *
 * @typedef {{ convert: (options: Record<string, unknown>, stdin: string, files?: Record<string, string>) =>
 *   PandocAnswer | Promise<PandocAnswer> }} PreviewPandoc
 *   Pandoc for the preview: `pandoc.wasm` (engine.mjs's `PandocRunner`) or a process. `options` are
 *   `pandoc.wasm`'s (`from`, `to`, `filters`, `html-math-method`); `files` holds the filters by name.
 * @typedef {{ stdout: string, stderr: string, warnings?: any[] }} PandocAnswer
 */

/**
 * The front matter fields the `.docx` shows above the text, as Pandoc's Word writer does: Title, Subtitle,
 * one Author paragraph per author, Date, then Abstract Title and Abstract. `lang` is kept for Pandoc's own
 * translation of the abstract's title when `abstract-title` is not given.
 */
const TITLE_FIELDS = ['title', 'subtitle', 'author', 'date', 'abstract', 'abstract-title', 'lang'];

/** Pandoc's template for the title block: only these fields, never the body. */
export const TITLE_TEMPLATE_NAME = 'md2n-title-block.html';
export const TITLE_TEMPLATE = [
  '$if(title)$<p class="md2n-title">$title$</p>',
  '$endif$$if(subtitle)$<p class="md2n-subtitle">$subtitle$</p>',
  '$endif$$for(author)$<p class="md2n-author">$author$</p>',
  '$endfor$$if(date)$<p class="md2n-date">$date$</p>',
  '$endif$$if(abstract)$<p class="md2n-abstract-title">$abstract-title$</p>',
  '<div class="md2n-abstract">$abstract$</div>',
  '$endif$',
].join('\n');

/** A metadata value the Word writer shows as text: inlines, a string or blocks (not a map or a list). */
function isTextValue(value) {
  return value?.t === 'MetaInlines' || value?.t === 'MetaString' || value?.t === 'MetaBlocks';
}

/**
 * The document's writing direction as its `dir:` sets it, `rtl` or `ltr`, or `undefined` when it sets none. Under
 * `dir: rtl` Pandoc's Word writer makes every paragraph and table right-to-left; each section of the preview
 * carries the same direction, so an Arabic or Hebrew document reads there as it does in Word.
 * @param {Record<string, any>} meta
 * @returns {'rtl' | 'ltr' | undefined}
 */
export function documentDirection(meta) {
  const value = meta?.dir;
  const text =
    value?.t === 'MetaString' ? String(value.c) : value?.t === 'MetaInlines' ? value.c.map((/** @type {any} */ i) => (i.t === 'Str' ? i.c : '')).join('') : '';
  const dir = text.trim().toLowerCase();
  return dir === 'rtl' || dir === 'ltr' ? dir : undefined;
}

/** A section's `dir` attribute, as Pandoc writes a Div's (an empty list when the document sets no direction). */
function directionAttributes(meta) {
  const dir = documentDirection(meta);
  return dir ? [['dir', dir]] : [];
}

/**
 * The title block's metadata, cleaned like the body (`removeExternalContent`: no image, no raw HTML) and
 * shaped as the `.docx` shows it: an author written as a map (`name:`, `affiliation:`) is left out, as the
 * Word writer leaves it out; a one-line abstract becomes a paragraph, as in Word's Abstract style.
 * @param {Record<string, any>} meta
 * @returns {Record<string, any>}
 */
function titleMeta(meta) {
  /** @type {Record<string, any>} */
  const kept = {};
  for (const field of TITLE_FIELDS) {
    const value = meta[field];
    if (field === 'author') {
      const authors = (value?.t === 'MetaList' ? value.c : [value]).filter(isTextValue);
      if (authors.length > 0) kept.author = { t: 'MetaList', c: authors };
    } else if (isTextValue(value)) kept[field] = value;
  }
  const abstract = kept.abstract;
  if (abstract && abstract.t !== 'MetaBlocks') {
    const inlines = abstract.t === 'MetaString' ? [{ t: 'Str', c: abstract.c }] : abstract.c;
    kept.abstract = { t: 'MetaBlocks', c: [{ t: 'Para', c: inlines }] };
  }
  // removeExternalContent walks `blocks`; the values here are cleaned in place.
  removeExternalContent({ blocks: Object.values(kept) }, []);
  return kept;
}

/** The text of an error, escaped for HTML. */
function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

/** A short, stable digest of a string, for cache keys the page compares. */
function digest(text) {
  let a = 0x811c9dc5;
  let b = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = (Math.imul(b, 31) + c) >>> 0;
  }
  return `${a.toString(36)}${b.toString(36)}${text.length.toString(36)}`;
}

/** Keeps what the last call used, drops the rest: memory follows the document, not the session. */
class Generations {
  constructor() {
    this.current = new Map();
    this.next = new Map();
  }
  get(key) {
    const value = this.next.get(key) ?? this.current.get(key);
    if (value !== undefined) this.next.set(key, value);
    return value;
  }
  set(key, value) {
    this.next.set(key, value);
  }
  turn() {
    this.current = this.next;
    this.next = new Map();
  }
}

/**
 * @param {PreviewPandoc} pandoc
 * @param {{ calloutsFilter: string, crossrefsFilter: string, criticFilter: string, citationsFilter: string, equationsFilter: string, pageBreaksFilter: string }} assets The filters the converter runs.
 * @returns {Previewer}
 */
export function createPreviewer(pandoc, assets) {
  /** A section's HTML, by its key. */
  const written = new Generations();
  /** The title block's HTML (`''` when the front matter has none), by its key. */
  const titles = new Generations();
  /** A diagram as drawn, by its source and options. */
  const drawings = new Generations();
  /** Ids of diagrams drawn by this previewer, unique across previews: a kept drawing keeps its own. */
  let serial = 0;

  const filters = [CALLOUTS_FILTER, CROSSREFS_FILTER, CITATIONS_FILTER, CRITIC_FILTER, PAGE_BREAKS_FILTER];
  const filterFiles = {
    [CALLOUTS_FILTER]: assets.calloutsFilter,
    [CROSSREFS_FILTER]: assets.crossrefsFilter,
    [CITATIONS_FILTER]: assets.citationsFilter,
    [CRITIC_FILTER]: assets.criticFilter,
    [PAGE_BREAKS_FILTER]: assets.pageBreaksFilter,
  };
  /**
   * One diagram as preview HTML: its SVG, or its source and why it stays code (as in the `.docx`).
   * @returns {DrawnDiagram}
   */
  function drawDiagram(source, options) {
    const idPrefix = `d${serial}`;
    serial += 1;
    try {
      const result = renderDiagram(source, {
        smartArt: options.smartArt !== false,
        ...(options.smartArtStyle ? { smartArtStyle: options.smartArtStyle } : {}),
        nativeCharts: false,
        newPartId: () => idPrefix,
      });
      const part = result.kind === 'smartart' ? result.parts.find((p) => p.kind === 'smartart' && p.drawingXml) : undefined;
      const html = part ? smartArtToSvg(result.fragment, /** @type {string} */ (part.drawingXml), { idPrefix }).html : fragmentToSvg(result.fragment, { idPrefix }).html;
      return { html, warnings: result.metadata.warnings, empty: result.kind === 'shapes' && !result.fragment.includes('<wps:wsp') };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const html =
        err instanceof DiagramTooLargeError
          ? fragmentToSvg(buildDiagramTooLargeNoteXml(err), { idPrefix }).html
          : `<pre class="md2n-source"><code>${escapeHtml(source)}</code></pre><p class="md2n-error">${escapeHtml(message)}</p>`;
      return { html, warnings: [], error: message };
    }
  }

  /**
   * Images and raw HTML out (but the images `keepImage` gives an address), each diagram replaced by its drawing.
   * @returns {{ images: number, raw: number, diagrams: DrawnDiagram[] }}
   */
  function prepareAst(ast, options) {
    const left = removeExternalContent(ast, [], options.keepImage);
    /** @type {DrawnDiagram[]} */
    const diagrams = [];
    const optionsKey = `${options.smartArt !== false}|${options.smartArtStyle ?? ''}`;
    replaceDiagramBlocks(ast, (source) => {
      const key = `${optionsKey}\n${source}`;
      let drawn = drawings.get(key);
      if (drawn === undefined) {
        drawn = drawDiagram(source, options);
        drawings.set(key, drawn);
      }
      diagrams.push(drawn);
      return { t: 'RawBlock', c: ['html', `<div class="md2n-figure">${drawn.html}</div>`] };
    });
    return { ...left, diagrams };
  }

  /**
   * The Markdown cut into sections (preview-sections.mjs), each with its key: a digest of what Pandoc reads
   * for it alone, its own lines with the front matter and the definitions, and of the options.
   */
  function cut(input, options) {
    const { markdown } = prepareMarkdown(input);
    const split = splitSections(markdown);
    const optionsKey = JSON.stringify([options.lang ?? '', Boolean(options.mark), options.smartArt !== false, options.smartArtStyle ?? '', options.imagesKey ?? '']);
    const sections = split.sections.map((section) => {
      const alone = `${split.frontMatter}${section.text}\n\n${split.definitions}\n`;
      return { ...section, alone, key: digest(`${optionsKey}\n${alone}`) };
    });
    const title = split.frontMatter ? { line: 0, key: digest(`title\n${optionsKey}\n${split.frontMatter}`) } : undefined;
    return { ...split, sections, title };
  }

  /** @param {Record<string, unknown>} [extra] More of Pandoc's options (the title block's template). */
  async function writeHtml(ast, extra = {}, files = {}) {
    const out = await pandoc.convert({ from: 'json', to: 'html', 'html-math-method': { method: 'mathml' }, filters, ...extra }, JSON.stringify(ast), { ...filterFiles, ...files });
    if (!out.stdout && out.stderr) throw new Error(out.stderr.trim());
    return out.stdout;
  }

  /** The attributes of a section's `Div`: its first line and its key (digits and letters, see `digest`). */
  function sectionAttributes(section) {
    return `.md2n-section data-line="${section.line}" data-key="${section.key}"`;
  }

  /** Pandoc's AST of prepared Markdown, as every output reads it (engine.mjs). */
  async function read(markdown, options) {
    return readResult(await pandoc.convert(...readRequest(assets, markdown, options)), options, []);
  }

  /**
   * The title block as a section (`md2n-section md2n-title-block`), or `''` when the front matter has none
   * of its fields.
   */
  async function titleBlock(frontMatter, title, options) {
    let html = titles.get(title.key);
    if (html === undefined) {
      const ast = await read(frontMatter, options);
      const meta = titleMeta(ast.meta);
      const written = Object.keys(meta).some((field) => field !== 'lang' && field !== 'abstract-title')
        ? (await writeHtml({ ...ast, meta, blocks: [] }, { standalone: true, template: TITLE_TEMPLATE_NAME }, { [TITLE_TEMPLATE_NAME]: TITLE_TEMPLATE })).trim()
        : '';
      const dir = documentDirection(ast.meta);
      // The key is a digest, the line a number, the direction `rtl` or `ltr`: nothing to escape.
      html = written
        ? `<div class="md2n-section md2n-title-block" data-line="${title.line}" data-key="${title.key}"${dir ? ` dir="${dir}"` : ''}>\n${written}\n</div>\n`
        : '';
      titles.set(title.key, html);
    }
    return html;
  }

  /**
   * The whole document, numbered across its sections as the `.docx` is.
   * @returns {Promise<{ html: string, meta: Record<string, any>, diagrams: DrawnDiagram[], images: number, raw: number }>}
   */
  async function drawWhole(input, options) {
    // One reading of the whole document, each section in a fenced div: Pandoc numbers across all of them.
    const { frontMatter, sections, openFence, openDivs, title } = cut(input, options);
    const titleHtml = title ? await titleBlock(frontMatter, title, options) : '';
    titles.turn();
    if (sections.length === 0) {
      const meta = frontMatter ? (await read(frontMatter, options)).meta : {};
      return { html: titleHtml, meta, diagrams: [], images: 0, raw: 0 };
    }
    const last = sections.length - 1;
    const markdown =
      frontMatter +
      sections
        .map((section, i) => {
          // What the person left open runs to the end of the document, as Pandoc reads it: closed before the section.
          const close = i === last ? `${openFence ? `\n${openFence}` : ''}${'\n:::'.repeat(openDivs)}` : '';
          return `::: {${sectionAttributes(section)}}\n${section.text}${close}\n:::\n`;
        })
        .join('\n');
    const ast = await read(markdown, options);
    const prepared = prepareAst(ast, options);
    const direction = directionAttributes(ast.meta);
    for (const block of ast.blocks) if (block.t === 'Div' && block.c[0][1].includes('md2n-section')) block.c[0][2].push(...direction);
    const html = await writeHtml(ast);
    drawings.turn();
    return { html: titleHtml + html, meta: ast.meta, ...prepared };
  }

  return {
    diagram: (source, options = {}) => drawDiagram(source, options),

    async sections(input, options = {}, known = new Set()) {
      /** @type {PreviewSection[]} */
      const out = [];
      const { frontMatter, sections, title } = cut(input, options);
      if (title) {
        if (known.has(title.key)) out.push({ key: title.key, line: title.line });
        else {
          const html = await titleBlock(frontMatter, title, options);
          if (html) out.push({ key: title.key, line: title.line, html });
        }
      }
      // One section after the other: a process runner would otherwise start as many Pandocs at once.
      for (const section of sections) {
        if (known.has(section.key)) {
          out.push({ key: section.key, line: section.line });
          continue;
        }
        let html = written.get(section.key);
        if (html === undefined) {
          const ast = await read(section.alone, options);
          // Numbered per section here: the bibliography comes once, with the whole document.
          ast.meta['suppress-bibliography'] = { t: 'MetaBool', c: true };
          prepareAst(ast, options);
          const attributes = [['data-line', String(section.line)], ['data-key', section.key], ...directionAttributes(ast.meta)];
          ast.blocks = [{ t: 'Div', c: [['', ['md2n-section'], attributes], ast.blocks] }];
          html = await writeHtml(ast);
          written.set(section.key, html);
        }
        out.push({ key: section.key, line: section.line, html });
      }
      written.turn();
      titles.turn();
      drawings.turn();
      return out;
    },

    whole: async (input, options = {}) => (await drawWhole(input, options)).html,

    async print(input, options = {}) {
      // `prepareMarkdown`'s own list also names unclosed fences, which the caller reports with their line.
      return { ...(await drawWhole(input, options)), warnings: repairDiagramInput(input).notes };
    },

    async copy(input, options = {}) {
      const { markdown, warnings } = prepareMarkdown(input);
      const { request, finish } = clipboardRequest(await read(markdown, options));
      const [pandocOptions, stdin] = request;
      const { html, warnings: left } = finish(await pandoc.convert({ ...pandocOptions, filters }, stdin, filterFiles));
      return { html, text: markdown, warnings: [...warnings, ...left] };
    },
  };
}
