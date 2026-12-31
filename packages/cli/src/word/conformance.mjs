/**
 * Whether Markdown gives back all of a Word document (ADR 0023 §C): the judgement itself, the same for the command line
 * (`checkDocx.mjs`, `md2nativedocx report.docx --check`) and the Word add-in's pane (`packages/web/src/word-check.mjs`).
 *
 * The reading of the document says what it left out or changed (`WordMarkdownReport`). This says the rest: whether the
 * Markdown it gave, converted to Word and read again, is the same document (`sameDocument.mjs`), and whether the authors
 * of its tracked changes and comments are the same people, CriticMarkup having no place for a name.
 */

import { differencesOf } from '../sameDocument.mjs';

/** What of a report is kept, in another form: not something a document fails for. */
const KEPT = { revisions: 0, comments: 0, keptSources: 0, keptChanges: 0 };

/**
 * A reading's report with only what Markdown could not give back.
 * @template {import('./word-markdown.mjs').WordMarkdownReport} T
 * @param {T} report @returns {T}
 */
export const lostIn = (report) => ({ ...report, ...KEPT });

/** The people named in tracked changes and comments. @param {string} flatOpc @returns {Set<string>} */
function authorsOf(flatOpc) {
  return new Set([...flatOpc.matchAll(/<w:(?:ins|del|moveFrom|moveTo|comment)\s[^>]*?\bw:author="([^"]*)"/g)].map((m) => m[1]));
}

const MAX_LINES_SHOWN = 5;

/**
 * A line as compared to say where two texts part: its quotation marks, dashes and dots typed one way, and without the marks
 * of bold and italic, which may stop at a line break and start again.
 * @param {string} line
 */
const typed = (line) => line.replace(/\*|~~/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/—/g, '---').replace(/–/g, '--').trimEnd();

/**
 * Where two texts that are not the same document part: the lines of each, on one line, '' for none. When only blank lines
 * differ (at the end of a code block), they are shown as `¶`, between the lines around them.
 * @param {string} before @param {string} after @param {(line: string) => string} [as] How a line is compared.
 * @returns {{ before: string, after: string }}
 */
function whereTheyPart(before, after, as = typed) {
  const [a, b] = [before, after].map((text) => text.trimEnd().split('\n'));
  const same = (/** @type {number} */ i, /** @type {number} */ j) => as(a[i]) === as(b[j]);
  let start = 0;
  while (start < a.length && start < b.length && same(start, start)) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && same(a.length - 1 - end, b.length - 1 - end)) end++;
  // Only what `typed` sets aside differs: said as it is.
  if (as === typed && start === a.length && start === b.length) return whereTheyPart(before, after, (line) => line);
  const parted = (/** @type {number} */ around) => [a, b].map((lines) => lines.slice(Math.max(0, start - around), lines.length - Math.max(0, end - around)));
  const blank = parted(0).flat().every((line) => !line.trim());
  const [left, right] = parted(blank ? 1 : 0).map((lines) => {
    const some = blank ? lines.map((line) => line.trim() || '¶') : lines.filter((line) => line.trim());
    return some.slice(0, MAX_LINES_SHOWN).join(' / ') + (some.length > MAX_LINES_SHOWN ? ' …' : '');
  });
  return { before: left, after: right };
}

/**
 * The round trip of a document already read.
 * @param {{ markdown: string, flatOpc: string, hasRevisions: boolean }} read Its Markdown, pictures as `[image: …]`, and
 *   its content; `hasRevisions`: it has tracked changes or comments.
 * @param {{ again: (markdown: string) => Promise<{ markdown: string, flatOpc: string }>, tree: (markdown: string) => import('../sameDocument.mjs').Tree }} how
 *   `again`: the Markdown converted to Word, sandboxed (it comes from a document that is not trusted), and read back the
 *   same way; `tree`: Pandoc's reading of a Markdown (`treeOf()`).
 * @returns {Promise<{ differs: { before: string, after: string } | null, authorsLost: number }>}
 */
export async function roundTrip({ markdown, flatOpc, hasRevisions }, { again, tree }) {
  const back = await again(markdown);
  const differs = back.markdown !== markdown && differencesOf(tree(markdown), tree(back.markdown)).length > 0 ? whereTheyPart(markdown, back.markdown) : null;
  const kept = hasRevisions ? authorsOf(back.flatOpc) : new Set();
  return { differs, authorsLost: hasRevisions ? [...authorsOf(flatOpc)].filter((author) => !kept.has(author)).length : 0 };
}
