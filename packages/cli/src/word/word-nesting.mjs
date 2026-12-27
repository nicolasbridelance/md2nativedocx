/**
 * Blocks read back inside the list item or the quotation they were written in.
 *
 * For Word a table, a drawing or a callout under a list item stands between two lists, so Pandoc ends the list there
 * and numbers the next one from 1; and a quotation is a paragraph style, which holds neither another quotation nor a
 * list, code or a table. `packages/pandoc-filter/codeblocks.lua` puts each such block in a hidden bookmark
 * (`_md2nIn_<8 hexadecimal digits>_<b|q><n>`; the form is described there, keep the two in step).
 *
 * {@link withNestingMarkers} prepares Word's XML: the content of each bookmark goes between two marker paragraphs, so
 * that Pandoc reads it apart. In a list, it is moved after the list, and a paragraph with the item's indent, which
 * Pandoc keeps in the item, holds its place. {@link withNesting} then puts Pandoc's reading of it back there.
 *
 * Only bookmarks of the body itself are looked at, not those in a table cell. A document without these bookmarks is
 * read as Pandoc reads it. Every pass is over tags, never a DTD-aware parser (AGENTS.md rule 5), and a bookmark that is
 * broken, duplicated or crossed with another is ignored: the content is always read, at worst outside its item.
 */

import { xmlText } from './mermaid-text.mjs';

/** @typedef {{ t: string, c?: any }} Node */
/** @typedef {{ xml: string, tag: string }} Sibling */
/** @typedef {{ id: string, kind: 'b' | 'q', depth: number, first: number, last: number }} Range `first` and `last`: siblings. */

const NAME = /^_md2nIn_([0-9a-f]{8})_([bq])([0-9])$/;
/** Styles of ordinary text, by name: Word translates a style's id with its interface, never these names. */
const TEXT_STYLES = new Set(['normal', 'body text', 'first paragraph', 'compact']);

/**
 * The elements directly under the body, in order; what stands between them (nothing, or spaces) stays with the next.
 * @param {string} body @returns {Sibling[]}
 */
function siblingsOf(body) {
  /** @type {Sibling[]} */
  const siblings = [];
  let depth = 0;
  let from = 0;
  for (const m of body.matchAll(/<(\/?)([\w.-]+(?::[\w.-]+)?)[^>]*?(\/?)>/g)) {
    if (m[1]) depth--;
    else if (!m[3]) depth++;
    if (depth > 0 || (depth === 0 && !m[1] && !m[3])) continue;
    const end = m.index + m[0].length;
    siblings.push({ xml: body.slice(from, end), tag: m[2] });
    from = end;
  }
  if (from < body.length) siblings.push({ xml: body.slice(from), tag: '' });
  return siblings;
}

/** A paragraph's own properties. @param {Sibling} s */
const propertiesOf = (s) => (s.tag === 'w:p' ? (/^\s*<w:p(?:\s[^>]*)?>\s*(<w:pPr\b(?:(?!<\/w:pPr>)[\s\S])*<\/w:pPr>)/.exec(s.xml)?.[1] ?? '') : '');
/** @param {Sibling} s */
const isListParagraph = (s) => /<w:numPr>(?:(?!<\/w:numPr>)[\s\S])*<w:numId\s+w:val="[1-9]\d*"/.test(propertiesOf(s));
/** What goes on in an item: a paragraph with the item's indent. @param {Sibling} s */
const isIndented = (s) => /<w:ind\b[^>]*\sw:(?:left|start)="[1-9]/.test(propertiesOf(s));
/** @param {Sibling} s */
const isBookmark = (s) => s.tag.startsWith('w:bookmark');
/** Something the reader of the document sees, in a piece of XML. */
const CONTENT = /<w:t[\s>]|<w:tbl>|<w:drawing[\s>]|<w:pict[\s>]|<m:oMath/;

/**
 * The bookmarks codeblocks.lua wrote, as ranges of siblings, outer ones first. Pandoc writes the ends of a bookmark
 * between two paragraphs; Word saves them inside the first paragraph (or first cell) and inside the one that follows.
 * @param {Sibling[]} siblings @param {(s: Sibling) => boolean} isPlainText
 */
function rangesOf(siblings, isPlainText) {
  /** @type {Map<string, Range>} Open bookmarks, by Word's id. */
  const open = new Map();
  const seen = new Set();
  /** @type {Range[]} */
  const ranges = [];
  siblings.forEach((s, i) => {
    for (const m of s.xml.matchAll(/<w:bookmark(Start|End)\b[^>]*>/g)) {
      const wordId = /\sw:id="([^"]*)"/.exec(m[0])?.[1] ?? '';
      if (m[1] === 'Start') {
        const name = NAME.exec(/\sw:name="([^"]*)"/.exec(m[0])?.[1] ?? '');
        if (!name || seen.has(name[1])) continue;
        seen.add(name[1]);
        open.set(wordId, { id: name[1], kind: /** @type {'b' | 'q'} */ (name[2]), depth: Number(name[3]), first: i, last: i });
        continue;
      }
      const range = open.get(wordId);
      if (!range) continue;
      open.delete(wordId);
      range.last = range.first === i || CONTENT.test(s.xml.slice(0, m.index)) ? i : i - 1;
      // Word puts the ends of several bookmarks side by side, in any order: they are not content of one another.
      while (range.first < range.last && isBookmark(siblings[range.first])) range.first++;
      while (range.last > range.first && isBookmark(siblings[range.last])) range.last--;
      // Ordinary text typed in Word right after a quotation lands inside its bookmark: it is no quotation.
      if (range.kind === 'q') while (range.last > range.first && isPlainText(siblings[range.last])) range.last--;
      ranges.push(range);
    }
  });
  ranges.sort((a, b) => a.first - b.first || b.last - a.last || a.depth - b.depth);
  /** @type {Range[]} */
  const around = [];
  return ranges.filter((range) => {
    while (around.length && around[around.length - 1].last < range.first) around.pop();
    if (around.length && around[around.length - 1].last < range.last) return false;
    around.push(range);
    return true;
  });
}

/** Pandoc's indent, in twips, for what goes on in a list item, by level: its own lists', whatever the template. */
const INDENT = 720;

/** The ids of the styles of ordinary text. @param {string} styles */
function textStyleIds(styles) {
  const ids = new Set();
  for (const m of styles.matchAll(/<w:style\b[^>]*\sw:styleId="([^"]*)"[^>]*>\s*<w:name\s+w:val="([^"]*)"/g)) if (TEXT_STYLES.has(xmlText(m[2]).toLowerCase())) ids.add(m[1]);
  return ids;
}

/**
 * `document.xml` with the content of each bookmark apart, between marker paragraphs, and the markers' prefix (`''`
 * when there is no such bookmark).
 * @param {string} xml @param {string} styles `word/styles.xml`
 * @returns {{ xml: string, prefix: string }}
 */
export function withNestingMarkers(xml, styles) {
  const start = xml.indexOf('<w:body>') + '<w:body>'.length;
  const end = xml.lastIndexOf('</w:body>');
  if (!xml.includes('_md2nIn_') || start < '<w:body>'.length || end < start) return { xml, prefix: '' };
  let prefix = 'MDNDXNEST';
  while (xml.includes(prefix)) prefix += 'X';

  const siblings = siblingsOf(xml.slice(start, end));
  const textStyles = textStyleIds(styles);
  const isPlainText = (/** @type {Sibling} */ s) => {
    if (s.tag !== 'w:p' || isListParagraph(s) || isIndented(s) || !/<w:t[\s>]/.test(s.xml)) return isBookmark(s);
    const style = /<w:pStyle\s+w:val="([^"]*)"/.exec(propertiesOf(s))?.[1];
    return style === undefined || textStyles.has(style);
  };
  const ranges = rangesOf(siblings, isPlainText);
  const paragraph = (/** @type {string} */ text, properties = '') => `<w:p>${properties}<w:r><w:t>${prefix}${text}Z</w:t></w:r></w:p>`;
  /** The indent that only says "still in the item", which Pandoc would read as a quotation once the block is apart. @param {string} part @param {number} depth */
  const freed = (part, depth) =>
    part.replace(/<w:ind\b[^>]*\/>/g, (indent) => (depth > 0 && /\sw:(?:left|start)="(\d+)"/.exec(indent)?.[1] === String(depth * INDENT) ? '' : indent));

  let next = 0;
  /** Siblings `from` to `to`, inside a block that is in `depth` items. @param {number} from @param {number} to @param {number} depth @returns {string} */
  const written = (from, to, depth) => {
    let out = '';
    let moved = '';
    let inList = false;
    for (let i = from; i <= to; i++) {
      const range = ranges[next]?.first === i && ranges[next].last <= to ? ranges[next] : undefined;
      if (range) {
        next++;
        const content = freed(written(range.first, range.last, range.depth), range.depth);
        const place = inList && range.depth > depth;
        // `o`, `c`: where it opens and closes; `p`: its place, right there unless a list goes on around it.
        const apart = paragraph(`o${range.kind}${range.id}`) + content + paragraph(`c${range.kind}${range.id}`);
        if (place) {
          out += paragraph(`p${range.kind}${range.id}`, `<w:pPr><w:ind w:left="${range.depth * INDENT}" w:firstLine="0"/></w:pPr>`);
          moved += apart;
        } else {
          out += moved + paragraph(`p${range.kind}${range.id}`) + apart;
          moved = '';
          inList = false;
        }
        i = range.last;
        continue;
      }
      const s = siblings[i];
      if (!isBookmark(s)) {
        inList = isListParagraph(s) || (inList && isIndented(s));
        if (!inList) {
          out += moved;
          moved = '';
        }
      }
      out += s.xml;
    }
    return out + moved;
  };
  return { xml: xml.slice(0, start) + written(0, siblings.length - 1, 0) + xml.slice(end), prefix };
}

/**
 * Pandoc's blocks with the content of each bookmark back in its place.
 * @param {Node[]} blocks @param {string} prefix From {@link withNestingMarkers}.
 * @returns {Node[]}
 */
export function withNesting(blocks, prefix) {
  const marker = new RegExp(`^${prefix}([ocp])([bq])([0-9a-f]{8})Z$`);
  const markerOf = (/** @type {Node} */ block) =>
    (block.t === 'Para' || block.t === 'Plain') && block.c.length === 1 && block.c[0].t === 'Str' ? marker.exec(block.c[0].c) : null;

  // Each content out of the blocks, by its id: a content may itself hold others.
  /** @type {Map<string, Node[]>} */
  const contents = new Map();
  /** @type {Array<{ id: string, blocks: Node[] }>} */
  const stack = [{ id: '', blocks: [] }];
  for (const block of blocks) {
    const m = markerOf(block);
    const top = stack[stack.length - 1];
    if (m?.[1] === 'o') stack.push({ id: m[3], blocks: [] });
    else if (m?.[1] === 'c' && top.id === m[3]) contents.set(m[3], /** @type {any} */ (stack.pop()).blocks);
    else if (m?.[1] !== 'c') top.blocks.push(block);
  }
  // A block that lost its end is read where it is, never dropped.
  const body = stack.flatMap((open) => open.blocks);

  /** @param {any} node @returns {any} */
  const placed = (node) => {
    if (Array.isArray(node)) {
      return node.flatMap((item) => {
        const m = item?.t ? markerOf(item) : null;
        if (!m) return [placed(item)];
        const content = contents.get(m[3]);
        if (!content) return [];
        contents.delete(m[3]);
        return m[2] === 'q' ? [{ t: 'BlockQuote', c: placed(unquoted(content)) }] : placed(content);
      });
    }
    if (!node || typeof node !== 'object') return node;
    return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, placed(value)]));
  };
  const out = placed(body);
  return contents.size ? [...out, ...[...contents.values()].flatMap(placed)] : out;
}

/**
 * The content of a quotation without the quotations its paragraphs' style made Pandoc read, which are that quotation
 * itself; one inside it has its own bookmark, so is still a marker here.
 * @param {Node[]} blocks @returns {Node[]}
 */
function unquoted(blocks) {
  return blocks.flatMap((block) => {
    if (block.t === 'BlockQuote') return unquoted(block.c);
    if (block.t === 'BulletList') return [{ t: block.t, c: block.c.map(unquoted) }];
    if (block.t === 'OrderedList') return [{ t: block.t, c: [block.c[0], block.c[1].map(unquoted)] }];
    return [block];
  });
}
