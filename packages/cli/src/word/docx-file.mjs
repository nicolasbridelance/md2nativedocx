/**
 * A `.docx` opened from disk (CLI, VS Code) or dropped on the site, made into the flat OPC text the Word add-in
 * gets from `getOoxml()`, so that it takes exactly the add-in's way to Markdown afterwards (`word-markdown.mjs`).
 * ADR 0014 §B:
 *
 * - the archive is read here, by this project's code, which counts the bytes **actually decompressed** and
 *   stops at the limit while inflating: the size an entry's header announces is never trusted, so no
 *   compression ratio needs a cap of its own, the total being bounded;
 * - above {@link WORD_FILE_LIMITS}`.confirmAbove` decompressed bytes in all, the file is read only when the
 *   person said so (`allowLarge`, the CLI's `--allow-large-input`); above `refuseAbove`, never;
 * - at most `maxEntries` entries; ZIP64, encryption and multi-disk archives are refused;
 * - entry names are checked (no absolute path, no backslash, no `.` or `..` segment), and so are the part
 *   names again in `partsFromFlatOpc()`; a document type or entity declaration in any XML part is refused
 *   (AGENTS.md rule 5), here and again there.
 *
 * Free of any platform API, so that the CLI and the browser read a file with the same code: only the
 * inflating is the caller's, an {@link Inflater} that stops as soon as it has produced more than it was
 * allowed (`zlibInflater` in `docx-file-node.mjs` for Node, {@link streamInflater} for the browser). Format:
 * PKWARE APPNOTE.TXT, sections 4.3.7 (local file header), 4.3.12 (central directory header), 4.3.15 (ZIP64
 * end of central directory locator), 4.3.16 (end of central directory).
 */

import { crc32 } from './stored-zip.mjs';

/**
 * Inflates raw deflate data, stopping once more than `limit` bytes have come out.
 * @callback Inflater
 * @param {Uint8Array} data The entry's bytes as stored in the archive.
 * @param {number} limit The most bytes it may produce.
 * @returns {Uint8Array | null | Promise<Uint8Array | null>} The bytes, or `null` when there would be more than
 *   `limit`; throws when the data is not valid deflate.
 */

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_END = 0x06054b50;
const SIG_ZIP64_LOCATOR = 0x07064b50;
const METHOD_STORED = 0;
const METHOD_DEFLATE = 8;
const FLAG_ENCRYPTED = 0x0001;
const FLAG_STRONG_ENCRYPTION = 0x0040;

/** ADR 0014 §B. Changing a value here is an escalation (AGENTS.md rule 7). */
export const WORD_FILE_LIMITS = Object.freeze({
  /** Decompressed bytes, all entries together, read without asking. */
  confirmAbove: 50 * 1024 * 1024,
  /** Decompressed bytes never read, whatever the person says. */
  refuseAbove: 200 * 1024 * 1024,
  /** Entries in the archive. */
  maxEntries: 10_000,
});

/** @param {number} n */
const megabytes = (n) => Math.round((n / (1024 * 1024)) * 10) / 10;

/** The file decompresses to more than a limit; `canOverride` says whether the person may choose to go on. */
export class WordFileTooLargeError extends Error {
  /** @param {number} limit @param {boolean} canOverride */
  constructor(limit, canOverride) {
    super(
      canOverride
        ? `the document decompresses to more than ${megabytes(limit)} MB; to read it anyway (up to ` +
            `${megabytes(WORD_FILE_LIMITS.refuseAbove)} MB), run again with --allow-large-input`
        : `the document decompresses to more than ${megabytes(limit)} MB, which is never read`,
    );
    this.name = 'WordFileTooLargeError';
    this.limit = limit;
    this.canOverride = canOverride;
  }
}

/** The file is refused for what it is or holds, not its size; no option changes that. */
export class WordFileRefusedError extends Error {
  /** @param {string} reason */
  constructor(reason) {
    super(`this file is refused: ${reason}`);
    this.name = 'WordFileRefusedError';
    this.reason = reason;
  }
}

/** @param {string} name */
function isPlainEntryName(name) {
  return (
    name.length > 0 &&
    !name.startsWith('/') &&
    !name.includes('\\') &&
    !name.includes('//') &&
    !/^[A-Za-z]:/.test(name) &&
    !name.split('/').some((segment) => segment === '.' || segment === '..')
  );
}

/**
 * The entries of a `.docx` archive, decompressed under the limits.
 * @param {Uint8Array} bytes
 * @param {{ inflate: Inflater, allowLarge?: boolean, limits?: typeof WORD_FILE_LIMITS }} options
 * @returns {Promise<Map<string, Uint8Array>>} Entry name → bytes; directory entries left out.
 * @throws {WordFileTooLargeError | WordFileRefusedError}
 */
export async function readDocxEntries(bytes, { inflate, allowLarge = false, limits = WORD_FILE_LIMITS }) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u32 = (/** @type {number} */ at) => {
    if (at < 0 || at + 4 > bytes.length) throw new WordFileRefusedError('it is not a complete ZIP archive (truncated)');
    return view.getUint32(at, true);
  };
  const u16 = (/** @type {number} */ at) => {
    if (at < 0 || at + 2 > bytes.length) throw new WordFileRefusedError('it is not a complete ZIP archive (truncated)');
    return view.getUint16(at, true);
  };

  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); i--) {
    if (view.getUint32(i, true) === SIG_END) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new WordFileRefusedError('it is not a ZIP archive, so not a .docx (no end of central directory)');
  if (end >= 20 && view.getUint32(end - 20, true) === SIG_ZIP64_LOCATOR) throw new WordFileRefusedError('ZIP64 archives are not read');
  if (u16(end + 4) !== 0 || u16(end + 6) !== 0) throw new WordFileRefusedError('multi-disk archives are not read');
  const count = u16(end + 10);
  if (u16(end + 8) !== count) throw new WordFileRefusedError('multi-disk archives are not read');
  if (count === 0xffff || u32(end + 16) === 0xffffffff) throw new WordFileRefusedError('ZIP64 archives are not read');
  if (count > limits.maxEntries) throw new WordFileRefusedError(`it has more than ${limits.maxEntries} entries`);

  const budget = allowLarge ? limits.refuseAbove : limits.confirmAbove;
  const tooLarge = () => new WordFileTooLargeError(budget, !allowLarge && limits.refuseAbove > limits.confirmAbove);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  /** @type {Map<string, Uint8Array>} */
  const entries = new Map();
  let total = 0;
  let at = u32(end + 16);
  for (let i = 0; i < count; i++) {
    if (u32(at) !== SIG_CENTRAL) throw new WordFileRefusedError('its central directory is damaged');
    const flags = u16(at + 8);
    const method = u16(at + 10);
    const crc = u32(at + 16);
    const compressedSize = u32(at + 20);
    const size = u32(at + 24);
    const nameLength = u16(at + 28);
    const extraLength = u16(at + 30);
    const commentLength = u16(at + 32);
    const diskStart = u16(at + 34);
    const localAt = u32(at + 42);
    let name;
    try {
      name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    } catch {
      // Not UTF-8 (nor the ASCII every Word part name is): the name cannot be checked, so the file is refused.
      throw new WordFileRefusedError('an entry name is not valid text');
    }
    at += 46 + nameLength + extraLength + commentLength;
    if (flags & (FLAG_ENCRYPTED | FLAG_STRONG_ENCRYPTION)) throw new WordFileRefusedError('it is encrypted (password-protected)');
    if (compressedSize === 0xffffffff || size === 0xffffffff || localAt === 0xffffffff) throw new WordFileRefusedError('ZIP64 archives are not read');
    if (diskStart !== 0) throw new WordFileRefusedError('multi-disk archives are not read');
    if (!isPlainEntryName(name)) throw new WordFileRefusedError(`the entry name ${JSON.stringify(name)} is not a plain path inside the archive`);
    if (name.endsWith('/')) continue;
    if (entries.has(name)) throw new WordFileRefusedError(`the entry ${name} appears twice`);
    if (method !== METHOD_STORED && method !== METHOD_DEFLATE) throw new WordFileRefusedError(`the entry ${name} uses compression method ${method}`);
    if (u32(localAt) !== SIG_LOCAL) throw new WordFileRefusedError(`the entry ${name} has no local header`);
    const dataAt = localAt + 30 + u16(localAt + 26) + u16(localAt + 28);
    if (dataAt + compressedSize > bytes.length) throw new WordFileRefusedError(`the entry ${name} is truncated`);
    const stored = bytes.subarray(dataAt, dataAt + compressedSize);

    const left = budget - total;
    /** @type {Uint8Array} */
    let content;
    if (method === METHOD_STORED) {
      if (stored.length > left) throw tooLarge();
      content = stored;
    } else {
      /** @type {Uint8Array | null} */
      let inflated;
      try {
        // Stopped as soon as it passes what is left, whatever the header said.
        inflated = await inflate(stored, left);
      } catch {
        // Not valid deflate: the entry is damaged, which is all the person needs to know.
        throw new WordFileRefusedError(`the entry ${name} cannot be decompressed`);
      }
      if (inflated === null || inflated.length > left) throw tooLarge();
      content = inflated;
    }
    total += content.length;
    if (content.length !== size || crc32(content) !== crc) throw new WordFileRefusedError(`the entry ${name} is damaged (size or checksum)`);
    entries.set(name, content);
  }
  return entries;
}

/**
 * Base64 of `bytes`, with what both Node and browsers have (`btoa`), a slice at a time so that no call gets
 * more arguments than an engine accepts.
 * @param {Uint8Array} bytes
 */
function base64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** @param {string} s */
const attribute = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
/** @param {string} s */
const decodeAttribute = (s) => s.replace(/&(amp|lt|gt|quot|apos);/g, (_, n) => ENTITIES[/** @type {keyof typeof ENTITIES} */ (n)]);

/** @param {string} xml @param {string} name */
function refuseDeclarations(xml, name) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) {
    throw new WordFileRefusedError(`${name} declares a document type or entities, which Word never writes (XML external entity risk)`);
  }
}

/**
 * Each part's content type, from `[Content_Types].xml`: an `Override` for its name, else the `Default` for its
 * extension, both compared without case as OPC (ECMA-376 Part 2, §10.1.2.4) says.
 * @param {string} xml
 * @returns {(name: string) => string | undefined}
 */
function contentTypes(xml) {
  refuseDeclarations(xml, '[Content_Types].xml');
  /** @type {Map<string, string>} */
  const defaults = new Map();
  /** @type {Map<string, string>} */
  const overrides = new Map();
  for (const m of xml.matchAll(/<(Default|Override)\b([^>]*)>/g)) {
    const a = Object.fromEntries([...m[2].matchAll(/(\w+)\s*=\s*"([^"]*)"/g)].map((v) => [v[1], decodeAttribute(v[2])]));
    if (m[1] === 'Default' && a.Extension && a.ContentType) defaults.set(a.Extension.toLowerCase(), a.ContentType);
    if (m[1] === 'Override' && a.PartName && a.ContentType) overrides.set(a.PartName.toLowerCase(), a.ContentType);
  }
  return (name) => overrides.get(`/${name}`.toLowerCase()) ?? defaults.get(/\.([^./]+)$/.exec(name)?.[1].toLowerCase() ?? '');
}

/**
 * A `.docx` file's bytes as flat OPC text, the form `markdownFromWord()` reads.
 *
 * XML parts go in as XML (`pkg:xmlData`, their declaration left out, as Word does), other parts in base64
 * (`pkg:binaryData`). An entry with no content type is not a part of the package (OPC, §10.1.2.4: the file
 * could not even be opened as one) and is left out.
 *
 * @param {Uint8Array} bytes
 * @param {{ inflate: Inflater, allowLarge?: boolean, limits?: typeof WORD_FILE_LIMITS }} options See
 *   {@link readDocxEntries}.
 * @returns {Promise<string>}
 * @throws {WordFileTooLargeError | WordFileRefusedError}
 */
export async function flatOpcFromDocx(bytes, options) {
  const entries = await readDocxEntries(bytes, options);
  const text = new TextDecoder('utf-8', { fatal: true });
  /** @param {string} name @param {Uint8Array} data */
  const asText = (name, data) => {
    try {
      return text.decode(data).replace(/^﻿/, '');
    } catch {
      // Word writes its XML parts in UTF-8; anything else cannot be checked for declarations, so it is refused.
      throw new WordFileRefusedError(`${name} is not UTF-8 text`);
    }
  };
  const types = entries.get('[Content_Types].xml');
  if (!types) throw new WordFileRefusedError('it is not a Word document (no [Content_Types].xml)');
  const typeOf = contentTypes(asText('[Content_Types].xml', types));
  if (!entries.has('word/document.xml')) throw new WordFileRefusedError('it is not a Word document (no word/document.xml)');

  const parts = [];
  for (const [name, data] of entries) {
    if (name === '[Content_Types].xml') continue;
    const contentType = typeOf(name);
    if (!contentType) continue;
    const head = `<pkg:part pkg:name="/${attribute(name)}" pkg:contentType="${attribute(contentType)}">`;
    if (/[/+]xml$/i.test(contentType)) {
      const xml = asText(name, data);
      refuseDeclarations(xml, name);
      parts.push(`${head}<pkg:xmlData>${xml.replace(/^\s*<\?xml\b[^>]*\?>/, '')}</pkg:xmlData></pkg:part>`);
    } else {
      parts.push(`${head}<pkg:binaryData>${base64(data)}</pkg:binaryData></pkg:part>`);
    }
  }
  return (
    '<?xml version="1.0" standalone="yes"?>\n<?mso-application progid="Word.Document"?>\n' +
    `<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">${parts.join('')}</pkg:package>`
  );
}

/**
 * An {@link Inflater} on the platform's `DecompressionStream` (`deflate-raw`): browsers, and Node 20.12 and
 * later. It counts what comes out chunk by chunk and cancels the stream once past the limit, so no more than
 * one chunk beyond it is ever held.
 * @type {Inflater}
 */
export async function streamInflater(data, limit) {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  /** @type {Uint8Array[]} */
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}
