/**
 * The pages of a `.drawio` file as Markdown Pandoc can read (ADR 0017): each page drawn by `renderDrawioFile()` of `core`,
 * put in a raw block, under a heading with the page's name when the file has several. No disk and no Node here: the
 * command line (`drawioSource.mjs`) and the site (`packages/web/src/engine.mjs`) share it.
 *
 * The file is untrusted. Its texts reach Pandoc in two forms only: inside the drawings, already escaped as XML, in a
 * fence longer than any run of backquotes they hold; and as page names, each punctuation character escaped, so
 * none is read as Markdown. The file is opened only because the person named it: never from a Markdown.
 */

import { DrawioRefusedError, renderDrawioFile } from '@md2nativedocx/core';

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

/** A `.drawio` file that is read but shows nothing. */
export class EmptyDrawioError extends Error {
  constructor() {
    super('this .drawio file has nothing to draw: its pages are empty');
    this.name = 'EmptyDrawioError';
  }
}

/** Refuses a file by its size, before it is read. @param {number} size in bytes */
export function assertDrawioFileSize(size) {
  if (size > MAX_DRAWIO_FILE_BYTES) throw new DrawioRefusedError(`it is larger than ${MAX_DRAWIO_FILE_BYTES / (1024 * 1024)} MB`);
}

/**
 * @param {Uint8Array} bytes
 * @param {{ format: 'docx' | 'odt', inflate: import('@md2nativedocx/core').Inflater, maxDrawingCx?: number, maxDrawingCy?: number }} options
 * @returns {Promise<{ markdown: string, automaticStyles: string[], problems: string[], pageCount: number }>} `problems`: what
 *   was left out or drawn otherwise, each with its page when there are several; `pageCount`: the pages drawn.
 * @throws {DrawioRefusedError | EmptyDrawioError}
 */
export async function drawioMarkdown(bytes, { format, inflate, maxDrawingCx, maxDrawingCy }) {
  const { pages } = await renderDrawioFile(bytes, { format, inflate, maxDrawingCx, maxDrawingCy });
  if (pages.every((page) => page.fragment === '')) throw new EmptyDrawioError();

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
  return { markdown: blocks.join('\n'), automaticStyles: pages.flatMap((page) => page.automaticStyles), problems, pageCount: pages.filter((page) => page.fragment !== '').length };
}
