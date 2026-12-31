/**
 * `md2nativedocx <edited.docx> --merge-into <original.md> -o <merged.md>` (ADR 0015): Word's edits carried into the
 * Markdown the document was made from, written to a new file. The merge itself is `merge/word-merge.mjs`.
 */

import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { ConversionError } from './convert.mjs';
import { CliError, assertNotSameFile, resolveSafePath } from './cliSupport.mjs';
import { documentLanguageTag } from './documentLanguage.mjs';
import { MARKDOWN_EXTENSIONS, isMarkdownPath } from './inputFiles.mjs';
import { mergeWordEdits } from './merge/word-merge.mjs';
import { writeOutputSafely } from './writeOutputSafely.mjs';

const USAGE = 'Usage: md2nativedocx <edited.docx> --merge-into <original.md> -o <merged.md> [--lang <tag>] [--bibliography <file>] [--csl <file>] [--sandbox] [--allow-large-input]';

/** @param {string[]} argv @param {string} cwd */
function parseMergeArgs(argv, cwd) {
  /** @type {{ input?: string, original?: string, output?: string, options: import('./convert.d.mts').ConvertOptions & { allowLarge?: boolean } }} */
  const args = { options: {} };
  /** @type {string[]} */
  const bibliography = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (!v) throw new CliError(`Missing value for ${a}`, 2);
      return v;
    };
    if (a === '--merge-into') args.original = value();
    else if (a === '-o' || a === '--output') args.output = value();
    else if (a === '--lang') args.options.lang = value();
    else if (a === '--bibliography') bibliography.push(resolveSafePath(value(), cwd));
    else if (a === '--csl') args.options.csl = resolveSafePath(value(), cwd);
    else if (a === '--sandbox') args.options.sandbox = true;
    else if (a === '--allow-large-input') args.options.allowLarge = true;
    else if (a.startsWith('-')) throw new CliError(`Unknown option with --merge-into: ${a}`, 2);
    else if (args.input === undefined) args.input = a;
    else throw new CliError(`Unexpected argument: ${a}`, 2);
  }
  if (bibliography.length > 0) args.options.bibliography = bibliography;
  const { input, original, output } = args;
  if (!input || !original || !output) throw new CliError(USAGE, 2);
  if (extname(input).toLowerCase() !== '.docx') throw new CliError(`--merge-into takes a .docx input, not ${basename(input)}`, 2);
  for (const file of [original, output]) {
    if (!isMarkdownPath(file)) throw new CliError(`--merge-into reads and writes Markdown (${MARKDOWN_EXTENSIONS.join(', ')}), not ${basename(file)}`, 2);
  }
  if (args.options.lang !== undefined && documentLanguageTag(args.options.lang) === undefined) {
    throw new CliError(`Invalid document language "${args.options.lang}" (--lang): expected a language tag such as fr-FR.`, 2);
  }
  const paths = { input: resolveSafePath(input, cwd), original: resolveSafePath(original, cwd), output: resolveSafePath(output, cwd) };
  // The author's file is never overwritten (ADR 0015): the merge is there to be compared with it.
  assertNotSameFile(paths.original, paths.output);
  return { ...paths, options: args.options };
}

/**
 * @param {string[]} argv @param {string} cwd
 * @param {import('./convert.d.mts').ConvertOptions} envOptions From the `MD2NATIVEDOCX_*` variables.
 * @returns {Promise<number>} The exit code.
 */
export async function runMergeCli(argv, cwd, envOptions) {
  let result;
  let args;
  try {
    args = parseMergeArgs(argv, cwd);
    const original = readFileSync(args.original, 'utf8');
    result = await mergeWordEdits(original, { path: args.input }, { ...envOptions, ...args.options, cwd });
    writeOutputSafely(args.output, result.markdown);
  } catch (err) {
    if (err instanceof CliError) {
      process.stderr.write(`${err.message}\n`);
      return err.exitCode;
    }
    // The original's error as the system gives it, the .docx's as the cause of a ConversionError.
    const missing = /** @type {{ code?: string, path?: string }} */ (err instanceof ConversionError ? err.cause : err);
    if (missing?.code === 'ENOENT' && missing.path) {
      process.stderr.write(`Input file not found: ${basename(missing.path)}\n`);
      return 1;
    }
    if (err instanceof ConversionError) {
      process.stderr.write(`md2nativedocx: ${err.message}\n`);
      if (err.pandocStderr) process.stderr.write(err.pandocStderr);
      return err.stage === 'write' ? 2 : 1;
    }
    throw err;
  }
  const name = basename(args.original);
  const line = (/** @type {import('./merge/word-merge.mjs').MergeMessage} */ m) => `${m.line === undefined ? '' : `${name}, line ${m.line}: `}${m.message}\n`;
  if (result.warnings.length > 0) process.stdout.write(`Warnings: ${result.warnings.length}\n`);
  for (const w of result.warnings) process.stderr.write(`md2nativedocx: ${line(w)}`);
  for (const n of result.notes) process.stderr.write(`md2nativedocx (info): ${line(n)}`);
  process.stdout.write(`Merged ${result.applied} change(s) from ${basename(args.input)}\nWrote ${basename(args.output)}\n`);
  return 0;
}
