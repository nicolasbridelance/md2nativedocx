/**
 * ZIP writing shared by the Node CLI and the browser converter: CRC-32 and the archive writer, plus
 * `storedZip()`, an archive of stored (uncompressed) entries. Kept free of any platform API (no `zlib`, no
 * `CompressionStream`) so that both sides import the same code; compression is the caller's business
 * (`packages/web/src/zip.mjs` deflates in the browser). Format: PKWARE APPNOTE.TXT, sections 4.3.7 (local
 * file header), 4.3.12 (central directory header), 4.3.16 (end of central directory).
 */

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_END = 0x06054b50;
const METHOD_STORED = 0;
const FLAG_UTF8 = 0x0800;
/** 1980-01-01 00:00 in MS-DOS date format: a fixed time makes the output depend only on the content. */
const DOS_DATE = 0x0021;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** CRC-32 (the ZIP polynomial) of `bytes`. @param {Uint8Array} bytes */
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * An archive of stored (uncompressed) entries, written synchronously: the workbook behind a native chart
 * (a few kilobytes, matching the `ZipWriter` that `buildWorkbookXlsx` in packages/cli expects), and the
 * `.docx` the Word add-in builds from Word's own content for Pandoc to read (nothing compressed, so
 * nothing for Pandoc to inflate beyond the bytes Word gave).
 * @param {Array<[string, string | Uint8Array]>} files Text is written as UTF-8, bytes as they are.
 * @returns {Uint8Array}
 */
export function storedZip(files) {
  const encoder = new TextEncoder();
  return writeArchive(
    files.map(([name, content]) => {
      const data = typeof content === 'string' ? encoder.encode(content) : content;
      return { name, method: METHOD_STORED, crc: crc32(data), size: data.length, compressed: data };
    }),
  );
}

/**
 * @param {Array<{ name: string, method: number, crc: number, size: number, compressed: Uint8Array }>} list
 * @returns {Uint8Array}
 */
export function writeArchive(list) {
  const encoder = new TextEncoder();
  /** @type {Uint8Array[]} */
  const chunks = [];
  /** @type {Uint8Array[]} */
  const central = [];
  let offset = 0;
  for (const entry of list) {
    const name = encoder.encode(entry.name);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, SIG_LOCAL, true);
    local.setUint16(4, 20, true); // version needed: 2.0 (deflate)
    local.setUint16(6, FLAG_UTF8, true);
    local.setUint16(8, entry.method, true);
    local.setUint16(12, DOS_DATE, true);
    local.setUint32(14, entry.crc, true);
    local.setUint32(18, entry.compressed.length, true);
    local.setUint32(22, entry.size, true);
    local.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(local.buffer), name, entry.compressed);

    const header = new DataView(new ArrayBuffer(46));
    header.setUint32(0, SIG_CENTRAL, true);
    header.setUint16(4, 20, true); // version made by
    header.setUint16(6, 20, true); // version needed
    header.setUint16(8, FLAG_UTF8, true);
    header.setUint16(10, entry.method, true);
    header.setUint16(14, DOS_DATE, true);
    header.setUint32(16, entry.crc, true);
    header.setUint32(20, entry.compressed.length, true);
    header.setUint32(24, entry.size, true);
    header.setUint16(28, name.length, true);
    header.setUint32(42, offset, true);
    central.push(new Uint8Array(header.buffer), name);
    offset += 30 + name.length + entry.compressed.length;
  }
  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, SIG_END, true);
  end.setUint16(8, list.length, true);
  end.setUint16(10, list.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);

  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const chunk of all) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}
