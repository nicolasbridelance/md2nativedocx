/**
 * How a diagram's source is kept in a Word document (ADR 0016, ADR 0018), as text: no Office.js and no Node import
 * here, so the CLI, the site's engine and the Word add-in share it.
 *
 * The drawing's paragraph is in a content control Word does not show, whose tag names the source by an id; the source is
 * in a custom XML part of the document (`customXml/`), one per diagram, with that id. Nobody sees it in Word, but it
 * travels with the file: the settings say so, and take it out.
 *
 * The add-in adds the parts through Office.js (`packages/word-addin/src/diagram-store.mjs`); a `.docx` written by the
 * CLI or the site gets them in its package (`packages/cli/src/diagramSourceParts.mjs`).
 */

/** The namespace of this project's custom XML parts: an identifier, nothing is ever fetched from it. */
export const SOURCE_NAMESPACE = 'https://md2nativedocx.com/ns/diagram-source';
const TAG = 'md2nativedocx:';
/** Above this, a part is not read: no diagram the core draws is near it, and the document may come from anyone. */
const SOURCE_MAX_CHARS = 200_000;

/** Whether a string is a source id as this project writes it: 16 hexadecimal digits. @param {string} id */
export const isSourceId = (id) => /^[0-9a-f]{16}$/.test(id);

/**
 * An id of its own for each version of each diagram: 16 hexadecimal digits. Needs the global `crypto` of a browser
 * (Node 18 has none by default: the Pandoc bridge draws its ids with `node:crypto`).
 */
export function newSourceId() {
  return [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** @param {string} id */
export const tagOf = (id) => `${TAG}${id}`;

/** The id in a content control's tag, or null when the control is not one of ours. @param {string | undefined} tag */
export function idOf(tag) {
  const id = tag?.startsWith(TAG) ? tag.slice(TAG.length) : '';
  return isSourceId(id) ? id : null;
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

/**
 * A diagram's source as the Markdown block it is read from (`packages/web/src/diagram-blocks.mjs`, the Lua filter): its
 * fence longer than any in it, `plantuml` for a source starting with `@start`, `mermaid` otherwise.
 * @param {string} source
 * @returns {string}
 */
export function diagramFence(source) {
  const longest = Math.max(0, ...[...source.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return `${fence}${/^\s*@start/.test(source) ? 'plantuml' : 'mermaid'}\n${source.replace(/\s+$/, '')}\n${fence}\n`;
}

/**
 * What follows a drawn diagram's paragraph in the WordprocessingML handed to Pandoc, so that its source can be tied to
 * it once Pandoc has written `word/document.xml`. After the drawing, not around it: crossrefs.lua styles a captioned
 * drawing by its first tag. Pandoc copies a raw `openxml` block as it is, comment included.
 *
 * `key` names the source: its index in the diagrams drawn (the site's engine, for the Word add-in and for the files it
 * writes) or its id itself (the Pandoc bridge, which draws one diagram per process).
 * @param {number | string} key Digits, or the 16 hexadecimal digits of an id.
 */
export const sourceMark = (key) => `<!--md2n-source:${key}-->`;

const MARK = /<!--md2n-source:([0-9a-f]+)-->/g;

/** Whether `word/document.xml` holds a {@link sourceMark}. @param {string} xml */
export const holdsSourceMark = (xml) => /<!--md2n-source:[0-9a-f]+-->/.test(xml);

/**
 * `word/document.xml` with each marked diagram ({@link sourceMark}) in its content control, and no mark left. The control
 * holds the paragraph that ends where the mark is. A mark not right after a paragraph, or whose key names no source (a
 * raw block of the Markdown may write one), is only removed.
 * @param {string} xml
 * @param {(key: string) => string | null | undefined} idFor The id given to the source a mark's key names.
 * @returns {string}
 */
export function withSourceControls(xml, idFor) {
  /** @type {Array<{ at: number, text: string }>} */
  const inserts = [];
  /** @type {number[]} */
  const open = [];
  let last = { start: -1, end: -1 };
  for (const m of xml.matchAll(/<(\/?)w:p(?=[\s>/])[^>]*?(\/?)>|<!--md2n-source:([0-9a-f]+)-->/g)) {
    if (m[3] !== undefined) {
      if (last.end !== m.index) continue;
      // Asked only for a mark that gets its control, so a caller may keep the source of each id it gives.
      const id = idFor(m[3]);
      // The id goes into an attribute: only one this project writes (AGENTS.md rule 2).
      if (!id || !isSourceId(id)) continue;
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
