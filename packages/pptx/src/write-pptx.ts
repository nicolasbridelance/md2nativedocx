/**
 * The `.pptx` file itself, in Node: the parts built by `build-pptx.ts` and `export-pptx.ts`, zipped with
 * `adm-zip`. The browser converter zips the same parts with its own writer (packages/web/src/zip.mjs).
 */

import AdmZip from 'adm-zip';
import { type PptxPart, type SlideInput, buildPptxParts } from './build-pptx.js';
import { type ExportPptxOptions, exportPptxParts } from './export-pptx.js';

/** Output of {@link buildPptx}. */
export interface BuiltPptx {
  /** The complete `.pptx` file. */
  buffer: Buffer;
  /** Conversion warnings, deduplicated across slides. */
  warnings: string[];
}

/** Result of {@link exportPptx}. */
export interface ExportPptxResult {
  /** The complete `.pptx` file. */
  buffer: Buffer;
  /** Number of slides produced. */
  slideCount: number;
  /** Warnings from the bridge and the converter (the caller decides how to surface them). */
  warnings: string[];
}

function zipParts(parts: PptxPart[]): Buffer {
  const zip = new AdmZip();
  for (const { name, content } of parts) zip.addFile(name, Buffer.from(content, 'utf8'));
  return zip.toBuffer();
}

/**
 * Assemble a `.pptx` (one 16:9 slide per input).
 *
 * @param slides - Diagram fragments, in slide order.
 * @param options - `title` is the document title; `now` fixes the timestamp (tests).
 */
export function buildPptx(slides: SlideInput[], options: { title?: string; now?: Date } = {}): BuiltPptx {
  const { parts, warnings } = buildPptxParts(slides, options);
  return { buffer: zipParts(parts), warnings };
}

/**
 * Convert Markdown into a `.pptx` with one slide per Mermaid block.
 *
 * Text outside Mermaid blocks is ignored (spec Google Slides §5). A slide is titled with the
 * nearest preceding Markdown heading.
 *
 * @throws {PptxConversionError} when the document has no Mermaid block, or a block cannot be rendered.
 */
export async function exportPptx(markdown: string, options: ExportPptxOptions = {}): Promise<ExportPptxResult> {
  const { parts, slideCount, warnings } = await exportPptxParts(markdown, options);
  return { buffer: zipParts(parts), slideCount, warnings };
}
