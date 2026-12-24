/**
 * The diagrams of a document as one `.drawio` file, a page each (ADR 0020): what the command line, `convert()` (and
 * through it the MCP server) and the browser converter share. No Node import here: the site bundles it as is.
 *
 * The caller finds the diagram blocks (`extractMermaidBlocks` of `@md2nativedocx/pptx`, which the site imports without
 * the deck's Node writer) and says what was not drawn as drawn, in its own form.
 */

import { renderDiagramDrawio, buildDrawioFile, drawioNotePage, DiagramTooLargeError } from '@md2nativedocx/core';

/**
 * @param {readonly { text: string, title?: string }[]} blocks The diagrams, each with the heading before it.
 * @param {{ fallbackName?: string }} [options] `fallbackName`: the page's name for a lone diagram with neither a title nor a heading.
 * @returns {{ document: string, pageCount: number, problems: Array<{ diagram: number, page: string, message: string }> }}
 *   `diagram` counts from 1; `page` is the name the diagram's page falls back to.
 */
export function drawioDocument(blocks, options = {}) {
  /** @type {Array<{ diagram: number, page: string, message: string }>} */
  const problems = [];
  const pages = blocks.map((block, i) => {
    const page = block.title ?? (blocks.length === 1 && options.fallbackName ? options.fallbackName : `Diagram ${i + 1}`);
    try {
      const rendered = renderDiagramDrawio(block.text, { fallbackPageName: page });
      problems.push(...rendered.metadata.warnings.map((message) => ({ diagram: i + 1, page, message })));
      return rendered.page;
    } catch (err) {
      if (!(err instanceof DiagramTooLargeError)) throw err;
      problems.push({ diagram: i + 1, page, message: err.message });
      return drawioNotePage(`This diagram was not converted: ${err.message}.`, page);
    }
  });
  return { document: buildDrawioFile(pages), pageCount: pages.length, problems };
}
