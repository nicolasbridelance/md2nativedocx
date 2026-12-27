/**
 * A `.drawio` file as a document Pandoc can read (ADR 0017): each page drawn by `renderDrawioFile()` of `core`, put
 * in a raw block, under a heading with the page's name when the file has several.
 *
 * The file is untrusted. Its texts reach Pandoc in two forms only: inside the drawings, already escaped as XML, in a
 * fence longer than any run of backquotes they hold; and as page names, each punctuation character escaped, so
 * none is read as Markdown. The file is opened only because the person named it: never from a Markdown.
 */

import { readFileSync, statSync } from 'node:fs';
import { DrawioRefusedError, renderDrawioFile } from '@md2nativedocx/core';
import { ConversionError } from './convert.mjs';
import { zlibInflater } from './word/docx-file-node.mjs';

/** ADR 0017 §A: measured before the file is read. `core` holds the same limit on what it is given. */
export const MAX_DRAWIO_FILE_BYTES = 20 * 1024 * 1024;

/** Below this, text is hard to read: the threshold of the diagrams of a Markdown (`render-diagram.ts`). */
const MIN_READABLE_FONT_PT = 7;

/** A text as Markdown that reads as that text: every ASCII punctuation character escaped, on one line. */
function markdownText(text) {
  return text.replace(/\s+/g, ' ').trim().replace(/[!-/:-@[-`{-~]/g, '\\$&');
}

/** `xml` in a raw block no line of it can close. */
function rawBlock(xml, language) {
  const longestRun = (xml.match(/`+/g) ?? []).reduce((longest, run) => Math.max(longest, run.length), 0);
  const fence = '`'.repeat(Math.max(3, longestRun + 1));
  return `${fence}{=${language}}\n${xml}\n${fence}\n`;
}

function readFile(path) {
  try {
    if (statSync(path).size > MAX_DRAWIO_FILE_BYTES) throw new DrawioRefusedError(`it is larger than ${MAX_DRAWIO_FILE_BYTES / (1024 * 1024)} MB`);
    return readFileSync(path);
  } catch (err) {
    if (err instanceof DrawioRefusedError) throw err;
    throw new ConversionError(`the input cannot be read: ${path}`, { stage: 'setup', cause: err });
  }
}

/**
 * @param {string} path
 * @param {{ format: 'docx' | 'odt', maxDrawingCx?: number, maxDrawingCy?: number }} options
 * @returns {Promise<{ markdown: string, automaticStyles: string[], problems: string[] }>} `problems`: what was left
 *   out or drawn otherwise, each with its page when there are several.
 * @throws {ConversionError} `stage: 'setup'` when the file is refused, cannot be read or shows nothing.
 */
export async function drawioSource(path, { format, maxDrawingCx, maxDrawingCy }) {
  let pages;
  try {
    ({ pages } = await renderDrawioFile(readFile(path), { format, inflate: zlibInflater, maxDrawingCx, maxDrawingCy }));
  } catch (err) {
    if (err instanceof DrawioRefusedError) throw new ConversionError(err.message, { stage: 'setup', cause: err });
    throw err;
  }
  if (pages.every((page) => page.fragment === '')) {
    throw new ConversionError('this .drawio file has nothing to draw: its pages are empty', { stage: 'setup' });
  }

  const several = pages.length > 1;
  const problems = [];
  const blocks = [];
  pages.forEach(({ name, fragment, warnings, smallestTextPt }, i) => {
    const say = (message) => problems.push(several ? `page ${i + 1} (${name}): ${message}` : message);
    warnings.forEach(say);
    if (fragment === '') {
      say('empty page left out.');
      return;
    }
    if (smallestTextPt !== undefined && smallestTextPt < MIN_READABLE_FONT_PT) {
      say(`drawing scaled down to fit the page: its smallest text is ${Math.round(smallestTextPt * 10) / 10} pt (below ${MIN_READABLE_FONT_PT} pt, hard to read).`);
    }
    if (several) blocks.push(`# ${markdownText(name)}\n`);
    blocks.push(rawBlock(fragment, format === 'odt' ? 'opendocument' : 'openxml'));
  });
  return { markdown: blocks.join('\n'), automaticStyles: pages.flatMap((page) => page.automaticStyles), problems };
}
