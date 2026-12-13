/**
 * Where the pictures of a Word document go on the way back to Markdown (ADR 0014 §C): `report-images/` beside
 * `report.md`, in files this project names (`image-1.png`…). A file already there is never replaced: one with the
 * same bytes is used again, so that a second conversion adds nothing, and any other keeps its name to itself.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ConversionError } from './convert.mjs';

/** A relative path as a Markdown link target: what would end or change it is percent-encoded. @param {string} path */
export function linkTarget(path) {
  return path.replace(/\\/g, '/').replace(/[\s%#?()<>[\]"'`*|]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`);
}

/**
 * Names each picture as it comes, and keeps its bytes until the conversion has succeeded.
 * @param {string} link The folder as the Markdown names it.
 * @param {string} [directory] The same folder on disk, whose files are left alone.
 */
export function pictureFolder(link, directory) {
  /** @type {Array<{ name: string, data: Uint8Array }>} */
  const images = [];
  let n = 0;
  return {
    /** Every picture, those the folder already has included. */
    images,
    /** @type {import('./word/word-pictures.mjs').PictureStore} */
    store(data, extension) {
      let name;
      do name = `image-${++n}.${extension}`;
      while (directory && isOtherFile(join(directory, name), data));
      images.push({ name, data });
      return `${linkTarget(link)}/${name}`;
    },
  };
}

/** @param {string} path @param {Uint8Array} data */
function isOtherFile(path, data) {
  if (!existsSync(path)) return false;
  try {
    return !readFileSync(path).equals(data);
  } catch {
    // A folder of that name, or a file that cannot be read: not ours either way, so the next name is tried.
    return true;
  }
}

/**
 * @param {string} directory @param {Array<{ name: string, data: Uint8Array }>} images
 * @throws {ConversionError} `stage: 'write'`
 */
export function writePictures(directory, images) {
  try {
    if (images.length > 0) mkdirSync(directory, { recursive: true });
    // `wx`: never over a file, one that appeared since its name was chosen included.
    for (const { name, data } of images) if (!existsSync(join(directory, name))) writeFileSync(join(directory, name), data, { flag: 'wx' });
  } catch (err) {
    throw new ConversionError(`could not write the pictures in ${directory}: ${err instanceof Error ? err.message : String(err)}`, { stage: 'write', cause: err });
  }
}
