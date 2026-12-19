/**
 * "Copy for Word": the whole document as clipboard HTML that Word pastes with its diagrams as native shapes
 * (`@md2nativedocx/clipboard`, VML inside HTML). Pandoc writes the HTML from the same AST as the `.docx`;
 * each diagram block becomes the VML of its shapes, rendered without SmartArt or native charts, which
 * cannot travel through pasted HTML.
 *
 * Nothing pasted may make Word reach outside the document: images and raw HTML from the Markdown are left
 * out (an `<img src>` or an `<iframe>` would be fetched by Word when it pastes), each with a warning. In the
 * `.docx`, Pandoc likewise fetches no image here and drops raw HTML.
 */

import { renderDiagram, DiagramTooLargeError, buildDiagramTooLargeNoteXml } from '@md2nativedocx/core';
// Private package of the same monorepo (not on npm), built before the site.
import { clipboardHtml, fragmentToVml } from '../../clipboard/dist/index.js';
import { replaceDiagramBlocks } from './diagram-blocks.mjs';

/** Word reads table borders from the HTML; Pandoc's HTML has none without a style sheet. */
const TABLE_CSS = 'table{border-collapse:collapse}th,td{border:solid #A6A6A6 1.0pt;padding:2pt 5pt;vertical-align:top}th{background:#F2F2F2}';

/**
 * Replaces images and raw HTML in a Pandoc AST, in place: an image by its description, raw HTML by nothing.
 * @param {{ blocks: unknown[] }} ast
 * @param {string[]} warnings Receives one line per kind of thing left out.
 * @param {(source: string) => string | undefined} [keepImage] The address to write for an image the caller has read
 *   itself (the PDF, ADR 0022 §D), `undefined` to leave it out. Default: every image is left out.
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
            if (kept !== undefined) {
              // Its size only: any other attribute (`srcset`, `style`) could name or style something else.
              const size = attributes.filter(([name]) => name === 'width' || name === 'height');
              out.push({ t: 'Image', c: [[id, classes, size], visit(description), [kept, title]] });
              continue;
            }
            images += 1;
            out.push(...visit(item.c[1])); // the description's inlines
            continue;
          }
          if ((item.t === 'RawBlock' || item.t === 'RawInline') && Array.isArray(item.c)) {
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

/**
 * The clipboard document for a Pandoc AST. The AST is modified: pass a copy.
 *
 * @param {{ blocks: unknown[], meta: Record<string, unknown> }} ast
 * @param {(options: Record<string, unknown>, stdin: string) => { stdout: string, stderr: string }} runPandoc
 * @returns {{ html: string, warnings: string[] }}
 */
export function clipboardDocument(ast, runPandoc) {
  const { request, finish } = clipboardRequest(ast);
  return finish(runPandoc(...request));
}

/**
 * {@link clipboardDocument} in two steps, for a Pandoc that answers later (preview-engine.mjs's `copy`): what
 * to ask it, and what to make of its answer. The AST is modified: pass a copy.
 *
 * @param {{ blocks: unknown[], meta: Record<string, unknown> }} ast
 * @returns {{ request: [Record<string, unknown>, string], finish: (written: { stdout: string, stderr: string }) => { html: string, warnings: string[] } }}
 */
export function clipboardRequest(ast) {
  /** @type {string[]} */
  const warnings = [];
  removeExternalContent(ast, warnings);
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
    // MathML: Word pastes it as equations it can edit.
    request: [{ from: 'json', to: 'html', 'html-math-method': { method: 'mathml' } }, JSON.stringify(ast)],
    finish(written) {
      if (!written.stdout && written.stderr) throw new Error(written.stderr.trim());
      // Word maps a `<p>` without a class to "Normal (Web)", in Times New Roman: Pandoc's plain paragraphs are
      // marked as Word's Normal instead. Only Pandoc's own bare tag matches: text is escaped (`&lt;p&gt;`).
      const body = written.stdout.replace(/<p>/g, '<p class=MsoNormal>');
      return { html: clipboardHtml(body, rules, { css: TABLE_CSS }), warnings };
    },
  };
}
