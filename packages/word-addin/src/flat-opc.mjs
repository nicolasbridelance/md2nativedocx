/**
 * A `.docx` written by this project's pipeline, as the *flat OPC* document Word's `insertOoxml()` takes:
 * one `pkg:package` XML document with every part of the archive inline (ECMA-376 has no name for it;
 * Word writes the same form for "Word XML Document" and returns it from `getOoxml()`).
 *
 * Every part goes in, the content types read from the archive's `[Content_Types].xml`: XML parts as
 * `pkg:xmlData` without their XML declaration, others (the workbook behind a native chart) in base64 as
 * `pkg:binaryData`. Word takes from it what an insertion needs (body, styles, numbering, SmartArt and
 * chart parts) and ignores the rest.
 *
 * Only for archives this project wrote (Pandoc, then the CLI's post-processing): a part carrying a
 * document type declaration is refused rather than passed on (AGENTS.md rule 5).
 */

const CONTENT_TYPES = '[Content_Types].xml';
const XML_DECLARATION = /^﻿?\s*<\?xml[^?]*\?>\s*/;

export class FlatOpcError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(`md2nativedocx: cannot prepare the document for Word: ${message}`);
    this.name = 'FlatOpcError';
  }
}

/** The attributes of one start tag, by name. @param {string} tag */
function attributes(tag) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const m of tag.matchAll(/([\w:]+)\s*=\s*"([^"]*)"/g)) out[m[1]] = m[2];
  return out;
}

/**
 * The content type of each part: `Override` by part name first, then `Default` by extension.
 * @param {string} xml The archive's `[Content_Types].xml`.
 * @returns {(name: string) => string}
 */
function contentTypeResolver(xml) {
  /** @type {Map<string, string>} */
  const byExtension = new Map();
  /** @type {Map<string, string>} */
  const byPart = new Map();
  for (const [tag] of xml.matchAll(/<Default\b[^>]*>/g)) {
    const a = attributes(tag);
    if (a.Extension && a.ContentType) byExtension.set(a.Extension.toLowerCase(), a.ContentType);
  }
  for (const [tag] of xml.matchAll(/<Override\b[^>]*>/g)) {
    const a = attributes(tag);
    if (a.PartName && a.ContentType) byPart.set(a.PartName.toLowerCase(), a.ContentType);
  }
  return (name) => {
    const type = byPart.get(`/${name}`.toLowerCase()) ?? byExtension.get(name.slice(name.lastIndexOf('.') + 1).toLowerCase());
    if (!type) throw new FlatOpcError(`no content type for ${name}`);
    return type;
  };
}

/** XML parts are inlined as XML; everything else is binary. @param {string} type */
const isXml = (type) => type === 'application/xml' || type === 'text/xml' || type.endsWith('+xml');

/** Base64 of `bytes`, in chunks so a large part does not overflow the argument list. @param {Uint8Array} bytes */
function base64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** Escapes a part name for an attribute value (names come from the archive, not from the person). */
const attr = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/**
 * @param {{ names: () => string[], readText: (name: string) => string }} pkg The opened archive
 *   (`openZip(...).pkg` of packages/web/src/zip.mjs).
 * @param {(name: string) => Uint8Array | undefined} bytes An entry's uncompressed bytes.
 * @returns {string} The flat OPC document.
 */
export function flatOpcFromPackage(pkg, bytes) {
  const names = pkg.names();
  if (!names.includes(CONTENT_TYPES)) throw new FlatOpcError(`missing ${CONTENT_TYPES}`);
  if (!names.includes('word/document.xml')) throw new FlatOpcError('missing word/document.xml');
  const typeOf = contentTypeResolver(pkg.readText(CONTENT_TYPES));

  const parts = [];
  for (const name of names) {
    if (name === CONTENT_TYPES || name.endsWith('/')) continue;
    const type = typeOf(name);
    const head = `<pkg:part pkg:name="/${attr(name)}" pkg:contentType="${attr(type)}"`;
    if (isXml(type)) {
      const xml = pkg.readText(name).replace(XML_DECLARATION, '');
      if (/<!DOCTYPE/i.test(xml)) throw new FlatOpcError(`${name} has a document type declaration`);
      parts.push(`${head}><pkg:xmlData>${xml}</pkg:xmlData></pkg:part>`);
    } else {
      const data = bytes(name);
      if (!data) throw new FlatOpcError(`cannot read ${name}`);
      parts.push(`${head} pkg:compression="store"><pkg:binaryData>${base64(data)}</pkg:binaryData></pkg:part>`);
    }
  }
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<?mso-application progid="Word.Document"?>\n' +
    `<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">${parts.join('')}</pkg:package>`
  );
}
