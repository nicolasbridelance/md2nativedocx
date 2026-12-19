/**
 * What a picture taken from a Markdown's surroundings must be, whoever reads it (ADR 0022 §D): the PDF of the command
 * line (`pdfPictures.mjs`) and the site (`packages/web/src/pictures.mjs`). The format is read from the bytes, never
 * from the name, and the size is bounded in bytes and in pixels: a small file can announce billions of them, which a
 * browser takes long to draw, or leaves out without a word.
 *
 * Works on any bytes, in Node and in a browser.
 */

import { pictureFormat } from './word/word-pictures.mjs';

const MB = 1024 * 1024;
export const PICTURE_LIMITS = Object.freeze({
  /** One file. */
  bytes: 20 * MB,
  /** All of them together. */
  totalBytes: 100 * MB,
  /** Measured in Edge: 100 million pixels print in 3 s, 256 million in 9 s, 900 million are left out silently. */
  pixels: 120_000_000,
});

const MEDIA_TYPES = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };

/** Why a picture is not taken, in words for the person. */
export class PictureRefused extends Error {}

/**
 * The media type of a picture that may be used.
 * @param {Uint8Array} data
 * @returns {string}
 * @throws {PictureRefused}
 */
export function checkedPictureType(data) {
  const format = pictureFormat(data);
  if (format === null) throw new PictureRefused('not a PNG, JPEG, GIF, WebP or BMP picture');
  const size = pictureSize(data, format);
  if (size === null || size.width === 0 || size.height === 0) throw new PictureRefused('damaged: it does not say its size');
  if (size.width * size.height > PICTURE_LIMITS.pixels) throw new PictureRefused(`more than ${PICTURE_LIMITS.pixels / 1e6} million pixels`);
  return MEDIA_TYPES[format];
}

/**
 * Width and height a bitmap announces, or `null` when its header is cut or unknown.
 * @param {Uint8Array} data
 * @param {string} format
 * @returns {{ width: number, height: number } | null}
 */
export function pictureSize(data, format) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  try {
    if (format === 'png') return { width: view.getUint32(16), height: view.getUint32(20) };
    if (format === 'gif') return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
    if (format === 'bmp') {
      // The oldest header (12 bytes) has 16-bit sizes; a negative height means rows from the top.
      if (view.getUint32(14, true) === 12) return { width: view.getUint16(18, true), height: view.getUint16(20, true) };
      return { width: Math.abs(view.getInt32(18, true)), height: Math.abs(view.getInt32(22, true)) };
    }
    if (format === 'webp') return webpSize(view);
    return jpegSize(view);
  } catch (err) {
    if (err instanceof RangeError) return null; // the file ends before its size
    throw err;
  }
}

/** @param {DataView} view */
function webpSize(view) {
  const chunk = String.fromCharCode(...[12, 13, 14, 15].map((at) => view.getUint8(at)));
  /** @param {number} at */
  const uint24 = (at) => view.getUint16(at, true) | (view.getUint8(at + 2) << 16);
  if (chunk === 'VP8X') return { width: uint24(24) + 1, height: uint24(27) + 1 };
  if (chunk === 'VP8 ') return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
  if (chunk !== 'VP8L') return null;
  const bits = view.getUint32(21, true);
  return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
}

/** The first frame header (SOF) among a JPEG's segments. @param {DataView} view */
function jpegSize(view) {
  let at = 2;
  for (;;) {
    if (view.getUint8(at) !== 0xff) return null;
    const marker = view.getUint8(at + 1);
    if (marker === 0xff) {
      at += 1; // padding
      continue;
    }
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) return { width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
    if (marker === 0xda || marker === 0xd9) return null; // the image itself, with no frame before it
    at += 2 + view.getUint16(at + 2);
  }
}
