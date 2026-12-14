/**
 * How a diagram's source is kept in a Word document (ADR 0016), as text: no Office.js here (diagram-store.mjs).
 *
 * The drawing's paragraph is in a content control Word does not show, whose tag names the source by an id; the source is
 * in a custom XML part of the document (`customXml/`), one per diagram, with that id. Nobody sees it in Word, but it
 * travels with the file: the settings say so, and take it out.
 */

/** The namespace of this project's custom XML parts: an identifier, nothing is ever fetched from it. */
export const SOURCE_NAMESPACE = 'https://md2nativedocx.com/ns/diagram-source';
const TAG = 'md2nativedocx:';
/** Above this, a part is not read: no diagram the core draws is near it, and the document may come from anyone. */
const SOURCE_MAX_CHARS = 200_000;

/** An id of its own for each version of each diagram: 16 hexadecimal digits. */
export function newSourceId() {
  return [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** @param {string} id */
export const tagOf = (id) => `${TAG}${id}`;

/** The id in a content control's tag, or null when the control is not one of ours. @param {string | undefined} tag */
export function idOf(tag) {
  const id = tag?.startsWith(TAG) ? tag.slice(TAG.length) : '';
  return /^[0-9a-f]{16}$/.test(id) ? id : null;
}

/** Text an XML document may hold, escaped. @param {string} text */
const escapeXml = (text) =>
  text
    // eslint-disable-next-line no-control-regex -- the control characters XML refuses, lone surrogates with them
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|\p{Surrogate}/gu, '')
    .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c] ?? c);

/** @param {string} id @param {string} source @returns {string} The custom XML part holding it. */
export function sourcePart(id, source) {
  return `<diagram xmlns="${SOURCE_NAMESPACE}" id="${escapeXml(id)}" xml:space="preserve">${escapeXml(source.replace(/\r\n?/g, '\n'))}</diagram>`;
}

const ENTITIES = /** @type {Record<string, string>} */ ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" });

/**
 * A custom XML part back to its id and source; null for anything else than what {@link sourcePart} writes, a document
 * type declaration included (AGENTS.md rule 5). Word may have written it again: another prefix, another quote.
 * @param {string} xml
 * @returns {{ id: string, source: string } | null}
 */
export function readSourcePart(xml) {
  if (xml.length > SOURCE_MAX_CHARS || /<!/.test(xml)) return null;
  const m = /^﻿?\s*(?:<\?xml[^?]*\?>\s*)?<((?:[\w.-]+:)?diagram)\b([^>]*)>([^<]*)<\/\1\s*>\s*$/.exec(xml);
  const id = m ? /\bid=(["'])([0-9a-f]{16})\1/.exec(m[2])?.[2] : undefined;
  if (!m || !id) return null;
  const source = m[3].replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (whole, entity) => {
    if (entity[0] !== '#') return ENTITIES[entity];
    const code = entity[1] === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
  return { id, source: source.replace(/\r\n?/g, '\n') };
}

const MARK = /<!--md2n-source:(\d+)-->/g;

/**
 * `word/document.xml` with each marked diagram (`sourceMark`, packages/web/src/engine.mjs) in its content control, and
 * no mark left. The control holds the paragraph that ends where the mark is.
 * @param {string} xml
 * @param {string[]} ids The id given to each source, by the number in its mark.
 * @returns {string}
 */
export function withSourceControls(xml, ids) {
  /** @type {Array<{ at: number, text: string }>} */
  const inserts = [];
  /** @type {number[]} */
  const open = [];
  let last = { start: -1, end: -1 };
  for (const m of xml.matchAll(/<(\/?)w:p(?=[\s>/])[^>]*?(\/?)>|<!--md2n-source:(\d+)-->/g)) {
    if (m[3] !== undefined) {
      const id = ids[Number(m[3])];
      if (!id || last.end !== m.index) continue;
      inserts.push({
        at: last.start,
        text:
          `<w:sdt xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml"><w:sdtPr><w:tag w:val="${tagOf(id)}"/>` +
          '<w15:appearance w15:val="hidden"/></w:sdtPr><w:sdtContent>',
      });
      inserts.push({ at: m.index, text: '</w:sdtContent></w:sdt>' });
    } else if (m[1]) last = { start: open.pop() ?? -1, end: m.index + m[0].length };
    else if (!m[2]) open.push(m.index);
  }
  let out = '';
  let at = 0;
  for (const insert of inserts) {
    out += xml.slice(at, insert.at) + insert.text;
    at = insert.at;
  }
  return (out + xml.slice(at)).replace(MARK, '');
}

/**
 * `word/document.xml` with an empty paragraph after a diagram that ends it. Word merges the last paragraph inserted into
 * the one the cursor is in: without it the diagram joins the text that follows, and the cursor lands in its control.
 * @param {string} xml
 * @returns {string}
 */
export function withRoomAfterDiagram(xml) {
  return xml.replace(/((?:<\/w:sdtContent><\/w:sdt>)?)(\s*(?:<w:sectPr\b(?:(?!<w:sectPr\b)[\s\S])*)?<\/w:body>)/, (whole, control, end, at) => {
    const tail = /<\/(mc:AlternateContent|w:drawing)>\s*<\/w:r>\s*<\/w:p>$/.exec(xml.slice(0, at));
    if (!tail) return whole;
    const picture = tail[1] === 'w:drawing' && xml.slice(xml.lastIndexOf('<w:drawing', at), at).includes('<pic:pic');
    return picture ? whole : `${control}<w:p/>${end}`;
  });
}

/** A drawing object's id, and a connector's reference to the shape at one of its ends. */
const DRAWING_ID = /(<(?:wp:docPr|wps:cNvPr|wpg:cNvPr|pic:cNvPr|a:stCxn|a:endCxn)(?:\s[^>]*?)?\sid=")(\d+)"/g;

/**
 * `word/document.xml` with its drawing ids, numbered from 1 in every conversion, moved to a range the document is not
 * using. When an id is already taken, Word gives every shape of the inserted drawing a new one without following the
 * connectors (16.0.20625): they come loose from their boxes.
 * @param {string} xml
 * @param {number} [base] Added to every id. At random by default, away from the small ids of documents; with the largest
 *   conversions it stays within the 31 bits Word takes.
 * @returns {string}
 */
export function withFreshDrawingIds(xml, base = 2 ** 24 + (crypto.getRandomValues(new Uint32Array(1))[0] % 2 ** 30)) {
  return xml.replace(DRAWING_ID, (_, before, id) => `${before}${base + Number(id)}"`);
}

/** The main document part's body in what `getOoxml()` gave. @param {string} flatOpc */
function bodyOf(flatOpc) {
  const main = /<pkg:part\b[^>]*pkg:name="\/word\/document\.xml"[\s\S]*?<\/pkg:part>/.exec(flatOpc)?.[0] ?? '';
  return /<w:body>([\s\S]*)<\/w:body>/.exec(main)?.[1] ?? '';
}

const DRAWING = /<mc:AlternateContent\b[\s\S]*?<\/mc:AlternateContent>|<w:drawing\b[\s\S]*?<\/w:drawing>|<w:pict\b[\s\S]*?<\/w:pict>/g;

/** A body without its drawings. A text box nests an `mc:AlternateContent` of its own: innermost first, until none is left. @param {string} body */
function withoutDrawings(body) {
  let out = body;
  for (let before = ''; before !== out; ) {
    before = out;
    out = out.replace(/<(mc:AlternateContent|w:drawing|w:pict)\b(?:(?!<(?:mc:AlternateContent|w:drawing|w:pict)\b)[\s\S])*?<\/\1>/g, '');
  }
  return out;
}

/** Whether Word content may be a diagram: a drawing that is not only a picture. @param {string} flatOpc */
export function holdsDrawing(flatOpc) {
  return (bodyOf(flatOpc).match(DRAWING) ?? []).some((d) => !/<pic:pic\b|<v:imagedata\b/.test(d));
}

/** Whether there is text beside the drawings, which replacing the paragraph would lose. @param {string} flatOpc */
export function holdsText(flatOpc) {
  return /<w:t(?:\s[^>]*)?>[^<]*\S[^<]*<\/w:t>/.test(withoutDrawings(bodyOf(flatOpc)));
}

/**
 * A drawing as it is now, to tell within a session whether it has changed: the body and the SmartArt and chart parts,
 * without what Word draws at random at each `getOoxml()` (paragraph and edit ids, a placeholder's GUID).
 * @param {string} flatOpc
 * @returns {string}
 */
export function drawingState(flatOpc) {
  const parts = [...flatOpc.matchAll(/<pkg:part\b[^>]*pkg:name="\/word\/(?:diagrams\/data|charts\/chart)\d*\.xml"[\s\S]*?<\/pkg:part>/g)].map((m) => m[0]);
  return [bodyOf(flatOpc).replace(/<w:sectPr\b[\s\S]*$/, ''), ...parts]
    .join('\n')
    .replace(/ (?:w14:paraId|w14:textId|w:rsid\w*|wp14:anchorId|wp14:editId)="[^"]*"/g, '')
    .replace(/<w:docPart w:val="[^"]*"\s*\/>/g, '');
}

/** What the person may have set on a diagram's paragraph, in the order the schema wants. */
const LOOK = ['keepNext', 'keepLines', 'pageBreakBefore', 'spacing', 'ind', 'jc'];

/**
 * The direct formatting of the drawing's paragraph (kept with its caption, centred, spaced…), for its next version.
 * @param {string} flatOpc
 * @returns {string} Elements of a `w:pPr`, or nothing.
 */
export function paragraphLook(flatOpc) {
  const pPr = /<w:p(?:\s[^>]*)?>\s*<w:pPr>([\s\S]*?)<\/w:pPr>/.exec(withoutDrawings(bodyOf(flatOpc)))?.[1] ?? '';
  return LOOK.map((name) => new RegExp(`<w:${name}(?:\\s[^>]*)?/>`).exec(pPr)?.[0] ?? '').join('');
}

/** `word/document.xml` of a diagram alone, its paragraph given that look. @param {string} xml @param {string} look */
export function withParagraphLook(xml, look) {
  return look ? xml.replace(/(<w:body>\s*<w:p(?:\s[^>]*)?>)(\s*<w:pPr>[\s\S]*?<\/w:pPr>)?/, (_, open) => `${open}<w:pPr>${look}</w:pPr>`) : xml;
}
