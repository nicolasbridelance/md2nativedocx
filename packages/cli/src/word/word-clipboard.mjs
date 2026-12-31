/**
 * "Paste from Office as Markdown" (ADR 0014 §D): what Word, Excel or PowerPoint put on the clipboard, as the HTML a
 * browser or VS Code gives, becomes the Markdown the add-in and the CLI make of the same content.
 *
 * `word-html.mjs` writes Word's HTML again as plain HTML; Pandoc reads it; then the passes are those of
 * `word-markdown.mjs` (unsafe links, CriticMarkup, callouts, diagrams, cells of one line, tight lists), after three
 * of this file's own for what HTML cannot say: Word's list paragraphs made into lists, its notes put where they are
 * called, neighbouring quotes joined. Equations are Word's own, read by Pandoc from a `.docx` built here to hold them.
 *
 * What differs from a `.docx`, HTML holding less: a picture is `[image: …]`, a SmartArt or a chart is a picture of
 * itself, a title is a heading (a paste has no front matter), captions are text.
 */

import { withCallouts } from './word-callouts.mjs';
import { withCriticMarkup } from './word-critic.mjs';
import { cleanOfficeHtml } from './word-html.mjs';
import { withTightLists } from './word-lists.mjs';
import { withDollarMath, withMatrixColumns, withMatrixMarkers } from './word-math.mjs';
import { withPlainBrackets } from '../texDelimiters.mjs';
import { withInlineMarks } from './word-inlines.mjs';
import { docxFromParts, sanitize, withMermaidBlocks, withRawFences, WORD_CONTENT_LIMITS, WordContentRefusedError, WordContentTooLargeError } from './word-markdown.mjs';
import { withSingleLineCells } from './word-table-cells.mjs';

export { isOfficeHtml, isStructuredHtml, officeApp } from './word-html.mjs';

/** @typedef {{ t: string, c?: any }} Node */

/** @param {Node} el @param {string} cls */
const isDiv = (el, cls) => el?.t === 'Div' && el.c[0][1].includes(cls);
/** An attribute this project wrote on a div or a span. @param {Node} el @param {string} name @returns {string | undefined} */
const attribute = (el, name) => el.c[0][2].find((/** @type {[string, string]} */ [key]) => key === name || key === `data-${name}`)?.[1];

/**
 * A run of Word's list paragraphs as nested lists. A numbered list that starts over (`3.`, then `1.`) is another one.
 * @param {Node[]} items @returns {Node[]}
 */
function listsOf(items) {
  /** @typedef {{ level: number, numbered: boolean, last: number, list: Node, items: Node[][] }} Open */
  /** @type {Node[]} */
  const out = [];
  /** @type {Open[]} */
  const open = [];
  for (const item of items) {
    const level = Number(attribute(item, 'level')) || 1;
    const written = attribute(item, 'number');
    const numbered = written !== undefined;
    const number = Number(written ?? 0);
    while (open.length && open[open.length - 1].level > level) open.pop();
    let current = open[open.length - 1];
    // A letter or a Roman numeral is always 1 here: only digits going down say that a list starts over.
    const same = current?.level === level && current.numbered === numbered && (!numbered || number > current.last || (number === 1 && current.last === 1));
    if (!same) {
      if (current?.level === level) open.pop();
      /** @type {Node[][]} */
      const entries = [];
      current = { level, numbered, last: number, items: entries, list: numbered ? { t: 'OrderedList', c: [[number, { t: 'Decimal' }, { t: 'Period' }], entries] } : { t: 'BulletList', c: entries } };
      const parent = open[open.length - 1]?.items.at(-1);
      (parent ?? out).push(current.list);
      open.push(current);
    }
    current.last = number;
    current.items.push([...item.c[1]]);
  }
  return out;
}

/**
 * The Pandoc AST with list paragraphs as lists and neighbouring quotes as one, at every depth.
 * @param {unknown} node @returns {unknown}
 */
function withWordBlocks(node) {
  if (Array.isArray(node)) {
    /** @type {unknown[]} */
    const out = [];
    for (let i = 0; i < node.length; i++) {
      if (isDiv(node[i], 'md2n-item')) {
        let end = i;
        while (isDiv(node[end], 'md2n-item')) end++;
        out.push(...listsOf(node.slice(i, end)));
        i = end - 1;
      } else {
        const el = /** @type {Node} */ (withWordBlocks(node[i]));
        const before = /** @type {Node | undefined} */ (out[out.length - 1]);
        if (el?.t === 'BlockQuote' && before?.t === 'BlockQuote') before.c.push(...el.c);
        else out.push(el);
      }
    }
    return out;
  }
  if (!node || typeof node !== 'object') return node;
  const el = /** @type {Record<string, unknown>} */ (node);
  for (const key of Object.keys(el)) el[key] = withWordBlocks(el[key]);
  return el;
}

const MATH = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
const WORD = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const PACKAGE = 'application/vnd.openxmlformats-';

/**
 * A document holding nothing but the equations, one a paragraph, for Pandoc's own reader of Word's equations.
 * @param {string} paragraphs
 */
function equationsDocx(paragraphs) {
  const rels =
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" ` +
    `Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  return docxFromParts([
    { name: '_rels/.rels', contentType: `${PACKAGE}package.relationships+xml`, data: rels },
    {
      name: 'word/document.xml',
      contentType: `${PACKAGE}officedocument.wordprocessingml.document.main+xml`,
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="${WORD}" xmlns:m="${MATH}"><w:body>${paragraphs}</w:body></w:document>`,
    },
  ]);
}

/**
 * Each equation as Pandoc's `Math`, or null where Pandoc finds none.
 * @param {Convert} convert @param {string[]} equations @returns {Promise<Array<Node[] | null>>}
 */
async function mathOf(convert, equations) {
  if (equations.length === 0) return [];
  const { xml, prefix } = withMatrixMarkers(equations.map((equation) => `<w:p>${equation}</w:p>`).join(''));
  const run = await convert({ from: 'docx', to: 'json', 'input-files': ['input.docx'] }, '', { 'input.docx': equationsDocx(xml) });
  const blocks = /** @type {Node[]} */ (run.stdout ? withMatrixColumns(JSON.parse(run.stdout).blocks, prefix) : []);
  // One paragraph each: any other count would put an equation in another's place.
  if (blocks.length !== equations.length) return equations.map(() => null);
  return blocks.map((block) => {
    const math = Array.isArray(block.c) ? block.c.filter((/** @type {Node} */ el) => el?.t === 'Math') : [];
    return math.length ? math : null;
  });
}

/**
 * The Pandoc AST with each note's text where the note is called, and each equation in its place. A note's call whose
 * text was not copied is dropped; an equation Pandoc could not read is said to be there.
 * @param {unknown} node @param {Map<string, Node[]>} notes @param {{ word: Array<Node[] | null>, tex: Node[] }} math @param {{ drawings: number }} report
 * @returns {unknown}
 */
function withNotes(node, notes, math, report) {
  if (Array.isArray(node)) {
    return node.flatMap((el) => {
      if (el?.t === 'Span' && el.c[0][1].includes('md2n-note')) {
        const text = notes.get(attribute(el, 'note') ?? '');
        return text?.length ? [{ t: 'Note', c: text }] : [];
      }
      if (el?.t === 'Span' && el.c[0][1].includes('md2n-math')) {
        const equation = math.word[Number(attribute(el, 'equation'))];
        if (equation) return equation;
        report.drawings++;
        return [{ t: 'Str', c: '[equation]' }];
      }
      if (el?.t === 'Span' && el.c[0][1].includes('md2n-tex')) return math.tex[Number(attribute(el, 'formula'))] ?? [];
      return [withNotes(el, notes, math, report)];
    });
  }
  if (!node || typeof node !== 'object') return node;
  const el = /** @type {Record<string, unknown>} */ (node);
  for (const key of Object.keys(el)) el[key] = withNotes(el[key], notes, math, report);
  return el;
}

/**
 * @typedef {(options: Record<string, unknown>, stdin: string, files?: Record<string, Uint8Array | string>) =>
 *   { stdout: string, stderr: string } | Promise<{ stdout: string, stderr: string }>} Convert
 */

/**
 * The clipboard HTML of Word, Excel or PowerPoint, or of a page with headings, tables or diagrams, to Markdown.
 *
 * @param {Convert} convert One Pandoc run: `pandoc.wasm` on the site, the sandboxed program in VS Code.
 * @param {string} html What the clipboard holds as `text/html`, {@link isOfficeHtml} or {@link isStructuredHtml} being true.
 * @param {{ plain?: string, limits?: { confirmAbove: number } }} [options] `plain`: the clipboard's plain text, if it has
 *   one; `limits`: for tests.
 * @returns {Promise<{ markdown: string, report: import('./word-markdown.mjs').WordMarkdownReport, formatted: boolean }>}
 *   `formatted`: the content had something its plain text does not say.
 * @throws {WordContentTooLargeError | WordContentRefusedError} Above 50 MB, nothing is read: there is no choice to
 *   go on, the plain text being there and the document itself readable.
 */
export async function markdownFromOfficeHtml(convert, html, { plain = '', limits = WORD_CONTENT_LIMITS } = {}) {
  if (html.length > limits.confirmAbove) throw new WordContentTooLargeError(html.length, limits.confirmAbove, false);
  const report = { unsafeLinks: 0, images: 0, drawings: 0, looseEnds: 0, tablesFlattened: 0, revisions: 0, comments: 0 };
  const clean = cleanOfficeHtml(html, report, plain);
  const read = await convert({ from: 'html', to: 'json' }, clean.html);
  if (!read.stdout) throw new WordContentRefusedError(`Pandoc could not read it (${read.stderr.trim() || 'no detail'})`);
  const ast = JSON.parse(read.stdout);

  /** @type {Map<string, Node[]>} */
  const notes = new Map();
  /** @type {Node[]} */
  const blocks = [];
  for (const block of /** @type {Node[]} */ (ast.blocks)) {
    if (isDiv(block, 'md2n-note-text')) notes.set(attribute(block, 'note') ?? '', /** @type {Node[]} */ (withWordBlocks(block.c[1])));
    else blocks.push(block);
  }
  /** @type {Set<unknown>} */
  const created = new Set();
  const math = {
    word: await mathOf(convert, clean.equations),
    tex: clean.formulas.map(({ tex, display }) => ({ t: 'Math', c: [{ t: display ? 'DisplayMath' : 'InlineMath' }, tex] })),
  };
  for (const [name, text] of notes) notes.set(name, /** @type {Node[]} */ (withNotes(text, new Map(), math, report)));
  let body = withNotes(withWordBlocks(blocks), notes, math, report);
  // The same order as in markdownFromWord(), for the same reasons.
  body = withCriticMarkup(sanitize(body, report, () => null), report);
  body = withMermaidBlocks(withCallouts(body, clean.calloutPrefix), clean.diagrams, report, created);
  ast.blocks = withInlineMarks(withDollarMath(withTightLists(withRawFences(withSingleLineCells(body, report)))));
  ast.meta = {};
  const written = await convert({ from: 'json', to: 'gfm-raw_html', wrap: 'none' }, JSON.stringify(ast));
  return { markdown: withPlainBrackets(written.stdout.replace(/\r\n/g, '\n')), report, formatted: clean.formatted };
}

/** A line that begins a block rather than a paragraph. */
const BLOCK_START = /^(?:#{1,6} |[-*+] |\d+[.)] |>|\||`{3}|~{3}| {4}|-{3,}$)/;

/**
 * The Markdown as it goes between the text before and after the caret: a piece of a sentence stays in its sentence,
 * blocks get the blank lines they need, and the notes' numbers do not meet those already in the text.
 * @param {string} markdown @param {string} before @param {string} after
 */
export function placedMarkdown(markdown, before, after) {
  let text = markdown.replace(/^\n+|\s+$/g, '');
  const taken = Math.max(0, ...[...`${before}${after}`.matchAll(/\[\^(\d{1,9})\]/g)].map((m) => Number(m[1])));
  if (taken > 0) text = text.replace(/(?<!\\)\[\^(\d{1,9})\]/g, (_, n) => `[^${Number(n) + taken}]`);
  if (!text.includes('\n') && !BLOCK_START.test(text)) return text;
  const lead = before === '' || /\n[ \t]*\n$/.test(before) || /^\s*$/.test(before) ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const trail = after === '' ? '\n' : /^[ \t]*\n[ \t]*\n/.test(after) ? '' : after.startsWith('\n') ? '\n' : '\n\n';
  return `${lead}${text}${trail}`;
}
