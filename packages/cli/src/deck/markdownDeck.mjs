/**
 * An ordinary Markdown document as a `.pptx` (ADR 0019): Pandoc reads it, `slideLayout.mjs` lays it out as slides,
 * Pandoc writes them with the project's `reference.pptx`, and each diagram, which went through as a placeholder
 * picture, becomes native shapes (`placeDiagrams()` of `@md2nativedocx/pptx`).
 *
 * Security (AGENTS.md): Pandoc never opens what the Markdown names. Pictures are read here, under the rules of the
 * PDF (`pdfPictures.mjs`: no web address, no network share, bitmaps only, none under the sandbox), and handed over
 * under names of this module's own; any other picture is replaced by its description before the slides are written, always
 * under Pandoc's sandbox. Placeholders have a random name, which no document can forge.
 */

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { DiagramTooLargeError, renderDiagram } from '@md2nativedocx/core';
import { fitScale, measureFragment, placeDiagrams } from '@md2nativedocx/pptx';
import { ConversionError } from '../convert.mjs';
import { admZipPackage } from '../docxFiles.mjs';
import { pandocRunner } from '../docxToMarkdown.mjs';
import { pictureReader } from '../pdfPictures.mjs';
import { pictureSize } from '../pictureCheck.mjs';
import { crc32 } from '../word/stored-zip.mjs';
import { AdmZip } from '../zipUtils.mjs';
import { layoutSlides } from './slideLayout.mjs';

/** `deck.lua` and the filters it loads from beside it. */
const FILTERS = ['deck.lua', 'criticmarkup.lua', 'callouts.lua', 'equations.lua', 'crossrefs.lua', 'citations.lua'];

/** Gives Pandoc the pictures under its sandbox. */
const MEDIA_FILTER = 'deck-media.lua';

/** @typedef {import('./slideLayout.mjs').Visual} Visual */
/** @typedef {import('./slideLayout.mjs').Zone} Zone */

/** A PNG that says the size asked for, which is all Pandoc reads of it. @param {number} width @param {number} height */
function placeholderPng(width, height) {
  const chunk = (/** @type {string} */ type, /** @type {Buffer} */ data) => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 1; // one bit a pixel, grey
  const rows = deflateSync(Buffer.alloc((Math.ceil(width / 8) + 1) * height));
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', header), chunk('IDAT', rows), chunk('IEND', Buffer.alloc(0))]);
}

/**
 * The document's diagrams, drawn for the zones the layout tries.
 * @param {Array<{ message: string, diagram?: number }>} problems
 */
function diagramBook(problems) {
  const mark = `md2n-${randomUUID()}`;
  /** @type {Map<string, string>} */
  const fragments = new Map();
  /** @type {Record<string, Uint8Array>} */
  const files = {};
  let count = 0;

  /** @param {string} source @param {string} language @returns {Visual | null} */
  const diagram = (source, language) => {
    const number = ++count;
    const say = (/** @type {string} */ message) => {
      if (!problems.some((p) => p.diagram === number && p.message === message)) problems.push({ message, diagram: number });
    };
    // As the Lua filter: a ```plantuml block may leave out @startuml.
    const text = language !== 'mermaid' && !/^\s*@start/.test(source) ? `@startuml\n${source}\n@enduml` : source;
    const draw = (/** @type {{ cx: number, cy: number }} */ zone) => {
      const drawn = renderDiagram(text, { smartArt: false, nativeCharts: false, maxDrawingCx: Math.trunc(zone.cx), maxDrawingCy: Math.trunc(zone.cy) });
      drawn.metadata.warnings.forEach(say);
      return { fragment: drawn.fragment, measure: measureFragment(drawn.fragment) };
    };
    /** @type {ReturnType<typeof draw>} */
    let first;
    try {
      first = draw({ cx: 10972800, cy: 4983480 });
    } catch (err) {
      say(err instanceof DiagramTooLargeError ? err.message : `diagram left as code: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
    if (first.measure.extent.cx === 0 || first.measure.extent.cy === 0) {
      say(`diagram left as code: ${first.measure.notes[0] ?? 'it cannot be drawn'}`);
      return null;
    }
    /** @type {Map<string, { src: string, ratio: number, textPt: number }>} */
    const tried = new Map();
    return {
      title: first.measure.title === undefined ? undefined : [{ t: 'Str', c: first.measure.title }],
      notes: first.measure.notes,
      at(zone) {
        const key = `${zone.cx}x${zone.cy}`;
        const known = tried.get(key);
        if (known) return known;
        const { fragment, measure } = draw(zone);
        const { cx, cy } = measure.extent;
        const src = `${mark}-${fragments.size + 1}.png`;
        fragments.set(src, fragment);
        // Thousandths of an inch or so: the ratio is what counts.
        const unit = Math.max(cx, cy) / 1000;
        files[src] = placeholderPng(Math.max(1, Math.round(cx / unit)), Math.max(1, Math.round(cy / unit)));
        const placed = { src, ratio: cx / cy, textPt: measure.minTextPt * fitScale(measure.extent, zone) };
        tried.set(key, placed);
        return placed;
      },
    };
  };
  return { diagram, fragments, files, count: () => count };
}

/** @param {string} src An address as Markdown writes it, `%20` for a space. */
function decoded(src) {
  try {
    return decodeURIComponent(src);
  } catch {
    return src; // A lone `%`: the name as it is.
  }
}

/** The name of a picture's file for deck-media.lua, which says why. @param {string} name */
const diskName = (name) => [...Buffer.from(name, 'utf8')].map((byte) => (/[A-Za-z0-9._-]/.test(String.fromCharCode(byte)) ? String.fromCharCode(byte) : `%${byte.toString(16).toUpperCase().padStart(2, '0')}`)).join('');

/**
 * The document's pictures, read for Pandoc.
 * @param {string} cwd @param {boolean} sandbox
 */
function pictureBook(cwd, sandbox) {
  const reader = pictureReader(cwd, 'the slides');
  /** @type {Record<string, Uint8Array>} */
  const files = {};
  /** @type {Map<string, Visual | null>} */
  const known = new Map();
  /** @type {string[]} */
  const leftOut = [];

  /** @param {string} src @returns {Visual | null} */
  const read = (src) => {
    if (sandbox) {
      leftOut.push(`image not embedded (sandbox mode reads no image, file or URL): ${src.slice(0, 200)}`);
      return null;
    }
    const address = reader.read(src);
    if (address === undefined) return null;
    const [, format, base64] = /** @type {RegExpExecArray} */ (/^data:image\/(\w+);base64,(.*)$/s.exec(address));
    const data = Buffer.from(base64, 'base64');
    const size = /** @type {{ width: number, height: number }} */ (pictureSize(data, format === 'jpeg' ? 'jpg' : format));
    // Pandoc describes a picture by its file name: the document's own, made safe.
    const stem = [...basename(decoded(src).replace(/\\/g, '/')).replace(/\.\w+$/, '').replace(/[^\p{L}\p{N}_-]+/gu, '-')].slice(0, 20).join('') || 'image';
    let name = `${stem}.${format}`;
    for (let n = 2; name.toLowerCase() in files; n++) name = `${stem}-${n}.${format}`;
    files[name.toLowerCase()] = data;
    const at = { src: name.toLowerCase(), ratio: size.width / size.height, textPt: Infinity };
    return { at: () => at };
  };
  return {
    files,
    leftOut,
    reader,
    /** @param {string} src */
    picture(src) {
      if (!known.has(src)) known.set(src, read(src));
      return known.get(src) ?? null;
    },
  };
}

/**
 * Pandoc's JSON with no picture but ours, wherever one is (title, speaker notes…): the others leave their description.
 * @param {any} node @param {(src: string) => boolean} ours @returns {any}
 */
function onlyPictures(node, ours) {
  if (Array.isArray(node)) return node.map((item) => onlyPictures(item, ours));
  if (node === null || typeof node !== 'object') return node;
  if (node.t === 'Image' && !ours(node.c[2][0])) return { t: 'Emph', c: onlyPictures(node.c[1], ours) };
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, onlyPictures(value, ours)]));
}

/**
 * @param {string} markdown Prepared for Pandoc (`prepareMarkdown()` of `convert.mjs`).
 * @param {import('../convert.d.mts').ConvertOptions} options
 * @param {{ cwd: string, env: NodeJS.ProcessEnv, filterPath: string, referenceDeck: string }} context
 */
export async function convertDeck(markdown, options, { cwd, env, filterPath, referenceDeck }) {
  const pandoc = options.pandocBin ?? 'pandoc';
  const sandbox = options.sandbox === true;
  const filters = Object.fromEntries(FILTERS.map((name) => [name, readFileSync(join(dirname(filterPath), name))]));
  // columns: every table with widths, as for the other formats (TABLE_WIDTH_ARGS in convert.mjs).
  const read = pandocRunner(pandoc, options.timeoutMs, { cwd, env, sandbox })({ from: 'markdown', to: 'json', columns: 1, filters: ['deck.lua'] }, markdown, filters);
  const ast = JSON.parse(read.stdout);

  /** @type {Array<{ message: string, diagram?: number }>} */
  const problems = [];
  const diagrams = diagramBook(problems);
  const pictures = pictureBook(cwd, sandbox);
  const slides = layoutSlides(ast, {
    slideLevel: options.slideLevel,
    diagram: diagrams.diagram,
    picture: pictures.picture,
    warn: (message) => problems.push({ message }),
  });
  problems.push(...[...pictures.leftOut, ...pictures.reader.refused].map((message) => ({ message })));

  // In its own folder, which holds the reference deck, the pictures and the placeholders, and always sandboxed.
  const media = { ...pictures.files, ...diagrams.files };
  const written = pandocRunner(pandoc, options.timeoutMs, { env })(
    { from: 'json', to: 'pptx', 'slide-level': 2, 'output-file': 'deck.pptx', 'reference-doc': 'reference.pptx', filters: [MEDIA_FILTER] },
    JSON.stringify(onlyPictures(slides, (src) => Object.hasOwn(media, src))),
    { 'reference.pptx': readFileSync(referenceDeck), [MEDIA_FILTER]: readFileSync(join(dirname(filterPath), MEDIA_FILTER)), ...Object.fromEntries(Object.entries(media).map(([name, data]) => [diskName(name), data])) },
  );
  const zip = new AdmZip(written.output);
  // The zones the layout did not keep have a fragment too: only those on a slide are expected there.
  const used = JSON.stringify(slides.blocks);
  const kept = new Map([...diagrams.fragments].filter(([name]) => used.includes(name)));
  const placed = placeDiagrams(/** @type {any} */ (admZipPackage(zip)), kept);
  if (placed.missing.length > 0) throw new ConversionError('a diagram did not reach its slide', { stage: 'postprocess', pandocStderr: written.stderr });
  problems.push(...placed.warnings.map((message) => ({ message })));
  return {
    document: zip.toBuffer(),
    slideCount: placed.slideCount,
    diagramCount: diagrams.count(),
    problems,
    notes: [...pictures.reader.outside].map((target) => ({ message: `image taken from outside the document's folder: ${target}` })),
    pandocStderr: read.stderr + written.stderr,
  };
}
