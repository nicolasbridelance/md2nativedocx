/**
 * Word lists read back as the lists a person writes in Markdown: one item per line.
 *
 * Markdown tells a tight list (`- a` / `- b`) from a loose one (items separated by blank lines); Word has no
 * such thing, the space between items being the paragraph style's. Pandoc's docx reader makes an item tight
 * only when its paragraph has Pandoc's own `Compact` style, so a list made in Word (`List Paragraph`) or
 * pasted by the add-in (which gives the destination document's styles, `Normal`) came back loose, a blank
 * line between every two items (seen 2026-12-06 in Word 16.0.20625, and with Pandoc 3.1.3 on a list made
 * with Word's Bullets button).
 *
 * So, in the Pandoc AST, a bullet or numbered list whose every item is one paragraph, optionally followed by
 * a nested list, is made tight (`Para` → `Plain`), as a person would write it. A list with an item of two
 * paragraphs, a code block or a table stays loose: Markdown needs the blank lines there.
 *
 * Two things a list written in Markdown says are nevertheless in the `.docx`, and Word keeps them when it saves:
 * - loose: Pandoc gives such an item its own `First Paragraph` style, which it gives no tight item and Word no list;
 * - `a.`, `iv)`, `(1)`: Pandoc names its numbering after the marker (`w:nsid`, `A99`, then a digit for the numbers, one
 *   for the punctuation, and the start). Word uses letters by itself for the second level of any list, and GitHub shows
 *   `a.` as plain text, so only these keep their marker: any other list is numbered `1.` or `1)`, as GitHub does.
 * {@link withListMarkers} marks the paragraphs of both in Word's XML, and {@link withMarkedLists} reads the marks in
 * Pandoc's AST. The caption of a table without a number, in Pandoc's own `Table Caption` style, is marked the same way,
 * for {@link withTableCaptions} to write it under the table as `: Caption`.
 */

import { styleIdsNamed } from './word-paragraphs.mjs';

/** @typedef {{ t: string, c?: any }} Node */

/** @param {Node[]} item */
function isOneParagraph(item) {
  const [first, ...rest] = item;
  if (!first || (first.t !== 'Para' && first.t !== 'Plain')) return false;
  return rest.length === 0 || (rest.length === 1 && (rest[0].t === 'BulletList' || rest[0].t === 'OrderedList'));
}

/** What follows a paragraph that is the caption of the table under it: that table, with its copy of the caption. */
const CAPTIONED_TABLE = /<\/w:p>\s*(?:<w:bookmark[^>]*>\s*)*<w:tbl>(?:(?!<\/w:tblPr>)[\s\S])*<w:tblCaption\s/y;

/** Pandoc's numbering id for a marker GitHub's Markdown does not have: letters, Roman numerals, `(1)`. */
const PANDOC_NUMBERING = /^0*A99(?:[5-8][0-3]|[34]3)\d+$/i;

/** The ids of the lists (`w:numId`) Pandoc wrote with such a marker. @param {string} numbering `word/numbering.xml` */
function markedLists(numbering) {
  const own = new Set();
  for (const m of numbering.matchAll(/<w:abstractNum\b[^>]*\bw:abstractNumId="(\d+)"[^>]*>\s*<w:nsid\s+w:val="([^"]*)"/g)) {
    if (PANDOC_NUMBERING.test(m[2])) own.add(m[1]);
  }
  const ids = new Set();
  for (const m of numbering.matchAll(/<w:num\b[^>]*\bw:numId="(\d+)"[^>]*>\s*<w:abstractNumId\s+w:val="(\d+)"/g)) if (own.has(m[2])) ids.add(m[1]);
  return ids;
}

/**
 * `document.xml` with a mark (`<prefix><letters>Z`) at the start of each paragraph that says more than Pandoc reads:
 * `l`, an item of a loose list; `m`, an item of a list whose marker is kept; `c`, the caption of a table, unless it is
 * numbered (`word-crossrefs.mjs` reads those). The prefix is `''` when there is none.
 * @param {string} xml @param {string} styles `word/styles.xml` @param {string} numbering `word/numbering.xml`
 * @returns {{ xml: string, prefix: string }}
 */
export function withListMarkers(xml, styles, numbering) {
  const loose = styleIdsNamed(styles, new Set(['first paragraph']));
  const captions = styleIdsNamed(styles, new Set(['table caption']));
  // In a list item, Pandoc writes the caption in the style of its tight text.
  const tight = styleIdsNamed(styles, new Set(['compact']));
  const isOverCaptionedTable = (/** @type {number} */ end) => {
    CAPTIONED_TABLE.lastIndex = end;
    return CAPTIONED_TABLE.test(xml);
  };
  const marked = markedLists(numbering);
  let prefix = 'MDNDXLIST';
  while (xml.includes(prefix)) prefix += 'X';
  let found = false;
  const out = xml.replace(/(<w:p(?:\s[^>]*)?>\s*<w:pPr\b(?:(?!<\/w:pPr>)[\s\S])*<\/w:pPr>)((?:(?!<\/w:p>)[\s\S])*)/g, (paragraph, start, content, at) => {
    const style = /<w:pStyle\s+w:val="([^"]*)"/.exec(start)?.[1] ?? '';
    const list = /<w:numId\s+w:val="([1-9]\d*)"/.exec(start)?.[1];
    let letters = '';
    if (list !== undefined) letters = (loose.has(style) ? 'l' : '') + (marked.has(list) ? 'm' : '');
    else if ((captions.has(style) || (tight.has(style) && isOverCaptionedTable(at + paragraph.length))) && !content.includes('w:name="_Ref_md2n_')) letters = 'c';
    if (!letters) return paragraph;
    found = true;
    return `${start}<w:r><w:t>${prefix}${letters}Z</w:t></w:r>${content}`;
  });
  return found ? { xml: out, prefix } : { xml, prefix: '' };
}

/** Pandoc's lists whose bullet is a task's box: `☐` to do, `☒` done. */
const TASK_BULLET = /<w:lvl\b[^>]*\bw:ilvl="(\d+)"[^>]*>(?:(?!<\/w:lvl>)[\s\S])*?<w:lvlText\s+w:val="([☐☒])"/g;

/**
 * The parts with each task whose box is its list's bullet written as `☐ text` in one ordinary list. Pandoc 3.15
 * writes each task of a list with a numbering of its own; its reader then ends the list at each one that is
 * followed by a second paragraph, which became an item, and 3.1.3 drops the boxes.
 * @template {{ name: string, data: string | Uint8Array }} P
 * @param {P[]} parts @returns {P[]} The same parts when there is no such task.
 */
export function withTasksInOneList(parts) {
  const numbering = parts.find((p) => p.name === 'word/numbering.xml')?.data;
  if (typeof numbering !== 'string') return parts;
  /** @type {Map<string, Map<string, string>>} The box of each level, by `w:abstractNumId`. */
  const abstract = new Map();
  for (const m of numbering.matchAll(/<w:abstractNum\b[^>]*\bw:abstractNumId="(\d+)"[^>]*>(?:(?!<\/w:abstractNum>)[\s\S])*/g)) {
    const boxes = new Map([...m[0].matchAll(TASK_BULLET)].map((level) => /** @type {const} */ ([level[1], level[2]])));
    if (boxes.size) abstract.set(m[1], boxes);
  }
  if (abstract.size === 0) return parts;
  /** @type {Map<string, Map<string, string>>} The same, by `w:numId`. */
  const tasks = new Map();
  let last = 0;
  for (const m of numbering.matchAll(/<w:num\b[^>]*\bw:numId="(\d+)"[^>]*>\s*<w:abstractNumId\s+w:val="(\d+)"/g)) {
    const boxes = abstract.get(m[2]);
    if (boxes) tasks.set(m[1], boxes);
    last = Math.max(last, Number(m[1]));
  }
  const ids = [...numbering.matchAll(/\bw:abstractNumId="(\d+)"/g)].map((m) => Number(m[1]));
  const [list, bullets] = [last + 1, Math.max(...ids) + 1];
  const levels = Array.from({ length: 9 }, (_, i) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 * (i + 1)}" w:hanging="360"/></w:pPr></w:lvl>`).join('');
  const withList = numbering
    .replace(/<w:abstractNum\b/, `<w:abstractNum w:abstractNumId="${bullets}"><w:multiLevelType w:val="multilevel"/>${levels}</w:abstractNum>$&`)
    .replace('</w:numbering>', `<w:num w:numId="${list}"><w:abstractNumId w:val="${bullets}"/></w:num></w:numbering>`);
  return parts.map((p) => {
    if (typeof p.data !== 'string') return p;
    if (p.name === 'word/numbering.xml') return { ...p, data: withList };
    if (p.name !== 'word/document.xml') return p;
    const data = p.data.replace(/<w:pPr\b(?:<w:pPrChange\b[\s\S]*?<\/w:pPrChange>|(?!<\/w:pPr>)[\s\S])*<\/w:pPr>/g, (properties) => {
      // The properties a tracked change replaced are not the paragraph's.
      const own = properties.replace(/<w:pPrChange\b[\s\S]*/, '');
      const id = /<w:numId\s+w:val="(\d+)"/.exec(own)?.[1] ?? '';
      const box = tasks.get(id)?.get(/<w:ilvl\s+w:val="(\d+)"/.exec(own)?.[1] ?? '0');
      if (!box) return properties;
      return `${properties.replace(/(<w:numId\s+w:val=")\d+/, `$1${list}`)}<w:r><w:t xml:space="preserve">${box} </w:t></w:r>`;
    });
    return { ...p, data };
  });
}

/** The mark that opens these inlines. @param {Node[] | undefined} inlines @param {string} prefix @param {string} letters */
const markOf = (inlines, prefix, letters) => (prefix && inlines?.[0]?.t === 'Str' ? new RegExp(`^${prefix}([${letters}]+)Z`).exec(inlines[0].c) : null);

/** `inlines` without the mark that opens them. @param {Node[]} inlines @param {number} length @returns {Node[]} */
function unmarked(inlines, length) {
  const rest = inlines[0].c.slice(length);
  return rest ? [{ t: 'Str', c: rest }, ...inlines.slice(1)] : inlines.slice(1);
}

/**
 * Pandoc's AST, changed in place, without the marks of its lists: a loose one gets `loose: true`, for
 * {@link withTightLists}, and one whose marker is not kept is numbered as GitHub does.
 * @template T @param {T} node @param {string} prefix From {@link withListMarkers}, `''` without marks. @returns {T}
 */
export function withMarkedLists(node, prefix) {
  if (Array.isArray(node)) {
    for (const item of node) withMarkedLists(item, prefix);
    return node;
  }
  if (!node || typeof node !== 'object') return node;
  const el = /** @type {Node & { loose?: boolean }} */ (node);
  if (el.t === 'BulletList' || el.t === 'OrderedList') {
    let letters = '';
    for (const [first] of /** @type {Node[][]} */ (el.t === 'BulletList' ? el.c : el.c[1])) {
      const mark = first?.t === 'Para' || first?.t === 'Plain' ? markOf(first.c, prefix, 'lm') : null;
      if (!mark) continue;
      letters += mark[1];
      first.c = unmarked(first.c, mark[0].length);
    }
    if (letters.includes('l')) el.loose = true;
    if (el.t === 'OrderedList' && !letters.includes('m')) {
      const [start, , delimiter] = el.c[0];
      el.c[0] = [start, { t: 'Decimal' }, { t: delimiter.t === 'TwoParens' ? 'OneParen' : delimiter.t }];
    }
  }
  for (const value of Object.values(el)) withMarkedLists(value, prefix);
  return node;
}

/**
 * Pandoc's AST with each marked caption under its table, as `: Caption`. Pandoc before 3.8.3 gives the caption as a
 * paragraph over the table, and its text alone as the table's. A mark whose table is gone, or in a cell, which holds no
 * block, leaves the caption's text.
 * @param {unknown} node @param {string} prefix From {@link withListMarkers}. @returns {unknown}
 */
export function withTableCaptions(node, prefix) {
  if (!prefix) return node;
  const anywhere = new RegExp(`^${prefix}[lmc]+Z`);
  /** @param {any} n @param {boolean} inTable @returns {any} */
  const walk = (n, inTable) => {
    if (Array.isArray(n)) {
      /** @type {any[]} */
      const out = [];
      /** The caption of the table at `i`: its own, else the paragraph over it. @param {number} i */
      const captionAt = (i) => {
        if (inTable || n[i]?.t !== 'Table') return undefined;
        const own = n[i].c[1][1].length === 1 ? n[i].c[1][1][0] : undefined;
        return [own, n[i - 1]].find((block) => (block?.t === 'Para' || block?.t === 'Plain') && markOf(block.c, prefix, 'c'));
      };
      const captions = n.map((_, i) => captionAt(i));
      n.forEach((item, i) => {
        if (captions[i + 1] === item && item !== undefined) return;
        const caption = captions[i];
        const text = caption ? walk(unmarked(caption.c, /** @type {any} */ (markOf(caption.c, prefix, 'c'))[0].length), false) : [];
        if (caption) item.c[1] = [null, []];
        const walked = walk(item, inTable);
        // An empty text between two others, left by a mark alone in its run.
        if (!(walked?.t === 'Str' && walked.c === '')) out.push(walked);
        if (text.length) out.push({ t: 'Para', c: [{ t: 'RawInline', c: ['gfm', ': '] }, ...text] });
      });
      return out;
    }
    if (!n || typeof n !== 'object') return n;
    if (n.t === 'Str') return typeof n.c === 'string' && anywhere.test(n.c) ? { t: 'Str', c: n.c.replace(anywhere, '') } : n;
    for (const key of Object.keys(n)) n[key] = walk(n[key], inTable || n.t === 'Table');
    return n;
  };
  return walk(node, false);
}

/** @param {Node[][]} items @param {boolean} [loose] @returns {Node[][]} */
function tightened(items, loose) {
  const walked = items.map((item) => /** @type {Node[]} */ (withTightLists(item)));
  if (loose || !walked.every(isOneParagraph)) return walked;
  return walked.map(([first, ...rest]) => [{ t: 'Plain', c: first.c }, ...rest]);
}

/**
 * The Pandoc AST with each list of one-paragraph items made tight, nested lists included, unless
 * {@link withMarkedLists} found it loose.
 * @param {unknown} node @returns {unknown}
 */
export function withTightLists(node) {
  if (Array.isArray(node)) return node.map(withTightLists);
  if (!node || typeof node !== 'object') return node;
  const el = /** @type {Node & { loose?: boolean }} */ (node);
  if (el.t === 'BulletList') return { t: 'BulletList', c: tightened(el.c, el.loose) };
  if (el.t === 'OrderedList') return { t: 'OrderedList', c: [el.c[0], tightened(el.c[1], el.loose)] };
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [key, value] of Object.entries(el)) out[key] = withTightLists(value);
  return out;
}
