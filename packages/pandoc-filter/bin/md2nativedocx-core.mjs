#!/usr/bin/env node
/**
 * Thin CLI bridge between the Pandoc Lua filter and the core engine.
 *
 * Reads Mermaid text (any of the 29 types) from a file path given as argv[1] (or stdin if
 * no argument), writes an OOXML/DrawingML `<w:p>` fragment to stdout. This
 * keeps the Lua filter free of any shell-string interpolation of diagram
 * text (AGENTS.md rule #4): the filter invokes this binary with a fixed
 * argument array and the diagram text lives in a temp file, never in a
 * shell string.
 *
 * Usage: md2nativedocx-core.mjs <diagram.mmd> > diagram.xml
 *        md2nativedocx-core.mjs <diagram.mmd> --top-level > diagram.xml
 *        md2nativedocx-core.mjs <diagram.mmd> --odf <idPrefix> > diagram.json
 *        any of the above with `--cell-width <fraction>` last
 *
 * With `--odf`, the diagram is rendered for a `.odt` by `renderDiagramOdf()` (ADR 0013) and stdout is
 * one JSON object `{ "fragment": "<text:p>…", "automaticStyles": ["<style:style …>", …] }`: the Lua
 * filter inserts the fragment as a raw `opendocument` block and passes the styles to the derived
 * template. `idPrefix` (from the filter's own counter) keeps ids and style names unique per document.
 *
 * With `--cell-width`, the diagram sits in a table cell whose columns take that share of the text width
 * (the filter's `md2n-cell-width`): it is fitted to the cell instead of the page.
 *
 * ## Adapter only (ADR 0012)
 *
 * Every rendering decision (diagram type, parser, SmartArt / native chart /
 * shapes, fallbacks) lives in `renderDiagram()` in `@md2nativedocx/core`.
 * This script only translates the environment into `RenderOptions` and the
 * `RenderResult` back into files and stderr lines:
 *
 *  - `MD2NATIVEDOCX_SMARTART_DIR` set turns SmartArt on; each SmartArt part
 *    set is written to `<dir>/<id>/` (`data.xml`, `layout.xml`, `colors.xml`,
 *    `quickStyle.xml`, `drawing.xml`). `MD2NATIVEDOCX_SMARTART_STYLE` picks
 *    the look, `MD2NATIVEDOCX_SMARTART_DRAWING=0` leaves the drawing out.
 *  - `MD2NATIVEDOCX_CHART_DIR` set turns native charts on, filtered by
 *    `MD2NATIVEDOCX_NATIVE_CHARTS` (unset or `1`: all, `0`: none, or a
 *    comma-separated list); each chart is written to `<dir>/<id>/`
 *    (`chart.xml`, `data.json`, `meta.json`).
 *  - `MD2NATIVEDOCX_MAX_DRAWING_CX`/`_CY` (EMU) set the usable page size
 *    (export_customization_SPEC.md §2.4); absent or unparseable keeps the
 *    Letter-portrait default.
 *  - `MD2NATIVEDOCX_LANDSCAPE_CX`/`_CY` (EMU) is the area a landscape page
 *    would offer. A flowchart whose text is unreadable in portrait and
 *    readable there gets, with `MD2NATIVEDOCX_LANDSCAPE_DIAGRAMS=1` and
 *    `--top-level` (the filter's word that a section break can go around it),
 *    the landscape rendering behind {@link LANDSCAPE_MARKER}, which the filter
 *    removes and turns into section breaks. With the option off, the
 *    readability warning says the option would help.
 *  - `MD2NATIVEDOCX_SOURCE_DIR` set keeps each drawn diagram's source in the
 *    document (ADR 0018): the source is written to `<dir>/<id>.txt` under a
 *    random 16-hex-digit id and the fragment is followed by
 *    {@link sourceMark}, which `injectDiagramSourceParts` (docxFiles.mjs)
 *    turns into a content control and a custom XML part after Pandoc.
 *
 * `packages/cli/src/postprocess.mjs` (`injectSmartArtParts`) and
 * `chartParts.mjs` pick those directories up after Pandoc and replace the
 * `SMARTART_PLACEHOLDER:<id>:…` / `CHART_PLACEHOLDER:<id>` relationship ids:
 * Pandoc's Lua filter API cannot add package parts itself (spec §2).
 *
 * ## Warnings (spec §10, "surface warnings")
 *
 * `RenderResult.metadata.warnings` are written to stderr as
 * `md2nativedocx: warning: <text>`. Pandoc's child-process stderr is
 * inherited by `packages/cli/bin/md2nativedocx.mjs`'s `execFile` call, which
 * counts `md2nativedocx: `-prefixed lines and surfaces them (CLI stdout
 * summary + a `.log` file next to the output; the VS Code extension turns
 * the count into a toast). `RenderResult.metadata.notes` (a correct flowchart
 * drawn as shapes because SmartArt cannot take it) are written as
 * `md2nativedocx (info): <text>`: reported, never counted as warnings. The ODF
 * path has no SmartArt, hence no notes. A source that does not parse prints
 * `md2nativedocx: <message>` and exits 1.
 */

import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import {
  renderDiagram,
  renderDiagramOdf,
  buildDiagramTooLargeNoteXml,
  buildOdfDiagramTooLargeNote,
  DiagramTooLargeError,
} from '@md2nativedocx/core';

/** Prefix of a `metadata.notes` line on stderr: read by the CLI, never counted as a warning. */
const NOTE_PREFIX = 'md2nativedocx (info): ';

/** Start of a fragment that wants a landscape page. Keep in step with `md2nativedocx.lua`. */
const LANDSCAPE_MARKER = '<!--md2n-landscape-->';
/**
 * What follows a drawn diagram whose source is kept. Keep in step with `sourceMark()` in
 * packages/cli/src/word/diagram-source.mjs (this package does not depend on the CLI).
 * @param {string} id
 */
const sourceMark = (id) => `<!--md2n-source:${id}-->`;

/** How the readability warning of `renderDiagram()` starts. */
const SCALED_DOWN_WARNING = 'diagram scaled down to fit the page';

const inputPath = process.argv[2];
const flags = process.argv.slice(3);
const topLevel = flags[0] === '--top-level';
const odfPrefix = flags[0] === '--odf' ? flags[1] : undefined;
const cellWidthAt = flags.indexOf('--cell-width');
/** The share of the text width the diagram's table cell has, in (0, 1]; `undefined` outside a table. */
const cellWidth = cellWidthAt >= 0 ? Number(flags[cellWidthAt + 1]) : undefined;
const input = inputPath ? readFileSync(inputPath, 'utf8') : readFileSync(0, 'utf8');

/**
 * The text width when the caller gives none: 6.5 in, a Letter page with 1-inch margins, which is also the
 * core's own default drawing width (`renderDiagram()` without `maxDrawingCx`).
 */
const TEXT_WIDTH_DEFAULT_EMU = 6.5 * 914400;
/**
 * Left plus right cell margin of the reference document's table style (`Table` in
 * packages/cli/reference-docx-src/word/styles.xml: 108 twips each side, Word's own default), in EMU.
 */
const CELL_MARGINS_EMU = 2 * 108 * 635;

/**
 * The widest drawing a table cell holds: its share of the text width, less the cell margins. Never below a
 * tenth of the share, so a very narrow column still gets a drawing rather than nothing.
 * @param {number} textWidth EMU
 * @param {number} share in (0, 1]
 */
function cellDrawingWidth(textWidth, share) {
  const column = textWidth * share;
  return Math.round(Math.max(column - CELL_MARGINS_EMU, column / 10));
}

/** A positive integer from the environment, or `undefined`. */
function positiveIntFromEnv(name) {
  const value = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

/** `MD2NATIVEDOCX_NATIVE_CHARTS`: unset or `1` enables every chart type, `0` none, a comma-separated list only those types. */
function nativeChartsFromEnv() {
  const value = (process.env.MD2NATIVEDOCX_NATIVE_CHARTS ?? '').trim();
  if (value === '' || value === '1') return true;
  if (value === '0') return false;
  return value.split(',').map((t) => t.trim());
}

const smartArtDir = process.env.MD2NATIVEDOCX_SMARTART_DIR;
const chartDir = process.env.MD2NATIVEDOCX_CHART_DIR;
const sourceDir = process.env.MD2NATIVEDOCX_SOURCE_DIR;

/** @type {import('@md2nativedocx/core').RenderOptions} */
const options = {
  smartArt: Boolean(smartArtDir),
  smartArtStyle: process.env.MD2NATIVEDOCX_SMARTART_STYLE,
  smartArtDrawing: process.env.MD2NATIVEDOCX_SMARTART_DRAWING !== '0',
  nativeCharts: chartDir ? nativeChartsFromEnv() : false,
  newPartId: randomUUID,
};
const maxDrawingCx = positiveIntFromEnv('MD2NATIVEDOCX_MAX_DRAWING_CX');
const maxDrawingCy = positiveIntFromEnv('MD2NATIVEDOCX_MAX_DRAWING_CY');
if (maxDrawingCx !== undefined) options.maxDrawingCx = maxDrawingCx;
if (maxDrawingCy !== undefined) options.maxDrawingCy = maxDrawingCy;
if (cellWidth !== undefined && cellWidth > 0 && cellWidth <= 1) {
  options.maxDrawingCx = cellDrawingWidth(options.maxDrawingCx ?? TEXT_WIDTH_DEFAULT_EMU, cellWidth);
}

/** Write one rendered part where the CLI's post-processing expects it. */
function writePart(part) {
  if (part.kind === 'smartart') {
    const dir = join(smartArtDir, part.id);
    mkdirSync(dir, { recursive: true });
    if (part.drawingXml !== undefined) writeFileSync(join(dir, 'drawing.xml'), part.drawingXml, 'utf8');
    writeFileSync(join(dir, 'data.xml'), part.dataXml, 'utf8');
    writeFileSync(join(dir, 'layout.xml'), part.layoutXml, 'utf8');
    writeFileSync(join(dir, 'colors.xml'), part.colorsXml, 'utf8');
    writeFileSync(join(dir, 'quickStyle.xml'), part.styleXml, 'utf8');
  } else {
    const dir = join(chartDir, part.id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'chart.xml'), part.chartXml, 'utf8');
    writeFileSync(join(dir, 'data.json'), JSON.stringify(part.workbook), 'utf8');
    writeFileSync(join(dir, 'meta.json'), JSON.stringify({ hasWorkbook: part.hasWorkbook }), 'utf8');
  }
}

/** `.odt` mode: same limits and page size, no SmartArt or charts (no ODF equivalent yet). */
function renderOdf() {
  const odfOptions = { idPrefix: odfPrefix };
  for (const key of ['maxDrawingCx', 'maxDrawingCy']) if (options[key] !== undefined) odfOptions[key] = options[key];
  try {
    const result = renderDiagramOdf(input, odfOptions);
    for (const warning of result.metadata.warnings) process.stderr.write(`md2nativedocx: warning: ${warning}\n`);
    return { fragment: result.fragment, automaticStyles: result.automaticStyles };
  } catch (err) {
    if (!(err instanceof DiagramTooLargeError)) throw err;
    // Deliberate fallback, as for .docx: a visible note, the rest of the document converts.
    process.stderr.write(`md2nativedocx: warning: ${err.message}\n`);
    return buildOdfDiagramTooLargeNote(err, odfPrefix);
  }
}

/**
 * The same diagram rendered for a landscape page, when its text is too small in portrait and readable
 * there; `null` otherwise. Only a diagram drawn as shapes is measured, so no part is produced twice.
 */
function readableInLandscape(portrait) {
  const cx = positiveIntFromEnv('MD2NATIVEDOCX_LANDSCAPE_CX');
  const cy = positiveIntFromEnv('MD2NATIVEDOCX_LANDSCAPE_CY');
  if (!topLevel || cx === undefined || cy === undefined || portrait.metadata.textFit?.readable !== false) return null;
  const landscape = renderDiagram(input, { ...options, maxDrawingCx: cx, maxDrawingCy: cy });
  return landscape.metadata.textFit?.readable ? landscape : null;
}

/** The source kept for the CLI's post-processing, and its mark; nothing when the option is off. */
function keptSource() {
  if (!sourceDir) return '';
  const id = randomBytes(8).toString('hex');
  writeFileSync(join(sourceDir, `${id}.txt`), input, 'utf8');
  return sourceMark(id);
}

/** `.docx` mode: the WordprocessingML fragment, its SmartArt/chart parts written for the CLI. */
function renderDocx() {
  try {
    let result = renderDiagram(input, options);
    const landscape = readableInLandscape(result);
    let marker = '';
    if (landscape && process.env.MD2NATIVEDOCX_LANDSCAPE_DIAGRAMS === '1') {
      result = landscape;
      marker = LANDSCAPE_MARKER;
    } else if (landscape) {
      result.metadata.warnings = result.metadata.warnings.map((warning) =>
        warning.startsWith(SCALED_DOWN_WARNING)
          ? `${warning} A landscape page would make it readable (${landscape.metadata.textFit.nodeTextPt} pt): turn on the landscapeDiagrams option (CLI: MD2NATIVEDOCX_LANDSCAPE_DIAGRAMS=1).`
          : warning,
      );
    }
    for (const warning of result.metadata.warnings) {
      process.stderr.write(`md2nativedocx: warning: ${warning}\n`);
    }
    for (const note of result.metadata.notes) process.stderr.write(`${NOTE_PREFIX}${note}\n`);
    for (const part of result.parts) writePart(part);
    return marker + result.fragment + keptSource();
  } catch (err) {
    if (!(err instanceof DiagramTooLargeError)) throw err;
    // Deliberate fallback: an oversized diagram becomes a visible note, the rest of the document converts.
    process.stderr.write(`md2nativedocx: warning: ${err.message}\n`);
    return buildDiagramTooLargeNoteXml(err) + keptSource();
  }
}

try {
  process.stdout.write(odfPrefix !== undefined ? JSON.stringify(renderOdf()) : renderDocx());
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`md2nativedocx: ${message}\n`);
  process.exit(1);
}
