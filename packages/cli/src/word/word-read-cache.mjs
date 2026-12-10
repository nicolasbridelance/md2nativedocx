/**
 * Pandoc's reading of a Word body, piece by piece, each piece kept for the next reading: the Word add-in's
 * live Markdown (UX_SPEC §2.4, D11) reads the whole document again a few seconds after each change, and
 * between two readings only the section being typed in has changed.
 *
 * Reading the docx is most of a conversion's cost (`docx → json`: ~1.1-1.3 s of ~1.4 s on the 50-page user
 * manual, `pandoc.wasm` warm, measured 2026-12-09), and it grows with the body. Read as sections, each
 * section costs 30-130 ms and one run of Pandoc ~5 ms on its own, so reading again only the section that
 * changed brings the reading down to about a tenth.
 *
 * The body is cut only before a top-level paragraph whose style is a heading (a style named `heading 1` …
 * `heading 9` in `styles.xml`, the names Pandoc's docx reader goes by, whatever the language of Word's
 * interface): Pandoc ends every list, quote and table before a heading, so the blocks it reads from the
 * sections, put end to end, are the blocks it reads from the whole body. Each section is read in a package
 * with all the other parts unchanged (styles, numbering, notes, comments, relationships, media), so notes,
 * comments and pictures resolve as in the whole. Everything after the reading (notes numbered, captions and
 * references, lists made tight) runs on the blocks put together, as for a reading in one piece.
 *
 * A section is kept under its own XML, compared in full (no hash to collide), for as long as the other parts
 * stay the same; a change to any of them (a note edited, a style changed) starts again from nothing.
 */

/**
 * What the readings keep from one to the next. Owned by the caller (one per live view), empty at first.
 * @typedef {object} ReadCache
 * @property {string} [context] The parts other than the body, as last read.
 * @property {Map<string, { meta: Record<string, unknown>, blocks: unknown[] }>} [sections] Each section's
 *   reading, under its XML.
 * @property {unknown} [apiVersion] Pandoc's `pandoc-api-version`, from the sections read.
 * @property {{ sections: number, read: number }} [last] How many sections the last reading had and how many
 *   it had to read (for measurement and tests).
 */

/** @typedef {{ name: string, contentType: string, data: string | Uint8Array }} Part */

/**
 * The style ids of the heading styles, as Pandoc recognizes headings: by the style's name.
 * @param {string} stylesXml
 * @returns {Set<string>}
 */
export function headingStyleIds(stylesXml) {
  const ids = new Set();
  for (const m of stylesXml.matchAll(/<w:style\b([^>]*)>([\s\S]*?)<\/w:style>/g)) {
    const id = /\bw:styleId="([^"]*)"/.exec(m[1])?.[1];
    const name = /<w:name\s+w:val="([^"]*)"/.exec(m[2])?.[1];
    if (id && name && /^heading [1-9]$/i.test(name)) ids.add(id);
  }
  return ids;
}

/**
 * The body cut into sections, each starting at a heading (the first one at the start of the body). Only
 * top-level elements are looked at, so a heading inside a table cell or a text box never cuts.
 * @param {string} body The content of `w:body`.
 * @param {Set<string>} headings Heading style ids.
 * @returns {string[]} Concatenated, they are the body.
 */
export function bodySections(body, headings) {
  /** @type {number[]} */
  const cuts = [0];
  let depth = 0;
  for (const m of body.matchAll(/<(\/?)([\w.-]+:[\w.-]+|[\w.-]+)\b[^>]*?(\/?)>/g)) {
    const [tag, closing, , selfClosing] = m;
    if (selfClosing) continue;
    if (closing) {
      depth--;
      continue;
    }
    if (depth === 0 && m[2] === 'w:p' && m.index > 0 && isHeading(body, m.index + tag.length, headings)) cuts.push(m.index);
    depth++;
  }
  cuts.push(body.length);
  /** @type {string[]} */
  const sections = [];
  for (let i = 0; i < cuts.length - 1; i++) if (cuts[i + 1] > cuts[i]) sections.push(body.slice(cuts[i], cuts[i + 1]));
  return sections;
}

/**
 * Whether the paragraph whose content starts at `from` has a heading style: its `w:pPr`, which comes
 * first, names the style.
 * @param {string} body @param {number} from @param {Set<string>} headings
 */
function isHeading(body, from, headings) {
  const head = body.slice(from, from + 600);
  if (!head.startsWith('<w:pPr')) return false;
  const style = /^<w:pPr\b[^>]*>(?:(?!<\/w:pPr>)[\s\S])*?<w:pStyle\s+w:val="([^"]*)"/.exec(head)?.[1];
  return style !== undefined && headings.has(style);
}

/**
 * Pandoc's reading of the package, the body read section by section, sections already read taken from
 * `cache`. Returns the same document a single `docx → json` run gives.
 * @param {(parts: Part[]) => string} read One `docx → json` run on these parts (Pandoc's JSON, or `''` if it
 *   could not read them).
 * @param {Part[]} parts
 * @param {ReadCache} cache
 * @returns {string} Pandoc's JSON, `''` when a section could not be read.
 */
export function readInSections(read, parts, cache) {
  const main = parts.find((p) => p.name === 'word/document.xml');
  const styles = parts.find((p) => p.name === 'word/styles.xml');
  const xml = typeof main?.data === 'string' ? main.data : '';
  const open = /<w:body>/.exec(xml);
  const close = xml.lastIndexOf('</w:body>');
  if (!open || close < open.index) return read(parts);
  const start = open.index + open[0].length;
  const head = xml.slice(0, start);
  const tail = xml.slice(close);

  // The parts other than the body: when any of them changes, no section read before can be trusted.
  const context = head + tail + parts.filter((p) => p !== main).map(partKey).join('\n');
  if (cache.context !== context || !cache.sections) {
    cache.context = context;
    cache.sections = new Map();
  }
  const known = cache.sections;
  const sections = bodySections(xml.slice(start, close), headingStyleIds(typeof styles?.data === 'string' ? styles.data : ''));
  /** @type {Map<string, { meta: Record<string, unknown>, blocks: unknown[] }>} */
  const used = new Map();
  /** @type {Record<string, unknown>} */
  const meta = {};
  /** @type {unknown[]} */
  const blocks = [];
  if (sections.length === 0) return read(parts);
  let apiVersion = cache.apiVersion;
  let fresh = 0;
  for (const section of sections) {
    let got = used.get(section) ?? known.get(section);
    if (!got) {
      const json = read(parts.map((p) => (p === main ? { ...p, data: head + section + tail } : p)));
      if (!json) return '';
      const doc = JSON.parse(json);
      apiVersion = doc['pandoc-api-version'];
      got = { meta: doc.meta ?? {}, blocks: doc.blocks ?? [] };
      fresh++;
    }
    used.set(section, got);
    // Metadata (Title, Author… paragraphs) from the first section that has each field, as in the whole.
    for (const [key, value] of Object.entries(got.meta)) if (!(key in meta)) meta[key] = value;
    blocks.push(...got.blocks);
  }
  cache.sections = used; // sections no longer in the body are forgotten
  cache.last = { sections: sections.length, read: fresh };
  cache.apiVersion = apiVersion;
  return JSON.stringify({ 'pandoc-api-version': apiVersion, meta, blocks });
}

/**
 * A part as it takes part in the context. A binary part (a picture) by its name and type only: Pandoc's JSON
 * names a picture by its path and takes its size from the body's XML, never from its bytes.
 * @param {Part} p
 */
const partKey = (p) => (typeof p.data === 'string' ? `${p.name}|${p.contentType}|${p.data}` : `${p.name}|${p.contentType}`);
