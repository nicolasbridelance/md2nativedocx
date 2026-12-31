/**
 * Pandoc's tree of a Markdown text with the installed Pandoc and the project's own filter files: `treeOf()`
 * (`sameDocument.mjs`) for Node.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TREE_FILTERS, treeOf } from './sameDocument.mjs';

/**
 * @param {ReturnType<typeof import('./docxToMarkdown.mjs').pandocRunner>} pandoc
 * @returns {(markdown: string) => import('./sameDocument.mjs').Tree}
 */
export function treeReader(pandoc) {
  const files = Object.fromEntries(TREE_FILTERS.map((name) => [name, readFileSync(fileURLToPath(import.meta.resolve(`@md2nativedocx/pandoc-filter/${name}`)), 'utf8')]));
  return (markdown) => treeOf(pandoc, files, markdown);
}
