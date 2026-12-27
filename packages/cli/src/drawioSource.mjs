/**
 * A `.drawio` file on disk as a document Pandoc can read (ADR 0017): `drawioMarkdown.mjs` on the file's bytes, its
 * refusals made errors of `convert()`.
 */

import { readFileSync, statSync } from 'node:fs';
import { DrawioRefusedError } from '@md2nativedocx/core';
import { ConversionError } from './convert.mjs';
import { EmptyDrawioError, assertDrawioFileSize, drawioMarkdown } from './drawioMarkdown.mjs';
import { zlibInflater } from './word/docx-file-node.mjs';

function readFile(path) {
  try {
    assertDrawioFileSize(statSync(path).size);
    return readFileSync(path);
  } catch (err) {
    if (err instanceof DrawioRefusedError) throw err;
    throw new ConversionError(`the input cannot be read: ${path}`, { stage: 'setup', cause: err });
  }
}

/**
 * @param {string} path
 * @param {{ format: 'docx' | 'odt', maxDrawingCx?: number, maxDrawingCy?: number }} options
 * @returns {ReturnType<typeof drawioMarkdown>}
 * @throws {ConversionError} `stage: 'setup'` when the file is refused, cannot be read or shows nothing.
 */
export async function drawioSource(path, options) {
  try {
    return await drawioMarkdown(readFile(path), { ...options, inflate: zlibInflater });
  } catch (err) {
    if (err instanceof DrawioRefusedError || err instanceof EmptyDrawioError) throw new ConversionError(err.message, { stage: 'setup', cause: err });
    throw err;
  }
}
