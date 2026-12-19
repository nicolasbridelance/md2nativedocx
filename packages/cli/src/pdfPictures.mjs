/**
 * The pictures a Markdown names, for the PDF (ADR 0022 §D). The Markdown may come from someone else, so a file is
 * read only when all of this holds:
 *
 * - it is on this machine: a web address is never fetched, and a network share is never contacted, directly or
 *   through a symbolic link, since on Windows the mere contact sends the person's password hash to the server. The
 *   share the document itself is on is the one exception: the person is already connected to it;
 * - it is an ordinary file, not a device or a pipe, which could block or never end;
 * - its bytes are a bitmap's ({@link pictureFormat}), whatever its name: a key or a text file never gets in, nor an
 *   SVG, which is a document of its own;
 * - its size is bounded, in bytes and in pixels: a small file can announce billions of them, which the browser takes
 *   long to draw, or leaves out without a word.
 *
 * As in a `.docx`, the picture may be anywhere on the disk; one outside the document's folder is named in the log.
 * Whoever calls decides whether pictures are read at all: never under the sandbox (`pdf.mjs`).
 */

import { closeSync, existsSync, fstatSync, lstatSync, openSync, readFileSync, readlinkSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, parse, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pictureFormat } from './word/word-pictures.mjs';

const MB = 1024 * 1024;
export const PICTURE_LIMITS = Object.freeze({
  /** One file. */
  bytes: 20 * MB,
  /** All of them together, one shown twice counted twice: each is written in the page. */
  totalBytes: 100 * MB,
  /** Measured in Edge: 100 million pixels print in 3 s, 256 million in 9 s, 900 million are left out silently. */
  pixels: 120_000_000,
});
const MAX_LINKS = 40;

const MEDIA_TYPES = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };

/** Why a picture is not in the PDF, in words for the person. */
class PictureRefused extends Error {}

/**
 * Whether a path is on this machine, or on the drive or share `folder` is on.
 * @param {string} path Absolute.
 * @param {string} folder
 */
function isLocal(path, folder) {
  if (process.platform !== 'win32') return true;
  const root = parse(path).root.toLowerCase();
  return /^[a-z]:\\$/.test(root) || root === parse(folder).root.toLowerCase();
}

/**
 * The file a path leads to, each symbolic link read before it is followed: following one to a network share would
 * already contact the server.
 * @param {string} path Absolute.
 * @param {string} folder
 * @returns {string}
 */
function followLinks(path, folder) {
  let links = 0;
  let { root: reached } = parse(path);
  let left = path.slice(reached.length).split(sep).filter(Boolean);
  if (!isLocal(path, folder)) throw new PictureRefused('on a network share, which is never contacted');
  for (let name = left.shift(); name !== undefined; name = left.shift()) {
    const next = join(reached, name);
    if (!lstatSync(next).isSymbolicLink()) {
      reached = next;
      continue;
    }
    if (++links > MAX_LINKS) throw new PictureRefused('too many symbolic links');
    const target = resolve(dirname(next), readlinkSync(next));
    if (!isLocal(target, folder)) throw new PictureRefused('a link to a network share, which is never contacted');
    reached = parse(target).root;
    left = [...target.slice(reached.length).split(sep).filter(Boolean), ...left];
  }
  return reached;
}

/**
 * Width and height a bitmap announces, or `null` when its header is cut or unknown.
 * @param {Buffer} data
 * @param {string} format
 * @returns {{ width: number, height: number } | null}
 */
export function pictureSize(data, format) {
  try {
    if (format === 'png') return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
    if (format === 'gif') return { width: data.readUInt16LE(6), height: data.readUInt16LE(8) };
    if (format === 'bmp') {
      // The oldest header (12 bytes) has 16-bit sizes; a negative height means rows from the top.
      if (data.readUInt32LE(14) === 12) return { width: data.readUInt16LE(18), height: data.readUInt16LE(20) };
      return { width: Math.abs(data.readInt32LE(18)), height: Math.abs(data.readInt32LE(22)) };
    }
    if (format === 'webp') return webpSize(data);
    return jpegSize(data);
  } catch (err) {
    if (err instanceof RangeError) return null; // the file ends before its size
    throw err;
  }
}

/** @param {Buffer} data */
function webpSize(data) {
  const chunk = data.toString('latin1', 12, 16);
  if (chunk === 'VP8X') return { width: data.readUIntLE(24, 3) + 1, height: data.readUIntLE(27, 3) + 1 };
  if (chunk === 'VP8 ') return { width: data.readUInt16LE(26) & 0x3fff, height: data.readUInt16LE(28) & 0x3fff };
  if (chunk !== 'VP8L') return null;
  const bits = data.readUInt32LE(21);
  return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
}

/** The first frame header (SOF) among a JPEG's segments. @param {Buffer} data */
function jpegSize(data) {
  let at = 2;
  for (;;) {
    if (data.readUInt8(at) !== 0xff) return null;
    const marker = data.readUInt8(at + 1);
    if (marker === 0xff) {
      at += 1; // padding
      continue;
    }
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) return { width: data.readUInt16BE(at + 7), height: data.readUInt16BE(at + 5) };
    if (marker === 0xda || marker === 0xd9) return null; // the image itself, with no frame before it
    at += 2 + data.readUInt16BE(at + 2);
  }
}

/** @param {string} path A file already known to be local. @returns {Buffer} */
function readPicture(path) {
  if (!statSync(path).isFile()) throw new PictureRefused('not a file'); // before opening: a pipe would wait
  const file = openSync(path, 'r');
  try {
    if (fstatSync(file).size > PICTURE_LIMITS.bytes) throw new PictureRefused(`larger than ${PICTURE_LIMITS.bytes / MB} MB`);
    return readFileSync(file);
  } finally {
    closeSync(file);
  }
}

/** The paths a Markdown target may mean: as written, then with its `%20` decoded. @param {string} target */
function pathsOf(target) {
  if (/^file:/i.test(target)) {
    try {
      return [fileURLToPath(target)];
    } catch {
      throw new PictureRefused('not a file address of this machine');
    }
  }
  // Two letters at least: `C:\` is a drive.
  if (/^[a-z][a-z0-9+.-]+:/i.test(target)) throw new PictureRefused(/^data:/i.test(target) ? 'written inside the Markdown' : 'a web address, which is never fetched for a PDF');
  try {
    const decoded = decodeURIComponent(target);
    return decoded === target ? [target] : [target, decoded];
  } catch {
    return [target]; // a `%` that is only a percent sign
  }
}

/**
 * Reads pictures for one document.
 * @param {string} folder What relative paths start from, as for the `.docx`.
 */
export function pictureReader(folder) {
  // Where the folder really is, as the files found in it are told: it may be reached through a link (macOS's `/var`,
  // a junction to the share the person works on). The person is already in it: following its links contacts nothing new.
  const base = existsSync(folder) ? realpathSync(folder) : resolve(folder);
  let total = 0;
  /** @type {string[]} */
  const refused = [];
  /** @type {Set<string>} */
  const outside = new Set();

  /** @param {string} target */
  const open = (target) => {
    /** @type {unknown} */
    let missing;
    for (const path of pathsOf(target)) {
      if (path.includes('\0')) throw new PictureRefused('not a path');
      try {
        const file = followLinks(resolve(base, path), base);
        return { file, data: readPicture(file) };
      } catch (err) {
        if (err instanceof PictureRefused) throw err;
        missing = err;
      }
    }
    const code = /** @type {NodeJS.ErrnoException} */ (missing)?.code;
    throw new PictureRefused(code === 'ENOENT' || code === 'ENOTDIR' ? 'file not found' : `cannot be read (${code ?? 'unknown error'})`);
  };

  return {
    /** Pictures left out, each with its reason, for the person. */
    refused,
    /** Files taken from outside the document's folder. */
    outside,
    /**
     * The picture as a `data:` address, or `undefined` when it is left out.
     * @param {string} target What the Markdown names.
     * @returns {string | undefined}
     */
    read(target) {
      try {
        const { file, data } = open(target);
        const format = pictureFormat(data);
        if (format === null) throw new PictureRefused('not a PNG, JPEG, GIF, WebP or BMP picture');
        const size = pictureSize(data, format);
        if (size === null || size.width === 0 || size.height === 0) throw new PictureRefused('damaged: it does not say its size');
        if (size.width * size.height > PICTURE_LIMITS.pixels) throw new PictureRefused(`more than ${PICTURE_LIMITS.pixels / 1e6} million pixels`);
        if (total + data.length > PICTURE_LIMITS.totalBytes) throw new PictureRefused(`the pictures together pass ${PICTURE_LIMITS.totalBytes / MB} MB`);
        total += data.length;
        const from = relative(base, file);
        if (isAbsolute(from) || from.split(sep)[0] === '..') outside.add(target);
        return `data:${MEDIA_TYPES[format]};base64,${data.toString('base64')}`;
      } catch (err) {
        if (!(err instanceof PictureRefused)) throw err;
        const shown = target.length > 200 ? `${target.slice(0, 200)}…` : target;
        const reason = `image not in the PDF (${err.message}): ${shown}`;
        if (!refused.includes(reason)) refused.push(reason);
        return undefined;
      }
    },
  };
}
