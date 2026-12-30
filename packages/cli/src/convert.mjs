/**
 * `convert()`: Markdown in, finished `.docx` (or `.odt`, or `.pdf`) bytes out (docs/specs/01-v2-engine-spec.md §6,
 * ADR 0012; `.odt`: ADR 0013; `.pdf`: ADR 0022, `pdf.mjs`; `.drawio`: ADR 0020, `drawioDocument.mjs`). A `.drawio`
 * file is a source too (ADR 0017, `drawioSource.mjs`).
 *
 * The library entry point of `@md2nativedocx/cli`, and what `bin/md2nativedocx.mjs` itself calls. It owns
 * the whole document path: reference document build, Pandoc with the Lua filter (which renders each
 * ```mermaid block through `renderDiagram()`), post-processing, SmartArt and chart part injection. It
 * lives here and not in `core` because it runs Pandoc (AGENTS.md: core knows nothing about Pandoc).
 *
 * Behavior comes from {@link ConvertOptions} only. Every inherited `MD2NATIVEDOCX_*` variable is removed
 * from the environment Pandoc and the filter see, then the ones the filter and the bridge read are set from
 * the options, so a host process's environment cannot change a conversion behind its caller's back. The
 * variables remain the CLI's interface (`envOptions.mjs` reads them).
 *
 * `format: 'odt'` hands Pandoc the derived `opendocument` template and the project's `reference.odt`
 * (`assets/`, built by `scripts/build-odt-assets.mjs`), and the filter draws each flowchart as native
 * ODF shapes. Nothing touches the `.odt` Pandoc writes (AGENTS.md rule 7). Page and typography options,
 * SmartArt, charts and the emoji font are `.docx` features and do not apply.
 *
 * Security (AGENTS.md): Pandoc runs through `execFile` with an argument array (rule 4); every file is written
 * in a fresh temporary directory removed afterwards; the post-processing is the rule 7 allowlist.
 * For Markdown from an untrusted source, `sandbox` stops Pandoc from reading images, local files, URLs and
 * network shares (a network-share image can leak the Windows user's NTLM hash; TODO R3.5). Pandoc 3.1.3's
 * `--sandbox` does not stop citeproc, so under it the filter (citations.lua) also drops the bibliography and
 * citation style the document names, keeping only `bibliography` and `csl` given here.
 */

import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, delimiter, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { postProcessDocx, injectSmartArtParts, injectChartParts, injectDiagramSourceParts } from './docxFiles.mjs';
import { markCriticMarkup } from './criticMarkup.mjs';
import { withDollarDelimiters } from './texDelimiters.mjs';
import { rewriteQuartoDiagramCells } from './quartoFences.mjs';
import { closeMermaidFences, unclosedFenceDiagnostics } from './unclosedFences.mjs';
import { diagramDiagnostics, findDiagramFences, formatDiagnostic } from './diagramWarnings.mjs';
import { documentLanguageTag } from './documentLanguage.mjs';
import { diagramFileLanguage, isDrawioPath, isMarkdownPath, markdownOfFile } from './inputFiles.mjs';
import { HEADER_FOOTER_KEYS, headerFooterPlan } from './headerFooter.mjs';
import {
  buildReferenceDoc,
  resolveMaxDrawingExtentEmu,
  resolveLandscapeExtentEmu,
  resolvePageSize,
  resolveMargins,
} from './referenceDocBuilder.mjs';

/** A conversion that produced no document. `stage` says where it stopped. */
export class ConversionError extends Error {
  /**
   * @param {string} message
   * @param {{ stage: 'setup' | 'pandoc' | 'postprocess' | 'print' | 'write', pandocStderr?: string, cause?: unknown }} details
   */
  constructor(message, { stage, pandocStderr = '', cause } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'ConversionError';
    this.stage = stage;
    this.pandocStderr = pandocStderr;
  }
}

// Custom reference.docx (Word's current default look: Aptos font scheme, modern "Office" theme colors,
// non-bold flat heading hierarchy) instead of Pandoc's own bundled default, which is still the original
// 2007-2010 Office theme. See packages/cli/assets/README.md for how it was built and what it changes.
// `src/` and `bin/` are at the same depth, so this also holds in the VS Code extension's vendored bundle.
const DEFAULT_REFERENCE_DOC = fileURLToPath(new URL('../assets/reference.docx', import.meta.url));
// The `.odt` pair (ADR 0013): the project's own reference.odt (A4, 2.54 cm margins, diagram markers) and
// Pandoc's opendocument template plus the diagram-styles loop. See packages/cli/assets/README.md.
const DEFAULT_REFERENCE_ODT = fileURLToPath(new URL('../assets/reference.odt', import.meta.url));
/** The template of a deck of slides (ADR 0019). Found from here, not from `deck/`: a bundled CLI is one file beside `assets/`. */
const REFERENCE_PPTX = fileURLToPath(new URL('../assets/reference.pptx', import.meta.url));
const ODT_TEMPLATE = fileURLToPath(new URL('../assets/md2nativedocx.opendocument', import.meta.url));

/**
 * Where @md2nativedocx/pandoc-filter lands varies with how the CLI was deployed (npm workspace, nested or
 * flat install, the VS Code extension's vendored copy). import.meta.resolve() is Node's own resolution
 * algorithm, so it finds it in every case without guessing directory depths.
 */
function resolveFilterPath() {
  try {
    return fileURLToPath(import.meta.resolve('@md2nativedocx/pandoc-filter/md2nativedocx.lua'));
  } catch (err) {
    throw new ConversionError(`could not locate @md2nativedocx/pandoc-filter: ${errorMessage(err)}`, { stage: 'setup', cause: err });
  }
}

function errorMessage(err) {
  return err instanceof Error ? err.message : String(err);
}

/** `MD2NATIVEDOCX_NATIVE_CHARTS` as the bridge reads it, or `null` for charts off. */
function nativeChartsEnv(setting) {
  if (setting === undefined || setting === true) return '1';
  if (setting === false || (Array.isArray(setting) && setting.length === 0)) return null;
  return setting.join(',');
}

/** The environment Pandoc runs with: the caller's, minus `MD2NATIVEDOCX_*`, plus what `options` says. */
function pandocEnvironment(options, { smartArtDir, chartDir, sourceDir = null, maxDrawingExtentEmu, landscape, citations }) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('MD2NATIVEDOCX_')));
  // citations.lua reads it: under the sandbox, no bibliography or style the document names is read.
  if (options.sandbox) env.MD2NATIVEDOCX_SANDBOX = '1';
  // The document language when the Markdown sets none. The filter sets it only after choosing the writing
  // direction from the document's own `lang:` (md2nativedocx.lua, `direction_filter`), so this default never
  // turns a document right to left. The tag is validated: nothing else reaches the filter.
  const lang = requestedLanguage(options);
  if (lang !== undefined) env.MD2NATIVEDOCX_LANG = lang;
  if (citations.bibliography.length > 0) env.MD2NATIVEDOCX_BIBLIOGRAPHY = citations.bibliography.join(delimiter);
  if (citations.csl !== undefined) env.MD2NATIVEDOCX_CSL = citations.csl;
  if (smartArtDir) env.MD2NATIVEDOCX_SMARTART_DIR = smartArtDir;
  if (sourceDir) env.MD2NATIVEDOCX_SOURCE_DIR = sourceDir;
  if (options.smartArtStyle !== undefined) env.MD2NATIVEDOCX_SMARTART_STYLE = options.smartArtStyle;
  if (options.smartArtDrawing === false) env.MD2NATIVEDOCX_SMARTART_DRAWING = '0';
  if (chartDir) {
    env.MD2NATIVEDOCX_CHART_DIR = chartDir;
    env.MD2NATIVEDOCX_NATIVE_CHARTS = nativeChartsEnv(options.nativeCharts);
  }
  // md2nativedocx.lua needs it on Windows (no shebang handling there, so it cannot run a bare .mjs). Our
  // own interpreter is always Node: a system Node, or the VS Code extension's Electron run as Node.
  env.MD2NATIVEDOCX_NODE_BIN = options.nodeBin ?? process.execPath;
  // The page's own text width, whatever cap a drawing has: the filter fits the tables of list items to it.
  if (maxDrawingExtentEmu) env.MD2NATIVEDOCX_TEXT_WIDTH_CX = String(Math.round(maxDrawingExtentEmu.cx));
  // An explicit drawing cap wins over the page-derived one (e.g. a diagram meant for a half-width cell).
  const cx = options.maxDrawingCx ?? (maxDrawingExtentEmu ? Math.round(maxDrawingExtentEmu.cx) : undefined);
  const cy = options.maxDrawingCy ?? (maxDrawingExtentEmu ? Math.round(maxDrawingExtentEmu.cy) : undefined);
  if (cx !== undefined) env.MD2NATIVEDOCX_MAX_DRAWING_CX = String(cx);
  if (cy !== undefined) env.MD2NATIVEDOCX_MAX_DRAWING_CY = String(cy);
  // The bridge needs the landscape area even with the option off, to say when it would make text readable.
  if (landscape?.diagramExtentEmu) {
    env.MD2NATIVEDOCX_LANDSCAPE_CX = String(Math.round(landscape.diagramExtentEmu.cx));
    env.MD2NATIVEDOCX_LANDSCAPE_CY = String(Math.round(landscape.diagramExtentEmu.cy));
  }
  if (landscape?.tables) env.MD2NATIVEDOCX_LANDSCAPE_TABLES = '1';
  if (landscape?.diagrams && landscape.diagramExtentEmu) env.MD2NATIVEDOCX_LANDSCAPE_DIAGRAMS = '1';
  const landscapeGeometry = landscape?.geometry;
  if (landscapeGeometry) {
    env.MD2NATIVEDOCX_PAGE_W_TWIPS = String(landscapeGeometry.pgSize.w);
    env.MD2NATIVEDOCX_PAGE_H_TWIPS = String(landscapeGeometry.pgSize.h);
    env.MD2NATIVEDOCX_MARGIN_TOP_TWIPS = String(landscapeGeometry.margins.top);
    env.MD2NATIVEDOCX_MARGIN_RIGHT_TWIPS = String(landscapeGeometry.margins.right);
    env.MD2NATIVEDOCX_MARGIN_BOTTOM_TWIPS = String(landscapeGeometry.margins.bottom);
    env.MD2NATIVEDOCX_MARGIN_LEFT_TWIPS = String(landscapeGeometry.margins.left);
  }
  return env;
}

/**
 * `options.bibliography` and `options.csl` as absolute paths (relative ones resolve from `cwd`, like Pandoc's
 * own). A file that does not exist, or a path holding the separator the filter splits the list on, stops the
 * conversion: the caller asked for something this cannot honour.
 * @returns {{ bibliography: string[], csl: string | undefined }}
 */
function citationFiles(options, cwd) {
  const given = options.bibliography === undefined ? [] : [options.bibliography].flat();
  const check = (path, what) => {
    if (typeof path !== 'string' || path === '') {
      throw new ConversionError(`invalid ${what} path ${JSON.stringify(path)}`, { stage: 'setup' });
    }
    const absolute = resolve(cwd, path);
    if (absolute.includes(delimiter)) {
      throw new ConversionError(`${what} path must not contain "${delimiter}": ${path}`, { stage: 'setup' });
    }
    if (!existsSync(absolute)) throw new ConversionError(`${what} not found: ${path}`, { stage: 'setup' });
    return absolute;
  };
  return {
    bibliography: given.map((path) => check(path, 'bibliography')),
    csl: options.csl === undefined ? undefined : check(options.csl, 'citation style'),
  };
}

/**
 * What the filter and the bridge need for landscape sections. A caller's own drawing cap says where its
 * diagrams go, so it also rules out moving them to a landscape page. The filter's "back to portrait"
 * paragraphs need the document's actual page geometry.
 */
function landscapeSettings(options, layout) {
  const capped = options.maxDrawingCx !== undefined || options.maxDrawingCy !== undefined;
  const tables = layout.landscapeTables === true;
  const diagrams = layout.landscapeDiagrams === true;
  return {
    tables,
    diagrams,
    diagramExtentEmu: capped ? null : resolveLandscapeExtentEmu(layout),
    geometry:
      tables || diagrams
        ? { pgSize: resolvePageSize(layout.pageSize, layout.orientation), margins: resolveMargins(layout.margins, layout.marginsCustomCm) }
        : null,
  };
}

/**
 * What to tell someone without Pandoc. The VS Code extension recognises its start (`Pandoc failed (exit ENOENT)`).
 * @param {string} bin
 */
export function pandocMissingMessage(bin) {
  return `Pandoc failed (exit ENOENT): ${bin} was not found; install Pandoc 3.1.3 or later (https://pandoc.org/installing.html), or set MD2NATIVEDOCX_PANDOC_BIN`;
}

/**
 * Why Pandoc failed. Exit 97 is a data file it could not find: under `--sandbox`, a Pandoc built without its data files
 * inside it (Debian's and Ubuntu's package) may not read its own, and writes no document at all.
 * @param {string} bin @param {string[]} args @param {string | number | null | undefined} code
 */
export function pandocFailureMessage(bin, args, code) {
  if (code === 'ENOENT') return pandocMissingMessage(bin);
  const message = `Pandoc failed (exit ${code ?? '?'})`;
  if (code !== 97 || !args.includes('--sandbox')) return message;
  return `${message}: this Pandoc cannot write a document in sandbox mode, because its package (Debian's or Ubuntu's) keeps its data files outside the program; install the official release (https://pandoc.org/installing.html), or set MD2NATIVEDOCX_PANDOC_BIN to it`;
}

function runPandoc(bin, args, { cwd, env, timeoutMs }) {
  return new Promise((resolvePromise, reject) => {
    // `timeout: 0` (the default) means no limit. On expiry Node kills Pandoc; a bridge process the filter
    // spawned ends on its own once its stdin closes.
    const execOptions = { cwd, env, maxBuffer: 64 * 1024 * 1024, timeout: timeoutMs ?? 0 };
    execFile(bin, args, execOptions, (err, _stdout, stderr) => {
      if (err) {
        if (err.killed && timeoutMs) {
          reject(new ConversionError(`Pandoc timed out after ${timeoutMs} ms`, { stage: 'pandoc', pandocStderr: stderr ?? '', cause: err }));
          return;
        }
        reject(new ConversionError(pandocFailureMessage(bin, args, err.code), { stage: 'pandoc', pandocStderr: stderr ?? '', cause: err }));
      } else {
        resolvePromise(stderr ?? '');
      }
    });
  });
}

/**
 * Everything worth reporting about a finished conversion, in document order: what the front matter asked that
 * could not be done (`setupWarnings`), unclosed fences found in the
 * source before Pandoc ran, then the lines this project wrote to stderr (parser warnings, SmartArt or chart
 * failures, from each bridge run the Lua filter spawned), each tied to its diagram, then the images the
 * sandbox left out. The bridge's notes (a correct flowchart drawn as shapes, not SmartArt) come apart, in
 * `notes`. Pandoc's own diagnostics share the stream but are not ours to count.
 * @returns {{ diagnostics: Array<import('./convert.d.mts').ConversionDiagnostic>, warnings: string[], notes: Array<import('./convert.d.mts').ConversionDiagnostic> }}
 */
function conversionDiagnostics(source, pandocStderr, options, setupWarnings = []) {
  const text = sourceText(source);
  const fromDiagrams = diagramDiagnostics(pandocStderr, text === undefined ? undefined : closeMermaidFences(text).text);
  const diagnostics = [
    ...setupWarnings.map((message) => ({ message })),
    ...(text === undefined ? [] : unclosedFenceDiagnostics(text)),
    ...fromDiagrams.warnings,
    ...sandboxWarnings(pandocStderr, options).map((message) => ({ message })),
    ...citationWarnings(pandocStderr).map((message) => ({ message })),
  ];
  return { diagnostics, warnings: diagnostics.map(formatDiagnostic), notes: fromDiagrams.notes };
}

/** The Markdown text (a diagram file's in its fence, `inputFiles.mjs`), or `undefined` when the file cannot be read. */
function sourceText(source) {
  try {
    return typeof source === 'string' ? source : markdownOfFile(readFileSync(source.path, 'utf8'), source.path);
  } catch {
    // An unreadable input is Pandoc's error to report with its own message; locating warnings is only advisory.
    return undefined;
  }
}

/**
 * The Markdown as Pandoc should read it: Quarto diagram cells (```` ```{mermaid} ````) rewritten, CriticMarkup
 * delimiters marked for the filter, `\(…\)` and `\[…\]` formulas between dollars, a ```mermaid fence left open closed. Only the last may add a line, and where a
 * blank one can give it its place it does not.
 * @param {string} text
 */
function prepareMarkdown(text) {
  return markCriticMarkup(withDollarDelimiters(closeMermaidFences(rewriteQuartoDiagramCells(text)).text));
}

/**
 * Where Pandoc reads from: the given file, or the text written to `work/input.md`. A file that
 * `prepareMarkdown` changes, or a diagram file (put in its fence), is read and rewritten into `work/`, under the
 * same extension for a Markdown file and as `.md` for a diagram file, so the reader stays right; image paths are
 * resolved from `cwd`, not from the input's folder, so moving the text does not move them.
 */
function inputFile(source, work) {
  if (typeof source !== 'string') {
    const text = sourceText(source);
    // An unreadable file is still handed to Pandoc, which reports it in its own words.
    if (text === undefined) return source.path;
    const prepared = prepareMarkdown(text);
    const isDiagramFile = diagramFileLanguage(source.path) !== undefined;
    if (prepared === text && !isDiagramFile) return source.path;
    const copyPath = join(work, `input${isDiagramFile ? '.md' : extname(source.path)}`);
    writeFileSync(copyPath, prepared, 'utf8');
    return copyPath;
  }
  const inputPath = join(work, 'input.md');
  writeFileSync(inputPath, prepareMarkdown(source), 'utf8');
  return inputPath;
}

/**
 * `options.lang` as the tag to write, `undefined` when unset. A value that is not a language tag stops the
 * conversion: the caller asked for something this cannot honour.
 */
function requestedLanguage(options) {
  if (options.lang === undefined) return undefined;
  const tag = documentLanguageTag(options.lang);
  if (tag === undefined) {
    throw new ConversionError(`invalid document language ${JSON.stringify(options.lang)}; expected a language tag such as fr-FR`, { stage: 'setup' });
  }
  return tag;
}

/** Pandoc's reader, table-of-contents and sandbox arguments, shared by both formats. */
/**
 * Every Markdown table full width, its columns in proportion to the dashes of its `|---|` line: Pandoc gives
 * relative widths to a table with a line longer than `--columns`, and leaves the others to the reader's
 * automatic layout, which Word on the web shrinks until words break (« Responsabl/e »). The same rule in the
 * browser engine (`readRequest`, packages/web/src/engine.mjs): keep the two in step. Only Markdown is read
 * with it; nothing written as Markdown is, since `--columns` also wraps the text Pandoc writes.
 */
const TABLE_WIDTH_ARGS = ['--columns=1'];

function commonPandocArgs(inputPath, options) {
  const args = [];
  // Pandoc picks its reader from the extension and knows neither `.qmd` nor `.Rmd` (Pandoc Markdown plus front
  // matter and code chunks) nor every spelling of `.md`: a Markdown file is named as such (`inputFiles.mjs`).
  if (isMarkdownPath(inputPath)) args.push('--from', 'markdown', ...TABLE_WIDTH_ARGS);
  const tocDepth = Math.min(4, Math.max(2, Math.round(options.tocDepth ?? 3)));
  if (options.toc) args.push('--toc', `--toc-depth=${tocDepth}`);
  // Pandoc reads only the files named on its command line (input, reference document, template): no image,
  // no URL, no network share. Filters are not restricted by it; this project's filter reads no file.
  if (options.sandbox) args.push('--sandbox');
  return args;
}

/**
 * Under `sandbox`, one warning per image Pandoc left out, so the user knows why it is missing. Pandoc says
 * `[WARNING] Could not fetch resource <path>: ...`; the path comes from the Markdown and is only echoed.
 */
function sandboxWarnings(stderrText, options) {
  if (!options.sandbox) return [];
  const seen = new Set();
  for (const line of stderrText.split(/\r?\n/)) {
    const m = /^\[WARNING\] Could not fetch resource (.+?): /.exec(line);
    if (m && m[1]) seen.add(m[1]);
  }
  return [...seen].map((src) => `image not embedded (sandbox mode reads no image, file or URL): ${src}`);
}

/**
 * One warning per citation key citeproc found in no bibliography. Pandoc says `[WARNING] Citeproc: citation
 * <key> not found`; the key comes from the Markdown and is only echoed.
 */
function citationWarnings(stderrText) {
  const seen = new Set();
  for (const line of stderrText.split(/\r?\n/)) {
    const m = /^\[WARNING\] Citeproc: citation (.+) not found$/.exec(line.trim());
    if (m && m[1]) seen.add(m[1]);
  }
  return [...seen].map((key) => `citation not found in the bibliography: ${key}`);
}

const HEADER_FOOTER_KEY_LINE = new RegExp(`^\\s*(?:${HEADER_FOOTER_KEYS.join('|')})\\s*:`, 'm');

/**
 * The front matter's header and footer variables (ADR 0021: `headertext`, `footertext`, `page-numbering`,
 * `titlepage`) and `lang`, read by Pandoc itself (`meta-json`, as plain text) before the reference document is
 * built from them. Only when one of the keys is written in the source: otherwise no second Pandoc run, and `{}`.
 * @returns {Promise<Record<string, unknown>>}
 */
async function headerFooterMeta(inputPath, options, cwd, work) {
  let text;
  try {
    text = readFileSync(inputPath, 'utf8');
  } catch {
    return {}; // Pandoc reports an unreadable input in its own words on the main run.
  }
  if (!HEADER_FOOTER_KEY_LINE.test(text)) return {};
  const template = join(work, 'meta.plain');
  const out = join(work, 'meta.json');
  writeFileSync(template, '$meta-json$', 'utf8');
  const args = [inputPath, '-t', 'plain', '--template', template, '-o', out, ...commonPandocArgs(inputPath, { ...options, toc: false })];
  await runPandoc(options.pandocBin ?? 'pandoc', args, { cwd, env: process.env, timeoutMs: options.timeoutMs });
  const meta = JSON.parse(readFileSync(out, 'utf8'));
  return meta !== null && typeof meta === 'object' && !Array.isArray(meta) ? meta : {};
}

/** Whether the front matter asked for any header or footer variable. */
function asksHeaderFooter(meta) {
  return HEADER_FOOTER_KEYS.some((key) => meta[key] !== undefined);
}

/**
 * The `.odt` path: Pandoc writes the whole package, nothing is done to it afterwards (rule 7).
 * `automaticStyles`: those of drawings already in the source (`convertDrawioFile`), for the template.
 */
async function convertOdt(source, options, automaticStyles = []) {
  const filterPath = resolveFilterPath();
  const cwd = options.cwd ?? process.cwd();
  const referenceDoc = options.referenceDoc ?? DEFAULT_REFERENCE_ODT;
  if (!existsSync(referenceDoc)) {
    throw new ConversionError(`reference document not found: ${referenceDoc}`, { stage: 'setup' });
  }
  if (extname(referenceDoc).toLowerCase() !== '.odt') {
    throw new ConversionError(`a .odt output needs a .odt reference document, got ${referenceDoc}`, { stage: 'setup' });
  }
  const citations = citationFiles(options, cwd);
  const work = mkdtempSync(join(tmpdir(), 'md2nativedocx-convert-'));
  try {
    const inputPath = inputFile(source, work);
    const outputPath = join(work, 'output.odt');
    const setupWarnings = asksHeaderFooter(await headerFooterMeta(inputPath, options, cwd, work))
      ? ['headertext, footertext, page-numbering and titlepage are not written in a .odt yet; the page is numbered as usual']
      : [];
    const pandocArgs = [inputPath, '-o', outputPath, '--lua-filter', filterPath, '--template', ODT_TEMPLATE, '--reference-doc', referenceDoc];
    pandocArgs.push(...commonPandocArgs(inputPath, options));
    if (automaticStyles.length > 0) {
      // A template variable, written as it is; JSON is YAML, which a defaults file is.
      const defaultsPath = join(work, 'defaults.yaml');
      writeFileSync(defaultsPath, JSON.stringify({ variables: { 'md2n-automatic-styles': automaticStyles } }), 'utf8');
      pandocArgs.push('--defaults', defaultsPath);
    }
    // Diagrams are scaled to fit the bundled reference.odt's text area (A4, 2.54 cm margins), less the room
    // a heading needs above a page-tall diagram.
    const env = pandocEnvironment(
      { ...options, smartArtStyle: undefined, smartArtDrawing: undefined },
      { smartArtDir: null, chartDir: null, maxDrawingExtentEmu: resolveMaxDrawingExtentEmu({ pageSize: 'A4' }), landscape: null, citations },
    );
    const pandocStderr = await runPandoc(options.pandocBin ?? 'pandoc', pandocArgs, { cwd, env, timeoutMs: options.timeoutMs });
    return { document: readFileSync(outputPath), ...conversionDiagnostics(source, pandocStderr, options, setupWarnings), pandocStderr };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/**
 * The `.pdf` path (ADR 0022): the live preview's page, printed by the installed browser. The diagrams are drawn in
 * this process, not by the Lua filter's bridge, so their problems come from the engine rather than from stderr.
 */
async function convertToPdf(source, options) {
  const cwd = options.cwd ?? process.cwd();
  const lang = requestedLanguage(options);
  const citations = citationFiles(options, cwd);
  const { convertPdf, pdfTitle } = await import('./pdf.mjs');
  const env = pandocEnvironment(options, { smartArtDir: null, chartDir: null, maxDrawingExtentEmu: null, landscape: null, citations });
  const markdown = typeof source === 'string' ? source : sourceText(source);
  if (markdown === undefined) throw new ConversionError(`the input cannot be read: ${source.path}`, { stage: 'setup' });
  const context = { cwd, env, filterPath: resolveFilterPath(), title: pdfTitle(source), lang };
  const { document, diagnostics: found, notes, pandocStderr } = await convertPdf(closeMermaidFences(markdown).text, options, context);
  const diagnostics = [...found, ...conversionDiagnostics(source, pandocStderr, options).diagnostics];
  return { document, diagnostics, warnings: diagnostics.map(formatDiagnostic), notes, pandocStderr };
}

/**
 * The `.pptx` path: a Markdown of diagrams only is a deck of diagrams (ADR 0010, no Pandoc); any other is laid out as
 * slides that Pandoc writes (ADR 0019, `deck/markdownDeck.mjs`).
 */
async function convertToPptx(source, options) {
  const text = sourceText(source);
  if (text === undefined) throw new ConversionError(`the input cannot be read: ${source.path}`, { stage: 'setup' });
  const markdown = closeMermaidFences(rewriteQuartoDiagramCells(text)).text;
  const title = typeof source === 'string' ? undefined : basename(source.path);
  const { exportPptx, holdsOnlyDiagrams, PptxConversionError } = await import('@md2nativedocx/pptx');
  if (options.diagramsOnly || options.showSource || holdsOnlyDiagrams(markdown)) {
    try {
      const deck = await exportPptx(markdown, { ...(title ? { title } : {}), showSource: options.showSource === true });
      const diagnostics = [...unclosedFenceDiagnostics(text).map(formatDiagnostic), ...deck.warnings].map((message) => ({ message }));
      return { document: deck.buffer, slideCount: deck.slideCount, diagnostics, warnings: diagnostics.map((d) => d.message), notes: [], pandocStderr: '' };
    } catch (err) {
      if (err instanceof PptxConversionError) throw new ConversionError(err.message, { stage: 'setup', cause: err });
      throw err;
    }
  }
  const cwd = options.cwd ?? process.cwd();
  const env = pandocEnvironment(options, { smartArtDir: null, chartDir: null, maxDrawingExtentEmu: null, landscape: null, citations: citationFiles(options, cwd) });
  const { convertDeck } = await import('./deck/markdownDeck.mjs');
  const deck = await convertDeck(prepareMarkdown(text), options, { cwd, env, filterPath: resolveFilterPath(), referenceDeck: REFERENCE_PPTX });
  const fences = findDiagramFences(markdown);
  const placed = deck.problems.map(({ message, diagram }) => {
    const fence = diagram !== undefined && fences.length === deck.diagramCount ? fences[diagram - 1] : undefined;
    return { message, ...(diagram !== undefined ? { diagram } : {}), ...(fence ? { language: fence.language, line: fence.line } : {}) };
  });
  const diagnostics = [...conversionDiagnostics(source, deck.pandocStderr, options).diagnostics, ...placed];
  return { document: deck.document, slideCount: deck.slideCount, diagnostics, warnings: diagnostics.map(formatDiagnostic), notes: deck.notes, pandocStderr: deck.pandocStderr };
}

/**
 * The `.drawio` path (ADR 0020): one page per diagram, the text around them left out. No Pandoc and no file read but
 * the source, so nothing in the Markdown can name one.
 */
async function convertToDrawio(source) {
  const markdown = sourceText(source);
  if (markdown === undefined) throw new ConversionError(`the input cannot be read: ${source.path}`, { stage: 'setup' });
  const { extractMermaidBlocks } = await import('@md2nativedocx/pptx');
  const { drawioDocument } = await import('./drawioDocument.mjs');
  const closed = closeMermaidFences(markdown).text;
  const blocks = extractMermaidBlocks(closed);
  if (blocks.length === 0) {
    throw new ConversionError('no diagram in the Markdown: a .drawio file holds diagrams only (```mermaid or ```plantuml blocks)', { stage: 'setup' });
  }
  const fallbackName = typeof source === 'string' ? undefined : basename(source.path, extname(source.path));
  const { document, problems } = drawioDocument(blocks, { fallbackName });
  // Placed as the other formats' are: a line only when the fences found match the blocks drawn.
  const fences = findDiagramFences(closed);
  const placed = problems.map(({ diagram, message }) => {
    const fence = fences.length === blocks.length ? fences[diagram - 1] : undefined;
    return { message, diagram, ...(fence ? { language: fence.language, line: fence.line } : {}) };
  });
  const diagnostics = [...unclosedFenceDiagnostics(markdown), ...placed];
  return { document: Buffer.from(document, 'utf8'), diagnostics, warnings: diagnostics.map(formatDiagnostic), notes: [], pandocStderr: '' };
}

/**
 * A `.drawio` file (ADR 0017) as a `.docx` or a `.odt`: its pages are drawn first, then Pandoc is handed a document
 * that holds only them, on the same path as any Markdown.
 */
async function convertDrawioFile(path, format, options) {
  if (format !== 'docx' && format !== 'odt') {
    throw new ConversionError(`a .drawio file converts to "docx" or "odt", not to "${format}"`, { stage: 'setup' });
  }
  const { drawioSource } = await import('./drawioSource.mjs');
  const layout = options.layout ?? {};
  let extent = null; // under a custom Word template: its page is unknown
  if (format === 'odt') extent = resolveMaxDrawingExtentEmu({ pageSize: 'A4' });
  else if (options.referenceDoc === undefined) {
    const headerFooter = headerFooterPlan({}, { footerPageNumber: layout.footerPageNumber, language: requestedLanguage(options) }).plan;
    extent = resolveMaxDrawingExtentEmu({ ...layout, headerFooter });
  }
  const { markdown, automaticStyles, problems } = await drawioSource(path, {
    format,
    maxDrawingCx: options.maxDrawingCx ?? (extent ? Math.round(extent.cx) : undefined),
    maxDrawingCy: options.maxDrawingCy ?? (extent ? Math.round(extent.cy) : undefined),
  });
  const result = format === 'odt' ? await convertOdt(markdown, options, automaticStyles) : await convert(markdown, { ...options, format });
  const diagnostics = [...problems.map((message) => ({ message })), ...result.diagnostics];
  return { ...result, diagnostics, warnings: diagnostics.map(formatDiagnostic) };
}

/**
 * Convert a Markdown document to `.docx`, or to `.odt`, `.pdf` or `.drawio` with `format`. See `convert.d.mts` for the
 * option and result types.
 *
 * @param {string | { path: string }} source Markdown text, or a file: a Markdown file (`.md`, `.markdown`,
 *   `.qmd`, `.Rmd`… read as Markdown), a diagram file (`.mmd`, `.mermaid`, `.puml`, `.plantuml`: one diagram), a
 *   draw.io file (`.drawio`, to `docx` or `odt`), or
 *   another file whose extension picks Pandoc's reader.
 * @param {import('./convert.d.mts').ConvertOptions} [options]
 * @returns {Promise<import('./convert.d.mts').ConvertResult>}
 */
export async function convert(source, options = {}) {
  const format = options.format ?? 'docx';
  if (format !== 'docx' && format !== 'odt' && format !== 'pdf' && format !== 'pptx' && format !== 'drawio') {
    throw new ConversionError(`unknown format ${JSON.stringify(format)}; expected "docx", "odt", "pdf", "pptx" or "drawio"`, { stage: 'setup' });
  }
  if (typeof source !== 'string' && isDrawioPath(source.path)) return convertDrawioFile(source.path, format, options);
  if (format === 'drawio') return convertToDrawio(source);
  requestedLanguage(options); // before any work: a bad tag fails at setup, not after the reference document
  if (format === 'odt') return convertOdt(source, options);
  if (format === 'pdf') return convertToPdf(source, options);
  if (format === 'pptx') return convertToPptx(source, options);
  const filterPath = resolveFilterPath();
  const cwd = options.cwd ?? process.cwd();
  const customReferenceDoc = options.referenceDoc;
  if (customReferenceDoc !== undefined && !existsSync(customReferenceDoc)) {
    throw new ConversionError(`reference document not found: ${customReferenceDoc}`, { stage: 'setup' });
  }
  // A custom reference document wins outright: its page setup is unknown, so page/typography options are
  // not patched into it (spec §2.1, option (a)).
  const layout = customReferenceDoc ? {} : (options.layout ?? {});
  const citations = citationFiles(options, cwd);

  const work = mkdtempSync(join(tmpdir(), 'md2nativedocx-convert-'));
  let generatedReferenceDoc = null;
  try {
    const inputPath = inputFile(source, work);
    const outputPath = join(work, 'output.docx');

    // Header, footer and page number (ADR 0021) from the front matter, over the caller's page-number setting.
    const meta = await headerFooterMeta(inputPath, options, cwd, work);
    const setupWarnings = [];
    let headerFooter;
    if (customReferenceDoc) {
      if (asksHeaderFooter(meta)) {
        setupWarnings.push('headertext, footertext, page-numbering and titlepage are ignored: the reference document given keeps its own header and footer');
      }
    } else {
      const resolved = headerFooterPlan(meta, { footerPageNumber: layout.footerPageNumber, language: requestedLanguage(options) });
      headerFooter = resolved.plan;
      setupWarnings.push(...resolved.warnings);
    }
    try {
      generatedReferenceDoc = customReferenceDoc ? null : buildReferenceDoc(DEFAULT_REFERENCE_DOC, { ...layout, headerFooter });
    } catch (err) {
      throw new ConversionError(`reference document setup failed: ${errorMessage(err)}`, { stage: 'setup', cause: err });
    }
    const referenceDoc = customReferenceDoc ?? generatedReferenceDoc?.path ?? DEFAULT_REFERENCE_DOC;

    const pandocArgs = [inputPath, '-o', outputPath, '--lua-filter', filterPath];
    if (existsSync(referenceDoc)) pandocArgs.push('--reference-doc', referenceDoc);
    pandocArgs.push(...commonPandocArgs(inputPath, options));

    // The bridge (one run per ```mermaid block, spawned by the Lua filter) hands SmartArt and chart parts,
    // and each diagram's source, back through these directories: a Lua filter cannot add package parts itself.
    const smartArtDir = options.smartArt !== false ? mkdtempSync(join(work, 'smartart-')) : null;
    const chartDir = nativeChartsEnv(options.nativeCharts) !== null ? mkdtempSync(join(work, 'chart-')) : null;
    const sourceDir = options.diagramSource !== false ? mkdtempSync(join(work, 'source-')) : null;
    const env = pandocEnvironment(options, {
      smartArtDir,
      chartDir,
      sourceDir,
      // The page's drawing area for the translator, whether or not the reference document needed a patch.
      maxDrawingExtentEmu: customReferenceDoc ? null : resolveMaxDrawingExtentEmu({ ...layout, headerFooter }),
      landscape: customReferenceDoc ? null : landscapeSettings(options, layout),
      citations,
    });

    const pandocStderr = await runPandoc(options.pandocBin ?? 'pandoc', pandocArgs, { cwd, env, timeoutMs: options.timeoutMs });

    try {
      // Namespaces and drawing ids first: the SmartArt and chart injection read the fixed document.xml.
      postProcessDocx(outputPath, { toc: Boolean(options.toc), emojiFont: options.emojiFont !== false });
      if (smartArtDir) injectSmartArtParts(outputPath, smartArtDir);
      if (chartDir) injectChartParts(outputPath, chartDir);
      // Last: the content controls wrap paragraphs the steps above have finished.
      if (sourceDir) injectDiagramSourceParts(outputPath, sourceDir);
    } catch (err) {
      throw new ConversionError(`post-processing failed: ${errorMessage(err)}`, { stage: 'postprocess', pandocStderr, cause: err });
    }

    return { document: readFileSync(outputPath), ...conversionDiagnostics(source, pandocStderr, options, setupWarnings), pandocStderr };
  } finally {
    rmSync(work, { recursive: true, force: true });
    if (generatedReferenceDoc) rmSync(generatedReferenceDoc.dir, { recursive: true, force: true });
  }
}

// The way back, Word to Markdown (ADR 0014 §B), from the same entry point. Its module imports
// ConversionError from this one and uses it only inside its functions, so the cycle is harmless.
export { docxToMarkdown } from './docxToMarkdown.mjs';
