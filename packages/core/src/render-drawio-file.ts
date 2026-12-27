/**
 * `renderDrawioFile()`: a `.drawio` file in, each of its pages as native Word or LibreOffice shapes out (ADR 0017).
 *
 * The way back of `renderDiagramDrawio()`. The file is untrusted: it is read within the limits of ADR 0017, or
 * refused as a whole ({@link DrawioRefusedError}). Pure, like the rest of `core`: draw.io is never run, nothing the
 * file names is ever opened, and inflating its compressed pages is the caller's.
 */

import { drawPageOdf } from './drawio-reader/drawing/to-odf.js';
import { drawPageOoxml } from './drawio-reader/drawing/to-ooxml.js';
import { readDrawioFile, type Inflater } from './drawio-reader/index.js';
import type { CanvasOptions } from './translator/canvas.js';

/** How {@link renderDrawioFile} reads and draws a file. */
export interface DrawioFileOptions extends Pick<CanvasOptions, 'maxDrawingCx' | 'maxDrawingCy'> {
  /** `docx` for WordprocessingML paragraphs, `odt` for OpenDocument ones. */
  format: 'docx' | 'odt';
  /** Inflates a compressed page, stopping at the limit it is given: see {@link Inflater}. */
  inflate: Inflater;
  /**
   * `odt` only: start of every id and style name, which must be unique in the document (default `drawio`). A letter,
   * then at most 23 letters, digits, `-` or `_`; anything else throws a `RangeError`.
   */
  idPrefix?: string;
}

/** One page of the file, drawn. */
export interface DrawnDrawioPage {
  /** The page's name as text, not escaped; `Page-1`, `Page-2`… when it has none. */
  name: string;
  /**
   * One paragraph holding the drawing (`w:p` or `text:p`), scaled down to fit the drawing area; empty when the page
   * has nothing to show. Not a standalone document: see `renderDiagram()` and `renderDiagramOdf()` for the
   * namespaces and definitions the enclosing document carries.
   */
  fragment: string;
  /** `odt`: the `<style:style>` elements the fragment refers to, for `office:automatic-styles`. Empty for `docx`. */
  automaticStyles: string[];
  /** What was left out or drawn otherwise, counted, in sentences that never quote the file. */
  warnings: string[];
  /** Size of the page's smallest text once drawn, in points; `undefined` when it has no text. */
  smallestTextPt: number | undefined;
}

/** See {@link renderDrawioFile}. */
export interface DrawioFileResult {
  /** Every page of the file, in order, the empty ones included. */
  pages: DrawnDrawioPage[];
}

const ID_PREFIX = /^[A-Za-z][A-Za-z0-9_-]{0,23}$/;

/**
 * Draw every page of a `.drawio` file (or a bare `mxGraphModel`) as native, editable shapes and attached connectors.
 *
 * @param bytes The file. Above 20 MB it is refused: check its size before loading it.
 * @throws {DrawioRefusedError} when the file passes a limit of ADR 0017 or is not a draw.io drawing.
 */
export async function renderDrawioFile(bytes: Uint8Array, options: DrawioFileOptions): Promise<DrawioFileResult> {
  const { format, inflate, idPrefix = 'drawio', maxDrawingCx, maxDrawingCy } = options;
  if (format !== 'docx' && format !== 'odt') throw new RangeError(`format ${JSON.stringify(format)} must be "docx" or "odt"`);
  if (!ID_PREFIX.test(idPrefix)) throw new RangeError(`idPrefix ${JSON.stringify(idPrefix)} must match ${ID_PREFIX}`);
  const canvas: CanvasOptions = { ...(maxDrawingCx === undefined ? {} : { maxDrawingCx }), ...(maxDrawingCy === undefined ? {} : { maxDrawingCy }) };

  const pages = (await readDrawioFile(bytes, { inflate })).map((page, i): DrawnDrawioPage => {
    const { name, warnings } = page;
    if (format === 'docx') return { name, warnings, automaticStyles: [], ...drawPageOoxml(page, canvas) };
    const { looseLines, ...drawn } = drawPageOdf(page, { ...canvas, idPrefix: `${idPrefix}-p${i + 1}` });
    if (looseLines === 0) return { name, warnings, ...drawn };
    const many = looseLines > 1;
    return { name, ...drawn, warnings: [...warnings, `${looseLines} connector${many ? 's' : ''} drawn in place but not attached: ${many ? 'they do' : 'it does'} not follow the shapes when they are moved.`] };
  });
  return { pages };
}
