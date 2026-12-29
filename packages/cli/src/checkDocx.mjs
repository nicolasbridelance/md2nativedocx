/**
 * `md2nativedocx report.docx --check` (ADR 0023 §C): whether a Word document says nothing that Markdown cannot give back,
 * and otherwise what, and where. Nothing is written.
 *
 * It conforms when
 * - the reader met nothing it does not know, or only changes (`word/word-beyond.mjs`);
 * - it left nothing out (its own report);
 * - the Markdown it gives, converted to Word and read again, gives the same document (`sameDocument.mjs`), and the same people as authors of the tracked
 *   changes and comments, whose names CriticMarkup has no place for.
 *
 * Security: the Markdown comes from a document that is not trusted, so it is converted again with Pandoc's sandbox; the
 * pictures are left out of that second pass, named in their place.
 */

import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { convert, ConversionError } from './convert.mjs';
import { CliError, resolveSafePath } from './cliSupport.mjs';
import { pandocRunner, readDocx, reportLines } from './docxToMarkdown.mjs';
import { differencesOf, treeOf } from './sameDocument.mjs';
import { pictureFolder } from './pictureFolder.mjs';
import { flatOpcFromDocx } from './word/docx-file.mjs';
import { zlibInflater } from './word/docx-file-node.mjs';
import { withPlaces } from './word/word-beyond.mjs';

const MAX_LINES_SHOWN = 5;

/** The people named in tracked changes and comments. @param {Uint8Array} bytes @returns {Promise<Set<string>>} */
async function authorsOf(bytes) {
  // Read once already under the caller's limits: the size was accepted then.
  const flat = await flatOpcFromDocx(bytes, { inflate: zlibInflater, allowLarge: true });
  return new Set([...flat.matchAll(/<w:(?:ins|del|moveFrom|moveTo|comment)\s[^>]*?\bw:author="([^"]*)"/g)].map((m) => m[1]));
}

/**
 * A line as compared to say where two texts part: its quotation marks, dashes and dots typed one way, and without the marks
 * of bold and italic, which may stop at a line break and start again.
 * @param {string} line
 */
const typed = (line) => line.replace(/\*|~~/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/—/g, '---').replace(/–/g, '--').trimEnd();

/**
 * Where two texts that are not the same document part, for a person.
 * @param {string} before @param {string} after @param {(line: string) => string} [as] How a line is compared.
 * @returns {string}
 */
function whereTheyPart(before, after, as = typed) {
  const [a, b] = [before, after].map((text) => text.trimEnd().split('\n'));
  const same = (/** @type {number} */ i, /** @type {number} */ j) => as(a[i]) === as(b[j]);
  let start = 0;
  while (start < a.length && start < b.length && same(start, start)) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && same(a.length - 1 - end, b.length - 1 - end)) end++;
  // Only what `typed` sets aside differs: said as it is.
  if (as === typed && start === a.length && start === b.length) return whereTheyPart(before, after, (line) => line);
  const shown = (/** @type {string[]} */ lines) => {
    const some = lines.filter((line) => line.trim());
    return some.length ? some.slice(0, MAX_LINES_SHOWN).join(' / ') + (some.length > MAX_LINES_SHOWN ? ' …' : '') : 'nothing';
  };
  return `text that does not come back the same after a round trip: “${shown(a.slice(start, a.length - end))}” becomes “${shown(b.slice(start, b.length - end))}”`;
}

/**
 * What the reader's own report counts as left out, with the places it can tell.
 * @param {{ markdown: string, report: import('./docxToMarkdown.mjs').WordMarkdownReport }} read
 */
function lostByReading({ markdown, report }) {
  // Written into the text as `[drawing: …]` and `[image: …]`: their line says where.
  const linesWith = (/** @type {string} */ word) => markdown.split('\n').filter((line) => line.includes(`[${word}`)).map((line) => line.replace(/\\([[\]])/g, '$1'));
  const places = { ...report.places, drawings: linesWith('drawing'), images: linesWith('image') };
  // One kind at a time, so that each line gets its own places.
  const kinds = /** @type {const} */ (['images', 'drawings', 'looseEnds', 'unsafeLinks', 'tablesFlattened', 'headersLeft']);
  const none = { images: 0, drawings: 0, looseEnds: 0, unsafeLinks: 0, tablesFlattened: 0, revisions: 0, comments: 0 };
  return kinds.flatMap((kind) => reportLines({ ...none, [kind]: report[kind] }, true).warnings.map((line) => withPlaces(line, places[/** @type {'images'} */ (kind)] ?? [])));
}

/**
 * What keeps a Word document from conforming, one line each; none when it does.
 * @param {Uint8Array} bytes The `.docx`.
 * @param {{ allowLarge?: boolean, pandocBin?: string, timeoutMs?: number }} [options]
 * @returns {Promise<string[]>}
 * @throws {ConversionError} When the document cannot be read.
 */
export async function checkDocx(bytes, options = {}) {
  const { pandocBin, timeoutMs } = options;
  const folder = pictureFolder('images');
  const read = await readDocx(bytes, { ...options, pictures: folder.store, places: true });
  const found = [...read.warnings, ...lostByReading(read)];
  // Without its pictures, which the sandbox would leave out: each is `[image: …]` in both texts.
  const { markdown } = folder.images.length ? await readDocx(bytes, options) : read;
  const again = await convert(markdown, { pandocBin, timeoutMs, sandbox: true });
  const written = new Uint8Array(again.document);
  const back = (await readDocx(written, { pandocBin, timeoutMs })).markdown;
  if (back !== markdown) {
    const pandoc = pandocRunner(pandocBin ?? 'pandoc', timeoutMs);
    if (differencesOf(treeOf(pandoc, markdown), treeOf(pandoc, back)).length) found.push(whereTheyPart(markdown, back));
  }
  if (read.report.revisions || read.report.comments) {
    const kept = await authorsOf(written);
    const lost = [...(await authorsOf(bytes))].filter((author) => !kept.has(author));
    if (lost.length) found.push(`tracked changes and comments of ${lost.length} other author(s): their text is kept, not the names`);
  }
  return found;
}

const USAGE = 'Usage: md2nativedocx <input.docx> --check [--allow-large-input]';

/**
 * @param {string[]} argv @param {string} cwd
 * @param {{ pandocBin?: string, timeoutMs?: number }} envOptions From the `MD2NATIVEDOCX_*` variables.
 * @returns {Promise<number>} The exit code: 0 it conforms, 1 it does not, 2 it could not be checked.
 */
export async function runCheckCli(argv, cwd, envOptions) {
  try {
    /** @type {string | undefined} */
    let input;
    let allowLarge = false;
    for (const a of argv) {
      if (a === '--check') continue;
      if (a === '--allow-large-input') allowLarge = true;
      else if (a.startsWith('-')) throw new CliError(`Unknown option with --check: ${a}\n${USAGE}`, 2);
      else if (input === undefined) input = a;
      else throw new CliError(`Unexpected argument: ${a}`, 2);
    }
    if (input === undefined) throw new CliError(USAGE, 2);
    if (extname(input).toLowerCase() !== '.docx') throw new CliError(`--check takes a .docx, not ${basename(input)}`, 2);
    const found = await checkDocx(readFileSync(resolveSafePath(input, cwd)), { ...envOptions, allowLarge });
    const lines = found.length
      ? [`${basename(input)}: ${found.length} thing(s) Markdown cannot give back as they are`, ...found.map((line) => `- ${line}`)]
      : [`${basename(input)}: conforms, Markdown gives back all of its content and structure`];
    await new Promise((done) => process.stdout.write(`${lines.join('\n')}\n`, done));
    return found.length ? 1 : 0;
  } catch (err) {
    if (/** @type {{ code?: string }} */ (err)?.code === 'ENOENT') process.stderr.write('Input file not found\n');
    else if (err instanceof CliError) process.stderr.write(`${err.message}\n`);
    else if (err instanceof ConversionError) process.stderr.write(`md2nativedocx: ${err.message}\n${err.pandocStderr ?? ''}`);
    else throw err;
    return 2;
  }
}
