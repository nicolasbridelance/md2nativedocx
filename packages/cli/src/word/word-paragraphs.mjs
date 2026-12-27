/**
 * The text of each paragraph of a Word body, read from its `word/document.xml`, in the order and with the
 * count Word's own `body.paragraphs` gives: the paragraphs of the body and of its tables (nested ones
 * included), of content controls and of a table of contents; not those inside a text box or a drawing
 * (`w:txbxContent`), nor the copy an `mc:Fallback` keeps of a drawing for older readers.
 *
 * The Word add-in's live Markdown (UX_SPEC §2.4, D11) needs these texts to find which Markdown line each
 * paragraph became. Asking Word for them (`paragraphs.load('text')`) froze Word ~0.85 s on a 53-page
 * document at each refresh, on top of the ~0.45 s of `getOoxml()`; the same texts are already in the flat
 * OPC that `getOoxml()` returned, and are read here, in the worker, at no cost to Word.
 *
 * Checked against Word 16.0.20625 on a 53-page document with a table of contents, a text box, a nested
 * table, a footnote, a content control and a field: the same paragraphs in the same order, except that
 * - `getOoxml()` of a body ends with one more, empty, paragraph than the body has: it comes after all the
 *   others, so no paragraph's index moves;
 * - Word leaves hidden text (`w:vanish`) out of `paragraph.text`, this reading keeps it, as Pandoc, which
 *   writes the Markdown from the same XML, does: what matters is finding the paragraph in that Markdown.
 * Deleted text of a tracked change (`w:delText`) is not text here, as it is not in the Markdown.
 *
 * Only `w:p`, `w:t`, `w:txbxContent` and `mc:Fallback` tags are looked at; the XML was already checked by
 * `partsFromFlatOpc()` (no document type, no entity declaration).
 */

import { xmlText } from './mermaid-text.mjs';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Character data back to text: the five named entities and numeric references. @param {string} text */
function decodeText(text) {
  return text.replace(/&(#[xX][0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (match, entity) => {
    if (entity[0] !== '#') return ENTITIES[/** @type {keyof typeof ENTITIES} */ (entity)];
    const code = entity[1] === 'x' || entity[1] === 'X' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

/** Elements whose paragraphs are not paragraphs of the body. */
const OUTSIDE_BODY = new Set(['w:txbxContent', 'mc:Fallback']);

/**
 * Each body paragraph's text, in document order.
 * @param {string} documentXml The main document part (`word/document.xml`).
 * @returns {string[]}
 */
export function bodyParagraphTexts(documentXml) {
  /** @type {string[]} */
  const texts = [];
  /** The text runs of the paragraphs open around the current position (a body paragraph never nests in another, but a broken document might). */
  /** @type {string[][]} */
  const open = [];
  let outside = 0;
  let inText = false;
  for (const m of documentXml.matchAll(/<(\/?)([\w.-]+(?::[\w.-]+)?)[^>]*?(\/?)>|([^<]+)/g)) {
    const [, closing, name, selfClosing, data] = m;
    if (data !== undefined) {
      if (inText && !outside && open.length) open[open.length - 1].push(decodeText(data));
    } else if (OUTSIDE_BODY.has(name)) {
      if (closing) outside = Math.max(0, outside - 1);
      else if (!selfClosing) outside++;
    } else if (name === 'w:t') {
      inText = !closing && !selfClosing;
    } else if (name === 'w:p' && !outside) {
      if (selfClosing) texts.push('');
      else if (!closing) open.push([]);
      else if (open.length) texts.push(/** @type {string[]} */ (open.pop()).join(''));
    }
  }
  return texts;
}

/**
 * The ids of the paragraph styles that have one of these names, in lower case. Word translates a style's id with its
 * interface, never its name.
 * @param {string} styles `word/styles.xml` @param {ReadonlySet<string>} names @returns {Set<string>}
 */
export function styleIdsNamed(styles, names) {
  const ids = new Set();
  for (const m of styles.matchAll(/<w:style\b[^>]*\sw:styleId="([^"]*)"[^>]*>\s*<w:name\s+w:val="([^"]*)"/g)) if (names.has(xmlText(m[2]).toLowerCase())) ids.add(m[1]);
  return ids;
}
