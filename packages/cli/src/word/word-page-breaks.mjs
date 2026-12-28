/**
 * Page breaks read back as `\newpage`, which `packages/pandoc-filter/pagebreaks.lua` writes as a page break again.
 *
 * Pandoc's `.docx` reader drops them. So they are read from Word's XML first: {@link withPageBreakMarkers} puts a
 * paragraph holding a marker, a word found nowhere in the document, where a page starts; {@link withPageBreaks}
 * writes each as `\newpage`. A page starts after `w:br w:type="page"` (Ctrl+Enter) or before a paragraph with its own
 * `w:pageBreakBefore`; not where only a style asks for it, and not at the paragraph of `titlepage: true`, which the
 * front matter carries (`word-front-matter.mjs`). Only paragraphs of the body itself are looked at.
 */

import { isListParagraph, propertiesOf, siblingsOf } from './word-nesting.mjs';

/** @typedef {{ t: string, c?: any }} Node */

const PAGE_BREAK = /^<w:br\s[^>]*w:type="page"[^>]*\/>$/;
const BREAK_BEFORE = /<w:pageBreakBefore(?:\s*\/>|\s+w:val="(?:1|true|on)"\s*\/>)/;
/** Something on the page: text, a drawing, an equation, a note's or a field's mark. */
const SHOWN = /<(?:w:t|w:drawing|w:pict|w:object|w:sym|w:footnoteReference|w:endnoteReference|m:oMath)[\s>/]/;

/** The paragraph `titlepage: true` writes: empty, 1 pt high. @param {string} properties @param {string} xml */
const isTitlePageBreak = (properties, xml) => !SHOWN.test(xml) && /\bw:line="20"/.test(properties) && /\bw:lineRule="exact"/.test(properties);

/**
 * Each page break of a paragraph, with the elements open around it.
 * @param {string} xml @returns {Array<{ start: number, end: number, open: string[] }>}
 */
function breaksOf(xml) {
  /** @type {string[]} */
  const open = [];
  const breaks = [];
  for (const m of xml.matchAll(/<(\/?)([\w.-]+(?::[\w.-]+)?)[^>]*?(\/?)>/g)) {
    if (m[1]) open.pop();
    else if (!m[3]) open.push(m[2]);
    // A break removed by a tracked change, or in a text box, starts no page.
    else if (PAGE_BREAK.test(m[0]) && !open.includes('w:del') && !open.includes('w:txbxContent')) {
      breaks.push({ start: m.index, end: m.index + m[0].length, open: [...open] });
    }
  }
  return breaks;
}

/**
 * `document.xml` with a marker paragraph where each page starts, and the markers' prefix.
 * @param {string} xml @returns {{ xml: string, prefix: string }}
 */
export function withPageBreakMarkers(xml) {
  const start = xml.indexOf('<w:body>') + '<w:body>'.length;
  const end = xml.lastIndexOf('</w:body>');
  if (!/w:type="page"|<w:pageBreakBefore/.test(xml) || start < '<w:body>'.length || end < start) return { xml, prefix: '' };
  let prefix = 'MDNDXPAGE';
  while (xml.includes(prefix)) prefix += 'X';
  const marker = `<w:p><w:r><w:t>${prefix}Z</w:t></w:r></w:p>`;

  let out = '';
  let first = true;
  for (const sibling of siblingsOf(xml.slice(start, end))) {
    if (sibling.tag !== 'w:p') {
      out += sibling.xml;
      first &&= !SHOWN.test(sibling.xml);
      continue;
    }
    const properties = propertiesOf(sibling);
    // Before the first thing of the document, a page is starting anyway.
    let before = !first && BREAK_BEFORE.test(properties) && !isTitlePageBreak(properties, sibling.xml) ? marker : '';
    let after = '';
    // A list item or a heading cut in two would be two of them: its break goes after it.
    const whole = isListParagraph(sibling) || /<w:pStyle\s+w:val="(?:Heading|Titre)/i.test(properties);
    let rest = sibling.xml;
    let cut = '';
    let taken = 0;
    for (const found of breaksOf(sibling.xml)) {
      const head = rest.slice(0, found.start - taken);
      const tail = rest.slice(found.end - taken);
      if (!SHOWN.test(head)) {
        before += marker;
        rest = head + tail;
        taken += found.end - found.start;
      } else if (SHOWN.test(tail) && !whole && found.open.join() === 'w:p,w:r') {
        const run = head.slice(Math.max(head.lastIndexOf('<w:r>'), head.lastIndexOf('<w:r ')));
        const style = /<w:rPr>[\s\S]*?<\/w:rPr>/.exec(run)?.[0] ?? '';
        cut += `${head}</w:r></w:p>${marker}`;
        const reopened = `<w:p>${properties}<w:r>${style}`;
        rest = reopened + tail;
        taken = found.end - reopened.length;
      } else {
        after += marker;
        rest = head + tail;
        taken += found.end - found.start;
      }
    }
    out += before + cut + rest + after;
    first &&= !SHOWN.test(sibling.xml) && !before && !after;
  }
  return { xml: xml.slice(0, start) + out + xml.slice(end), prefix };
}

/**
 * Pandoc's blocks with each marker written as `\newpage`.
 * @param {unknown} node @param {string} prefix From {@link withPageBreakMarkers}; `''` leaves `node` as it is.
 * @returns {unknown}
 */
export function withPageBreaks(node, prefix) {
  if (!prefix) return node;
  if (Array.isArray(node)) return node.map((item) => withPageBreaks(item, prefix));
  if (!node || typeof node !== 'object') return node;
  const el = /** @type {Node} */ (node);
  if ((el.t === 'Para' || el.t === 'Plain') && el.c.length === 1 && el.c[0].t === 'Str' && el.c[0].c === `${prefix}Z`) {
    // The line break at the end keeps a blank line after it (see `withRawFences`).
    return { t: 'RawBlock', c: ['gfm', '\\newpage\n'] };
  }
  for (const key of Object.keys(el)) /** @type {any} */ (el)[key] = withPageBreaks(/** @type {any} */ (el)[key], prefix);
  return el;
}
