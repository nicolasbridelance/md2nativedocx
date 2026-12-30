/**
 * The slides of a document read by Pandoc (ADR 0019), for every converter of the project: the CLI and VS Code through
 * `markdownDeck.mjs`, the site and Obsidian through their engine (`packages/web/src/engine.mjs`). `slideLayout.mjs`
 * lays the document out, Pandoc writes it with the project's `reference.pptx`, and each diagram, which went through as
 * a placeholder picture, becomes native shapes.
 *
 * Security (AGENTS.md): Pandoc opens nothing the Markdown names. The caller reads the pictures it allows, handed over
 * here under names of this module's own; any other is replaced by its description. Placeholders have a random name,
 * which no document can forge.
 *
 * No Node import: a browser runs it too.
 */

import { DiagramTooLargeError, renderDiagram } from '@md2nativedocx/core';
import { fitScale, measureFragment, placeDiagrams } from '@md2nativedocx/pptx/deck';
import { pictureSize } from '../pictureCheck.mjs';
import { crc32 } from '../word/stored-zip.mjs';
import { pictureFormat } from '../word/word-pictures.mjs';
import { layoutSlides } from './slideLayout.mjs';

/** Gives Pandoc the pictures under its sandbox. */
const MEDIA_FILTER = 'deck-media.lua';

/** What went otherwise than the person may expect, and in which diagram (from 1). @typedef {{ message: string, diagram?: number }} Problem */
/** @typedef {import('./slideLayout.mjs').Visual} Visual */
/** @typedef {import('./slideLayout.mjs').Zone} Zone */

const ascii = (/** @type {string} */ text) => Uint8Array.from(text, (c) => c.charCodeAt(0));

/** @param {Uint8Array[]} parts */
function joined(parts) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** Zeros as a zlib stream, in stored blocks: nothing to compress with here that is not asynchronous. @param {number} length */
function storedZeros(length) {
  const parts = [Uint8Array.of(0x78, 0x01)];
  for (let left = length; left > 0; left -= 0xffff) {
    const size = Math.min(left, 0xffff);
    parts.push(Uint8Array.of(left <= 0xffff ? 1 : 0, size & 255, size >> 8, ~size & 255, (~size >> 8) & 255), new Uint8Array(size));
  }
  // Adler-32 of zeros: 1 in the low half, their number in the high one.
  const sum = new Uint8Array(4);
  new DataView(sum.buffer).setUint32(0, (length % 65521) * 65536 + 1);
  return joined([...parts, sum]);
}

/** A PNG that says the size asked for, which is all Pandoc reads of it. @param {number} width @param {number} height */
function placeholderPng(width, height) {
  const chunk = (/** @type {string} */ type, /** @type {Uint8Array} */ data) => {
    const body = joined([ascii(type), data]);
    const out = new Uint8Array(body.length + 8);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length);
    out.set(body, 4);
    view.setUint32(body.length + 4, crc32(body));
    return out;
  };
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header[8] = 1; // one bit a pixel, grey
  return joined([ascii('\x89PNG\r\n\x1a\n'), chunk('IHDR', header), chunk('IDAT', storedZeros((Math.ceil(width / 8) + 1) * height)), chunk('IEND', new Uint8Array(0))]);
}

/**
 * The document's diagrams, drawn for the zones the layout tries.
 * @param {Problem[]} problems
 * @param {() => void} drawn Called after each diagram.
 */
function diagramBook(problems, drawn) {
  const mark = `md2n-${crypto.randomUUID()}`;
  /** @type {Map<string, string>} */
  const fragments = new Map();
  /** @type {Map<string, { width: number, height: number }>} */
  const sizes = new Map();
  let count = 0;

  /** @param {string} source @param {string} language @returns {Visual | null} */
  const diagram = (source, language) => {
    const number = ++count;
    drawn();
    const say = (/** @type {string} */ message) => {
      if (!problems.some((p) => p.diagram === number && p.message === message)) problems.push({ message, diagram: number });
    };
    // As the Lua filter: a ```plantuml block may leave out @startuml.
    const text = language !== 'mermaid' && !/^\s*@start/.test(source) ? `@startuml\n${source}\n@enduml` : source;
    const draw = (/** @type {{ cx: number, cy: number }} */ zone) => {
      const result = renderDiagram(text, { smartArt: false, nativeCharts: false, maxDrawingCx: Math.trunc(zone.cx), maxDrawingCy: Math.trunc(zone.cy) });
      result.metadata.warnings.forEach(say);
      return { fragment: result.fragment, measure: measureFragment(result.fragment) };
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
        sizes.set(src, { width: Math.max(1, Math.round(cx / unit)), height: Math.max(1, Math.round(cy / unit)) });
        const placed = { src, ratio: cx / cy, textPt: measure.minTextPt * fitScale(measure.extent, zone) };
        tried.set(key, placed);
        return placed;
      },
    };
  };
  return { diagram, fragments, sizes, count: () => count };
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
const diskName = (name) => [...new TextEncoder().encode(name)].map((byte) => (/[A-Za-z0-9._-]/.test(String.fromCharCode(byte)) ? String.fromCharCode(byte) : `%${byte.toString(16).toUpperCase().padStart(2, '0')}`)).join('');

/**
 * The document's pictures, named for Pandoc.
 * @param {(src: string) => DeckPicture | null} read
 */
function pictureBook(read) {
  /** @type {Record<string, Uint8Array>} */
  const files = {};
  /** @type {Map<string, Visual | null>} */
  const known = new Map();

  /** @param {string} src @returns {Visual | null} */
  const add = (src) => {
    const picture = read(src);
    if (picture === null) return null;
    const { data, name: given } = picture;
    const format = /** @type {string} */ (pictureFormat(data));
    const size = /** @type {{ width: number, height: number }} */ (pictureSize(data, format));
    // Pandoc describes a picture by its file name: the document's own, made safe.
    const own = decoded(given).replace(/\\/g, '/').replace(/^.*\//, '');
    const stem = [...own.replace(/\.\w+$/, '').replace(/[^\p{L}\p{N}_-]+/gu, '-')].slice(0, 20).join('').toLowerCase() || 'image';
    const extension = format === 'jpg' ? 'jpeg' : format;
    let name = `${stem}.${extension}`;
    for (let n = 2; Object.hasOwn(files, name); n++) name = `${stem}-${n}.${extension}`;
    files[name] = data;
    const at = { src: name, ratio: size.width / size.height, textPt: Infinity };
    return { at: () => at };
  };
  return {
    files,
    /** @param {string} src */
    picture(src) {
      if (!known.has(src)) known.set(src, add(src));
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

/** A diagram has no slide in the deck Pandoc wrote: never expected, and never to be passed over in silence. */
export class DeckBuildError extends Error {
  /** @param {string} message @param {string} pandocStderr */
  constructor(message, pandocStderr) {
    super(message);
    this.name = 'DeckBuildError';
    this.pandocStderr = pandocStderr;
  }
}

/**
 * @typedef {{ data: Uint8Array, name: string }} DeckPicture A bitmap `checkedPictureType()` accepted, and the path the
 *   document gives it.
 * @typedef {{ stdout: string, stderr: string, warnings?: any[], output?: Uint8Array }} PandocRun
 *
 * @param {any} ast The document through `deck.lua`, as Pandoc's JSON.
 * @param {object} how
 * @param {(options: Record<string, unknown>, stdin: string, files: Record<string, Uint8Array | string>) => PandocRun} how.run Pandoc, sandboxed.
 * @param {(bytes: Uint8Array) => OpenDeck | Promise<OpenDeck>} how.open Opens the deck Pandoc wrote.
 * @param {Uint8Array} how.referenceDeck The project's `reference.pptx`.
 * @param {Uint8Array | string} how.mediaFilter `deck-media.lua`.
 * @param {(src: string) => DeckPicture | null} how.picture `null` when a picture cannot be shown: the caller says why.
 * @param {number} [how.slideLevel] The heading level that starts a slide.
 * @param {() => void} [how.onDiagram] Called for each diagram drawn.
 * @param {() => void} [how.onWrite] Called before Pandoc writes the slides.
 * @returns {Promise<{ document: Uint8Array, slideCount: number, diagramCount: number, problems: Problem[], written: PandocRun }>}
 *
 * @typedef {{ pkg: import('../docxPackage.mjs').DocxPackage, toBytes: () => Uint8Array | Promise<Uint8Array> }} OpenDeck
 */
export async function buildDeck(ast, { run, open, referenceDeck, mediaFilter, picture, slideLevel, onDiagram = () => {}, onWrite = () => {} }) {
  /** @type {Problem[]} */
  const problems = [];
  const diagrams = diagramBook(problems, onDiagram);
  const pictures = pictureBook(picture);
  const slides = layoutSlides(ast, { slideLevel, diagram: diagrams.diagram, picture: pictures.picture, warn: (message) => problems.push({ message }) });

  onWrite();
  // The zones the layout did not keep were drawn too: only what is on a slide goes on.
  const blocks = JSON.stringify(slides.blocks);
  const kept = new Map([...diagrams.fragments].filter(([name]) => blocks.includes(name)));
  const media = { ...pictures.files };
  for (const name of kept.keys()) {
    const { width, height } = /** @type {{ width: number, height: number }} */ (diagrams.sizes.get(name));
    media[name] = placeholderPng(width, height);
  }
  const written = run(
    { from: 'json', to: 'pptx', 'slide-level': 2, 'output-file': 'deck.pptx', 'reference-doc': 'reference.pptx', filters: [MEDIA_FILTER] },
    JSON.stringify(onlyPictures(slides, (src) => Object.hasOwn(media, src))),
    { 'reference.pptx': referenceDeck, [MEDIA_FILTER]: mediaFilter, ...Object.fromEntries(Object.entries(media).map(([name, data]) => [diskName(name), data])) },
  );
  if (!written.output || written.output.length === 0) throw new DeckBuildError(written.stderr.trim() || 'Pandoc wrote no slides', written.stderr);
  const deck = await open(written.output);
  const placed = placeDiagrams(/** @type {any} */ (deck.pkg), kept);
  if (placed.missing.length > 0) throw new DeckBuildError('a diagram did not reach its slide', written.stderr);
  problems.push(...placed.warnings.map((message) => ({ message })));
  return { document: await deck.toBytes(), slideCount: placed.slideCount, diagramCount: diagrams.count(), problems, written };
}
