/**
 * Reads a `.drawio` file into pages of shapes and connectors, within the limits of ADR 0017.
 *
 * A page is either plain XML or percent-encoded text, deflated, then in base64. Both are read by the same code,
 * and a decompressed page goes through every check again: a document type can hide where a look at the file does
 * not see it. One level of compression only. The file is refused as a whole ({@link DrawioRefusedError}) or read;
 * what is left out of it is counted in each page's `warnings`.
 *
 * Pure, like the rest of `core`: no file system, no network, draw.io never run. Inflating is the caller's.
 * Internal to `core`: `renderDrawioFile()` (`../render-drawio-file.ts`) is what integrations call.
 */

import { CellCollector } from './cells.js';
import { DRAWIO_LIMITS, DrawioRefusedError, fileTooLarge, inflatesTooMuch } from './limits.js';
import { readPage } from './page.js';
import type { DrawioPage } from './types.js';
import { checkXmlText, readXml, type XmlHandler } from './xml-events.js';

/**
 * Inflates raw deflate data, stopping as soon as more than `limit` bytes have come out; `null` then. Throws when
 * the data is not deflate. The contract of `docx-file.mjs` in the CLI, whose two implementations serve here too.
 */
export type Inflater = (data: Uint8Array, limit: number) => Uint8Array | null | Promise<Uint8Array | null>;

/** Longest page name kept, in characters. */
const MAX_NAME_LENGTH = 200;

/** A page as found in the file: its cells already, or its compressed text. */
interface FoundPage {
  name: string;
  cells?: CellCollector;
  packed: string[];
}

function decodeUtf8(bytes: Uint8Array): string {
  try {
    // A byte order mark is dropped by the decoder.
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Any other encoding could hide a document type from the checks.
    throw new DrawioRefusedError('it is not in UTF-8');
  }
}

/** The pages of an `mxfile`, or the one page an `mxGraphModel` is. */
class FileCollector implements XmlHandler {
  readonly pages: FoundPage[] = [];
  private depth = 0;
  private page: FoundPage | undefined;
  private model: CellCollector | undefined;
  private modelDepth = 0;

  constructor(private readonly onlyModel: boolean) {}

  open(name: string, attributes: ReadonlyMap<string, string>): void {
    this.depth += 1;
    if (this.model !== undefined) {
      this.model.open(name, attributes);
      return;
    }
    if (name === 'mxGraphModel' && (this.depth === 1 || (this.depth === 3 && this.page !== undefined))) {
      if (this.depth === 1) this.page = this.addPage(undefined);
      if (this.page!.cells !== undefined) throw new DrawioRefusedError('a page holds two drawings');
      this.model = this.page!.cells = new CellCollector();
      this.modelDepth = this.depth;
      return;
    }
    if (this.onlyModel) throw new DrawioRefusedError('a decompressed page is not a plain drawing');
    if (this.depth === 1 && name !== 'mxfile') throw new DrawioRefusedError('it is not a draw.io drawing (libraries and other files are not read)');
    if (this.depth === 2 && name === 'diagram') this.page = this.addPage(attributes.get('name'));
  }

  close(name: string): void {
    if (this.model !== undefined && this.depth > this.modelDepth) this.model.close(name);
    else if (this.model !== undefined) this.model = undefined;
    else if (this.depth === 2) this.page = undefined;
    this.depth -= 1;
  }

  text(value: string): void {
    if (this.model === undefined && this.page !== undefined && this.depth === 2) this.page.packed.push(value);
  }

  private addPage(name: string | undefined): FoundPage {
    if (this.pages.length >= DRAWIO_LIMITS.maxPages) throw new DrawioRefusedError(`it has more than ${DRAWIO_LIMITS.maxPages} pages`);
    const clean = (name ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH).replace(/[\uD800-\uDBFF]$/, '');
    const page: FoundPage = { name: clean === '' ? `Page-${this.pages.length + 1}` : clean, packed: [] };
    this.pages.push(page);
    return page;
  }
}

/** The bytes of a compressed page. Base64 as draw.io writes it: no white space, its padding complete. */
function fromBase64(text: string): Uint8Array {
  if (text.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) throw new DrawioRefusedError('a page is neither a drawing nor base64 text');
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Read a `.drawio` file.
 *
 * @param bytes the file, whose size the caller should check before loading it ({@link DRAWIO_LIMITS}).
 * @throws {DrawioRefusedError} when the file passes a limit of ADR 0017 §A or is not a draw.io drawing.
 */
export async function readDrawioFile(bytes: Uint8Array, options: { inflate: Inflater }): Promise<DrawioPage[]> {
  if (bytes.length > DRAWIO_LIMITS.maxFileBytes) throw fileTooLarge();
  const file = new FileCollector(false);
  readXml(decodeUtf8(bytes), file);

  let left = DRAWIO_LIMITS.maxInflatedBytes;
  const pages: DrawioPage[] = [];
  for (const { name, cells, packed } of file.pages) {
    const text = packed.join('').trim();
    if (cells !== undefined) {
      if (text !== '') throw new DrawioRefusedError('a page holds two drawings');
      pages.push(readPage(name, cells.cells));
      continue;
    }
    if (text === '') {
      // A page never drawn on.
      pages.push({ name, shapes: [], connectors: [], warnings: [] });
      continue;
    }
    let inflated: Uint8Array | null;
    const data = fromBase64(text);
    try {
      inflated = await options.inflate(data, left);
    } catch {
      // Whatever the inflater says of it, the page is damaged.
      throw new DrawioRefusedError('a page cannot be decompressed');
    }
    if (inflated === null || inflated.length > left) throw inflatesTooMuch();
    left -= inflated.length;
    pages.push(readPage(name, readPackedPage(decodeUtf8(inflated))));
  }
  return pages;
}

/** The cells of a decompressed page: percent-encoded XML, which must be one plain `mxGraphModel`. */
function readPackedPage(encoded: string): CellCollector['cells'] {
  checkXmlText(encoded);
  let xml: string;
  try {
    xml = decodeURIComponent(encoded);
  } catch {
    // A stray `%` or bytes that are not UTF-8.
    throw new DrawioRefusedError('a page is not properly encoded');
  }
  const model = new FileCollector(true);
  readXml(xml, model);
  return model.pages[0]!.cells!.cells;
}
