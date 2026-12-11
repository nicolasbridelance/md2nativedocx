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
import { removeExternalContent } from './clipboard-document.mjs';
import { replaceDiagramBlocks } from './diagram-blocks.mjs';
import { CALLOUTS_FILTER, CITATIONS_FILTER, CRITIC_FILTER, CROSSREFS_FILTER, prepareMarkdown, readRequest, readResult } from './engine.mjs';
import { splitSections } from './preview-sections.mjs';

/**
 * @typedef {object} PreviewOptions
 * @property {boolean} [smartArt] Show as SmartArt the diagrams that become one in the `.docx` (default `true`).
 * @property {string} [smartArtStyle] The SmartArt look, as in the converter's options.
 * @property {string} [lang] The document's language when the Markdown sets none.
 * @property {boolean} [mark] Read `==text==` as highlighted text.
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
 *
 * @typedef {{ convert: (options: Record<string, unknown>, stdin: string, files?: Record<string, string>) =>
 *   PandocAnswer | Promise<PandocAnswer> }} PreviewPandoc
 *   Pandoc for the preview: `pandoc.wasm` (engine.mjs's `PandocRunner`) or a process. `options` are
 *   `pandoc.wasm`'s (`from`, `to`, `filters`, `html-math-method`); `files` holds the filters by name.
 * @typedef {{ stdout: string, stderr: string, warnings?: any[] }} PandocAnswer
 */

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
 * @param {{ calloutsFilter: string, crossrefsFilter: string, criticFilter: string, citationsFilter: string }} assets The filters the converter runs.
 * @returns {Previewer}
 */
export function createPreviewer(pandoc, assets) {
  /** A section's HTML, by its key. */
  const written = new Generations();
  /** A diagram's HTML, by its source and options. */
  const drawings = new Generations();
  /** Ids of diagrams drawn by this previewer, unique across previews: a kept drawing keeps its own. */
  let serial = 0;

  const filters = [CALLOUTS_FILTER, CROSSREFS_FILTER, CITATIONS_FILTER, CRITIC_FILTER];
  const filterFiles = {
    [CALLOUTS_FILTER]: assets.calloutsFilter,
    [CROSSREFS_FILTER]: assets.crossrefsFilter,
    [CITATIONS_FILTER]: assets.citationsFilter,
    [CRITIC_FILTER]: assets.criticFilter,
  };
  /** One diagram as preview HTML: its SVG, or its source and why it stays code (as in the `.docx`). */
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
      return part ? smartArtToSvg(result.fragment, /** @type {string} */ (part.drawingXml), { idPrefix }).html : fragmentToSvg(result.fragment, { idPrefix }).html;
    } catch (err) {
      if (err instanceof DiagramTooLargeError) return fragmentToSvg(buildDiagramTooLargeNoteXml(err), { idPrefix }).html;
      const message = err instanceof Error ? err.message : String(err);
      return `<pre class="md2n-source"><code>${escapeHtml(source)}</code></pre><p class="md2n-error">${escapeHtml(message)}</p>`;
    }
  }

  /** Images and raw HTML out, each diagram replaced by its drawing. */
  function prepareAst(ast, options) {
    removeExternalContent(ast, []);
    const optionsKey = `${options.smartArt !== false}|${options.smartArtStyle ?? ''}`;
    replaceDiagramBlocks(ast, (source) => {
      const key = `${optionsKey}\n${source}`;
      let html = drawings.get(key);
      if (html === undefined) {
        html = drawDiagram(source, options);
        drawings.set(key, html);
      }
      return { t: 'RawBlock', c: ['html', `<div class="md2n-figure">${html}</div>`] };
    });
  }

  /**
   * The Markdown cut into sections (preview-sections.mjs), each with its key: a digest of what Pandoc reads
   * for it alone, its own lines with the front matter and the definitions, and of the options.
   */
  function cut(input, options) {
    const { markdown } = prepareMarkdown(input);
    const split = splitSections(markdown);
    const optionsKey = JSON.stringify([options.lang ?? '', Boolean(options.mark), options.smartArt !== false, options.smartArtStyle ?? '']);
    const sections = split.sections.map((section) => {
      const alone = `${split.frontMatter}${section.text}\n\n${split.definitions}\n`;
      return { ...section, alone, key: digest(`${optionsKey}\n${alone}`) };
    });
    return { ...split, sections };
  }

  async function writeHtml(ast) {
    const out = await pandoc.convert({ from: 'json', to: 'html', 'html-math-method': { method: 'mathml' }, filters }, JSON.stringify(ast), filterFiles);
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

  return {
    async sections(input, options = {}, known = new Set()) {
      /** @type {PreviewSection[]} */
      const out = [];
      // One section after the other: a process runner would otherwise start as many Pandocs at once.
      for (const section of cut(input, options).sections) {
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
          ast.blocks = [{ t: 'Div', c: [['', ['md2n-section'], [['data-line', String(section.line)], ['data-key', section.key]]], ast.blocks] }];
          html = await writeHtml(ast);
          written.set(section.key, html);
        }
        out.push({ key: section.key, line: section.line, html });
      }
      written.turn();
      drawings.turn();
      return out;
    },

    async whole(input, options = {}) {
      // One reading of the whole document, each section in a fenced div: Pandoc numbers across all of them.
      const { frontMatter, sections, openFence, openDivs } = cut(input, options);
      if (sections.length === 0) return '';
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
      prepareAst(ast, options);
      const html = await writeHtml(ast);
      drawings.turn();
      return html;
    },
  };
}
