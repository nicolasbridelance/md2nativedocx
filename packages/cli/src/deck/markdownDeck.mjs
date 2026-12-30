/**
 * An ordinary Markdown document as a `.pptx` (ADR 0019), for the CLI, `convert()` and VS Code: the installed Pandoc
 * reads it and `buildDeck.mjs` makes the slides.
 *
 * Security (AGENTS.md): Pandoc never opens what the Markdown names. Pictures are read here, under the rules of the
 * PDF (`pdfPictures.mjs`: no web address, no network share, bitmaps only, none under the sandbox), and the slides are
 * written under Pandoc's sandbox, always.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ConversionError } from '../convert.mjs';
import { admZipPackage } from '../docxFiles.mjs';
import { pandocRunner } from '../docxToMarkdown.mjs';
import { pictureReader } from '../pdfPictures.mjs';
import { AdmZip } from '../zipUtils.mjs';
import { buildDeck, DeckBuildError } from './buildDeck.mjs';

/** `deck.lua` and the filters it loads from beside it. */
const FILTERS = ['deck.lua', 'criticmarkup.lua', 'callouts.lua', 'equations.lua', 'crossrefs.lua', 'citations.lua'];

/** The deck Pandoc wrote, open for {@link buildDeck}. @param {Uint8Array} bytes */
function openDeck(bytes) {
  const zip = new AdmZip(Buffer.from(bytes));
  return { pkg: admZipPackage(zip), toBytes: () => zip.toBuffer() };
}

/**
 * @param {string} markdown Prepared for Pandoc (`prepareMarkdown()` of `convert.mjs`).
 * @param {import('../convert.d.mts').ConvertOptions} options
 * @param {{ cwd: string, env: NodeJS.ProcessEnv, filterPath: string, referenceDeck: string }} context
 */
export async function convertDeck(markdown, options, { cwd, env, filterPath, referenceDeck }) {
  const pandoc = options.pandocBin ?? 'pandoc';
  const sandbox = options.sandbox === true;
  const filterFile = (/** @type {string} */ name) => readFileSync(join(dirname(filterPath), name));
  const filters = Object.fromEntries(FILTERS.map((name) => [name, filterFile(name)]));
  // columns: every table with widths, as for the other formats (TABLE_WIDTH_ARGS in convert.mjs).
  const read = pandocRunner(pandoc, options.timeoutMs, { cwd, env, sandbox })({ from: 'markdown', to: 'json', columns: 1, filters: ['deck.lua'] }, markdown, filters);

  const reader = pictureReader(cwd, 'the slides');
  /** @type {string[]} */
  const leftOut = [];
  /** @param {string} src */
  const picture = (src) => {
    if (sandbox) {
      leftOut.push(`image not embedded (sandbox mode reads no image, file or URL): ${src.slice(0, 200)}`);
      return null;
    }
    const address = reader.read(src);
    return address === undefined ? null : { data: Buffer.from(address.slice(address.indexOf(',') + 1), 'base64'), name: src };
  };
  let deck;
  try {
    deck = await buildDeck(JSON.parse(read.stdout), {
      run: pandocRunner(pandoc, options.timeoutMs, { env }),
      open: openDeck,
      referenceDeck: readFileSync(referenceDeck),
      mediaFilter: filterFile('deck-media.lua'),
      picture,
      slideLevel: options.slideLevel,
    });
  } catch (err) {
    if (err instanceof DeckBuildError) throw new ConversionError(err.message, { stage: 'postprocess', pandocStderr: err.pandocStderr });
    throw err;
  }
  return {
    document: /** @type {Buffer} */ (deck.document),
    slideCount: deck.slideCount,
    diagramCount: deck.diagramCount,
    problems: [...deck.problems, ...[...leftOut, ...reader.refused].map((message) => ({ message }))],
    notes: [...reader.outside].map((target) => ({ message: `image taken from outside the document's folder: ${target}` })),
    pandocStderr: read.stderr + deck.written.stderr,
  };
}
