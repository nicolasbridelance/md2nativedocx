/**
 * `.pptx` branch of the CLI (`md2nativedocx deck.md -o deck.pptx`): the whole document as slides (ADR 0019), or, for a
 * Markdown of diagrams only, `--diagrams-only` and `--show-source`, one slide per diagram without Pandoc (ADR 0010).
 * `convert()` does the work; this file reads the command line and writes the deck and its log.
 */

import { existsSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { CliError, assertDrawioOutput, assertNotSameFile, resolveSafePath } from './cliSupport.mjs';
import { ConversionError, convert, pandocMissingMessage } from './convert.mjs';
import { readConvertOptionsFromEnv } from './envOptions.mjs';
import { writeLogBeside, writeOutputSafely } from './writeOutputSafely.mjs';

const USAGE = `Usage: md2nativedocx <input.md> -o <output.pptx> [options]

  --slide-level <1-6>   Heading level that starts a slide (default: ##, or the document's own)
  --diagrams-only       One slide per diagram, the text left out (needs no Pandoc)
  --show-source         With one slide per diagram: its Mermaid source in a panel beside it
  --lang <tag>          Document language when the Markdown sets no lang:
  --bibliography <file> Bibliography for [@key] citations; repeat it for several files
  --csl <file>          Citation style
  --sandbox             Read no image, file or address the Markdown names
`;

function parsePptxArgs(argv) {
  const args = { input: null, output: null, options: {}, bibliography: [], csl: undefined, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (!v) throw new CliError(`Missing value for ${a}`, 2);
      return v;
    };
    if (a === '-o' || a === '--output') {
      args.output = argv[++i];
      if (!args.output) throw new CliError('Missing value for --output', 2);
    } else if (a === '--show-source') args.options.showSource = true;
    else if (a === '--diagrams-only') args.options.diagramsOnly = true;
    else if (a === '--sandbox') args.options.sandbox = true;
    else if (a === '--lang') args.options.lang = value();
    else if (a === '--bibliography') args.bibliography.push(value());
    else if (a === '--csl') args.csl = value();
    else if (a === '--slide-level') {
      const level = value();
      if (!/^[1-6]$/.test(level)) throw new CliError(`--slide-level must be a heading level, 1 to 6: ${level}`, 2);
      args.options.slideLevel = Number(level);
    } else if (a === '-h' || a === '--help') args.help = true;
    else if (a.startsWith('-')) throw new CliError(`Unknown option: ${a}`, 2);
    else if (args.input === null) args.input = a;
    else throw new CliError(`Unexpected argument: ${a}`, 2);
  }
  return args;
}

/** A file named on the command line: inside the working directory, and there. */
function existing(path, cwd, what) {
  const resolved = resolveSafePath(path, cwd);
  if (!existsSync(resolved)) throw new CliError(`${what} not found: ${path}`, 2);
  return resolved;
}

/** Run the deck export; resolves to the process exit code. */
export async function runPptxCli(argv, cwd) {
  try {
    const args = parsePptxArgs(argv);
    if (args.help) {
      process.stdout.write(USAGE);
      return 0;
    }
    if (!args.input) throw new CliError('Missing input file.', 2);
    const input = resolveSafePath(args.input, cwd);
    const output = resolveSafePath(args.output, cwd);
    if (!existsSync(input)) throw new CliError(`Input file not found: ${args.input}`, 1);
    assertNotSameFile(input, output);
    assertDrawioOutput(input, output);
    const options = { ...readConvertOptionsFromEnv(process.env), ...args.options, format: 'pptx', cwd };
    if (args.bibliography.length > 0) options.bibliography = args.bibliography.map((path) => existing(path, cwd, 'Bibliography'));
    if (args.csl !== undefined) options.csl = existing(args.csl, cwd, 'Citation style');

    let result;
    try {
      result = await convert({ path: input }, options);
    } catch (err) {
      if (!(err instanceof ConversionError)) throw err;
      if (err.pandocStderr) process.stderr.write(err.pandocStderr);
      const hint = err.message === pandocMissingMessage(options.pandocBin ?? 'pandoc') ? '; or keep the diagrams only, which needs no Pandoc: --diagrams-only' : '';
      throw new CliError(`md2nativedocx: ${err.message}${hint}`, 1);
    }
    try {
      writeOutputSafely(output, result.document);
    } catch (err) {
      if (err instanceof ConversionError) throw new CliError(`md2nativedocx: ${err.message}`, 2);
      throw err;
    }
    const slides = result.slideCount;
    writePptxLog(input, output, result.warnings, slides);
    if (result.warnings.length > 0) {
      process.stdout.write(`Warnings: ${result.warnings.length}\n`);
      for (const w of result.warnings) process.stderr.write(`md2nativedocx: ${w}\n`);
    }
    process.stdout.write(`Wrote ${basename(output)} (${slides} slide${slides === 1 ? '' : 's'})\n`);
    return 0;
  } catch (err) {
    if (err instanceof CliError) {
      process.stderr.write(`${err.message}\n`);
      return err.exitCode;
    }
    process.stderr.write(`md2nativedocx: pptx export failed: ${err instanceof Error ? err.message : String(err)}\n`);
    return 1;
  }
}

/** Plain-text log next to the deck (`deck.pptx` -> `deck.log`), same header as the .docx export log so
 * the VS Code extension reads the warning count and opens it the same way. */
function writePptxLog(input, output, warnings, slideCount) {
  const logPath = output.slice(0, -extname(output).length) + '.log';
  const lines = [
    'md2nativedocx export log',
    `Date: ${new Date().toISOString()}`,
    `Input: ${input}`,
    `Output: ${output}`,
    `Warnings: ${warnings.length}`,
    '',
    ...(warnings.length > 0 ? warnings.map((w) => `- ${w.replace(/^md2nativedocx:\s*(warning:\s*)?/, '')}`) : ['No warnings.']),
    '',
    `Slides: ${slideCount}`,
    '',
  ];
  writeLogBeside(logPath, lines.join('\n'), output);
}
