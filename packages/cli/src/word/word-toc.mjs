/**
 * A Word table of contents, read back as the Markdown one: a nested list of links to the headings, without
 * page numbers.
 *
 * Word writes a table of contents as a `TOC` field whose result holds one paragraph per entry, styled
 * `toc 1`, `toc 2`… (the style *name*; its id is translated: `TM1` in a French Word), each entry ending in
 * a tab and a `PAGEREF` field that shows the page number. Pandoc reads that `PAGEREF` as a link on the page
 * number, so an entry came back as `Introduction [1](#introduction)`, and, when the table carries links
 * (`\h`, Word's default), as a link inside a link, which Markdown cannot hold:
 * `[Introduction [1](#introduction)](#introduction)` (seen 2026-12-05 with `pandoc.wasm` on what Word 16.0.20625
 * returns). A page number means nothing in Markdown.
 *
 * So, before Pandoc reads the document, each entry paragraph of the field becomes a list paragraph (a
 * bullet list defined here, nested by the entry's level) holding one internal link, to the bookmark the
 * entry points at, around the entry's text. Pandoc then writes the list GitHub-flavoured Markdown uses for
 * a table of contents, its links resolved to the headings' identifiers. Field codes, the tab and the page
 * number are left out. A paragraph inside the field that is not an entry keeps its text as a plain
 * paragraph; one with no text (Word's closing paragraph of the field) goes.
 *
 * The title over it (style `TOC Heading`) is no chapter of the document, though Pandoc reads it as one: it comes
 * back in bold. A table with no entry (Pandoc writes the field empty, for Word to fill when it opens the
 * document) goes with its title.
 */

const NUMBERING_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml';
const NUMBERING_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering';
const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

/**
 * The end of the element whose start tag begins at `from` (same tag name, nesting counted), or -1.
 * @param {string} xml @param {string} tag @param {number} from
 */
function elementEnd(xml, tag, from) {
  const open = new RegExp(`<${tag}[\\s>]|</${tag}>`, 'g');
  open.lastIndex = from;
  let depth = 0;
  for (let m = open.exec(xml); m; m = open.exec(xml)) {
    depth += m[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return m.index + m[0].length;
  }
  return -1;
}

/**
 * Paragraph style id → table-of-contents level, from the built-in names `toc 1` to `toc 9`.
 * @param {string | undefined} stylesXml
 * @returns {Map<string, number>}
 */
function tocLevels(stylesXml) {
  const levels = new Map();
  for (const m of (stylesXml ?? '').matchAll(/<w:style\b([^>]*)>([\s\S]*?)<\/w:style>/g)) {
    const id = /\bw:styleId="([^"]*)"/.exec(m[1])?.[1];
    const name = /<w:name w:val="([^"]*)"/.exec(m[2])?.[1];
    const level = /^toc ([1-9])$/i.exec(name ?? '')?.[1];
    if (id && level) levels.set(id, Number(level));
  }
  return levels;
}

/** A bookmark name Word could have written: anything else is not turned into a link. */
const BOOKMARK = /^[\p{L}\p{N}_.-]{1,64}$/u;

/**
 * What one paragraph of the field says: its text outside field codes and outside `PAGEREF` results (still
 * escaped XML text), and the bookmark it points at, from `HYPERLINK \l`, `w:hyperlink w:anchor` or `PAGEREF`.
 * @param {string} paragraph
 */
function entryOf(paragraph) {
  /** @type {Array<{ instr: string, result: boolean }>} */
  const fields = [];
  let text = '';
  let anchor = '';
  const token =
    /<w:fldChar\b[^>]*w:fldCharType="(begin|separate|end)"[^>]*>|<w:instrText\b[^>]*>([^<]*)<\/w:instrText>|<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:hyperlink\b[^>]*\bw:anchor="([^"]*)"|<w:fldSimple\b[^>]*\bw:instr="\s*PAGEREF\s+([^\s"]+)[^"]*"[^>]*>[\s\S]*?<\/w:fldSimple>/g;
  for (const m of paragraph.matchAll(token)) {
    if (m[1] === 'begin') fields.push({ instr: '', result: false });
    else if (m[1] === 'separate') {
      const field = fields.at(-1);
      if (field) field.result = true;
    } else if (m[1] === 'end') fields.pop();
    else if (m[2] !== undefined) {
      const field = fields.at(-1);
      if (field && !field.result) field.instr += m[2];
    } else if (m[3] !== undefined) {
      const inCode = fields.some((f) => !f.result);
      const inPageNumber = fields.some((f) => /^\s*PAGEREF\b/.test(f.instr));
      if (!inCode && !inPageNumber) text += m[3];
    } else if (m[4] !== undefined) anchor ||= m[4];
    else if (m[5] !== undefined) anchor ||= m[5];
    if (m[1] === 'separate') {
      const instr = fields.at(-1)?.instr ?? '';
      anchor ||= /^\s*(?:HYPERLINK\b.*?\\l\s+"([^"]+)"|PAGEREF\s+(\S+))/.exec(instr)?.slice(1).find(Boolean) ?? '';
    }
  }
  return { text: text.trim(), anchor: BOOKMARK.test(anchor) ? anchor : '' };
}

/**
 * The `TOC` fields of `document.xml`, each as the span of whole paragraphs it covers.
 * @param {string} xml
 * @returns {Array<{ start: number, end: number }>}
 */
function tocSpans(xml) {
  const spans = [];
  const instr = /<w:instrText\b[^>]*>\s*TOC\b/g;
  for (let m = instr.exec(xml); m; m = instr.exec(xml)) {
    const begin = xml.lastIndexOf('w:fldCharType="begin"', m.index);
    const paragraphStart = Math.max(xml.lastIndexOf('<w:p>', begin), xml.lastIndexOf('<w:p ', begin));
    if (begin < 0 || paragraphStart < 0) continue;
    const fieldChar = /w:fldCharType="(begin|end)"/g;
    fieldChar.lastIndex = begin;
    let depth = 0;
    let fieldEnd = -1;
    for (let f = fieldChar.exec(xml); f; f = fieldChar.exec(xml)) {
      depth += f[1] === 'begin' ? 1 : -1;
      if (depth === 0) {
        fieldEnd = f.index;
        break;
      }
    }
    const paragraphEnd = fieldEnd < 0 ? -1 : xml.indexOf('</w:p>', fieldEnd);
    if (paragraphEnd < 0) continue;
    spans.push({ start: paragraphStart, end: paragraphEnd + '</w:p>'.length });
    instr.lastIndex = paragraphEnd;
  }
  return spans;
}

/**
 * Where the title paragraph right before `start` begins (style `TOC Heading`, whose id a translated Word changes),
 * or `start` when there is none.
 * @param {string} xml @param {number} start @param {string | undefined} stylesXml
 */
function titleStart(xml, start, stylesXml) {
  const before = Math.max(xml.lastIndexOf('<w:p>', start - 1), xml.lastIndexOf('<w:p ', start - 1));
  if (before < 0) return start;
  const paragraph = xml.slice(before, start);
  if (!/<\/w:p>\s*$/.test(paragraph) || paragraph.indexOf('</w:p>') !== paragraph.lastIndexOf('</w:p>')) return start;
  const style = /<w:pStyle w:val="([^"]*)"/.exec(paragraph)?.[1];
  if (style === undefined) return start;
  if (style === 'TOCHeading') return before;
  for (const m of (stylesXml ?? '').matchAll(/<w:style\b([^>]*)>([\s\S]*?)<\/w:style>/g)) {
    if (/\bw:styleId="([^"]*)"/.exec(m[1])?.[1] === style) return /<w:name w:val="TOC Heading"/i.test(m[2]) ? before : start;
  }
  return start;
}

/** A table of figures: a `TOC` field over a caption sequence (`\c "Figure"`) or caption styles (`\t "Image Caption"`). */
const FIGURE_LIST = /<w:instrText\b[^>]*>\s*TOC\b[^<]*\\[ct]\s/;

/** The word tables are numbered with in each language: `tbl` in `crossrefs.lua` (a test compares them), and Word's own. */
export const TABLE_WORDS = new Set(['Table', 'Tableau', 'Tabelle', 'Tabla', 'Таблица', '表', 'جدول']);

/**
 * The parts without their tables of figures, and which lists they were: `lof` and `lot` of the front matter, the
 * form `crossrefs.lua` writes them from (ADR 0021). A list of tables is one over the sequence the document's
 * `Table Caption` paragraphs number, over that style, or over the word tables are numbered with, which is all there is
 * to tell it by in a document without a numbered table; any other is a list of figures. The title paragraph
 * before the field (style `TOC Heading`) goes with it: in Markdown the list is a key, not text.
 * @template {{ name: string, data: string | Uint8Array }} P
 * @param {P[]} parts
 * @returns {{ parts: P[], lof: boolean, lot: boolean }}
 */
export function withoutTablesOfFigures(parts) {
  let lof = false;
  let lot = false;
  const styles = parts.find((p) => p.name === 'word/styles.xml')?.data;
  const out = parts.map((p) => {
    if (p.name !== 'word/document.xml' || typeof p.data !== 'string' || !FIGURE_LIST.test(p.data)) return p;
    let xml = p.data;
    const tableSequences = new Set(
      [...xml.matchAll(/<w:p\b(?:(?!<\/w:p>)[\s\S])*?<w:pStyle w:val="TableCaption"\s*\/>(?:(?!<\/w:p>)[\s\S])*?SEQ\s+([^\s\\<]+)/g)].map((m) => m[1]),
    );
    for (const span of tocSpans(xml).reverse()) {
      const field = xml.slice(span.start, span.end);
      const instr = /<w:instrText\b[^>]*>([^<]*)<\/w:instrText>/.exec(field)?.[1] ?? '';
      const over = /\\[ct]\s+(?:&quot;|")([^"&]*)(?:&quot;|")/.exec(instr)?.[1];
      if (over === undefined) continue;
      if (tableSequences.has(over) || TABLE_WORDS.has(over) || /^Table Caption$/i.test(over)) lot = true;
      else lof = true;
      xml = xml.slice(0, titleStart(xml, span.start, typeof styles === 'string' ? styles : undefined)) + xml.slice(span.end);
    }
    return { ...p, data: xml };
  });
  return { parts: out, lof, lot };
}

/**
 * The parts without any table of contents: the content control Word and Pandoc put one in, its title included, or
 * the bare field. For the merge (ADR 0015), where a table of contents is no one's edit.
 * @template {{ name: string, data: string | Uint8Array }} P
 * @param {P[]} parts @returns {P[]}
 */
export function withoutTableOfContents(parts) {
  return parts.map((p) => {
    if (p.name !== 'word/document.xml' || typeof p.data !== 'string') return p;
    let xml = p.data;
    for (let at = xml.indexOf('<w:sdt>'); at >= 0; ) {
      const end = elementEnd(xml, 'w:sdt', at);
      if (end < 0) break;
      const toc = /<w:docPartGallery\b[^>]*w:val="Table of Contents"/.test(xml.slice(at, end));
      if (toc) xml = xml.slice(0, at) + xml.slice(end);
      at = xml.indexOf('<w:sdt>', toc ? at : end);
    }
    for (const span of tocSpans(xml).reverse()) xml = xml.slice(0, span.start) + xml.slice(span.end);
    return { ...p, data: xml };
  });
}

/**
 * The parts with every table of contents of `word/document.xml` turned into a nested bullet list of links,
 * and the bullet list defined in `word/numbering.xml` (added, with its relationship, when the content has
 * no numbering part). Parts are returned unchanged when there is no table of contents.
 *
 * @param {Array<{ name: string, contentType: string, data: string | Uint8Array }>} parts
 * @returns {Array<{ name: string, contentType: string, data: string | Uint8Array }>}
 */
export function withTableOfContentsAsList(parts) {
  const document = parts.find((p) => p.name === 'word/document.xml');
  if (!document || typeof document.data !== 'string') return parts;
  const spans = tocSpans(document.data);
  if (spans.length === 0) return parts;

  const text = (/** @type {string} */ name) => {
    const data = parts.find((p) => p.name === name)?.data;
    return typeof data === 'string' ? data : undefined;
  };
  const levels = tocLevels(text('word/styles.xml'));
  const numberingPart = parts.find((p) => p.contentType === NUMBERING_TYPE && typeof p.data === 'string');
  const numbering = /** @type {string | undefined} */ (numberingPart?.data);
  const highest = (/** @type {RegExp} */ re) => Math.max(0, ...[...(numbering ?? '').matchAll(re)].map((m) => Number(m[1])));
  const abstractId = highest(/<w:abstractNum\b[^>]*\bw:abstractNumId="(\d+)"/g) + 1;
  const numId = highest(/<w:num\b[^>]*\bw:numId="(\d+)"/g) + 1;

  let xml = document.data;
  for (const span of spans.reverse()) {
    const field = xml.slice(span.start, span.end);
    let out = '';
    for (let at = field.search(/<w:p[\s>]/); at >= 0; ) {
      const end = elementEnd(field, 'w:p', at);
      if (end < 0) break;
      const paragraph = field.slice(at, end);
      const { text: entryText, anchor } = entryOf(paragraph);
      const style = /<w:pStyle w:val="([^"]*)"/.exec(paragraph)?.[1] ?? '';
      const level = levels.get(style) ?? (anchor ? 1 : 0);
      if (entryText) {
        const run = `<w:r><w:t xml:space="preserve">${entryText}</w:t></w:r>`;
        out += level
          ? `<w:p><w:pPr><w:numPr><w:ilvl w:val="${level - 1}"/><w:numId w:val="${numId}"/></w:numPr></w:pPr>` +
            (anchor ? `<w:hyperlink w:anchor="${anchor}">${run}</w:hyperlink>` : run) +
            '</w:p>'
          : `<w:p>${run}</w:p>`;
      }
      const next = field.slice(end).search(/<w:p[\s>]/);
      at = next < 0 ? -1 : end + next;
    }
    const start = titleStart(xml, span.start, text('word/styles.xml'));
    const title = out && start < span.start ? entryOf(xml.slice(start, span.start)).text : '';
    const boldTitle = title ? `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${title}</w:t></w:r></w:p>` : '';
    xml = xml.slice(0, start) + boldTitle + out + xml.slice(span.end);
  }

  const lvls = Array.from(
    { length: 9 },
    (_, i) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/></w:lvl>`,
  ).join('');
  const abstractNum = `<w:abstractNum w:abstractNumId="${abstractId}">${lvls}</w:abstractNum>`;
  const num = `<w:num w:numId="${numId}"><w:abstractNumId w:val="${abstractId}"/></w:num>`;

  /** @type {Array<{ name: string, contentType: string, data: string | Uint8Array }>} */
  const out = parts.map((p) => (p === document ? { ...p, data: xml } : p));
  if (numberingPart && numbering) {
    // The schema wants every w:abstractNum before the first w:num.
    const firstNum = numbering.search(/<w:num\b/);
    const withAbstract =
      firstNum >= 0 ? numbering.slice(0, firstNum) + abstractNum + numbering.slice(firstNum) : numbering.replace('</w:numbering>', abstractNum + '</w:numbering>');
    const index = out.indexOf(numberingPart);
    out[index] = { ...numberingPart, data: withAbstract.replace('</w:numbering>', num + '</w:numbering>') };
    return out;
  }
  out.push({
    name: 'word/numbering.xml',
    contentType: NUMBERING_TYPE,
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:numbering xmlns:w="${W_NS}">${abstractNum}${num}</w:numbering>`,
  });
  const relsName = 'word/_rels/document.xml.rels';
  const rels = out.findIndex((p) => p.name === relsName);
  const relationship = `<Relationship Id="rIdMd2ndToc" Type="${NUMBERING_REL}" Target="numbering.xml"/>`;
  if (rels >= 0 && typeof out[rels].data === 'string') {
    out[rels] = { ...out[rels], data: /** @type {string} */ (out[rels].data).replace('</Relationships>', relationship + '</Relationships>') };
  } else {
    out.push({
      name: relsName,
      contentType: 'application/vnd.openxmlformats-package.relationships+xml',
      data:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relationship}</Relationships>`,
    });
  }
  return out;
}
