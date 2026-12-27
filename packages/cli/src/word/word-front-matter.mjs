/**
 * What the front matter said besides the title block, read back from a Word document: the language, the reading
 * direction, the header, the footer, the page number and the title page (ADR 0021).
 *
 * Everything is read where Pandoc and `headerFooter.mjs` wrote it, and Word keeps it there when it saves the document
 * (Word 16, 2026-12-27): no mark of our own.
 * - `lang`: the document's language property (`dc:language`). Pandoc writes it for a document that has a `lang`; Word
 *   gives a document of its own none, so a report typed in a French Word does not come back with one. The Word add-in
 *   is not given the properties: it says the language of the document's text instead, which Word always has.
 * - `dir`: the document property Pandoc makes of it, left out when the language already says it.
 * - `headertext`, `footertext`, `page-numbering`: a header or footer in one of the shapes `headerFooter.mjs` writes,
 *   whoever wrote it: one centred line, or one line with its left, middle and right texts. Any other one (a logo, a
 *   table, several lines) is counted, never dropped without a word (ADR 0014).
 * - `titlepage`: the paragraph that opens page 2.
 *
 * For a document read whole only: a passage copied from Word has no header, and its reader asked for the passage.
 */
import { isRightToLeftLanguage } from '../documentLanguage.mjs';
import { PAGE_FORMATS, PAGE_OF_TOTAL } from '../headerFooter.mjs';
import { xmlText } from './mermaid-text.mjs';

/** @typedef {{ name: string, data: string | Uint8Array }} Part */
/** @typedef {{ left: string, middle: string, right: string }} Slots */

/** The shape of a language tag. The document may come from anyone: nothing else is written after `lang:`. */
const LANGUAGE_TAG = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$/;

// Characters XML cannot hold stand for what is not text, so no text can be taken for one of them.
const MIDDLE = '\u0001';
const RIGHT = '\u0002';
const TOTAL = '\u0003';
/** The page number, by its format: `PAGE_FORMATS` in order. */
const PAGES = Object.entries(PAGE_FORMATS).map(([symbol, format], i) => ({ symbol, format, char: String.fromCharCode(0x10 + i) }));

/** @param {string} text As metadata Pandoc writes. */
const metaText = (text) => ({ t: 'MetaInlines', c: text.split(' ').flatMap((word, i) => [...(i ? [{ t: 'Space' }] : []), ...(word ? [{ t: 'Str', c: word }] : [])]) });

/** @param {Part[]} parts @param {string} name */
function xmlOf(parts, name) {
  const data = parts.find((p) => p.name === name)?.data;
  return typeof data === 'string' ? data : '';
}

/** What Pandoc's own styles say when the Markdown has no `lang`: as text language, no sign of one. */
const NO_LANGUAGE = 'en-US';

/**
 * The language and direction the document declares.
 * @param {Part[]} parts
 * @param {string} [textLanguage] The language of its text, for a document given without its properties (the add-in).
 * @returns {{ lang?: string, dir?: string }}
 */
function languageOf(parts, textLanguage) {
  const core = xmlOf(parts, 'docProps/core.xml');
  const lang = core ? (/<dc:language>\s*([^<]*?)\s*<\/dc:language>/.exec(core)?.[1] ?? '') : textLanguage && textLanguage !== NO_LANGUAGE ? textLanguage : '';
  const dir = /<property\b[^>]*\bname="dir"[^>]*>\s*<vt:lpwstr>\s*(rtl|ltr)\s*<\/vt:lpwstr>/.exec(xmlOf(parts, 'docProps/custom.xml'))?.[1];
  const known = LANGUAGE_TAG.test(lang) ? lang : undefined;
  const natural = isRightToLeftLanguage(known) ? 'rtl' : undefined;
  return { ...(known ? { lang: known } : {}), ...(dir && dir !== natural ? { dir } : {}) };
}

/**
 * A paragraph's content as text, its tabs and page fields as the characters above; null when it holds anything else.
 * @param {string} paragraph
 */
function lineOf(paragraph) {
  // What a field shows is its last result; only its instruction counts. A simple field (`w:fldSimple`) is one too.
  let text = '';
  /** @type {Array<{ code: string, result: boolean }>} */
  const fields = [];
  /** @param {string} code */
  const field = (code) => {
    const instruction = xmlText(code).replace(/\\\*\s*MERGEFORMAT\b/i, '').replace(/\s+/g, ' ').trim();
    if (/^NUMPAGES$/i.test(instruction)) return TOTAL;
    // The case of the format is its meaning: `roman` is i, `ROMAN` is I. Word writes `Arabic` for a plain number.
    const plain = instruction.replace(/^PAGE\b/i, 'PAGE').replace(/ \\\* Arabic$/i, '');
    return PAGES.find(({ format }) => plain === `PAGE${format}`)?.char ?? null;
  };
  const simple = paragraph.replace(/<w:fldSimple\b[^>]*\bw:instr="([^"]*)"[^>]*>[\s\S]*?<\/w:fldSimple>/g, (_, code) =>
    `<w:fldChar w:fldCharType="begin"/><w:instrText>${code}</w:instrText><w:fldChar w:fldCharType="end"/>`);
  const token = /<w:fldChar\b[^>]*\bw:fldCharType="(begin|separate|end)"[^>]*>|<w:instrText\b[^>]*>([^<]*)<\/w:instrText>|<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:ptab\b[^>]*\bw:alignment="(center|right)"[^>]*>|<(w:tab|w:br|w:cr|w:sym|w:drawing|w:pict|w:object|w:hyperlink|w:sdt|m:oMath)(?=[\s/>])[^>]*>/g;
  for (const m of simple.replace(/<w:pPr>[\s\S]*?<\/w:pPr>/, '').matchAll(token)) {
    const open = fields[fields.length - 1];
    if (m[1] === 'begin') fields.push({ code: '', result: false });
    else if (m[1] === 'separate') {
      if (open) open.result = true;
    } else if (m[1] === 'end') {
      const done = fields.pop();
      const char = done ? field(done.code) : null;
      if (char === null || fields.length) return null;
      text += char;
    } else if (m[2] !== undefined) {
      if (open && !open.result) open.code += m[2];
    } else if (m[3] !== undefined) {
      if (!open) text += xmlText(m[3]);
    } else if (m[4]) text += m[4] === 'center' ? MIDDLE : RIGHT;
    else return null;
  }
  return fields.length ? null : text;
}

/**
 * The three texts of a header or footer in a shape `headerFooter.mjs` writes: null when it has another, undefined when
 * it is empty.
 * @param {string} xml @returns {Slots | null | undefined}
 */
function slotsOf(xml) {
  const paragraphs = xml.match(/<w:p(?=[\s>])[^>]*>[\s\S]*?<\/w:p>/g) ?? [];
  const lines = paragraphs.map(lineOf);
  if (lines.every((line) => line !== null && !line.trim()) && !/<w:tbl>/.test(xml)) return undefined;
  const line = lines[0];
  if (lines.length !== 1 || line === null || /<w:tbl>/.test(xml)) return null;
  const [left, middle, right, ...more] = line.split(new RegExp(`[${MIDDLE}${RIGHT}]`)).map((s) => s.replace(/\s+/g, ' ').trim());
  if (middle === undefined) return /<w:jc\s+w:val="center"\s*\/>/.test(paragraphs[0]) ? { left: '', middle: left, right: '' } : null;
  return right !== undefined && more.length === 0 && line.indexOf(MIDDLE) < line.indexOf(RIGHT) ? { left, middle, right } : null;
}

/** @param {string} text */
const hasField = (text) => text.includes(TOTAL) || PAGES.some(({ char }) => text.includes(char));

/**
 * The page number a footer shows, taken out of its texts, where `headerFooterParts()` puts it: alone in the middle, else
 * alone on the right, else after the right text. `Page 2 of 3` is read in every language it is written in.
 * @param {Slots} slots @returns {{ slots: Slots, number?: string }}
 */
function withoutNumber(slots) {
  const forms = [
    ...PAGES.map(({ symbol, char }) => ({ text: char, number: symbol })),
    ...Object.values(PAGE_OF_TOTAL).map(([before, between, after]) => ({ text: `${before}${PAGES[0].char}${between}${TOTAL}${after}`.trim(), number: '1 / 1' })),
  ];
  for (const { text, number } of forms) {
    if (slots.middle === text) return { slots: { ...slots, middle: '' }, number };
    if (slots.right === text) return { slots: { ...slots, right: '' }, number };
    if (slots.right.endsWith(` ${text}`)) return { slots: { ...slots, right: slots.right.slice(0, -text.length - 1) }, number };
  }
  return { slots };
}

/**
 * The texts as `headertext` and `footertext` take them: one in the middle, or left and right. Null when they take
 * neither form (a middle text beside others), undefined when there is no text.
 * @param {Slots} slots @returns {string[] | null | undefined}
 */
function valuesOf({ left, middle, right }) {
  if ([left, middle, right].some(hasField)) return null;
  if (!left && !right) return middle ? [middle] : undefined;
  return middle ? null : [left, right];
}

/**
 * The header or footer every section shows, as front matter, and how many others there are.
 * @param {Part[]} parts @param {string} document @param {'header' | 'footer'} kind
 * @returns {{ values?: string[], number?: string, left: number }}
 */
function lineShown(parts, document, kind) {
  /** @type {Map<string, string>} */
  const targets = new Map();
  for (const [relationship] of xmlOf(parts, 'word/_rels/document.xml.rels').matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /\bId="([^"]*)"/.exec(relationship)?.[1];
    const target = /\bTarget="([^"]*)"/.exec(relationship)?.[1];
    if (id && target) targets.set(id, target.startsWith('/') ? target.slice(1) : `word/${target}`);
  }
  const evenPages = /<w:evenAndOddHeaders(?:\s+w:val="(?:1|true|on)")?\s*\/>/.test(xmlOf(parts, 'word/settings.xml'));
  /** @type {Set<string>} */
  const shown = new Set();
  /** @type {Set<string>} */
  const others = new Set();
  for (const [section] of document.matchAll(/<w:sectPr\b[^>]*>[\s\S]*?<\/w:sectPr>/g)) {
    const firstPage = /<w:titlePg(?:\s+w:val="(?:1|true|on)")?\s*\/>/.test(section);
    for (const [reference] of section.matchAll(new RegExp(`<w:${kind}Reference\\b[^>]*>`, 'g'))) {
      const part = targets.get(/\br:id="([^"]*)"/.exec(reference)?.[1] ?? '');
      const type = /\bw:type="([^"]*)"/.exec(reference)?.[1];
      if (!part) continue;
      if (type === 'default') shown.add(part);
      else if (type === 'first' ? firstPage : evenPages) others.add(part);
    }
  }
  let left = [...others].filter((name) => slotsOf(xmlOf(parts, name)) !== undefined).length;
  // Word gives a section a copy of its own as soon as it is unlinked from the one before: the same text is one.
  /** @type {Map<string, { values?: string[], number?: string }>} */
  const read = new Map();
  for (const name of shown) {
    const slots = slotsOf(xmlOf(parts, name));
    if (slots === undefined) continue;
    const { slots: texts, number } = slots && kind === 'footer' ? withoutNumber(slots) : { slots, number: undefined };
    const values = texts ? valuesOf(texts) : null;
    if (values === null) left++;
    else read.set(JSON.stringify([values, number]), { values, number });
  }
  // Two sections that differ: the front matter has one header for the whole document, the first one.
  const [first] = read.values();
  return { ...first, left: left + Math.max(0, read.size - 1) };
}

/**
 * The front matter keys a document read whole gives besides its title block, and the number of headers and footers it
 * has that no key can say.
 * @param {Part[]} parts @param {string} [textLanguage] As for {@link languageOf}.
 * @returns {{ meta: Record<string, unknown>, headersLeft: number }}
 */
export function frontMatterFromPackage(parts, textLanguage) {
  const document = xmlOf(parts, 'word/document.xml');
  /** @type {Record<string, unknown>} */
  const meta = {};
  for (const [key, value] of Object.entries(languageOf(parts, textLanguage))) meta[key] = metaText(value);
  const header = lineShown(parts, document, 'header');
  const footer = lineShown(parts, document, 'footer');
  for (const [key, values] of /** @type {const} */ ([['headertext', header.values], ['footertext', footer.values]])) {
    if (values) meta[key] = values.length === 1 ? metaText(values[0]) : { t: 'MetaList', c: values.map(metaText) };
  }
  if (footer.number) meta['page-numbering'] = metaText(footer.number);
  if (hasTitlePage(document)) meta.titlepage = { t: 'MetaBool', c: true };
  return { meta, headersLeft: header.left + footer.left };
}

/** Whether the document holds the paragraph `titlepage: true` writes: empty, 1 pt high, starting a page. @param {string} document */
function hasTitlePage(document) {
  return [...document.matchAll(/<w:p(?=[\s>])[^>]*>\s*<w:pPr>\s*<w:pageBreakBefore\s*\/>\s*(<w:spacing\b[^>]*>)\s*<\/w:pPr>\s*<\/w:p>/g)].some(
    ([, spacing]) => /\bw:line="20"/.test(spacing) && /\bw:lineRule="exact"/.test(spacing),
  );
}

/** The title Pandoc writes over an abstract, by language. Pandoc 3.15 indents the XML it writes; Word does not. */
const ABSTRACT_TITLES = { en: 'Abstract', fr: 'Résumé', de: 'Zusammenfassung', es: 'Resumen', ru: 'Аннотация', zh: '摘要', ar: 'ملخص' };

/**
 * The parts without the title over the abstract, which hides from Pandoc that the paragraphs under it are one, and that
 * title when the front matter has to say it: not when it is the one Pandoc writes by itself in the document's language,
 * nor its English one, which versions without a translation write in any language.
 * @template {Part} P
 * @param {P[]} parts @param {string} [textLanguage] As for {@link languageOf}.
 * @returns {{ parts: P[], title?: unknown }}
 */
export function withoutAbstractTitle(parts, textLanguage) {
  const document = xmlOf(parts, 'word/document.xml');
  const paragraph = /<w:p(?=[\s>])[^>]*>\s*<w:pPr>(?:(?!<\/w:pPr>)[\s\S])*?<w:pStyle\s+w:val="AbstractTitle"\s*\/>(?:(?!<\/w:p>)[\s\S])*<\/w:p>/.exec(document)?.[0];
  if (!paragraph) return { parts };
  const title = [...paragraph.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => xmlText(m[1])).join('').replace(/\s+/g, ' ').trim();
  const language = (languageOf(parts, textLanguage).lang ?? 'en').split('-')[0].toLowerCase();
  const usual = title === ABSTRACT_TITLES.en || title === ABSTRACT_TITLES[/** @type {keyof typeof ABSTRACT_TITLES} */ (language)];
  return {
    parts: parts.map((p) => (p.name === 'word/document.xml' ? { ...p, data: document.replace(paragraph, () => '') } : p)),
    ...(title && !usual ? { title: metaText(title) } : {}),
  };
}
