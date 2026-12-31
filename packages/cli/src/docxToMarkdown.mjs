/**
 * Word → Markdown from a `.docx` on disk (ADR 0014 §B): `md2nativedocx report.docx -o report.md`, and
 * `docxToMarkdown()` for code.
 *
 * The file is read under the counted-decompression limits of `word/docx-file.mjs`, made into flat OPC, then
 * takes the Word add-in's own way (`word/word-markdown.mjs`): same checks, same cleaning, same report. Only
 * the Pandoc differs: the installed one, run by {@link pandocRunner}, instead of `pandoc.wasm`.
 *
 * Security (AGENTS.md): Pandoc runs through `spawnSync` with an argument array (rule 4), with `--sandbox`
 * (it reads only the files written for it in a temporary folder), and no XML of the file is parsed with a
 * DTD (rule 5: declarations are refused before anything reads them).
 */

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, relative } from 'node:path';
import { convert, ConversionError, pandocMissingMessage } from './convert.mjs';
import { CliError, assertNotSameFile, resolveSafePath } from './cliSupport.mjs';
import { pictureFolder, writePictures } from './pictureFolder.mjs';
import { writeOutputSafely } from './writeOutputSafely.mjs';
import { flatOpcFromDocx, WordFileRefusedError, WordFileTooLargeError } from './word/docx-file.mjs';
import { zlibInflater } from './word/docx-file-node.mjs';
import { markdownFromWord, WordContentRefusedError, WordContentTooLargeError } from './word/word-markdown.mjs';
import { beyondLine } from './word/word-beyond.mjs';
import { keptDiagramSources } from './word/kept-diagrams.mjs';

/** Pandoc's output can be the whole document as JSON: far above `spawnSync`'s 1 MB default. */
const MAX_PANDOC_OUTPUT = 1024 * 1024 * 1024;

/**
 * One Pandoc run in the form `markdownFromWord()` expects of `pandoc.wasm`: options as Pandoc's long option
 * names, standard input, and the files Pandoc may read, written for it in a temporary folder it runs in.
 * `--sandbox` unless told otherwise. Synchronous, as `pandoc.wasm` is, and with the same LF line ends.
 *
 * @param {string} pandocBin
 * @param {number} [timeoutMs] Longest run; `0` or none for no limit.
 * @param {{ cwd?: string, env?: NodeJS.ProcessEnv, sandbox?: boolean }} [how] For the PDF (`pdf.mjs`), whose
 *   Markdown may name a bibliography beside it: the folder to run in, its environment, and whether to sandbox.
 * @returns {(options: Record<string, unknown>, stdin: string, files?: Record<string, Uint8Array | string>) => { stdout: string, stderr: string, output?: Buffer }}
 *   `output`: the file named by `output-file`, written in the temporary folder.
 */
export function pandocRunner(pandocBin, timeoutMs, { cwd, env, sandbox = true } = {}) {
  return (options, stdin, files = {}) => {
    const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-'));
    try {
      for (const [name, data] of Object.entries(files)) {
        // Names come from word-markdown.mjs (`input.docx`), never from the document; checked all the same.
        if (basename(name) !== name) throw new ConversionError(`unexpected Pandoc input name ${name}`, { stage: 'setup' });
        writeFileSync(join(dir, name), data);
      }
      const args = sandbox ? ['--sandbox'] : [];
      const inputs = [];
      for (const [key, value] of Object.entries(options)) {
        if (key === 'input-files') inputs.push(.../** @type {string[]} */ (value).map((name) => join(dir, name)));
        else if (key === 'filters') args.push(.../** @type {string[]} */ (value).map((name) => `--lua-filter=${join(dir, name)}`));
        else if (key === 'output-file' || key === 'reference-doc') args.push(`--${key === 'output-file' ? 'output' : key}=${join(dir, String(value))}`);
        else if (key === 'template') args.push(`--template=${join(dir, String(value))}`);
        else if (key === 'html-math-method') args.push(`--${/** @type {{ method: string }} */ (value).method}`);
        else if (value === true) args.push(`--${key}`);
        else if (value !== false && value !== undefined) args.push(`--${key}=${String(value)}`);
      }
      const run = spawnSync(pandocBin, [...args, ...inputs], {
        cwd: cwd ?? dir,
        env,
        input: stdin,
        encoding: 'utf8',
        maxBuffer: MAX_PANDOC_OUTPUT,
        timeout: timeoutMs || undefined,
        windowsHide: true,
      });
      if (run.error) {
        const missing = /** @type {{ code?: string }} */ (run.error).code === 'ENOENT';
        throw new ConversionError(
          missing ? pandocMissingMessage(pandocBin) : `Pandoc could not run: ${run.error.message}`,
          { stage: 'pandoc', cause: run.error },
        );
      }
      if (run.status !== 0) {
        throw new ConversionError(`Pandoc failed (exit ${run.status ?? run.signal})`, { stage: 'pandoc', pandocStderr: run.stderr });
      }
      // Pandoc on Windows ends its text lines with CRLF, pandoc.wasm with LF, which the engine expects.
      const written = options['output-file'];
      return { stdout: run.stdout.replace(/\r\n/g, '\n'), stderr: run.stderr, ...(written ? { output: readFileSync(join(dir, String(written))) } : {}) };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

/**
 * What the conversion changed on the way, as `markdownFromWord()` counts it.
 * @typedef {import('./word/word-markdown.mjs').WordMarkdownReport} WordMarkdownReport
 */

/**
 * A Word document to Markdown (GitHub-flavoured, with YAML front matter for its title block). Tracked changes
 * and comments come back as CriticMarkup, callouts as `> [!NOTE]`, captions and cross-references as `{#fig:x}`
 * and `@fig:x`, and the diagrams md2nativedocx wrote (flowcharts, SmartArt, charts) as ```` ```mermaid ````
 * blocks. A diagram whose Mermaid or PlantUML text the document keeps (ADR 0018) comes back as that text, with the
 * changes made to it in Word that it can take (`word/kept-diagrams.mjs`; its diagrams drawn again for the comparison).
 * Pictures become `[image: …]` and other drawings `[drawing: …]`, counted in `report`; with
 * `imageFolder`, pictures are named there instead and given in `images`, for the caller to write.
 *
 * Synchronous inside (Pandoc runs to completion before it returns), like the add-in's engine.
 *
 * @param {Uint8Array | { path: string }} source The `.docx` bytes, or its path.
 * @param {{ allowLarge?: boolean, pandocBin?: string, timeoutMs?: number, imageFolder?: string }} [options]
 *   `allowLarge`: read a file that decompresses to more than 50 MB (never more than 200 MB); `imageFolder`: the
 *   folder the Markdown names pictures in, relative to it (`report-images`).
 * @returns {Promise<{ markdown: string, report: WordMarkdownReport, warnings: string[], images: Array<{ name: string, data: Uint8Array }> }>}
 *   `images`: the files `imageFolder` must hold, nothing being written here; `warnings`: what the diagram texts
 *   kept in the document could not take, and what else Markdown has no words for (`word/word-beyond.mjs`).
 * @throws {ConversionError} `stage: 'setup'` when the file is refused or too large (`cause` says which), `pandoc`
 *   when Pandoc fails.
 */
export async function docxToMarkdown(source, options = {}) {
  const { imageFolder, ...rest } = options;
  const folder = imageFolder ? pictureFolder(imageFolder) : undefined;
  const result = await readDocx(source, { ...rest, pictures: folder?.store });
  return { ...result, images: folder?.images ?? [] };
}

/** @param {string} path @throws {ConversionError} `stage: 'setup'`, the system's error as its `cause`. */
function readInput(path) {
  try {
    return readFileSync(path);
  } catch (err) {
    throw new ConversionError(`the input cannot be read: ${path}`, { stage: 'setup', cause: err });
  }
}

/**
 * {@link docxToMarkdown}, or with `merge` the reading the merge of Word's edits compares (`markdownFromWord`'s
 * option of that name), its drawings in `drawings`.
 *
 * @param {Uint8Array | { path: string }} source
 * @param {{ allowLarge?: boolean, pandocBin?: string, timeoutMs?: number, merge?: boolean, places?: boolean, pictures?: import('./word/word-pictures.mjs').PictureStore }} options
 * @returns {Promise<{ markdown: string, report: WordMarkdownReport, warnings: string[], drawings?: import('./word/word-markdown.mjs').MergeDrawing[] }>}
 */
export async function readDocx(source, options) {
  const bytes = 'path' in source ? readInput(source.path) : source;
  try {
    const flatOpc = await flatOpcFromDocx(bytes, { inflate: zlibInflater, allowLarge: options.allowLarge });
    const run = pandocRunner(options.pandocBin ?? 'pandoc', options.timeoutMs);
    // The file's own limits are the ones that apply (ADR 0014 §B): the flat text's, made for the add-in's
    // selections, is passed (base64 makes pictures a third larger), within its own hard ceiling.
    // The merge compares the drawings themselves (ADR 0015); everything else writes a kept source where there is one.
    const kept = options.merge ? undefined : await keptDiagramSources(flatOpc, drawWith(options), { allowLarge: true });
    const result = markdownFromWord(run, flatOpc, { allowLarge: true, merge: options.merge, pictures: options.pictures, kept: kept?.sources, whole: true, places: options.places });
    if (kept?.applied) result.report.keptChanges = kept.applied;
    result.report.looseEnds += kept?.looseEnds ?? 0;
    return { ...result, warnings: [...(kept ? keptWarnings(kept) : []), ...(result.report.beyond ?? []).map(beyondLine)] };
  } catch (err) {
    if (err instanceof WordFileTooLargeError || err instanceof WordFileRefusedError) {
      throw new ConversionError(err.message, { stage: 'setup', cause: err });
    }
    if (err instanceof WordContentTooLargeError) {
      // Within the file's limit, but its pictures in base64 take the flat text above the add-in's hard ceiling.
      throw new ConversionError(`the document, its pictures included, is more than ${Math.round(err.limit / (1024 * 1024))} MB of Word content, which is never read`, { stage: 'setup', cause: err });
    }
    if (err instanceof WordContentRefusedError) {
      throw new ConversionError(`this file is refused: ${err.reason}`, { stage: 'setup', cause: err });
    }
    throw err;
  }
}

/**
 * What bringing kept diagram texts up to date set aside, one line each.
 * @param {import('./word/kept-diagrams.mjs').KeptDiagrams} kept
 */
function keptWarnings(kept) {
  return [
    ...(kept.setAside ? [`${kept.setAside} diagram text(s) kept in the document were not in the form md2nativedocx writes, and were set aside`] : []),
    ...kept.notCarried.map(
      (n) =>
        `drawing ${n.drawing}: changed in Word in a way its kept text cannot take (${n.problems.join('; ')}); ` +
        (n.fromDrawing ? 'read from the drawing instead' : 'its kept text is written without that change'),
    ),
  ];
}

/**
 * Draws diagram blocks into flat OPC with `convert()`, for {@link keptDiagramSources}. Sandboxed: the Markdown is only
 * diagram blocks, but their text comes from the document read.
 * @param {{ pandocBin?: string, timeoutMs?: number }} options
 * @returns {import('./word/kept-diagrams.mjs').DrawDiagrams}
 */
function drawWith(options) {
  return async (markdown, { smartArt, nativeCharts }) => {
    const drawn = await convert(markdown, { pandocBin: options.pandocBin, timeoutMs: options.timeoutMs, smartArt, nativeCharts, diagramSource: false, sandbox: true });
    return flatOpcFromDocx(new Uint8Array(drawn.document), { inflate: zlibInflater });
  };
}

/**
 * One line per thing the conversion changed, for the console and the log.
 * @param {WordMarkdownReport} report @param {boolean} [picturesTaken] Pictures were written to files where possible.
 */
export function reportLines(report, picturesTaken = false) {
  /** @type {Array<[number, string]>} */
  const counts = [
    [
      report.images,
      picturesTaken
        ? 'picture(s) written as [image: …]: linked from outside the document, or not in a format Markdown viewers show (PNG, JPEG, GIF, WebP, BMP)'
        : 'picture(s) written as [image: …]',
    ],
    [report.drawings, 'drawing(s) md2nativedocx did not write, kept as [drawing: …] with their alternative text'],
    [report.looseEnds, 'arrow(s) or arrow label(s) attached to nothing in Word, left out of their diagram'],
    [report.unsafeLinks, 'link(s) kept as text: their target was not http, https, mailto or tel'],
    [report.tablesFlattened, 'table(s) with a list, a nested table or code in a cell, written as plain lines'],
    [report.headersLeft ?? 0, 'header(s) or footer(s) left out: more than one line of text and a page number, or different from one section to another'],
  ];
  /** @type {Array<[number, string]>} */
  const kept = [
    [report.keptSources ?? 0, 'diagram(s) written from the Mermaid or PlantUML text kept with them in the document'],
    [report.keptChanges ?? 0, 'change(s) made to them in Word carried into that text'],
    [report.revisions, 'tracked change(s) written as CriticMarkup'],
    [report.comments, 'comment(s) written as CriticMarkup'],
  ];
  return {
    warnings: counts.filter(([n]) => n > 0).map(([n, what]) => `${n} ${what}`),
    notes: kept.filter(([n]) => n > 0).map(([n, what]) => `${n} ${what}`),
  };
}

/**
 * `md2nativedocx <input.docx> -o <output.md> [--images <folder>] [--allow-large-input]`. The pictures go to
 * `<output>-images/` beside the Markdown, or to `--images`. With `-o -` the Markdown alone goes to standard output,
 * for another program to place (the VS Code extension): pictures then need `--images`, named from the current folder.
 * @param {string[]} argv
 * @param {string} cwd
 * @param {{ pandocBin?: string, timeoutMs?: number }} envOptions From the `MD2NATIVEDOCX_*` variables.
 * @returns {Promise<number>} The exit code.
 */
export async function runDocxToMarkdownCli(argv, cwd, envOptions) {
  let input;
  let output;
  /** @type {string | undefined} */
  let images;
  let allowLarge = false;
  try {
    for (let i = 0; i < argv.length; i++) {
      const a = argv[i];
      if (a === '-o' || a === '--output') {
        output = argv[++i];
        if (!output) throw new CliError('Missing value for --output', 2);
      } else if (a === '--images') {
        images = argv[++i];
        if (!images) throw new CliError('Missing value for --images', 2);
      } else if (a === '--allow-large-input') allowLarge = true;
      else if (a.startsWith('-')) throw new CliError(`Unknown option for a .docx input: ${a}`, 2);
      else if (input === undefined) input = a;
      else throw new CliError(`Unexpected argument: ${a}`, 2);
    }
    if (!input || !output) throw new CliError('Usage: md2nativedocx <input.docx> -o <output.md> [--images <folder>] [--allow-large-input]', 2);
    if (extname(input).toLowerCase() !== '.docx') throw new CliError(`A Markdown output (-o ${basename(output)}) needs a .docx input, not ${basename(input)}`, 2);
    input = resolveSafePath(input, cwd);
    if (output !== '-') {
      output = resolveSafePath(output, cwd);
      assertNotSameFile(input, output);
      images ??= join(dirname(output), `${basename(output, extname(output))}-images`);
    }
    if (images) images = resolveSafePath(images, cwd);
  } catch (err) {
    if (err instanceof CliError) {
      process.stderr.write(`${err.message}\n`);
      return err.exitCode;
    }
    throw err;
  }
  const toStdout = output === '-';
  // Another drive than the Markdown's (Windows) has no relative path: the folder is then named in full.
  const folder = images ? pictureFolder(relative(toStdout ? cwd : dirname(output), images) || '.', images) : undefined;
  let result;
  try {
    result = await readDocx({ path: input }, { ...envOptions, allowLarge, pictures: folder?.store });
  } catch (err) {
    if (/** @type {{ cause?: { code?: string } }} */ (err)?.cause?.code === 'ENOENT') {
      process.stderr.write(`Input file not found: ${basename(input)}\n`);
      return 1;
    }
    if (err instanceof ConversionError) {
      process.stderr.write(`md2nativedocx: ${err.message}\n`);
      if (err.pandocStderr) process.stderr.write(err.pandocStderr);
      return 1;
    }
    throw err;
  }
  try {
    if (images && folder) writePictures(images, folder.images);
    if (!toStdout) writeOutputSafely(output, result.markdown);
  } catch (err) {
    if (err instanceof ConversionError) {
      process.stderr.write(`md2nativedocx: ${err.message}\n`);
      return 2;
    }
    throw err;
  }
  const lines = reportLines(result.report, folder !== undefined);
  const warnings = [...result.warnings, ...lines.warnings];
  const notes = [...lines.notes];
  if (images && folder && folder.images.length > 0) notes.push(`${folder.images.length} picture file(s) in ${basename(images)}, to keep beside the Markdown`);
  if (warnings.length > 0 && !toStdout) process.stdout.write(`Warnings: ${warnings.length}\n`);
  for (const warning of warnings) process.stderr.write(`md2nativedocx: ${warning}\n`);
  for (const note of notes) process.stderr.write(`md2nativedocx (info): ${note}\n`);
  // Awaited: the caller exits next, and a pipe on Windows is written asynchronously.
  await new Promise((done) => process.stdout.write(toStdout ? result.markdown : `Wrote ${basename(output)}\n`, done));
  return 0;
}
