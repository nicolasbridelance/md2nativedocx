/**
 * The Node side of `docx-file.mjs`: its {@link import('./docx-file.mjs').Inflater} on `node:zlib`, which runs on
 * every Node the CLI supports (18 and later; `DecompressionStream('deflate-raw')` came with Node 20.12).
 */

import { inflateRawSync } from 'node:zlib';

/**
 * Inflates with `zlib`'s `maxOutputLength` one byte above the limit: reaching it stops zlib while inflating.
 * @type {import('./docx-file.mjs').Inflater}
 */
export function zlibInflater(data, limit) {
  try {
    return inflateRawSync(data, { maxOutputLength: limit + 1 });
  } catch (err) {
    if (/** @type {{ code?: string }} */ (err)?.code === 'ERR_BUFFER_TOO_LARGE') return null;
    throw err; // not valid deflate: docx-file.mjs refuses the entry as damaged
  }
}
