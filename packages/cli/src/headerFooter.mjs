/**
 * Header and footer without a template (ADR 0021 part B): Pandoc's own variable names, read from the front matter.
 *
 * - `headertext`, `footertext`: ConTeXt's, placed as ConTeXt's `\setupheadertexts` places its arguments (read in
 *   its source, `page-txt.mklx`, 2026-12-17): one value in the middle; two, left and right; three, a location
 *   (`text`, `margin`, `edge`: one line here, so ignored) then left and right; four, left and right of odd pages
 *   then right and left of even pages; five, a location then the same four. Word's even-page header needs parts
 *   rule 7 does not list, so four and five values keep the odd pages' and say so. In a right-to-left document
 *   "left" is the side the line starts on, as everything else in such a document.
 * - `page-numbering`: Typst's pattern, restricted to what a Word field can show: `"1"`, `"i"`, `"I"`, `"a"`, `"A"`,
 *   and `"1 / 1"` (page and total, written « Page 2 sur 3 » in the document's language). `none` or `false`: no
 *   number. Absent: the caller's setting (`footerPageNumber`, a centred `1`).
 * - `titlepage: true`, Eisvogel's: the title block alone on page 1, which has no header and no footer (the break
 *   itself is the Lua filter's; here only the empty first-page parts and `w:titlePg`).
 *
 * Security (AGENTS.md rules 2 and 7): every text is reduced to plain text by Pandoc before it gets here and
 * escaped before it enters the XML; the only fields are `PAGE` and `NUMPAGES`, the pattern is compared with a
 * closed list, never copied. The parts go into the reference document only, which Pandoc carries over.
 */

import { isRightToLeftLanguage } from './documentLanguage.mjs';

/** The front matter keys this module reads; their presence in the source decides whether it is read at all. */
export const HEADER_FOOTER_KEYS = Object.freeze(['headertext', 'footertext', 'page-numbering', 'titlepage']);

/**
 * The paragraph that opens the body after a title page (`titlepage: true`): an empty paragraph of 1 pt that starts
 * page 2, so page 1 keeps nothing but the title block. The CLI's is written by `md2nativedocx.lua`
 * (`TITLE_PAGE_BREAK`, the same text, checked by test/header-footer.test.mjs); the browser converter, which does not
 * run that filter, puts this one at the start of the body itself.
 */
export const TITLE_PAGE_BREAK_XML =
  '<w:p><w:pPr><w:pageBreakBefore/><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>';

const W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

/** `PAGE` switches for Typst's numbering symbols. */
export const PAGE_FORMATS = { 1: '', i: ' \\* roman', I: ' \\* ROMAN', a: ' \\* alphabetic', A: ' \\* ALPHABETIC' };

/** « Page 2 of 3 » per language: the text before the page, between page and total, after the total. */
export const PAGE_OF_TOTAL = {
  en: ['Page ', ' of ', ''],
  fr: ['Page ', ' sur ', ''],
  de: ['Seite ', ' von ', ''],
  es: ['Página ', ' de ', ''],
  ru: ['Страница ', ' из ', ''],
  zh: ['第 ', ' 页，共 ', ' 页'],
  ar: ['صفحة ', ' من ', ''],
};

function escapeXml(text) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
}

/** A front matter value as Pandoc's `meta-json` gives it (plain text, list or boolean) → list of strings. */
function textValues(value) {
  if (value === undefined || value === null) return [];
  const list = Array.isArray(value) ? value : [value];
  return list.map((item) => (typeof item === 'string' ? item : typeof item === 'number' ? String(item) : '')).map((s) => s.replace(/\s+/g, ' ').trim());
}

/**
 * Left, middle and right of one line from ConTeXt's arguments.
 * @param {string} key `headertext` or `footertext`, for the warning
 * @param {string[]} values
 * @param {string[]} warnings
 */
function placeTexts(key, values, warnings) {
  switch (values.length) {
    case 0: return null;
    case 1: return { left: '', middle: values[0], right: '' };
    case 2: return { left: values[0], middle: '', right: values[1] };
    case 3: return { left: values[1], middle: '', right: values[2] };
    default: {
      const odd = values.length === 4 ? values.slice(0, 2) : values.slice(1, 3);
      warnings.push(`${key}: ${values.length} values give even pages their own ${key === 'headertext' ? 'header' : 'footer'}, which is not supported; the odd pages' is used on every page`);
      return { left: odd[0], middle: '', right: odd[1] };
    }
  }
}

function isFalse(value) {
  return value === false || (typeof value === 'string' && /^(none|false)$/i.test(value.trim()));
}

/**
 * The page number asked for: `null` for none, else `{ format, total }`.
 * @param {unknown} pattern `page-numbering`
 * @param {boolean} fallback the caller's `footerPageNumber`
 * @param {string[]} warnings
 */
function pageNumber(pattern, fallback, warnings) {
  if (pattern === undefined || pattern === null) return fallback ? { format: '', total: false } : null;
  if (isFalse(pattern) || pattern === '') return null;
  const text = typeof pattern === 'string' ? pattern.replace(/\s+/g, '') : String(pattern);
  if (Object.hasOwn(PAGE_FORMATS, text)) return { format: PAGE_FORMATS[text], total: false };
  if (text === '1/1') return { format: '', total: true };
  warnings.push(`page-numbering: pattern not supported, "1" used instead (supported: "1", "1 / 1", "i", "I", "a", "A", none)`);
  return { format: '', total: false };
}

/**
 * What the header and footer hold, from the front matter (Pandoc's `meta-json`) and the caller's settings.
 * `null` when nothing is asked: the reference document is then left as it is.
 * @param {Record<string, unknown>} meta
 * @param {{ footerPageNumber?: boolean, language?: string }} [settings]
 * @returns {{ plan: null | { header: Slots | null, footer: Slots | null, number: { format: string, total: boolean } | null, titlePage: boolean, rtl: boolean, language: string }, warnings: string[] }}
 * @typedef {{ left: string, middle: string, right: string }} Slots
 */
export function headerFooterPlan(meta = {}, settings = {}) {
  const warnings = [];
  const header = placeTexts('headertext', textValues(meta.headertext), warnings);
  const footer = placeTexts('footertext', textValues(meta.footertext), warnings);
  const number = pageNumber(meta['page-numbering'], settings.footerPageNumber === true, warnings);
  const titlePage = meta.titlepage === true || meta.titlepage === 'true';
  const lang = typeof meta.lang === 'string' && meta.lang.trim() ? meta.lang : (settings.language ?? 'en');
  if (!header && !footer && !number && !titlePage) return { plan: null, warnings };
  return {
    plan: { header, footer, number, titlePage, rtl: isRightToLeftLanguage(lang), language: lang },
    warnings,
  };
}

/** A run of text; `<w:rtl/>` in a right-to-left document, as Pandoc marks its own runs there. */
function textRun(text, rtl = false) {
  return text ? `<w:r>${rtl ? '<w:rPr><w:rtl/></w:rPr>' : ''}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>` : '';
}

function fieldRuns(instruction, cached) {
  return (
    '<w:r><w:fldChar w:fldCharType="begin"/></w:r>' +
    `<w:r><w:instrText xml:space="preserve"> ${instruction} </w:instrText></w:r>` +
    '<w:r><w:fldChar w:fldCharType="separate"/></w:r>' +
    `<w:r><w:t>${cached}</w:t></w:r>` +
    '<w:r><w:fldChar w:fldCharType="end"/></w:r>'
  );
}

function numberRuns(number, language, rtl) {
  const page = fieldRuns(`PAGE${number.format}`, '1');
  if (!number.total) return page;
  const words = PAGE_OF_TOTAL[language.toLowerCase().split(/[-_]/)[0]] ?? PAGE_OF_TOTAL.en;
  return textRun(words[0], rtl) + page + textRun(words[1], rtl) + fieldRuns('NUMPAGES', '1') + textRun(words[2], rtl);
}

/**
 * One header or footer line: a centred paragraph for a middle text alone, else left text, a positional tab to the
 * middle, middle text, a positional tab to the right, right text. Positional tabs (`w:ptab`) are placed from the
 * margins of the page they are on, not from a stop: the header and footer parts are shared by every section, and a
 * landscape section's right text then still reaches its own margin (a stop, or a table at 100 %, kept the portrait
 * width there in Word 16, 2026-12-17). LibreOffice reads a positional tab as an ordinary tab, so the paragraph also
 * has stops at the middle and the end of the main section's text area (`textWidthTwips`): there, a landscape
 * section keeps the portrait positions. In a right-to-left document the paragraph is marked `w:bidi`, so the first
 * text is on the side its lines start.
 * @param {'Header' | 'Footer'} style
 * @param {{ left: string, middle: string, right: string }} slots texts already in runs
 */
function lineParagraph(style, slots, textWidthTwips, rtl) {
  const bidi = rtl ? '<w:bidi/>' : '';
  if (!slots.left && !slots.right) {
    return `<w:p><w:pPr><w:pStyle w:val="${style}"/>${bidi}<w:jc w:val="center"/></w:pPr>${slots.middle}</w:p>`;
  }
  const ptab = (alignment) => `<w:r><w:ptab w:relativeTo="margin" w:alignment="${alignment}" w:leader="none"/></w:r>`;
  const tabs = `<w:tabs><w:tab w:val="center" w:pos="${Math.round(textWidthTwips / 2)}"/><w:tab w:val="right" w:pos="${textWidthTwips}"/></w:tabs>`;
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/>${tabs}${bidi}</w:pPr>${slots.left}${ptab('center')}${slots.middle}${ptab('right')}${slots.right}</w:p>`;
}

/**
 * The parts to add to the reference document for `plan`: `word/header1.xml`, `word/footer1.xml`, and for a title
 * page the empty `word/header2.xml` and `word/footer2.xml`. Each entry says which reference of the `w:sectPr` it is.
 * @param {NonNullable<ReturnType<typeof headerFooterPlan>['plan']>} plan
 * @param {number} textWidthTwips the main section's page width less its side margins
 * @returns {Array<{ name: string, kind: 'header' | 'footer', type: 'default' | 'first', xml: string }>}
 */
export function headerFooterParts(plan, textWidthTwips) {
  const parts = [];
  const part = (kind, body) =>
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:${kind === 'header' ? 'hdr' : 'ftr'} ${W_NS}>${body}</w:${kind === 'header' ? 'hdr' : 'ftr'}>`;
  if (plan.header) {
    const { left, middle, right } = plan.header;
    const runs = { left: textRun(left, plan.rtl), middle: textRun(middle, plan.rtl), right: textRun(right, plan.rtl) };
    parts.push({ name: 'word/header1.xml', kind: 'header', type: 'default', xml: part('header', lineParagraph('Header', runs, textWidthTwips, plan.rtl)) });
  }
  if (plan.footer || plan.number) {
    const slots = plan.footer ?? { left: '', middle: '', right: '' };
    const runs = { left: textRun(slots.left, plan.rtl), middle: textRun(slots.middle, plan.rtl), right: textRun(slots.right, plan.rtl) };
    if (plan.number) {
      // The number goes in the middle when the footer leaves it free (ConTeXt's and this project's default
      // place), else on the right, else after the right text.
      const page = numberRuns(plan.number, plan.language, plan.rtl);
      if (!slots.middle) runs.middle = page;
      else if (!slots.right) runs.right = page;
      else runs.right += textRun(' ', plan.rtl) + page;
    }
    parts.push({ name: 'word/footer1.xml', kind: 'footer', type: 'default', xml: part('footer', lineParagraph('Footer', runs, textWidthTwips, plan.rtl)) });
  }
  if (plan.titlePage && parts.length > 0) {
    // Empty, so the title page has neither: Word shows a section's first-page parts when `w:titlePg` is set.
    parts.push({ name: 'word/header2.xml', kind: 'header', type: 'first', xml: part('header', '<w:p><w:pPr><w:pStyle w:val="Header"/></w:pPr></w:p>') });
    parts.push({ name: 'word/footer2.xml', kind: 'footer', type: 'first', xml: part('footer', '<w:p><w:pPr><w:pStyle w:val="Footer"/></w:pPr></w:p>') });
  }
  return parts;
}
