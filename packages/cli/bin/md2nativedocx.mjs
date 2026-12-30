#!/usr/bin/env node
/**
 * md2nativedocx CLI.
 *
 * `npx md2nativedocx rapport.md -o rapport.docx` packages the Pandoc invocation
 * with the md2nativedocx Lua filter, producing a .docx with native, editable
 * OOXML vector shapes for every ```mermaid block — or, for a flowchart shape
 * `classifyTopology()` accepts (chain/tree/cycle, spec §4), an editable native
 * SmartArt diagram instead (spec §7 step 5). See postprocess.mjs's
 * `injectSmartArtParts` doc comment for how that dispatch is wired end to end.
 *
 * The conversion itself is `convert()` (src/convert.mjs), the package's
 * library entry point; this file only reads the `MD2NATIVEDOCX_*` variables
 * into its options (src/envOptions.mjs), handles files and arguments, and
 * reports warnings, errors and the Word compatibility check.
 *
 * Security (AGENTS.md):
 *   * Rule #4: Pandoc is invoked via execFile with an argument array — never a
 *     shell string that interpolates a file path (src/convert.mjs).
 *   * Path traversal: input/output paths are resolved and validated against the
 *     expected root before any file operation.
 *   * Errors are typed (ParseError/TranslationError) and mapped to exit codes.
 */

import { basename, extname } from 'node:path';
import { existsSync } from 'node:fs';
import { CliError, assertDrawioOutput, assertNotSameFile, cliVersion, resolveSafePath } from '../src/cliSupport.mjs';
import { ConversionError, convert } from '../src/convert.mjs';
import { documentLanguageTag } from '../src/documentLanguage.mjs';
import { placedMessage } from '../src/diagramWarnings.mjs';
import { writeOutputSafely } from '../src/writeOutputSafely.mjs';
import { formatWordCompatibility, runWordCompatibilityCheck } from '../src/wordCheck.mjs';
import { hasLayoutOptions, readConvertOptionsFromEnv } from '../src/envOptions.mjs';

// `--version` answers before anything else, whatever the output format.
if (process.argv.slice(2).includes('--version')) {
  process.stdout.write(`${cliVersion()}\n`);
  process.exit(0);
}

// `-o something.pptx` takes the Pandoc-free deck path (packages/pptx), `-o something.drawio` the draw.io path
// (ADR 0020, Pandoc-free too), and `-o something.md` the way back
// from Word (ADR 0014 §B), both dispatched before anything a .docx export needs.
{
  const argv = process.argv.slice(2);
  const outIndex = argv.findIndex((a) => a === '-o' || a === '--output');
  if (outIndex !== -1 && /\.pptx$/i.test(argv[outIndex + 1] ?? '')) {
    const { runPptxCli } = await import('../src/pptxExport.mjs');
    process.exit(await runPptxCli(argv, process.cwd()));
  }
  if (outIndex !== -1 && /\.drawio$/i.test(argv[outIndex + 1] ?? '')) {
    const { runDrawioCli } = await import('../src/drawioExport.mjs');
    process.exit(await runDrawioCli(argv, process.cwd()));
  }
  if (argv.includes('--check') && !argv.includes('-h') && !argv.includes('--help')) {
    const { runCheckCli } = await import('../src/checkDocx.mjs');
    const { pandocBin, timeoutMs } = readConvertOptionsFromEnv(process.env);
    process.exit(await runCheckCli(argv, process.cwd(), { pandocBin, timeoutMs }));
  }
  if (argv.includes('--merge-into') && !argv.includes('-h') && !argv.includes('--help')) {
    const { runMergeCli } = await import('../src/mergeCli.mjs');
    process.exit(await runMergeCli(argv, process.cwd(), readConvertOptionsFromEnv(process.env)));
  }
  if (outIndex !== -1 && /\.md$|^-$/i.test(argv[outIndex + 1] ?? '') && !argv.includes('-h') && !argv.includes('--help')) {
    const { runDocxToMarkdownCli } = await import('../src/docxToMarkdown.mjs');
    const { pandocBin, timeoutMs } = readConvertOptionsFromEnv(process.env);
    process.exit(await runDocxToMarkdownCli(argv, process.cwd(), { pandocBin, timeoutMs }));
  }
}

const USAGE = `Usage: md2nativedocx <input.md> -o <output.docx|.odt|.pdf|.pptx|.drawio> [options]
       md2nativedocx <input.drawio> -o <output.docx|.odt> [options]
       md2nativedocx <input.docx> -o <output.md> [--images <folder>] [--allow-large-input]
       md2nativedocx <input.docx> --check [--allow-large-input]
       md2nativedocx <edited.docx> --merge-into <original.md> -o <merged.md> [options]

The input is Markdown (.md, .markdown, .mdown, .mkd, .mkdn, Quarto .qmd, R Markdown .Rmd) or a
file holding one diagram: Mermaid (.mmd, .mermaid) or PlantUML (.puml, .plantuml).

A .odt output is for LibreOffice: flowcharts become native, editable shapes and connectors;
other diagram types become a note for now.

A .pdf output is the document in the same styles, diagrams as vector graphics, printed by the
Chrome, Edge or Chromium already installed (MD2NATIVEDOCX_BROWSER gives the path of another).
Images, the table of contents, headers and footers are not in it yet; a warning says so.

A .pptx output is the document as slides, its diagrams as editable shapes: each ## starts one, a
long section goes on over the next ones. A Markdown of diagrams only gives one slide per diagram
and needs no Pandoc. Its own options: md2nativedocx -o x.pptx --help.

A .drawio output is for draw.io (diagrams.net): one page per diagram, its shapes, containers and
attached connectors editable there (flowcharts and the types drawn as flowcharts, for now).
Text outside diagrams is not exported.

A .drawio input gives a document with each of its pages drawn as native, editable shapes and
attached connectors, under a heading with the page's name when there are several. Pictures,
links and hidden elements are left out, and special shapes drawn as rectangles; a warning says
so. draw.io is not needed, and nothing the file names is opened.

A .docx input with a .md output goes the other way, Word to Markdown: tracked changes and
comments become CriticMarkup, and the diagrams md2nativedocx wrote their Mermaid source.
Pictures are written in <output>-images, beside the Markdown; no file there is replaced.
With -o - the Markdown goes to standard output, and pictures only where --images says.
A document that decompresses to more than 50 MB needs --allow-large-input; above 200 MB
it is refused.

--merge-into carries the edits made in Word into the Markdown the document was made from.
What was left alone keeps the original's text to the character, the Mermaid sources included;
the original file is never written to. Changes that cannot be carried are listed, with their
line. Takes --lang, --bibliography, --csl and --sandbox, as given for the .docx.

Options:
  -o, --output <file>   Output .docx, .odt, .pdf, .pptx, .drawio or (from a .docx) .md path (required)
  --slide-level <1-6>   .pptx only: heading level that starts a slide (default 2)
  --diagrams-only       .pptx only: one slide per diagram, the text left out
  --show-source         .pptx only: one slide per diagram, its source beside it
  --reference-doc <file>
                        Word template (.docx) whose styles, page and headers the export uses
                        (a .odt template for a .odt output). The export fails if it is missing.
                        Overrides MD2NATIVEDOCX_REFERENCE_DOC
  --toc                 Add a table of contents. Same as MD2NATIVEDOCX_TOC=1
  --lang <tag>          Document language when the Markdown sets no lang: (a BCP 47 tag such
                        as fr-FR), for Word's spelling and grammar check. Default en-US.
                        Overrides MD2NATIVEDOCX_LANG
  --bibliography <file> Bibliography (.bib, CSL JSON or YAML) for [@key] citations; replaces
                        any the Markdown names. Repeat it for several files
  --csl <file>          Citation style (.csl). Default: Chicago author-date
  --no-smartart         Draw the diagrams that would be SmartArt as shapes. Use it for a document
                        you will merge back with --merge-into: a flowchart's shapes keep its ids,
                        SmartArt only has its texts.
                        Same as MD2NATIVEDOCX_ENABLE_SMARTART=0
  --no-diagram-source   Do not keep each diagram's Mermaid or PlantUML text in the .docx. It is
                        kept by default, unseen in Word, so the Word add-in, .docx to .md and
                        --merge-into read the diagram back as written; it may say more than
                        the drawing (a %% comment). Same as MD2NATIVEDOCX_DIAGRAM_SOURCE=0
  --sandbox             For Markdown you did not write: Pandoc reads no image, local file,
                        URL or network share (images are left out, with a warning), nor a
                        bibliography or style the Markdown names (only --bibliography and
                        --csl). It does not isolate the process or restrict the -o path.
                        Same as MD2NATIVEDOCX_SANDBOX=1
  --merge-into <file>   .docx to .md only: the Markdown the .docx was made from, see above
  --check               .docx only: say whether Markdown can give back all of its content and
                        structure, and otherwise what it cannot, and where. Nothing is written.
                        Exit codes: 0 it can, 1 it cannot, 2 the document could not be checked
  --images <folder>     .docx to .md only: where the pictures go (default <output>-images)
  --allow-large-input   .docx to .md only: read a document that decompresses to more than
                        50 MB (never more than 200 MB)
  --version             Print the CLI version
  -h, --help            Show this help

Exit codes: 0 written (warnings, if any, are in the .log); 1 conversion failed;
2 usage error or the output cannot be written.
`;

function parseArgs(argv) {
  const args = { input: null, output: null, bibliography: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') {
      args.help = true;
    } else if (a === '--sandbox') {
      args.sandbox = true;
    } else if (a === '--toc') {
      args.toc = true;
    } else if (a === '--no-smartart') {
      args.noSmartArt = true;
    } else if (a === '--no-diagram-source') {
      args.noDiagramSource = true;
    } else if (a === '--lang') {
      args.lang = argv[++i];
      if (!args.lang) throw new CliError('Missing value for --lang', 2);
    } else if (a === '--bibliography') {
      const path = argv[++i];
      if (!path) throw new CliError('Missing value for --bibliography', 2);
      args.bibliography.push(path);
    } else if (a === '--csl') {
      args.csl = argv[++i];
      if (!args.csl) throw new CliError('Missing value for --csl', 2);
    } else if (a === '--reference-doc') {
      args.referenceDoc = argv[++i];
      if (!args.referenceDoc) throw new CliError('Missing value for --reference-doc', 2);
    } else if (a === '-o' || a === '--output') {
      args.output = argv[++i];
      if (!args.output) throw new CliError('Missing value for --output', 2);
    } else if (a.startsWith('-')) {
      throw new CliError(`Unknown option: ${a}`, 2);
    } else if (args.input === null) {
      args.input = a;
    } else {
      throw new CliError(`Unexpected argument: ${a}`, 2);
    }
  }
  return args;
}

async function main() {
  const cwd = process.cwd();
  const options = readConvertOptionsFromEnv(process.env);

  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    if (err instanceof CliError) {
      process.stderr.write(`${err.message}\n${USAGE}`);
      process.exit(err.exitCode);
    }
    throw err;
  }
  if (args.sandbox) options.sandbox = true;
  if (args.toc) options.toc = true;
  if (args.noSmartArt) options.smartArt = false;
  if (args.noDiagramSource) options.diagramSource = false;
  if (args.lang !== undefined) options.lang = args.lang;

  if (args.help) {
    process.stdout.write(USAGE);
    process.exit(0);
  }
  // A usage error, like an unknown option: refused before anything is read or written.
  if (options.lang !== undefined && documentLanguageTag(options.lang) === undefined) {
    process.stderr.write(`Invalid document language "${options.lang}" (--lang or MD2NATIVEDOCX_LANG): expected a language tag such as fr-FR.\n`);
    process.exit(2);
  }
  if (!args.input) {
    process.stderr.write(`Missing input file.\n${USAGE}`);
    process.exit(2);
  }
  if (!args.output) {
    process.stderr.write(`Missing output file (-o).\n${USAGE}`);
    process.exit(2);
  }

  // Validate paths (anti path traversal): a path outside the working directory is a usage error (exit 2),
  // as on the .pptx path.
  let input;
  let output;
  try {
    input = resolveSafePath(args.input, cwd);
    output = resolveSafePath(args.output, cwd);
  } catch (err) {
    if (err instanceof CliError) {
      process.stderr.write(`${err.message}\n`);
      process.exit(err.exitCode);
    }
    throw err;
  }
  if (!existsSync(input)) {
    process.stderr.write(`Input file not found: ${args.input}\n`);
    process.exit(1);
  }

  // Checked before converting, so a typo (`-o report.dox`) never leaves a .docx under a wrong name.
  const outputExt = extname(output).toLowerCase();
  if (outputExt !== '.docx' && outputExt !== '.odt' && outputExt !== '.pdf') {
    process.stderr.write(`Unsupported output extension "${extname(output) || '(none)'}": use .docx, .odt, .pdf, .pptx or .drawio.\n`);
    process.exit(2);
  }
  const format = /** @type {'docx' | 'odt' | 'pdf'} */ (outputExt.slice(1));
  // Warnings the CLI itself adds to the export's own (same log, same count).
  const cliWarnings = [];
  try {
    assertNotSameFile(input, output);
    assertDrawioOutput(input, output);
    if (args.referenceDoc !== undefined) {
      if (format === 'pdf') throw new CliError('--reference-doc does not apply to a .pdf output', 2);
      // An explicit template that is missing or of the wrong kind fails the export: a CI must not
      // ship a document silently built without it.
      const referenceDoc = resolveSafePath(args.referenceDoc, cwd);
      if (!existsSync(referenceDoc)) throw new CliError(`Reference document not found: ${args.referenceDoc}`, 2);
      if (extname(referenceDoc).toLowerCase() !== `.${format}`) {
        throw new CliError(`--reference-doc must be a .${format} file for a .${format} output: ${args.referenceDoc}`, 2);
      }
      options.referenceDoc = referenceDoc;
    } else if (process.env.MD2NATIVEDOCX_REFERENCE_DOC && !options.referenceDoc && format !== 'pdf') {
      // The variable stays lenient (the VS Code extension sets it from a setting that may be stale),
      // but never silently.
      cliWarnings.push(`reference document not found, the bundled template was used instead: ${process.env.MD2NATIVEDOCX_REFERENCE_DOC}`);
    }
    // Like the template: inside the working directory, and an export fails rather than ship without it.
    if (args.bibliography.length > 0) {
      options.bibliography = args.bibliography.map((path) => {
        const resolved = resolveSafePath(path, cwd);
        if (!existsSync(resolved)) throw new CliError(`Bibliography not found: ${path}`, 2);
        return resolved;
      });
    }
    if (args.csl !== undefined) {
      const csl = resolveSafePath(args.csl, cwd);
      if (!existsSync(csl)) throw new CliError(`Citation style not found: ${args.csl}`, 2);
      options.csl = csl;
    }
  } catch (err) {
    if (err instanceof CliError) {
      process.stderr.write(`${err.message}\n`);
      process.exit(err.exitCode);
    }
    throw err;
  }
  // A custom reference document wins over page/typography options (spec §2.1, option (a)). Said as an
  // info line, not with the `md2nativedocx: ` prefix that counts as a warning: nothing is wrong with
  // the export, the user should just know.
  if (options.referenceDoc && hasLayoutOptions(options.layout) && format === 'docx') {
    process.stderr.write('md2nativedocx (info): page/typography options are ignored because a custom reference document is set.\n');
  }
  if (format === 'odt' && hasLayoutOptions(options.layout)) {
    process.stderr.write('md2nativedocx (info): page/typography options apply to .docx only; the .odt uses A4 with 2.54 cm margins.\n');
  }
  if (format === 'pdf' && hasLayoutOptions(options.layout)) {
    process.stderr.write('md2nativedocx (info): of the page/typography options, a .pdf takes the page size, orientation and margins.\n');
  }
  // MD2NATIVEDOCX_REFERENCE_DOC names a Word template; a .odt keeps the bundled reference.odt.
  const formatOptions = format === 'odt' && options.referenceDoc && extname(options.referenceDoc).toLowerCase() !== '.odt'
    ? { ...options, referenceDoc: undefined }
    : options;

  let result;
  try {
    result = await convert({ path: input }, { ...formatOptions, cwd, format });
  } catch (err) {
    if (err instanceof ConversionError) {
      process.stderr.write(`md2nativedocx: ${err.message}\n`);
      // `exportService.ts` (VS Code) reads Pandoc's own message, e.g. to tell a missing Pandoc apart.
      if (err.stage === 'pandoc' && err.pandocStderr) process.stderr.write(err.pandocStderr);
      process.exit(1);
    }
    throw err;
  }
  try {
    writeOutputSafely(output, result.document);
  } catch (err) {
    if (err instanceof ConversionError) {
      process.stderr.write(`md2nativedocx: ${err.message}\n`);
      process.exit(2);
    }
    throw err;
  }

  // Surface the diagrams' non-fatal notices: never let a successful export silently hide something the
  // author should know about.
  const warnings = [...cliWarnings, ...result.warnings].map((w) => `md2nativedocx: ${w}`);
  // Notes ask for no change (a correct flowchart drawn as shapes, not SmartArt): shown and logged as info,
  // never in the `Warnings: N` count, so whoever fixes every warning does not touch a correct diagram.
  const notes = result.notes.map(placedMessage);
  const wordCompatibility = format === 'docx' ? runWordCompatibilityCheck(output) : null;
  // The document is already written: a log that cannot be written is reported, not turned into a
  // failed export (exit 0, the document is usable; the warning count is then only on the console).
  let logName = null;
  try {
    logName = basename(writeExportLog({ input, output, warnings, notes, rawStderr: result.pandocStderr, wordCompatibility }));
  } catch (err) {
    if (!(err instanceof ConversionError)) throw err;
    process.stderr.write(`md2nativedocx: the export log could not be written (${err.message}); ${basename(output)} was written.\n`);
  }
  if (warnings.length > 0) {
    process.stdout.write(`Warnings: ${warnings.length}${logName ? ` (see ${logName})` : ''}\n`);
    for (const warning of warnings) process.stderr.write(`${warning}\n`);
  }
  for (const note of notes) process.stderr.write(`md2nativedocx (info): ${note}\n`);
  process.stdout.write(`Wrote ${basename(output)}\n`);
}

/** Write a plain-text log next to the output .docx (same basename, `.log`
 * extension) so a click-right export (no VS Code Problems panel in view) has
 * somewhere durable to point to — spec §10, "surface warnings". Written on
 * every successful export, not just when there are warnings, for a
 * consistent, discoverable location. */
function writeExportLog({ input, output, warnings, notes, rawStderr, wordCompatibility }) {
  const logPath = ['.docx', '.odt', '.pdf'].includes(extname(output).toLowerCase())
    ? output.slice(0, -extname(output).length) + '.log'
    : `${output}.log`;
  const lines = [
    'md2nativedocx export log',
    `Date: ${new Date().toISOString()}`,
    `Input: ${input}`,
    `Output: ${output}`,
    `Warnings: ${warnings.length}`,
    '',
  ];
  if (warnings.length > 0) {
    lines.push(...warnings.map((w) => `- ${w.replace(/^md2nativedocx:\s*(warning:\s*)?/, '')}`), '');
  } else {
    lines.push('No warnings.', '');
  }
  if (notes.length > 0) {
    lines.push('Notes (nothing to fix):', ...notes.map((n) => `- ${n}`), '');
  }
  if (extname(output).toLowerCase() !== '.pdf') lines.push('--- Word compatibility check ---', ...formatWordCompatibility(wordCompatibility), '');
  if (rawStderr && rawStderr.trim().length > 0) {
    lines.push('--- Raw Pandoc/tool output ---', rawStderr.trimEnd(), '');
  }
  writeOutputSafely(logPath, lines.join('\n'));
  return logPath;
}

main().catch((err) => {
  process.stderr.write(`md2nativedocx: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
