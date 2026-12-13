/**
 * Where the pictures of a Word document go on the way back to Markdown (ADR 0014 §C): `report-images/` beside
 * `report.md`, in files this project names (`image-1.png`…). A file already there is never replaced: one with the
 * same bytes is used again, so that a second conversion adds nothing, and any other keeps its name to itself.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ConversionError } from './convert.mjs';
import { namedPictures } from './word/word-pictures.mjs';

/**
 * The pictures of a document, named around the files already in their folder.
 * @param {string} link The folder as the Markdown names it.
 * @param {string} [directory] The same folder on disk, whose files are left alone.
 */
export function pictureFolder(link, directory) {
  return namedPictures(link, directory ? (name, data) => isOtherFile(join(directory, name), data) : undefined);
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
