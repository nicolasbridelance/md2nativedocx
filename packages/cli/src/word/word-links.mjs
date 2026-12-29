/**
 * Relative links Word made absolute, back as they were written.
 *
 * *Save As* in Word writes `other.md` as `file:///C:\Users\…\other.md` (an `https:` address from a folder in the cloud),
 * the folder being the one the document was opened from, even when it stays there. That folder is not in the document, so
 * where the relative part starts cannot be told from the address. `packages/pandoc-filter/codeblocks.lua` puts a
 * hidden bookmark inside each relative link, with a checksum of its path (keep the two in step):
 *
 *   _md2nLink_<8 hexadecimal digits>_<FNV-1a, 32 bits, of the path without its fragment, `%20` and the like decoded,
 *                                             but an encoded `?`, always `%3f`>
 *
 * Each ending of the address is tried against it. A target someone changed in Word matches none, and is left as it is.
 * This runs before the reading drops the links to a file, whose rule does not change (ADR 0014).
 */

const NAME = /\sw:name="_md2nLink_[0-9a-f]{8}_([0-9a-f]{8})"/;
/** Folders gone up (`../`) tried: more than any document has. */
const MAX_UP = 8;

/** @param {Uint8Array} bytes @returns {string} */
function checksum(bytes) {
  let hash = 0x811c9dc5;
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

const decodeXml = (/** @type {string} */ s) => s.replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[/** @type {'amp'} */ (name)]);
const encodeXml = (/** @type {string} */ s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const encoder = new TextEncoder();

/** The path's bytes, `%20` read as the byte it stands for. @param {string} path */
function pathBytes(path) {
  const bytes = encoder.encode(path);
  /** @type {number[]} */
  const out = [];
  for (let i = 0; i < bytes.length; i++) {
    const hex = bytes[i] === 0x25 ? String.fromCharCode(...bytes.subarray(i + 1, i + 3)) : '';
    if (/^[0-9A-Fa-f]{2}$/.test(hex)) {
      if (/^3f$/i.test(hex)) out.push(...encoder.encode('%3f'));
      else out.push(parseInt(hex, 16));
      i += 2;
    } else out.push(bytes[i]);
  }
  return Uint8Array.from(out);
}

/**
 * The relative path an absolute address was made from, by its checksum; null when none of its endings has it.
 * @param {string} address @param {string} sum
 * @returns {string | null}
 */
export function relativePath(address, sum) {
  // Word keeps the fragment apart; an editor that leaves it in the address gets it back.
  const [, absolute, fragment = ''] = /^[a-z][a-z0-9+.-]*:[\\/]*([^#]*)(#.*)?$/i.exec(address) ?? [];
  if (absolute === undefined) return null;
  const segments = absolute.replace(/\\/g, '/').split('/');
  // No path written in a document is that deep: a longer address is not searched further.
  for (let count = 1; count <= Math.min(segments.length, 40); count++) {
    const end = segments.slice(-count).join('/').replace(/%3f/g, '%3F');
    // Word takes `?` for a character of the file's name, and encodes it, or decodes an encoded one in a field.
    const spellings = new Set([end, end.replace(/%3F/g, '?'), end.replace(/\?/g, '%3F')]);
    for (const path of [...spellings].flatMap((e) => (e.endsWith('/') ? [e] : [e, `${e}/`]))) {
      for (const start of ['', './', '/']) if (checksum(pathBytes(start + path)) === sum) return start + path + fragment;
      for (let up = 1; up <= MAX_UP; up++) if (checksum(pathBytes('../'.repeat(up) + path)) === sum) return '../'.repeat(up) + path + fragment;
    }
  }
  return null;
}

/**
 * One part and its relationships, with the relative links back and these bookmarks taken out.
 * @param {string} xml @param {string} rels
 * @returns {{ xml: string, rels: string }}
 */
export function withRelativeLinks(xml, rels) {
  if (!xml.includes('_md2nLink_')) return { xml, rels };
  /** @type {Map<string, string>} */
  const targets = new Map();
  for (const [tag] of rels.matchAll(/<Relationship\s[^>]*>/g)) {
    const [id, target] = ['Id', 'Target'].map((name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]);
    if (id !== undefined && target !== undefined && /\sTargetMode="External"/.test(tag)) targets.set(id, target);
  }
  /** These bookmarks, by Word's id: their ends are taken out too. @type {Set<string>} */
  const own = new Set();
  let added = '';
  let count = 0;
  const linked = xml.replace(/<w:hyperlink\s[^>]*>(?:(?!<w:hyperlink\s)[\s\S])*?<\/w:hyperlink>/g, (link) => {
    const sum = NAME.exec(link)?.[1];
    const target = targets.get(/^[^>]*\sr:id="([^"]*)"/.exec(link)?.[1] ?? '');
    const path = sum === undefined || target === undefined ? null : relativePath(decodeXml(target), sum);
    if (path === null) return link;
    // A relationship of its own: Word gives one to two links that came to the same address.
    const id = `md2nLink${++count}`;
    added += `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${encodeXml(path)}" TargetMode="External"/>`;
    return link.replace(/(\sr:id=")[^"]*"/, `$1${id}"`);
  });
  // A link that starts a heading, next to the heading's own bookmark, is one Word writes as a field.
  const fields = linked.replace(/(<w:instrText\b[^>]*>\s*HYPERLINK\s+")((?:[^"\\<]|\\.)*)("(?:(?!w:fldCharType="end")[\s\S])*)/g, (field, before, address, after) => {
    const sum = NAME.exec(after)?.[1];
    const path = sum === undefined ? null : relativePath(decodeXml(address).replace(/\\(.)/g, '$1'), sum);
    return path === null ? field : before + encodeXml(path.replace(/ /g, '%20')) + after;
  });
  const out = fields.replace(/<w:bookmark(Start|End)\s[^>]*>/g, (tag, kind) => {
    const id = /\sw:id="([^"]*)"/.exec(tag)?.[1] ?? '';
    if (kind === 'End') return own.delete(id) ? '' : tag;
    if (!NAME.test(tag)) return tag;
    own.add(id);
    return '';
  });
  return { xml: out, rels: added ? rels.replace('</Relationships>', `${added}</Relationships>`) : rels };
}

/**
 * The `HYPERLINK` fields without the switches that say nothing of the target (`\\h`, a tooltip `\\o "…"`, a frame
 * `\\t "…"`): Pandoc 3.1.3 drops the whole link of a field that has one, without a word. `\\l`, the place in the
 * document, stays.
 * @param {string} xml @returns {string}
 */
export function withPlainLinkFields(xml) {
  return xml.replace(/(<w:instrText\b[^>]*>\s*HYPERLINK\s)([^<]*)/g, (_, start, rest) =>
    start + rest.replace(/\\[ot]\s*"(?:[^"\\]|\\.)*"|\\[hmn](?![a-z])|("(?:[^"\\]|\\.)*")/gi, (/** @type {string} */ _switch, /** @type {string | undefined} */ quoted) => quoted ?? ''));
}

/**
 * The parts of a document with the relative links of its text and of its notes as they were written, and their link
 * fields in the form every Pandoc reads.
 * @template {{ name: string, data: string | Uint8Array }} P
 * @param {P[]} parts
 * @returns {P[]}
 */
export function withRelativeLinksIn(parts) {
  const text = (/** @type {string} */ name) => parts.find((part) => part.name === name)?.data;
  /** @type {Map<string, string>} */
  const changed = new Map();
  for (const name of ['document', 'footnotes', 'endnotes']) {
    const [part, relsPart] = [`word/${name}.xml`, `word/_rels/${name}.xml.rels`];
    const [xml, rels] = [text(part), text(relsPart)];
    if (typeof xml !== 'string') continue;
    const read = typeof rels === 'string' ? withRelativeLinks(xml, rels) : { xml };
    changed.set(part, withPlainLinkFields(read.xml));
    if (read.rels !== undefined) changed.set(relsPart, read.rels);
  }
  return parts.map((part) => (changed.has(part.name) ? { ...part, data: /** @type {string} */ (changed.get(part.name)) } : part));
}
