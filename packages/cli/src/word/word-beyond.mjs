/**
 * What a Word document holds that Markdown has no words for, and that its reading changes (ADR 0023 §B, §C): nothing is
 * dropped or replaced without being said, with the place where it is.
 *
 * Only content and structure count. What is formatting (fonts, colours, margins, columns of text, page size) is the Word
 * template's, and never looked at. Drawings, pictures, links and tables with a list in a cell are the reader's own to
 * report (`WordMarkdownReport`): this looks at the rest.
 *
 * The elements the reader knows are listed, not those it does not: one nobody thought of is said too.
 */

import { elementEnd, xmlText } from './mermaid-text.mjs';

/** @typedef {'merged' | 'control' | 'object' | 'endnote' | 'field' | 'unknown'} BeyondKind */
/**
 * @typedef {{ kind: BeyondKind, name?: string, places: string[], count: number }} Beyond `name`: which field (none for a
 *   calculation) or which unknown element; `places`: the text where each is.
 */

/** Read, or only a mark of Word's own. */
const KNOWN = new Set(
  ('document body p r t tab br cr noBreakHyphen softHyphen tbl tr tc hyperlink sdt sdtContent smartTag customXml ' +
    'ins del delText delInstrText moveFrom moveTo moveFromRangeStart moveFromRangeEnd moveToRangeStart moveToRangeEnd ' +
    'commentRangeStart commentRangeEnd commentReference annotationRef bookmarkStart bookmarkEnd ' +
    'footnotes endnotes footnote endnote footnoteReference endnoteReference footnoteRef endnoteRef separator continuationSeparator ' +
    'dir bdo fldChar fldSimple instrText proofErr permStart permEnd lastRenderedPageBreak background').split(' ').map((name) => `w:${name}`),
);
/** Read whole by others (drawings, equations), or formatting: what is inside is not looked at, but for {@link CELL} and {@link CONTROL}. */
const PASSED = new Set(['w:drawing', 'w:pict', 'mc:AlternateContent', 'm:oMath', 'm:oMathPara', 'w:rPr', 'w:pPr', 'w:tblPr', 'w:tblPrEx', 'w:tblGrid', 'w:trPr', 'w:tcPr', 'w:sectPr', 'w:sdtPr', 'w:sdtEndPr', 'w:background', 'w:smartTagPr', 'w:customXmlPr', 'w:ffData']);
/** Fields the reader makes something of: links, captions and their references, tables of contents. */
const FIELDS = new Set(['HYPERLINK', 'TOC', 'SEQ', 'REF', 'PAGEREF', 'NOTEREF']);

/**
 * A field from its instruction (`DATE \\@ "yyyy"`): its name, none for a calculation (`= A1+B1`); null for one the reader
 * makes something of, or for no instruction.
 * @param {string} instruction @returns {{ name?: string } | null}
 */
export function unreadField(instruction) {
  const name = /^\s*([A-Za-z]+)/.exec(instruction)?.[1].toUpperCase();
  if (name === undefined) return instruction.trim() ? {} : null;
  return FIELDS.has(name) ? null : { name };
}

const CELL = /<w:(?:gridSpan\s+w:val="(?!1")|vMerge\b|hMerge\b)/;
const CONTROL = /<(?:w14:checkbox|w:(?:dropDownList|comboBox|date))(?=[\s/>])/;

const PLACE_LENGTH = 60;
const MAX_PLACES = 3;

/** The start of a text, on one line. @param {string} text */
function shortened(text) {
  const line = text.replace(/\s+/g, ' ').trim();
  const letters = [...line];
  return letters.length > PLACE_LENGTH ? `${letters.slice(0, PLACE_LENGTH).join('').trimEnd()}…` : line;
}

/**
 * @param {string} xml `word/document.xml`, `word/footnotes.xml` or `word/endnotes.xml`
 * @returns {Array<{ kind: BeyondKind, name?: string, place: string }>} In document order.
 */
function foundIn(xml) {
  /** Each paragraph's text, in the order they start. @type {string[]} */
  const texts = [];
  /** The paragraphs open here (one in a table cell is not inside another, a broken document's might be). @type {number[]} */
  const open = [];
  /** `at`: the paragraph it is in, or the next one to start. @type {Array<{ kind: BeyondKind, name?: string, at: number }>} */
  const found = [];
  /** The fields open here, each its instruction. @type {string[]} */
  const fields = [];
  /** The tables open here: a table is said once for its merged cells. @type {boolean[]} */
  const tables = [];
  const say = (/** @type {BeyondKind} */ kind, /** @type {string | undefined} */ name = undefined) => found.push({ kind, name, at: open.length ? open[open.length - 1] : texts.length });
  const field = (/** @type {string} */ instruction) => {
    const unread = unreadField(instruction);
    if (unread) say('field', unread.name);
  };
  const tag = /<(\/?)([A-Za-z][\w.-]*:[\w.-]+)([^>]*?)(\/?)>/g;
  for (let m = tag.exec(xml); m; m = tag.exec(xml)) {
    const [whole, closing, name, attributes, empty] = m;
    const inside = m.index + whole.length;
    if (closing) {
      if (name === 'w:p') open.pop();
      else if (name === 'w:tbl') tables.pop();
      continue;
    }
    if (PASSED.has(name) || !KNOWN.has(name)) {
      const end = empty ? inside : elementEnd(xml, name, m.index);
      if (end < 0) break;
      const block = xml.slice(m.index, end);
      if (name === 'w:tcPr' && CELL.test(block) && tables.length && !tables[tables.length - 1]) {
        tables[tables.length - 1] = true;
        say('merged');
      } else if (name === 'w:sdtPr' && CONTROL.test(block)) say('control');
      else if (name === 'w:object') say('object');
      // A symbol of the Symbol font is read as the character it shows, by every Pandoc; of another, not by all.
      else if (!PASSED.has(name) && !(name === 'w:sym' && /\sw:font="Symbol"/.test(attributes))) say('unknown', name);
      tag.lastIndex = end;
      continue;
    }
    if (name === 'w:p') {
      if (!empty) open.push(texts.length);
      texts.push('');
    } else if (name === 'w:tbl' && !empty) tables.push(false);
    else if (name === 'w:t' && !empty && open.length) texts[open[open.length - 1]] += xmlText(xml.slice(inside, xml.indexOf('<', inside)));
    else if (name === 'w:endnoteReference') say('endnote');
    else if (name === 'w:fldSimple') field(xmlText(/\sw:instr="([^"]*)"/.exec(attributes)?.[1] ?? ''));
    else if (name === 'w:instrText' && !empty && fields.length) fields[fields.length - 1] += xmlText(xml.slice(inside, xml.indexOf('<', inside)));
    else if (name === 'w:fldChar') {
      const type = /\sw:fldCharType="(\w+)"/.exec(attributes)?.[1];
      if (type === 'begin') fields.push('');
      else if (type === 'separate' && fields.length) {
        field(fields[fields.length - 1]);
        // Said here, where its result starts; its end says it only for a field without a result.
        fields[fields.length - 1] = '';
      } else if (type === 'end') field(fields.pop() ?? '');
    }
  }
  return found.map(({ kind, name, at }) => {
    // An empty paragraph says nothing of the place: the next text does, or the last one before.
    const place = texts.slice(at).find((text) => text.trim()) ?? texts.slice(0, at).reverse().find((text) => text.trim()) ?? '';
    return { kind, name, place };
  });
}

/**
 * What of a document Markdown cannot say, each kind once with its places.
 * @param {Array<{ name: string, data: string | Uint8Array }>} parts From `partsFromFlatOpc()`.
 * @returns {Beyond[]}
 */
export function beyondMarkdown(parts) {
  /** @type {Beyond[]} */
  const kinds = [];
  for (const name of ['document', 'footnotes', 'endnotes']) {
    const xml = parts.find((part) => part.name === `word/${name}.xml`)?.data;
    if (typeof xml !== 'string') continue;
    for (const { kind, name: which, place } of foundIn(xml)) addBeyond(kinds, kind, place, which);
  }
  return kinds;
}

/**
 * Counts one more of a kind. @param {Beyond[]} kinds @param {BeyondKind} kind @param {string} place @param {string} [name]
 */
export function addBeyond(kinds, kind, place, name) {
  let same = kinds.find((k) => k.kind === kind && k.name === name);
  if (!same) kinds.push((same = { kind, ...(name === undefined ? {} : { name }), places: [], count: 0 }));
  same.count++;
  same.places.push(place);
}

/** @type {Record<BeyondKind, (name?: string) => string>} */
const WHAT = {
  merged: () => 'table with merged cells, written with each cell apart',
  control: () => 'form control (check box, list or date), written as the text it shows now',
  object: () => 'object of another program (a worksheet, for example), left out',
  endnote: () => 'endnote, written as a footnote',
  field: (name = 'a calculation') => `field that Word updates (${name}), written as the text it shows now`,
  unknown: (name) => `content this version does not know (${name})`,
};

/** One line for a person. @param {Beyond} beyond */
export function beyondLine({ kind, name, places, count }) {
  return withPlaces(`${count} ${WHAT[kind](name)}`, places);
}

/**
 * The first places something is at, each short and told once; `more` when there are others.
 * @param {string[]} places
 */
export function firstPlaces(places) {
  const some = [...new Set(places.map(shortened).filter(Boolean))];
  return { first: some.slice(0, MAX_PLACES), more: some.length > MAX_PLACES };
}

/** A message with the first places it is about. @param {string} message @param {string[]} places */
export function withPlaces(message, places) {
  const { first, more } = firstPlaces(places);
  return `${message}${first.length ? `: ${first.map((place) => `“${place}”`).join(', ')}${more ? '…' : ''}` : ''}`;
}
