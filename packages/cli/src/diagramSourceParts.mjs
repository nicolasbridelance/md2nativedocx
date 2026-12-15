/**
 * The source of each diagram, kept in the `.docx` itself (ADR 0018): one custom XML part per diagram, in the exact form
 * the Word add-in gives it through Office.js (ADR 0016, `word/diagram-source.mjs`), and the paragraph of its drawing in
 * the content control whose tag names it. With it, the Word add-in's editor reopens the diagram as its text, and Word →
 * Markdown and the merge read it back, whichever tool wrote the document.
 *
 * The parts are those Word 16 writes when a custom XML part is added to a document (`CustomXMLParts.Add`, saved and
 * read back on 2026-12-15): `customXml/itemN.xml`, its properties `customXml/itemPropsN.xml` (an item id and the
 * namespace), the relationship between the two, one `customXml` relationship from the main document part, and the
 * content type of the properties.
 *
 * Security (AGENTS.md): this is rule 7's allowlist entry for `customXml/` (ADR 0018). Every relationship added is
 * internal (no `TargetMode`, rule 3); the namespace is an identifier, nothing is fetched from it. The source is escaped
 * by `sourcePart()` (rule 2); ids, GUIDs and part numbers are checked or built here, never taken from the document.
 * No Node import: the site's engine runs it on the package it writes.
 */

import { holdsSourceMark, isSourceId, SOURCE_NAMESPACE, sourcePart, withSourceControls } from './word/diagram-source.mjs';
import { nextFreeRelId } from './postprocess.mjs';

/** @typedef {import('./docxPackage.mjs').DocxPackage} DocxPackage */

const CUSTOM_XML_RELTYPE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXml';
const CUSTOM_XML_PROPS_RELTYPE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXmlProps';
const CUSTOM_XML_PROPS_CONTENTTYPE = 'application/vnd.openxmlformats-officedocument.customXmlProperties+xml';
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A diagram's source, by the key of its mark (`sourceMark()`), with the id it is kept under.
 * @callback SourceLookup
 * @param {string} key
 * @returns {{ id: string, source: string } | null}
 */

/** The next unused `customXml/item{N}.xml` number (1 if none). @param {DocxPackage} pkg */
function nextItemNumber(pkg) {
  let max = 0;
  for (const name of pkg.names()) {
    const match = /^customXml\/item(\d+)\.xml$/.exec(name);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max + 1;
}

/** `customXml/itemPropsN.xml`, as Word writes it. @param {string} guid */
const itemProps = (guid) =>
  '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n' +
  `<ds:datastoreItem ds:itemID="{${guid.toUpperCase()}}" xmlns:ds="http://schemas.openxmlformats.org/officeDocument/2006/customXml">` +
  `<ds:schemaRefs><ds:schemaRef ds:uri="${SOURCE_NAMESPACE}"/></ds:schemaRefs></ds:datastoreItem>`;

/** `customXml/_rels/itemN.xml.rels`, as Word writes it. @param {number} n */
const itemRels = (n) =>
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  `<Relationship Id="rId1" Type="${CUSTOM_XML_PROPS_RELTYPE}" Target="itemProps${n}.xml"/></Relationships>`;

/**
 * Ties each marked diagram of `word/document.xml` to its source: the paragraph goes into its content control and the
 * source into a custom XML part of its own. Every mark is removed, with or without a source. Run last, on the document
 * the other steps have fixed.
 *
 * @param {DocxPackage} pkg
 * @param {SourceLookup} sourceFor The source each mark's key names, or null.
 * @param {() => string} newGuid A random GUID for each part's properties (`randomUUID`).
 * @returns {boolean} Whether anything was written.
 */
export function injectDiagramSourcesIntoPackage(pkg, sourceFor, newGuid) {
  const documentXml = pkg.readText('word/document.xml');
  if (!holdsSourceMark(documentXml)) return false;

  /** @type {Map<string, string>} */
  const kept = new Map();
  const controlled = withSourceControls(documentXml, (key) => {
    const found = sourceFor(key);
    // Each id once: a second control naming the same part would make two diagrams one.
    if (!found || !isSourceId(found.id) || kept.has(found.id)) return null;
    kept.set(found.id, found.source);
    return found.id;
  });
  pkg.write('word/document.xml', controlled);
  if (kept.size === 0) return true;

  let contentTypes = pkg.readText('[Content_Types].xml');
  let relsXml = pkg.readText('word/_rels/document.xml.rels');
  // Word relies on the `xml` default for the items; a package without it names each one.
  const xmlDefault = /<Default\s+Extension="xml"\s/.test(contentTypes);
  let n = nextItemNumber(pkg);
  for (const [id, source] of kept) {
    const guid = newGuid();
    if (!GUID.test(guid)) throw new Error(`md2nativedocx: not a GUID for a diagram source part: ${guid}`);
    pkg.write(`customXml/item${n}.xml`, sourcePart(id, source));
    pkg.write(`customXml/itemProps${n}.xml`, itemProps(guid));
    pkg.write(`customXml/_rels/item${n}.xml.rels`, itemRels(n));
    const relId = nextFreeRelId(relsXml, 'rIdSource');
    relsXml = relsXml.replace(
      '</Relationships>',
      `<Relationship Id="${relId}" Type="${CUSTOM_XML_RELTYPE}" Target="../customXml/item${n}.xml"/></Relationships>`,
    );
    const item = xmlDefault ? '' : `<Override PartName="/customXml/item${n}.xml" ContentType="application/xml"/>`;
    contentTypes = contentTypes.replace(
      '</Types>',
      `${item}<Override PartName="/customXml/itemProps${n}.xml" ContentType="${CUSTOM_XML_PROPS_CONTENTTYPE}"/></Types>`,
    );
    n += 1;
  }
  pkg.write('[Content_Types].xml', contentTypes);
  pkg.write('word/_rels/document.xml.rels', relsXml);
  return true;
}
