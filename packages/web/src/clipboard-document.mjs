/**
 * "Copy for Word": the whole document as clipboard HTML that Word pastes with its diagrams as native shapes
 * (`@md2nativedocx/clipboard`, VML inside HTML). Pandoc writes the HTML from the same AST as the `.docx`;
 * each diagram block becomes the VML of its shapes, rendered without SmartArt or native charts, which
 * cannot travel through pasted HTML.
 *
 * Nothing pasted may make Word reach outside the document: the only images are those whose bytes the caller has
 * (the pictures given to the site, `picturesForWord` in pictures.mjs); the others, and raw HTML from the Markdown, are
 * left out (an `<img src>` or an `<iframe>` would be fetched by Word when it pastes), each with a warning. In the
 * `.docx`, Pandoc likewise fetches no image here and drops raw HTML.
 */

import { renderDiagram, DiagramTooLargeError, buildDiagramTooLargeNoteXml } from '@md2nativedocx/core';
// Private package of the same monorepo (not on npm), built before the site.
import { clipboardHtml, fragmentToVml } from '../../clipboard/dist/index.js';
import { replaceDiagramBlocks } from './diagram-blocks.mjs';

/** Word reads table borders from the HTML; Pandoc's HTML has none without a style sheet. */
const TABLE_CSS = 'table{border-collapse:collapse}th,td{border:solid #A6A6A6 1.0pt;padding:2pt 5pt;vertical-align:top}th{background:#F2F2F2}';
/** Word's Caption, for a document that lacks the style: without it Word makes one from HTML's defaults, in Times. */
const CAPTION_CSS =
  'p.MsoCaption{mso-style-priority:35;mso-style-unhide:no;mso-style-qformat:yes;mso-style-next:Normal;margin:0cm 0cm 10.0pt 0cm;font-size:9.0pt;font-style:italic;color:#44546A;' +
  'mso-ascii-theme-font:minor-latin;mso-hansi-theme-font:minor-latin;mso-fareast-theme-font:minor-fareast;mso-bidi-theme-font:minor-bidi}';

/**
 * Replaces images and raw HTML in a Pandoc AST, in place: an image by its description, raw HTML by nothing.
 * @param {{ blocks: unknown[] }} ast
 * @param {string[]} warnings Receives one line per kind of thing left out.
 * @param {(source: string) => string | null | undefined} [keepImage] The address to write for an image the caller has
 *   read itself (the PDF, ADR 0022 §D; the site's pictures), `undefined` to leave it out, `null` to leave it out when the
 *   caller says why itself. Default: every image is left out.
 * @returns {{ images: number, raw: number }} How many of each, left out.
 */
export function removeExternalContent(ast, warnings, keepImage = () => undefined) {
  let images = 0;
  let raw = 0;
  const visit = (node) => {
    if (Array.isArray(node)) {
      const out = [];
      for (const item of node) {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          if (item.t === 'Image' && Array.isArray(item.c)) {
            const [[id, classes, attributes], description, [source, title]] = item.c;
            const kept = keepImage(source);
            if (typeof kept === 'string') {
              // Its size only: any other attribute (`srcset`, `style`) could name or style something else.
              const size = attributes.filter(([name]) => name === 'width' || name === 'height');
              out.push({ t: 'Image', c: [[id, classes, size], visit(description), [kept, title]] });
              continue;
            }
            if (kept === undefined) images += 1;
            out.push(...visit(item.c[1])); // the description's inlines
            continue;
          }
          if ((item.t === 'RawBlock' || item.t === 'RawInline') && Array.isArray(item.c) && !isPageBreak(item)) {
            raw += 1;
            continue;
          }
        }
        out.push(visit(item));
      }
      return out;
    }
    if (node === null || typeof node !== 'object') return node;
    for (const key of Object.keys(node)) node[key] = visit(node[key]);
    return node;
  };
  ast.blocks = visit(ast.blocks);
  if (images > 0) warnings.push(`copy for Word: ${images} image(s) left out (a pasted image would be fetched by Word), their description kept`);
  if (raw > 0) warnings.push(`copy for Word: ${raw} piece(s) of raw HTML or other raw markup left out`);
  return { images, raw };
}

/** Word's own page break, as it writes it on the clipboard. */
const WORD_PAGE_BREAK = '<br clear="all" style="mso-special-character:line-break;page-break-before:always">';

/** `\newpage` or `\pagebreak` alone in its paragraph, which `pagebreaks.lua` writes as a page break. @param {any} block */
function isPageBreak(block) {
  return block?.t === 'RawBlock' && (block.c[0] === 'tex' || block.c[0] === 'latex') && /^\s*\\(?:newpage|pagebreak)\s*$/.test(block.c[1]);
}

/** The page breaks of a list of blocks, in quotations, lists and divs too, as Word's HTML. @param {any} node @returns {any} */
function withWordPageBreaks(node) {
  if (Array.isArray(node)) return node.map(withWordPageBreaks);
  if (node === null || typeof node !== 'object') return node;
  if (isPageBreak(node)) return { t: 'RawBlock', c: ['html', WORD_PAGE_BREAK] };
  for (const key of Object.keys(node)) node[key] = withWordPageBreaks(node[key]);
  return node;
}

/**
 * Pandoc's HTML with the paragraph styles Word maps to its own. Only Pandoc's own tags match: text is escaped
 * (`&lt;p&gt;`), and raw HTML was taken out.
 *
 * - A `<p>` without a class becomes "Normal (Web)", in Times New Roman: marked as Word's Normal instead.
 * - A caption is marked as Word's Caption; a picture and its `<figcaption>` would otherwise paste as one paragraph.
 * - Word drops a plain space right after a picture. Written as Word writes its own, it pastes as that plain space
 *   (`&#32;` would too, but the browser makes it a plain space on its way to the clipboard).
 * @param {string} html
 */
export function withWordStyles(html) {
  return html
    .replace(/(<div data-md2n-caption="1">\n)<p>/g, '$1<p class=MsoCaption>')
    .replace(/(<figure[^>]*>\n)(<img\s[^>]*>|[^<\n][^\n]*)(?=\n<figcaption)/g, '$1<p>$2</p>')
    .replace(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/g, (_, caption) =>
      /^\s*<p>/.test(caption) ? caption.replace(/<p>/g, '<p class=MsoCaption>') : `<p class=MsoCaption>${caption}</p>`,
    )
    .replace(/(<img\s[^>]*>) /g, '$1<span style="mso-spacerun:yes">&nbsp;</span>')
    .replace(/<p>/g, '<p class=MsoNormal>');
}

/**
 * The clipboard document for a Pandoc AST. The AST is modified: pass a copy.
 *
 * @param {{ blocks: unknown[], meta: Record<string, unknown> }} ast
 * @param {(options: Record<string, unknown>, stdin: string) => { stdout: string, stderr: string }} runPandoc
 * @param {(source: string) => string | null | undefined} [keepImage] See {@link removeExternalContent}.
 * @returns {{ html: string, warnings: string[] }}
 */
export function clipboardDocument(ast, runPandoc, keepImage) {
  const { request, finish } = clipboardRequest(ast, keepImage);
  return finish(runPandoc(...request));
}

/**
 * {@link clipboardDocument} in two steps, for a Pandoc that answers later (preview-engine.mjs's `copy`): what
 * to ask it, and what to make of its answer. The AST is modified: pass a copy.
 *
 * @param {{ blocks: unknown[], meta: Record<string, unknown> }} ast
 * @param {(source: string) => string | null | undefined} [keepImage] See {@link removeExternalContent}.
 * @returns {{ request: [Record<string, unknown>, string], finish: (written: { stdout: string, stderr: string }) => { html: string, warnings: string[] } }}
 */
export function clipboardRequest(ast, keepImage) {
  /** @type {string[]} */
  const warnings = [];
  removeExternalContent(ast, warnings, keepImage);
  ast.blocks = withWordPageBreaks(ast.blocks);
  /** @type {string[]} */
  const rules = [];
  let index = 0;
  replaceDiagramBlocks(ast, (source, block) => {
    index += 1;
    let fragment;
    try {
      fragment = renderDiagram(source, { smartArt: false, nativeCharts: false }).fragment;
    } catch (err) {
      // The .docx side already reports why a diagram is a note or stays as code: no second warning.
      if (err instanceof DiagramTooLargeError) fragment = buildDiagramTooLargeNoteXml(err);
      else return block;
    }
    const vml = fragmentToVml(fragment, { idPrefix: `md2n${index}` });
    rules.push(...vml.rules);
    for (const w of vml.warnings) if (!warnings.includes(`copy for Word: ${w}`)) warnings.push(`copy for Word: ${w}`);
    return { t: 'RawBlock', c: ['html', vml.html] };
  });
  return {
    // MathML: Word pastes it as equations it can edit. No line wrapping: the space after a
    // picture must be one (withWordStyles).
    request: [{ from: 'json', to: 'html', wrap: 'none', 'html-math-method': { method: 'mathml' } }, JSON.stringify(ast)],
    finish(written) {
      if (!written.stdout && written.stderr) throw new Error(written.stderr.trim());
      return { html: clipboardHtml(withWordStyles(written.stdout), rules, { css: TABLE_CSS + CAPTION_CSS }), warnings };
    },
  };
}
