/**
 * `convert()` with `format: 'pdf'` (ADR 0022 §B): the document as the live preview draws it, in the styles of the
 * `.docx`, diagrams as vector graphics, printed by the browser already installed (`browserPrint.mjs`).
 *
 * The engine is the site's (`packages/web/src/preview-engine.mjs`, bundled in `dist/pdf-engine.mjs`), with the
 * installed Pandoc. It leaves raw HTML out, and every image this file does not give it: those of the disk, read by
 * `pdfPictures.mjs`, never under the sandbox. The page it goes in allows no script and no request, and a link keeps its target only when it is `http`, `https`, `mailto`, `tel` or inside the document.
 */

import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join } from 'node:path';
import { findBrowser, printToPdf } from './browserPrint.mjs';
import { ConversionError } from './convert.mjs';
import { findDiagramFences } from './diagramWarnings.mjs';
import { pandocRunner } from './docxToMarkdown.mjs';
import { HEADER_FOOTER_KEYS } from './headerFooter.mjs';
import { pictureReader } from './pdfPictures.mjs';
import { resolveMargins, resolvePageSize } from './referenceDocBuilder.mjs';

const FILTERS = { calloutsFilter: 'callouts.lua', crossrefsFilter: 'crossrefs.lua', criticFilter: 'criticmarkup.lua', citationsFilter: 'citations.lua', equationsFilter: 'equations.lua', pageBreaksFilter: 'pagebreaks.lua' };

/** A tag Pandoc wrote: its attribute values are quoted, `"` inside them escaped. */
const LINK_TAG = /<a\b(?:[^>"]|"[^"]*")*>/g;
const KEPT_TARGET = /^(?:https?:|mailto:|tel:|#)/i;

/** @param {string} text */
function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * The HTML without the link targets a PDF must not carry: a script, a local file, a path that meant something only
 * beside the Markdown.
 * @param {string} html
 * @returns {{ html: string, dropped: number }}
 */
export function withSafeLinks(html) {
  let dropped = 0;
  const safe = html.replace(LINK_TAG, (tag) =>
    tag.replace(/\shref="([^"]*)"/g, (attribute, target) => {
      if (KEPT_TARGET.test(target)) return attribute;
      dropped += 1;
      return '';
    }),
  );
  return { html: safe, dropped };
}

/**
 * The page the browser prints.
 * @param {{ body: string, css: string, title: string, lang: string, layout: import('./convert.d.mts').LayoutOptions }} parts
 */
export function printablePage({ body, css, title, lang, layout }) {
  // Page size and margins as the .docx takes them, in points (twentieths of a point there).
  const size = resolvePageSize(layout.pageSize, layout.orientation);
  const margins = resolveMargins(layout.margins, layout.marginsCustomCm);
  const pt = (/** @type {number} */ twips) => `${twips / 20}pt`;
  const sides = [margins.top, margins.right, margins.bottom, margins.left].map(pt).join(' ');
  return [
    '<!doctype html>',
    `<html lang="${escapeHtml(lang)}">`,
    '<head>',
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">`,
    `<title>${escapeHtml(title)}</title>`,
    `<style>${css}\n@page { size: ${pt(size.w)} ${pt(size.h)}; margin: ${sides}; }</style>`,
    '</head>',
    `<body><article class="page">${body}</article></body>`,
    '</html>',
  ].join('\n');
}

/** A metadata value's text, when it is a plain one (`lang: fr`). */
function metaText(value) {
  if (value?.t === 'MetaString') return String(value.c);
  if (value?.t === 'MetaInlines') return value.c.map((/** @type {any} */ i) => (i.t === 'Str' ? i.c : ' ')).join('');
  return '';
}

/**
 * What the engine left out or could not draw, as `convert()` reports it: each diagram's problems with its line when
 * the fences of the source match the diagrams drawn, one for one.
 * @returns {import('./convert.d.mts').ConversionDiagnostic[]}
 */
function diagnosticsOf(drawn, markdown, droppedLinks, refusedPictures, options) {
  const fences = findDiagramFences(markdown);
  const located = fences.length === drawn.diagrams.length;
  const count = (/** @type {number} */ n, /** @type {string} */ what) => (n > 0 ? [{ message: `${n} ${what}` }] : []);
  return [
    ...(options.toc ? [{ message: 'a table of contents is not written in a PDF yet' }] : []),
    ...(HEADER_FOOTER_KEYS.some((key) => drawn.meta[key] !== undefined)
      ? [{ message: 'headertext, footertext, page-numbering and titlepage are not written in a PDF yet' }]
      : []),
    ...drawn.warnings.map((/** @type {string} */ message) => ({ message })),
    ...drawn.diagrams.flatMap((/** @type {{ warnings: string[], error?: string }} */ diagram, /** @type {number} */ i) =>
      [...diagram.warnings, ...(diagram.error ? [diagram.error] : [])].map((message) => ({
        message,
        diagram: i + 1,
        ...(located ? { language: fences[i]?.language, line: fences[i]?.line } : {}),
      })),
    ),
    ...(options.sandbox
      ? count(drawn.images, 'image(s) left out of the PDF (sandbox mode reads no image), their description kept')
      : refusedPictures.map((message) => ({ message }))),
    ...count(drawn.raw, 'piece(s) of raw HTML or other raw markup left out'),
    ...count(droppedLinks, 'link(s) kept as text: their target was not http, https, mailto or tel'),
  ];
}

/**
 * @param {string} markdown The document, a diagram file already in its fence.
 * @param {import('./convert.d.mts').ConvertOptions} options
 * @param {{ cwd: string, env: NodeJS.ProcessEnv, filterPath: string, title: string, lang?: string }} context
 * @returns {Promise<{ document: Buffer, diagnostics: import('./convert.d.mts').ConversionDiagnostic[], notes: import('./convert.d.mts').ConversionDiagnostic[], pandocStderr: string }>}
 */
export async function convertPdf(markdown, options, { cwd, env, filterPath, title, lang }) {
  findBrowser(options.browserBin); // before any work: without one there is nothing to wait for
  let engine;
  try {
    engine = await import('../dist/pdf-engine.mjs');
  } catch (err) {
    throw new ConversionError('the PDF engine is not built: run `npm run build` at the root of the repository', { stage: 'setup', cause: err });
  }
  const assets = Object.fromEntries(Object.entries(FILTERS).map(([key, name]) => [key, readFileSync(join(dirname(filterPath), name), 'utf8')]));
  let pandocStderr = '';
  const run = pandocRunner(options.pandocBin ?? 'pandoc', options.timeoutMs, { cwd, env, sandbox: options.sandbox === true });
  const pandoc = {
    convert: (/** @type {Record<string, unknown>} */ o, /** @type {string} */ stdin, /** @type {Record<string, string>} */ files) => {
      const out = run(o, stdin, files);
      pandocStderr += out.stderr;
      return out;
    },
  };
  const pictures = pictureReader(cwd);
  /** @type {string[]} Their bytes go in the page once Pandoc has written it: it has no use for megabytes of text. */
  const addresses = [];
  // Unknown to the document, whose text could otherwise pass for a picture.
  const mark = `md2n-picture-${randomUUID()}-`;
  const keepImage = (/** @type {string} */ target) => {
    const address = pictures.read(target);
    return address === undefined ? undefined : `${mark}${addresses.push(address) - 1}.`;
  };
  const drawn = await engine.createPreviewer(pandoc, assets).print(markdown, {
    smartArt: options.smartArt,
    smartArtStyle: options.smartArtStyle,
    lang,
    ...(options.sandbox ? {} : { keepImage }),
  });
  const body = withSafeLinks(drawn.html);
  const html = body.html
    .split(mark)
    .map((piece, i) => (i === 0 ? piece : piece.replace(/^(\d+)\./, (_, n) => addresses[Number(n)])))
    .join('');
  await removeOldFolders();
  const work = mkdtempSync(join(tmpdir(), WORK_PREFIX));
  const htmlPath = join(work, 'page.html');
  try {
    const page = { body: html, css: engine.previewCss, title, lang: metaText(drawn.meta.lang) || lang || 'en', layout: options.layout ?? {} };
    writeFileSync(htmlPath, printablePage(page), 'utf8');
    const document = await printToPdf(htmlPath, { work, browserBin: options.browserBin, timeoutMs: options.timeoutMs });
    const notes = [...pictures.outside].map((target) => ({ message: `image taken from outside the document's folder: ${target}` }));
    return { document, diagnostics: diagnosticsOf(drawn, markdown, body.dropped, pictures.refused, options), notes, pandocStderr };
  } finally {
    rmSync(htmlPath, { force: true }); // the document itself never stays
    await removeFolder(work);
  }
}

/** The temporary folder of one PDF: its page and the browser's profile. */
const WORK_PREFIX = 'md2nativedocx-pdf-';
/** Far longer than a print may last: a folder older than this is nobody's. */
const ABANDONED_MS = 10 * 60_000;

/**
 * Removes a folder if it can be: on Windows the profile is locked while the browser is being stopped, and goes with
 * the next PDF ({@link removeOldFolders}).
 * @param {string} folder
 */
async function removeFolder(folder) {
  try {
    await rm(folder, { recursive: true, force: true });
  } catch {
    // Left for the next PDF. The document is not in it any more.
  }
}

/** Removes the folders earlier PDFs could not. */
async function removeOldFolders() {
  for (const name of readdirSync(tmpdir()).filter((n) => n.startsWith(WORK_PREFIX))) {
    const folder = join(tmpdir(), name);
    const age = Date.now() - (statSync(folder, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
    if (age > ABANDONED_MS) await removeFolder(folder);
  }
}

/**
 * The PDF's title, which its reader shows: the file's name.
 * @param {string | { path: string }} source
 */
export function pdfTitle(source) {
  return typeof source === 'string' ? 'Document' : basename(source.path, extname(source.path));
}
