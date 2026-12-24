/**
 * `.drawio` branch of the CLI (`md2nativedocx doc.md -o doc.drawio`, ADR 0020): one draw.io page per diagram,
 * all in one file.
 *
 * Pandoc is not involved: `@md2nativedocx/core` draws each diagram as draw.io cells (`renderDiagramDrawio`) and
 * assembles the pages (`buildDrawioFile`). The diagram blocks are found as for a deck (`extractMermaidBlocks`
 * of `@md2nativedocx/pptx`: ```` ```mermaid ````, ```` ```plantuml ````, each named after the heading before
 * it). Text outside diagrams is not part of a `.drawio`, and the CLI says so.
 */

import { existsSync, readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { CliError, assertNotSameFile, resolveSafePath } from './cliSupport.mjs';
import { ConversionError } from './convert.mjs';
import { writeOutputSafely } from './writeOutputSafely.mjs';
import { diagramFileLanguage, markdownOfFile } from './inputFiles.mjs';

const USAGE = `Usage: md2nativedocx <input.md|input.mmd|input.puml> -o <output.drawio>

One draw.io page per diagram (flowcharts, the types drawn as flowcharts, class, state, ER and
sequence diagrams, for now; any other type gives a page with a note). Each page is named after the diagram's title, or the heading
before it. Text outside diagrams is not exported.
`;

function parseDrawioArgs(argv) {
  const args = { input: null, output: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-o' || a === '--output') {
      args.output = argv[++i];
      if (!args.output) throw new CliError('Missing value for --output', 2);
    } else if (a === '--sandbox') {
      // Accepted like for .docx/.odt, and nothing to do: a .drawio is built without Pandoc and reads no file
      // but the input.
    } else if (a === '-h' || a === '--help') {
      args.help = true;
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

/**
 * The `.drawio` file for a Markdown document (or a diagram file's text, already wrapped by `markdownOfFile`).
 * Pure apart from importing the packages: no file is read or written here.
 * @param {string} markdown
 * @param {{ fallbackName?: string }} [options] page name for a diagram with neither a title nor a heading
 * @returns {Promise<{ document: string, warnings: string[], pageCount: number }>}
 */
export async function exportDrawio(markdown, options = {}) {
  const { extractMermaidBlocks } = await import('@md2nativedocx/pptx');
  const { renderDiagramDrawio, buildDrawioFile, drawioNotePage, DiagramTooLargeError } = await import('@md2nativedocx/core');
  const blocks = extractMermaidBlocks(markdown);
  const warnings = [];
  const pages = blocks.map((block, i) => {
    const fallbackPageName = block.title ?? (blocks.length === 1 && options.fallbackName ? options.fallbackName : `Diagram ${i + 1}`);
    const where = `diagram ${i + 1} (${fallbackPageName})`;
    try {
      const rendered = renderDiagramDrawio(block.text, { fallbackPageName });
      warnings.push(...rendered.metadata.warnings.map((w) => `${where}: ${w}`));
      return rendered.page;
    } catch (err) {
      if (!(err instanceof DiagramTooLargeError)) throw err;
      warnings.push(`${where}: ${err.message}`);
      return drawioNotePage(`This diagram was not converted: ${err.message}.`, fallbackPageName);
    }
  });
  return { document: buildDrawioFile(pages), warnings, pageCount: pages.length };
}

/** Run the `.drawio` export; resolves to the process exit code. */
export async function runDrawioCli(argv, cwd) {
  try {
    const args = parseDrawioArgs(argv);
    if (args.help) {
      process.stdout.write(USAGE);
      return 0;
    }
    if (!args.input) throw new CliError('Missing input file.', 2);
    const input = resolveSafePath(args.input, cwd);
    const output = resolveSafePath(args.output, cwd);
    if (!existsSync(input)) throw new CliError(`Input file not found: ${args.input}`, 1);
    assertNotSameFile(input, output);

    const text = readFileSync(input, 'utf8');
    const isDiagramFile = diagramFileLanguage(input) !== undefined;
    const result = await exportDrawio(markdownOfFile(text, input), { fallbackName: basename(input, extname(input)) });
    if (result.pageCount === 0) {
      // Exit 1, as the deck does for the same case: the input is valid, it has nothing to convert.
      throw new CliError(`No diagram in ${args.input}: a .drawio file holds diagrams only (\`\`\`mermaid or \`\`\`plantuml blocks).`, 1);
    }
    try {
      writeOutputSafely(output, result.document);
    } catch (err) {
      if (err instanceof ConversionError) throw new CliError(`md2nativedocx: ${err.message}`, 2);
      throw err;
    }
    writeDrawioLog(input, output, result.warnings, result.pageCount);
    if (result.warnings.length > 0) {
      process.stdout.write(`Warnings: ${result.warnings.length}\n`);
      for (const w of result.warnings) process.stderr.write(`md2nativedocx: ${w}\n`);
    }
    // Not a warning (nothing is wrong): whoever converts a whole document should know where its text went.
    if (!isDiagramFile) process.stderr.write('md2nativedocx (info): only the diagrams are in the .drawio; the rest of the Markdown is not.\n');
    process.stdout.write(`Wrote ${basename(output)} (${result.pageCount} page${result.pageCount === 1 ? '' : 's'})\n`);
    return 0;
  } catch (err) {
    if (err instanceof CliError) {
      process.stderr.write(`${err.message}\n`);
      return err.exitCode;
    }
    process.stderr.write(`md2nativedocx: drawio export failed: ${err instanceof Error ? err.message : String(err)}\n`);
    return 1;
  }
}

/** Plain-text log next to the file (`doc.drawio` -> `doc.log`), same header as the other exports' logs, so the
 * VS Code extension reads the warning count the same way. */
function writeDrawioLog(input, output, warnings, pageCount) {
  const logPath = output.slice(0, -extname(output).length) + '.log';
  const lines = [
    'md2nativedocx export log',
    `Date: ${new Date().toISOString()}`,
    `Input: ${input}`,
    `Output: ${output}`,
    `Warnings: ${warnings.length}`,
    '',
    ...(warnings.length > 0 ? warnings.map((w) => `- ${w}`) : ['No warnings.']),
    '',
    `Pages: ${pageCount}`,
    '',
  ];
  writeOutputSafely(logPath, lines.join('\n'));
}
