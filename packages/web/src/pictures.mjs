/**
 * The pictures the person drops on the page with a Markdown (or alone, or in a folder), for every format that shows
 * them: `.docx`, `.odt`, the preview and the PDF printed from it. A web page cannot read a disk, so only what the
 * person hands over is there; nothing is ever fetched, and nothing leaves the tab.
 *
 * - A picture is taken under the same limits as the command line's PDF (`pictureCheck.mjs`, ADR 0022 §D).
 * - The Markdown names a picture by a path (`img/plan.png`, `../img/plan.png`, `C:\img\plan.png`); a dropped file often
 *   has only its name, one from a dropped folder has its path from there. The two meet on the file's name, and among
 *   files of one name, on the most folders in common ({@link pictureFinder}).
 * - Pandoc never sees the Markdown's own path: in the document handed to it, the picture is renamed ({@link placePictures}).
 */

import { checkedPictureType, PICTURE_LIMITS, PictureRefused } from '../../cli/src/pictureCheck.mjs';
import { linkTarget } from '../../cli/src/word/word-pictures.mjs';

/**
 * @typedef {object} Picture
 * @property {string} path Its name, or its path from the folder dropped, `/` between folders.
 * @property {Blob} data Kept in memory: the file on the disk may change or go.
 * @property {string} address The same as a `data:` address, for the preview, whose policy allows no other.
 *
 * @typedef {{ path: string, file: File, fromFolder: boolean }} DroppedFile
 */

/** Files that are pictures by their name, those this page refuses included: refused with a word, not opened as text. */
const PICTURE_NAME = /\.(?:png|jpe?g|jfif|gif|webp|bmp|svgz?|avif|tiff?|heic|heif|ico|emf|wmf)$/i;
const MARKDOWN_NAME = /\.(?:md|markdown|mdown|mkdn?|qmd|rmd)$/i;
/** A folder is looked through up to here: a project's, not a whole disk. */
const MAX_FOLDER_FILES = 10_000;

/** @param {string} name @param {string} [type] */
export const isPictureFile = (name, type = '') => PICTURE_NAME.test(name) || type.startsWith('image/');
/** @param {string} name */
export const isMarkdownFile = (name) => MARKDOWN_NAME.test(name);

/** @param {string} path */
export const fileNameOf = (path) => path.split(/[\\/]/).pop() ?? path;

/** Accents written as one character or two (macOS), and the case of letters, make no difference. @param {string} text */
const folded = (text) => text.normalize('NFC').toLowerCase();

/** A path's folders and file name, without `.`, `..` or a drive. @param {string} path */
const segments = (path) => folded(path).split(/[\\/]/).filter((part) => part !== '' && part !== '.' && part !== '..' && !/^[a-z]:$/.test(part));

/** A path without its `%20`, if it has any. @param {string} text */
export function decoded(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text; // a `%` that is only a percent sign
  }
}

/** Whether a Markdown image names a file, not a web address or a picture written in the text. @param {string} source */
export const namesFile = (source) => segments(source).length > 0 && (/^file:/i.test(source) || !/^(?:[a-z][a-z0-9+.-]+:|\/\/)/i.test(source));

/**
 * Finds the picture a Markdown image means among those at hand.
 * @param {readonly string[]} paths
 * @returns {(source: string) => number} Its index, or -1.
 */
export function pictureFinder(paths) {
  const known = paths.map(segments);
  return (source) => {
    if (!namesFile(source)) return -1;
    const path = source.replace(/^file:/i, '');
    for (const wanted of new Set([path, decoded(path), decoded(path.replace(/[?#].*$/, ''))].map((p) => segments(p).join('/')))) {
      const parts = wanted.split('/').reverse();
      let best = -1;
      let bestScore = 0;
      known.forEach((candidate, index) => {
        let common = 0;
        while (common < parts.length && common < candidate.length && candidate[candidate.length - 1 - common] === parts[common]) common += 1;
        // On equal terms, the one with no folder of its own left over: `a.png` is the one at the top.
        const score = common === 0 ? 0 : common + 1 / (1 + candidate.length - common);
        if (score > bestScore) [best, bestScore] = [index, score];
      });
      if (best >= 0) return best;
    }
    return -1;
  };
}

/** Whether a text names a file, as a Markdown does: as it is, or percent-encoded. @param {string} text @param {string} path */
export function mentions(text, path) {
  const name = fileNameOf(path);
  const inText = folded(text);
  return [name, encodeURI(name), encodeURIComponent(name), linkTarget(name)].some((form) => inText.includes(folded(form)));
}

/** The Markdown that shows pictures named nowhere yet. @param {readonly string[]} paths */
export const pictureMarkdown = (paths) => paths.map((path) => `![](${linkTarget(fileNameOf(path))})`).join('\n\n');

/** A picture's bytes as the page keeps them. @param {string} path @param {Uint8Array} bytes @returns {Promise<Picture>} */
export async function pictureOf(path, bytes) {
  const data = new Blob([/** @type {Uint8Array<ArrayBuffer>} */ (bytes)], { type: checkedPictureType(bytes) });
  const address = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(/** @type {string} */ (reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(data);
  });
  return { path, data, address };
}

/**
 * Reads dropped pictures into memory, within the limits.
 * @param {readonly DroppedFile[]} files
 * @param {number} used The bytes already taken by the pictures at hand.
 * @returns {Promise<{ pictures: Picture[], refused: string[] }>} `refused`: the names of those not taken.
 */
export async function readPictures(files, used) {
  /** @type {Picture[]} */
  const pictures = [];
  /** @type {string[]} */
  const refused = [];
  let total = used;
  for (const { path, file } of files) {
    try {
      if (file.size > PICTURE_LIMITS.bytes || total + file.size > PICTURE_LIMITS.totalBytes) throw new PictureRefused('too large');
      pictures.push(await pictureOf(path, new Uint8Array(await file.arrayBuffer())));
      total += file.size;
    } catch (err) {
      // Refused, or a file the browser can no longer read (moved or changed since it was dropped): said either way.
      if (!(err instanceof PictureRefused || err instanceof DOMException)) throw err;
      refused.push(fileNameOf(path));
    }
  }
  return { pictures, refused };
}

/**
 * What was dropped, folders looked through. To be called while the drop is handled: the browser empties the
 * list afterwards.
 * @param {DataTransfer} transfer
 * @returns {Promise<DroppedFile[]>}
 */
export function droppedFiles(transfer) {
  const entries = [...transfer.items].map((item) => item.webkitGetAsEntry?.() ?? null);
  const files = [...transfer.files].map((file) => ({ path: file.name, file, fromFolder: false }));
  if (!entries.some((entry) => entry?.isDirectory)) return Promise.resolve(files);
  return filesOfEntries(entries.filter((entry) => entry !== null));
}

/** @param {FileSystemEntry[]} dropped @returns {Promise<DroppedFile[]>} */
async function filesOfEntries(dropped) {
  /** @type {DroppedFile[]} */
  const files = [];
  let seen = 0;
  /** Folder after folder, the nearest first. */
  const waiting = dropped.map((entry) => ({ entry, fromFolder: false }));
  for (let next = waiting.shift(); next && seen < MAX_FOLDER_FILES; next = waiting.shift()) {
    const { entry, fromFolder } = next;
    seen += 1;
    if (entry.isDirectory) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const reader = /** @type {FileSystemDirectoryEntry} */ (entry).createReader();
      for (;;) {
        // Given by parts (100 at a time in Chrome), until an empty one.
        /** @type {FileSystemEntry[]} */
        const part = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
        if (part.length === 0 || waiting.length > MAX_FOLDER_FILES) break;
        waiting.push(...part.map((child) => ({ entry: child, fromFolder: true })));
      }
    } else if (!fromFolder || isPictureFile(entry.name) || isMarkdownFile(entry.name)) {
      const file = /** @type {File} */ (await new Promise((resolve, reject) => /** @type {FileSystemFileEntry} */ (entry).file(resolve, reject)));
      files.push({ path: entry.fullPath.replace(/^\//, ''), file, fromFolder });
    }
  }
  return files;
}

// --- in the worker --------------------------------------------------------------------------------------

/** Each `Image` of a Pandoc AST, whose target `visit` may change. @param {unknown} node @param {(target: [string, string]) => void} visit */
function eachImage(node, visit) {
  if (Array.isArray(node)) for (const item of node) eachImage(item, visit);
  else if (node !== null && typeof node === 'object') {
    const el = /** @type {{ t?: string, c?: any }} */ (node);
    if (el.t === 'Image' && Array.isArray(el.c)) visit(el.c[2]);
    for (const value of Object.values(el)) eachImage(value, visit);
  }
}

/**
 * Puts the pictures at hand in a Pandoc AST, in place: each image found takes a name of this project's.
 * @param {{ blocks: unknown[] }} ast
 * @param {ReadonlyArray<{ path: string, data: Blob }>} pictures
 * @returns {Promise<{ resources: Record<string, Uint8Array>, missing: string[] }>} The files under those names, for
 *   Pandoc, and the images that name a file nobody gave.
 */
export async function placePictures(ast, pictures) {
  const find = pictureFinder(pictures.map(({ path }) => path));
  /** @type {Map<string, Blob>} */
  const used = new Map();
  /** @type {Set<string>} */
  const missing = new Set();
  eachImage(ast.blocks, (target) => {
    const picture = pictures[find(target[0])];
    if (picture) {
      const name = `md2n-picture-${pictures.indexOf(picture)}.${picture.data.type.replace('image/', '').replace('jpeg', 'jpg')}`;
      used.set(name, picture.data);
      target[0] = name;
    } else if (namesFile(target[0])) missing.add(target[0]);
  });
  /** @type {Record<string, Uint8Array>} */
  const resources = {};
  for (const [name, data] of used) resources[name] = new Uint8Array(await data.arrayBuffer());
  return { resources, missing: [...missing] };
}

/** In the preview's HTML, the address of a picture at hand: its number, for {@link showPictures}. */
const HERE = 'md2n-picture:';
/** And of a file nobody gave: its name, every sign encoded (Pandoc reads a video in a name that ends like one). */
const MISSING = 'md2n-missing:';

/**
 * What the preview writes as an image's address (preview-engine.mjs's `keepImage`): never the picture itself, which the
 * page puts in, so that Pandoc and the worker do not carry megabytes at each key typed.
 * @param {readonly string[]} paths
 * @returns {(source: string) => string | undefined}
 */
export function pictureAddresses(paths) {
  const find = pictureFinder(paths);
  return (source) => {
    const index = find(source);
    if (index >= 0) return `${HERE}${index}`;
    return namesFile(source) ? `${MISSING}${[...new TextEncoder().encode(source)].map((b) => b.toString(16).padStart(2, '0')).join('')}` : undefined;
  };
}

/** @param {string} hex */
const textOfHex = (hex) => new TextDecoder().decode(Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16)));

/**
 * The preview's HTML with the pictures in it, and in place of each missing one a mark with its description and name.
 * @param {DocumentFragment} content Changed in place, before it is in the page.
 * @param {readonly Picture[]} pictures
 */
export function showPictures(content, pictures) {
  for (const img of content.querySelectorAll('img')) {
    const source = img.getAttribute('src') ?? '';
    const picture = source.startsWith(HERE) ? pictures[Number(source.slice(HERE.length))] : undefined;
    if (picture) {
      img.src = picture.address;
      continue;
    }
    if (!source.startsWith(MISSING)) continue;
    const mark = content.ownerDocument.createElement('span');
    mark.className = 'md2n-missing-picture';
    mark.dataset.name = textOfHex(source.slice(MISSING.length));
    mark.textContent = img.alt;
    img.replaceWith(mark);
  }
}

/** The files the preview shows as missing, each once. @param {ParentNode} page */
export function missingPictures(page) {
  return [...new Set([...page.querySelectorAll('.md2n-missing-picture')].map((mark) => /** @type {HTMLElement} */ (mark).dataset.name ?? ''))];
}
