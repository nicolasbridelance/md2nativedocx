import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, extname } from 'node:path';
import { freePath, timestamped } from './outputFileName';
import {
  blockAtLine,
  parseMermaidBlocks,
  wrapBlockAsDocument,
  wrapMermaidSource,
  diagramFileLang,
  EXPORTABLE_EXTENSIONS,
  isDrawioPath,
  MARKDOWN_EXTENSIONS,
  type MermaidBlock,
} from './mermaidBlocks';

/** SmartArt look profiles (kept in sync with `SMARTART_STYLES` in `packages/core`; the package.json enum lists the same). */
export const SMARTART_STYLE_NAMES = ['simple', 'subtle', 'moderate', 'intense-accent', 'colorful', 'colorful-moderate', 'intense'] as const;
export type SmartArtStyleName = (typeof SMARTART_STYLE_NAMES)[number];

export interface ExportResult {
  outputPath: string;
  /** Non-fatal warnings surfaced by this export (spec §10) — parser
   * warnings and SmartArt-fallback failures, read back from the `.log` file
   * `md2nativedocx.mjs` always writes next to `outputPath`. 0 when clean. */
  warningCount: number;
  /** Path to that `.log` file — same basename as `outputPath`, `.log`
   * extension. Always set; the caller can offer to open it when
   * `warningCount > 0`. */
  logPath: string;
}

/** Pandoc required to run the export but the CLI couldn't find any usable
 * binary. The optional `details` carries the real underlying reason (the
 * CLI's raw stderr — typically an `ENOENT`) so `extension.ts` can log it and
 * offer an actionable retry instead of a diagnostic black hole. */
export class PandocMissingError extends Error {
  constructor(
    message: string,
    public readonly details?: string,
  ) {
    super(message);
  }
}
/** Pandoc exists but its execution was blocked by a security policy
 * (AppLocker / WDAC / SmartScreen on a corporate machine — missing_pandoc_bugfix.md
 * §6). Distinguished from {@link PandocMissingError} because the cause and
 * the fix are completely different: retrying won't help, the user must
 * contact IT. Detected from the CLI's stderr/exit code rather than the
 * `ENOENT` substring that signals a genuinely missing binary. */
export class PandocBlockedByPolicyError extends Error {
  constructor(
    message: string,
    public readonly details?: string,
  ) {
    super(message);
  }
}
/** A PDF is printed by Chrome, Edge or Chromium, and the CLI found none (ADR 0022 §B). */
export class BrowserMissingError extends Error {
  constructor(
    message: string,
    public readonly details: string,
  ) {
    super(message);
  }
}
export class ExportFailedError extends Error {
  constructor(
    message: string,
    public readonly details: string,
  ) {
    super(message);
  }
}
/** The CLI refused to write the output because Word (or another program) holds it open (R1.1: lock file
 * beside the target, or the target not writable). Distinct from {@link ExportFailedError} so
 * `extension.ts` can offer "Export as…" instead of a bare error. `outputPath` is the file that was refused. */
export class OutputLockedError extends ExportFailedError {
  constructor(
    message: string,
    details: string,
    public readonly outputPath: string,
  ) {
    super(message, details);
  }
}
/** Thrown when a palette-invoked block export no longer matches any block in
 * the document (it changed between CodeLens render and click). Distinguished
 * from the generic ExportFailedError so the caller (extension.ts, which has
 * vscode.l10n) can show a fully localized, fixed message instead of the raw
 * English fallback below — this module stays free of the `vscode` import on
 * purpose (see resolveCliBin), so it cannot call vscode.l10n.t() itself. */
export class BlockNotFoundError extends ExportFailedError {}
/** A Word document that decompresses to more than the size read without asking (ADR 0014 §B, 50 MB): the
 * person may choose to read it anyway, up to the hard limit. */
export class WordFileTooLargeError extends ExportFailedError {}

/** Resolve the real CLI's bin script (rule #4, AGENTS.md: fixed subprocess
 * argument array, no shell interpolation) — the extension bundles no logic
 * of its own, it packages the same `@md2nativedocx/cli` invocation used by
 * the tests and the corpus generator.
 *
 * A packaged .vsix ships a self-contained copy under dist/vendor/ (see
 * scripts/bundle-cli.mjs) — installed from the Marketplace, the extension
 * has no npm workspace around it, so `@md2nativedocx/cli` isn't on the
 * require path. The monorepo dev/test setup has no dist/vendor/, so it falls
 * back to resolving the workspace package directly. */
function resolveCliBin(): string {
  const vendored = join(__dirname, 'vendor', 'bin', 'md2nativedocx.mjs');
  if (existsSync(vendored)) {
    return vendored;
  }
  const pkgJsonPath = require.resolve('@md2nativedocx/cli/package.json');
  return join(dirname(pkgJsonPath), 'bin', 'md2nativedocx.mjs');
}

/** Resolve the vendored Word-compatibility validator DLL (ADR 0007 part D,
 * `scripts/bundle-oxml-validator.mjs`) — same dist/vendor-vs-monorepo
 * fallback shape as {@link resolveCliBin}. Returns `undefined` (not a
 * thrown error) when neither exists: the monorepo dev tree only has it
 * after running `npm run bundle` in `packages/vscode-extension` by hand
 * (unlike the CLI, which resolves straight to the workspace package without
 * needing a build step first) — callers must treat this the same as "the
 * check is unavailable right now" as any other provisioning failure, never
 * a hard error. */
export function resolveOxmlValidatorDll(): string | undefined {
  const vendored = join(__dirname, 'vendor', 'oxml-validator', 'oxmlvalidator.dll');
  return existsSync(vendored) ? vendored : undefined;
}

/** Page/typography options (`export_customization_SPEC.md` §1.1-1.8/1.14,
 * "Lot 1") mirroring the `md2nativedocx.layout.*`/`md2nativedocx.typography.*`
 * settings. Every field optional — an absent one leaves the corresponding
 * `reference.docx` patch untouched (`referenceDocBuilder.mjs`). Ignored
 * outright by the CLI when `referenceDoc` above is also set (spec §2.1,
 * option (a): a custom template's own page setup wins). */
export interface LayoutOptions {
  pageSize?: string;
  orientation?: string;
  margins?: string;
  marginsCustomTop?: number;
  marginsCustomRight?: number;
  marginsCustomBottom?: number;
  marginsCustomLeft?: number;
  headingFont?: string;
  bodyFont?: string;
  fontSize?: number;
  lineSpacing?: string;
  justify?: string;
  accentColor?: string;
  tableHeaderColor?: string;
  footerPageNumber?: boolean;
  /** Mirrors `md2nativedocx.layout.landscapeTables` (spec §1.9/§2.3, "Lot 5").
   * Grouped with the rest of Lot 1 (not TOC/emoji): the CLI needs the
   * document's actual page geometry to build a correct "return to portrait"
   * section, which isn't known for a custom `referenceDocument` either. */
  landscapeTables?: boolean;
  /** Mirrors `md2nativedocx.layout.landscapeDiagrams`: a landscape page for a flowchart it makes readable. */
  landscapeDiagrams?: boolean;
}

/** Output format of an export: a Word document, a PowerPoint deck (the document as slides, ADR 0019), an
 * OpenDocument text for LibreOffice (flowcharts as native shapes, ADR 0013), a PDF printed by the
 * browser already installed (ADR 0022), or a draw.io file (one page per diagram, ADR 0020). */
export type ExportFormat = 'docx' | 'pptx' | 'odt' | 'pdf' | 'drawio';

export interface RunCliOptions {
  /** `docx` (default), `pptx`, `odt`, `pdf` or `drawio`. A draw.io file needs no Pandoc and ignores every option below; a deck uses
   * Pandoc (not when it holds diagrams only), `sandbox` and `lang`;
   * a `.odt` uses Pandoc and the table of contents, not the Word-only options; a `.pdf` uses Pandoc, SmartArt and,
   * of `layout`, the page size, orientation and margins. */
  format?: ExportFormat;
  /** Mirrors `md2nativedocx.pptx.showSource`: a deck of the diagrams only, each with its Mermaid source beside it. */
  pptxShowSource?: boolean;
  pandocBin?: string;
  /** Write the result here instead of the default location (the "Export as…" recovery after an
   * {@link OutputLockedError}). Absolute path; its extension should match `format`. */
  outputPath?: string;
  /** Mirrors `md2nativedocx.timestampExports`: the default location's name gets this date and time after the
   * source's name, on a free name, so an export never replaces an earlier one (outputFileName.ts). Omitted:
   * the source's name alone, replaced on each export. Ignored with `outputPath`. */
  timestamp?: Date;
  /** Path to a `.docx` used as Pandoc's `--reference-doc` (mirrors the
   * `md2nativedocx.referenceDocument` setting) — a company/corporate
   * template instead of the bundled default. */
  referenceDoc?: string;
  /** Mirrors the `md2nativedocx.smartArt.enabled` setting: `false` keeps every diagram as shapes. Omitted
   * leaves the CLI's default (on). */
  smartArtEnabled?: boolean;
  /** Chart types to make native Word charts with an embedded workbook (ADR 0011), from
   * `md2nativedocx.nativeCharts.enabled` — e.g. `['pie', 'xychart', 'radar']`. Empty keeps every chart as
   * shapes; omitted leaves the CLI's default (all three). */
  nativeChartTypes?: readonly string[];
  /** Mirrors `md2nativedocx.diagramSource.enabled` (ADR 0018): `false` leaves each diagram's Mermaid or PlantUML
   * text out of the `.docx` (the CLI's `--no-diagram-source`). Omitted leaves the CLI's default (kept). */
  diagramSource?: boolean;
  /** Mirrors `md2nativedocx.smartArt.style` (only used when SmartArt is enabled). */
  smartArtStyle?: SmartArtStyleName;
  /** See {@link LayoutOptions}. */
  layout?: LayoutOptions;
  /** Mirrors `md2nativedocx.toc.enabled`. Unlike `layout`, this works even
   * when `referenceDoc` above is also set — TOC generation and the
   * auto-refresh-on-open patch both apply to Pandoc's own output
   * regardless of which reference doc it used (`md2nativedocx.mjs`'s doc
   * comment on `tocEnabled` has the empirical confirmation). */
  toc?: boolean;
  /** Mirrors `md2nativedocx.toc.depth` (2-4). Only meaningful when `toc` is
   * `true`. */
  tocDepth?: number;
  /** Mirrors `md2nativedocx.emoji.forceColorFont` (default `true` — only
   * `false` needs forwarding; the CLI's own default already matches `true`). */
  emojiFont?: boolean;
  /** Mirrors `md2nativedocx.sandbox.enabled`: Pandoc reads no image, local file, URL or network share named in
   * the Markdown (the CLI's `--sandbox`). Images are left out, each with a warning. */
  sandbox?: boolean;
  /** Mirrors `md2nativedocx.document.language`, or VS Code's language when it is empty: the document's
   * language when the Markdown sets no `lang:` (the CLI's `MD2NATIVEDOCX_LANG`). */
  lang?: string;
  /** `dotnet` executable to run the Word-compatibility check with (ADR 0007
   * part D) — resolved by `dotnetProvisioner.ts`, mirroring `pandocBin`
   * above. Omitted when `md2nativedocx.wordCompatibilityCheck.enabled` is
   * off or provisioning failed; the CLI simply skips the check then. */
  dotnetBin?: string;
  /** Path to the vendored `oxmlvalidator.dll` (see
   * `scripts/bundle-oxml-validator.mjs`) — the *presence* of this option is
   * what turns the check on at all, not just which `dotnet` runs it. */
  oxmlValidatorDll?: string;
}

/** Heuristic for "the binary exists but its execution was blocked by a
 * security policy" (missing_pandoc_bugfix.md §6), as opposed to a genuinely
 * missing binary (ENOENT, handled separately). Signals observed in the wild:
 * Windows exit code 1260 ("This program is blocked by group policy"), and
 * EACCES/EPERM in the error message (AppLocker/WDAC/SmartScreen). Kept as a
 * pure predicate so it's unit-testable without spawning a real process. */
function isBlockedByPolicy(err: { code?: string | number | null }, stderr: string): boolean {
  const code = typeof err.code === 'string' ? err.code : String(err.code ?? '');
  if (code === 'EACCES' || code === 'EPERM' || code === '1260') return true;
  // Same "scope to the CLI's own controlled marker" fix as the ENOENT check
  // above, and for the same reason: a bare substring/regex scan across the
  // whole stderr blob would also fire on an unrelated internal CLI failure
  // whose own message happens to contain "EACCES"/"EPERM"/"1260" (e.g. a
  // transient antivirus file lock during an unrelated step — the exact class
  // of error missing_pandoc_bugfix.md §2 already documents as retryable,
  // which this branch explicitly is not: it never offers a "Retry" action).
  // Gate on `md2nativedocx: Pandoc failed (exit ...)` actually being present
  // first, confirming this really is about spawning `pandoc` itself, before
  // scanning the rest of the message for the supporting code/text.
  if (!stderr.includes('md2nativedocx: Pandoc failed (exit ')) return false;
  return /1260|EACCES|EPERM|blocked by group policy/i.test(stderr);
}

function runCli(input: string, output: string, cwd: string, options: RunCliOptions = {}): Promise<void> {
  const cliBin = resolveCliBin();
  const env = { ...process.env };
  // Run the CLI with the editor's own bundled Node/Electron binary
  // (`process.execPath`) instead of a bare `node` resolved from the system
  // PATH. A locked-down corporate workstation with no dev tools installed
  // has no reason to have `node` on PATH at all — and when that spawn itself
  // fails, there's no child stderr to inspect (the process never started),
  // so it falls through to a bare, undiagnosable "spawn node ENOENT". VS
  // Code's own API docs recommend this exact pattern for running Node.js
  // scripts without depending on a system install (see `vscode.d.ts`'s
  // `McpStdioServerDefinition.command`). `ELECTRON_RUN_AS_NODE` is a no-op
  // when `process.execPath` already points at a plain Node binary.
  env.ELECTRON_RUN_AS_NODE = '1';
  if (options.pandocBin) env.MD2NATIVEDOCX_PANDOC_BIN = options.pandocBin;
  if (options.referenceDoc) env.MD2NATIVEDOCX_REFERENCE_DOC = options.referenceDoc;
  // SmartArt and charts are on by default in the CLI too, so a setting turned off is passed as an explicit `0`.
  if (options.smartArtEnabled !== undefined) env.MD2NATIVEDOCX_ENABLE_SMARTART = options.smartArtEnabled ? '1' : '0';
  if (options.nativeChartTypes !== undefined) env.MD2NATIVEDOCX_NATIVE_CHARTS = options.nativeChartTypes.length > 0 ? options.nativeChartTypes.join(',') : '0';
  if (options.diagramSource === false) env.MD2NATIVEDOCX_DIAGRAM_SOURCE = '0';
  if (options.smartArtStyle) env.MD2NATIVEDOCX_SMARTART_STYLE = options.smartArtStyle;
  const layout = options.layout;
  if (layout) {
    if (layout.pageSize) env.MD2NATIVEDOCX_PAGE_SIZE = layout.pageSize;
    if (layout.orientation) env.MD2NATIVEDOCX_ORIENTATION = layout.orientation;
    if (layout.margins) env.MD2NATIVEDOCX_MARGINS = layout.margins;
    if (layout.marginsCustomTop !== undefined) env.MD2NATIVEDOCX_MARGINS_CUSTOM_TOP = String(layout.marginsCustomTop);
    if (layout.marginsCustomRight !== undefined) env.MD2NATIVEDOCX_MARGINS_CUSTOM_RIGHT = String(layout.marginsCustomRight);
    if (layout.marginsCustomBottom !== undefined) env.MD2NATIVEDOCX_MARGINS_CUSTOM_BOTTOM = String(layout.marginsCustomBottom);
    if (layout.marginsCustomLeft !== undefined) env.MD2NATIVEDOCX_MARGINS_CUSTOM_LEFT = String(layout.marginsCustomLeft);
    if (layout.headingFont) env.MD2NATIVEDOCX_HEADING_FONT = layout.headingFont;
    if (layout.bodyFont) env.MD2NATIVEDOCX_BODY_FONT = layout.bodyFont;
    if (layout.fontSize !== undefined) env.MD2NATIVEDOCX_FONT_SIZE = String(layout.fontSize);
    if (layout.lineSpacing) env.MD2NATIVEDOCX_LINE_SPACING = layout.lineSpacing;
    if (layout.justify) env.MD2NATIVEDOCX_JUSTIFY = layout.justify;
    if (layout.accentColor) env.MD2NATIVEDOCX_ACCENT_COLOR = layout.accentColor;
    if (layout.tableHeaderColor) env.MD2NATIVEDOCX_TABLE_HEADER_COLOR = layout.tableHeaderColor;
    if (layout.footerPageNumber === true) env.MD2NATIVEDOCX_FOOTER_PAGE_NUMBER = '1';
    if (layout.landscapeTables === true) env.MD2NATIVEDOCX_LANDSCAPE_TABLES = '1';
    if (layout.landscapeDiagrams === true) env.MD2NATIVEDOCX_LANDSCAPE_DIAGRAMS = '1';
  }
  if (options.toc === true) {
    env.MD2NATIVEDOCX_TOC = '1';
    if (options.tocDepth !== undefined) env.MD2NATIVEDOCX_TOC_DEPTH = String(options.tocDepth);
  }
  if (options.emojiFont === false) env.MD2NATIVEDOCX_EMOJI_FONT = '0';
  if (options.sandbox === true) env.MD2NATIVEDOCX_SANDBOX = '1';
  if (options.lang) env.MD2NATIVEDOCX_LANG = options.lang;
  if (options.oxmlValidatorDll) {
    env.MD2NATIVEDOCX_OXML_VALIDATOR_DLL = options.oxmlValidatorDll;
    if (options.dotnetBin) env.MD2NATIVEDOCX_DOTNET_BIN = options.dotnetBin;
  }
  return new Promise((resolve, reject) => {
    const args = [cliBin, input, '-o', output];
    if (options.format === 'pptx' && options.pptxShowSource === true) args.push('--show-source');
    execFile(process.execPath, args, { cwd, encoding: 'utf8', env }, (err, _stdout, stderrRaw) => {
      if (!err) {
        resolve();
        return;
      }
      reject(cliFailure(err, String(stderrRaw ?? ''), output));
    });
  });
}

/** The typed error for a failed CLI run, from its exit code and stderr. */
function cliFailure(err: Error & { code?: string | number | null }, stderr: string, output: string): Error {
  // Match the CLI's own controlled marker (bin/md2nativedocx.mjs's
  // `execFile(pandocBin, ...)` callback writes exactly this line, with
  // `err.code` substituted, when spawning `pandoc` itself throws) rather
  // than a bare `stderr.includes('ENOENT')` substring search. A plain
  // substring match also fires on any *other* ENOENT inside the CLI —
  // found 2026-09-08 on a from-scratch Windows machine: buildReferenceDoc()
  // shelling out to a missing `unzip` produced `spawnSync unzip ENOENT`,
  // misclassified as "Pandoc missing" even though Pandoc was fully
  // provisioned (confirmed via the disk cache) and had never even run yet.
  if (stderr.includes('md2nativedocx: Pandoc failed (exit ENOENT)')) {
    // English fallback text — extension.ts shows its own localized string
    // for this specific, fixed-meaning error instead of err.message. The
    // full stderr is carried as `details` so the output channel can log
    // the real cause (missing binary, blocked by policy, ...) rather than
    // a diagnostic black hole.
    return new PandocMissingError('Pandoc could not be found on this machine.', stderr);
  }
  // A binary that exists but is blocked by a security policy (AppLocker /
  // WDAC / SmartScreen) fails with a different signal than ENOENT: on
  // Windows, exit code 1260 ("This program is blocked by group policy"),
  // or an EACCES/EPERM in the error message. Retrying won't help here —
  // the user must contact IT (missing_pandoc_bugfix.md §6).
  if (isBlockedByPolicy(err, stderr)) {
    return new PandocBlockedByPolicyError('Pandoc execution was blocked by a security policy.', stderr);
  }
  // The two messages of the CLI's findBrowser() (browserPrint.mjs), at the start of its own line.
  if (/^md2nativedocx: (?:a PDF is printed by Chrome, Edge or Chromium, and none was found|browser not found: )/m.test(stderr)) {
    return new BrowserMissingError('No browser was found to print the PDF with.', stderr);
  }
  // Exit code 2 plus the CLI's own R1.1 wording: the output file is open in Word / locked. Exit code
  // 2 alone is also a usage error, so the message is matched too.
  if (err.code === 2 && /is open in Word|cannot be overwritten/.test(stderr)) {
    return new OutputLockedError(stderr.trim().split('\n')[0] ?? err.message, stderr, output);
  }
  // The reason (raw Pandoc/CLI stderr) can't be translated — it's
  // external tool output. extension.ts prepends a localized "Export
  // failed: " prefix when displaying it.
  const firstLine = stderr.trim().split('\n')[0] || err.message;
  return new ExportFailedError(firstLine, stderr || err.message);
}

/** Path to the `.log` file `md2nativedocx.mjs` writes next to `output` —
 * same basename, `.log` extension, mirroring the CLI's own naming. */
function logPathFor(output: string): string {
  const ext = extname(output).toLowerCase();
  return ['.docx', '.pptx', '.odt', '.pdf', '.drawio'].includes(ext) ? `${output.slice(0, -ext.length)}.log` : `${output}.log`;
}

/** Read back the warning count the CLI recorded in `output`'s `.log` file
 * (written on every successful export — see `md2nativedocx.mjs`). Returns 0
 * if the log is missing or unparseable rather than throwing: a missing log
 * must never turn a successful export into a reported failure. */
function readWarningCount(logPath: string): number {
  try {
    const content = readFileSync(logPath, 'utf8');
    const match = content.match(/^Warnings: (\d+)/m);
    return match ? Number(match[1]) : 0;
  } catch {
    return 0;
  }
}

/** Where to write a generated `.docx`, `.pptx`, `.odt`, `.pdf` or `.drawio`, honouring `md2nativedocx.outputDirectory`
 * (empty = same folder as the source, the zero-config default). With `timestamp`, the name gets the date and
 * time and the first free name is taken (`md2nativedocx.timestampExports`); without, the fixed name. */
export function resolveOutputPath(
  sourcePath: string,
  outputBaseName: string,
  outputDirectory: string,
  format: ExportFormat = 'docx',
  timestamp?: Date,
): string {
  const dir = outputDirectory.trim() || dirname(sourcePath);
  if (!timestamp) return join(dir, `${outputBaseName}.${format}`);
  return freePath(join(dir, `${timestamped(outputBaseName, timestamp)}.${format}`), existsSync);
}

/** `sourcePath`'s filename with its extension stripped when it is one of `EXPORTABLE_EXTENSIONS` or `.drawio` — unlike
 * `path.basename(sourcePath, '.md')`, which only strips an exact `.md` suffix and would otherwise leave a
 * `.qmd`/`.mmd` source's own extension sitting in the middle of the generated `.docx` filename. */
function sourceBaseName(sourcePath: string): string {
  const base = basename(sourcePath);
  const ext = extname(base);
  return EXPORTABLE_EXTENSIONS.includes(ext.toLowerCase()) || isDrawioPath(base) ? base.slice(0, base.length - ext.length) : base;
}

export async function exportDocument(
  sourcePath: string,
  outputDirectory: string,
  options: RunCliOptions = {},
): Promise<ExportResult> {
  const outputPath = options.outputPath ?? resolveOutputPath(sourcePath, sourceBaseName(sourcePath), outputDirectory, options.format, options.timestamp);
  await runCli(sourcePath, outputPath, dirname(sourcePath), options);
  const logPath = logPathFor(outputPath);
  return { outputPath, logPath, warningCount: readWarningCount(logPath) };
}

/** Export a single mermaid block by wrapping it in a minimal standalone
 * Markdown envelope (title + one ```mermaid block) — same shape as
 * `scripts/generate-corpus.mjs`'s `wrapMarkdown` — and running it through the
 * real CLI, so this exercises no logic the corpus tests don't already cover. */
export async function exportBlock(
  sourcePath: string,
  sourceText: string,
  blockIndex: number,
  outputDirectory: string,
  options: RunCliOptions = {},
): Promise<ExportResult> {
  const blocks = parseMermaidBlocks(sourceText);
  const block = blocks.find((b) => b.index === blockIndex);
  if (!block) {
    // English fallback text — extension.ts shows its own localized string
    // for this specific, fixed-meaning error instead of err.message.
    throw new BlockNotFoundError('This mermaid block could not be found — the document may have changed.', '');
  }

  const tmpDir = mkdtempSync(join(tmpdir(), 'md2nativedocx-block-'));
  try {
    const outputBaseName = `${sourceBaseName(sourcePath)}-diagram-${blockIndex + 1}`;
    // Named as the export: a PDF's title is its source's name.
    const tmpMd = join(tmpDir, `${outputBaseName}.md`);
    writeFileSync(tmpMd, wrapBlockAsDocument(block));
    const outputPath = options.outputPath ?? resolveOutputPath(sourcePath, outputBaseName, outputDirectory, options.format, options.timestamp);
    await runCli(tmpMd, outputPath, dirname(sourcePath), options);
    const logPath = logPathFor(outputPath);
    return { outputPath, logPath, warningCount: readWarningCount(logPath) };
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

/** Export a diagram file (`.mmd`, `.mermaid`, `.puml`, `.plantuml`: no fences of its own — the whole file *is*
 * one diagram) by wrapping it in the same minimal Markdown envelope `exportBlock` uses, titled with the file's
 * name, then running it through the real CLI. Mirrors `exportBlock`'s temp-file approach. */
export async function exportDiagramFile(
  sourcePath: string,
  outputDirectory: string,
  options: RunCliOptions = {},
): Promise<ExportResult> {
  const source = readFileSync(sourcePath, 'utf8');
  const title = sourceBaseName(sourcePath);
  const tmpDir = mkdtempSync(join(tmpdir(), 'md2nativedocx-mmd-'));
  try {
    const tmpMd = join(tmpDir, `${title}.md`);
    writeFileSync(tmpMd, wrapMermaidSource(source, title, diagramFileLang(sourcePath) ?? 'mermaid'));
    const outputPath = options.outputPath ?? resolveOutputPath(sourcePath, title, outputDirectory, options.format, options.timestamp);
    await runCli(tmpMd, outputPath, dirname(sourcePath), options);
    const logPath = logPathFor(outputPath);
    return { outputPath, logPath, warningCount: readWarningCount(logPath) };
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

/** Resolve which block a palette-invoked (argument-less) export targets: the
 * block under the cursor if there is one, the sole block if there is exactly
 * one in the document, or `null` if the choice is ambiguous/absent — callers
 * decide how to prompt in that case (kept out of this pure-ish helper so it
 * stays unit-testable without a real editor). */
export function resolveBlockForCursor(sourceText: string, cursorLine: number): MermaidBlock | null {
  const blocks = parseMermaidBlocks(sourceText);
  const atCursor = blockAtLine(blocks, cursorLine);
  if (atCursor) return atCursor;
  return blocks.length === 1 ? (blocks[0] ?? null) : null;
}

/** What the way back from Word gives: the Markdown, and what was changed on the way (the CLI's lines). */
export interface WordToMarkdownResult {
  markdown: string;
  /** Things the Markdown could not keep as they were (pictures, foreign drawings, unsafe links…). */
  warnings: string[];
  /** Things kept in another form (tracked changes and comments as CriticMarkup). */
  notes: string[];
}

/** How many picture files the CLI's notes say it wrote or found in {@link imageFolderFor}. */
export function pictureFileCount(notes: readonly string[]): number {
  return Number(notes.map((n) => /^(\d+) picture file/.exec(n)?.[1]).find(Boolean) ?? 0);
}

/** The folder a `.docx`'s pictures go to, beside it: `report-images` for `report.docx`. */
export function imageFolderFor(docxPath: string): string {
  return join(dirname(docxPath), `${basename(docxPath, extname(docxPath))}-images`);
}

/**
 * A `.docx` to Markdown through the real CLI (`md2nativedocx doc.docx -o -`, ADR 0014 §B and §C): the caller shows
 * the Markdown in a new, unsaved editor. The only files written are the pictures, when there are any, in
 * {@link imageFolderFor}, where the Markdown names them; none is ever replaced.
 */
export async function wordToMarkdown(
  sourcePath: string,
  options: { pandocBin?: string; allowLarge?: boolean } = {},
): Promise<WordToMarkdownResult> {
  return fromWord(sourcePath, options);
}

/** What the merge of Word's edits gives, `applied` being the number of changes carried over. */
export interface WordMergeResult extends WordToMarkdownResult {
  applied: number;
}

/**
 * The edits made in a `.docx` carried into the Markdown it was made from (`--merge-into`, ADR 0015). `original` is
 * the Markdown's text as the editor holds it, saved or not; its file is never written to.
 */
export async function mergeWordEdits(
  sourcePath: string,
  original: { path: string; text: string },
  options: { pandocBin?: string; allowLarge?: boolean; sandbox?: boolean; lang?: string; footerPageNumber?: boolean } = {},
): Promise<WordMergeResult> {
  const { stdout, ...result } = await fromWord(sourcePath, options, original);
  return { ...result, applied: Number(/^Merged (\d+) change/m.exec(stdout)?.[1] ?? 0) };
}

/**
 * The Markdown a `.docx` most likely comes from: the one beside it whose name it has, or begins with when the
 * export was timestamped (`notes 2026-12-12 21-19.docx`). Undefined when there is none.
 */
export function originalMarkdownFor(docxPath: string, siblings: readonly string[]): string | undefined {
  const name = basename(docxPath, extname(docxPath)).toLowerCase();
  const stem = (file: string) => basename(file, extname(file)).toLowerCase();
  return siblings
    .filter((file) => (MARKDOWN_EXTENSIONS as readonly string[]).includes(extname(file).toLowerCase()) && (name === stem(file) || name.startsWith(`${stem(file)} `)))
    .sort((a, b) => stem(b).length - stem(a).length)[0];
}

/**
 * Whether Markdown gives back all of a `.docx`, by the real CLI (`--check`, ADR 0023 §C): what it does not, one line
 * each, none when it does. Nothing is written.
 */
export async function checkWordDocument(sourcePath: string, options: { pandocBin?: string; allowLarge?: boolean } = {}): Promise<string[]> {
  const env: NodeJS.ProcessEnv = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
  if (options.pandocBin) env.MD2NATIVEDOCX_PANDOC_BIN = options.pandocBin;
  const args = [resolveCliBin(), sourcePath, '--check', ...(options.allowLarge ? ['--allow-large-input'] : [])];
  // Exit code 1 is an answer; so is Node's for a crash, which has no such first line.
  const { stdout } = await runWordCli(args, dirname(sourcePath), env, sourcePath, (code, out) => code === 1 && out.startsWith(`${basename(sourcePath)}: `));
  return stdout.split(/\r?\n/).slice(1).filter((line) => line.startsWith('- ')).map((line) => line.slice(2));
}

/** One run of the CLI on a `.docx`, a Markdown on its standard output included; `answers`: an exit code that is no failure. */
function runWordCli(
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
  output: string,
  answers: (code: unknown, stdout: string) => boolean = () => false,
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile(process.execPath, args, { cwd, encoding: 'utf8', env, maxBuffer: 256 * 1024 * 1024 }, (err, stdoutRaw, stderrRaw) => {
      const text = String(stderrRaw ?? '');
      const stdout = String(stdoutRaw ?? '');
      if (!err || answers(err.code, stdout)) {
        resolve({ stdout, stderr: text });
        return;
      }
      if (text.includes('--allow-large-input')) {
        reject(new WordFileTooLargeError(text.trim().split('\n')[0] ?? err.message, text));
        return;
      }
      reject(cliFailure(err, text, output));
    });
  });
}

/** The CLI's warnings and notes, without their prefixes. */
function messages(stderr: string): Pick<WordToMarkdownResult, 'warnings' | 'notes'> {
  const lines = stderr.split(/\r?\n/);
  const after = (prefix: string) => lines.filter((l) => l.startsWith(prefix)).map((l) => l.slice(prefix.length));
  return { warnings: after('md2nativedocx: '), notes: after('md2nativedocx (info): ') };
}

/** Runs the CLI on a `.docx`, alone or with the Markdown to merge it into. */
async function fromWord(
  sourcePath: string,
  options: { pandocBin?: string; allowLarge?: boolean; sandbox?: boolean; lang?: string; footerPageNumber?: boolean },
  original?: { path: string; text: string },
): Promise<WordToMarkdownResult & { stdout: string }> {
  const cliBin = resolveCliBin();
  const env: NodeJS.ProcessEnv = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
  if (options.pandocBin) env.MD2NATIVEDOCX_PANDOC_BIN = options.pandocBin;
  if (options.sandbox) env.MD2NATIVEDOCX_SANDBOX = '1';
  if (options.lang) env.MD2NATIVEDOCX_LANG = options.lang;
  if (options.footerPageNumber) env.MD2NATIVEDOCX_FOOTER_PAGE_NUMBER = '1';
  const large = options.allowLarge ? ['--allow-large-input'] : [];
  if (!original) {
    const read = (images: string[]) => runWordCli([cliBin, sourcePath, '-o', '-', ...images, ...large], dirname(sourcePath), env, sourcePath);
    try {
      const { stdout, stderr } = await read(['--images', imageFolderFor(sourcePath)]);
      return { stdout: '', markdown: stdout, ...messages(stderr) };
    } catch (error) {
      // A document in a folder that cannot be written to (a read-only share): its text all the same.
      const refused = error instanceof Error ? /^md2nativedocx: (could not write the pictures.*)$/m.exec(error.message)?.[1] : undefined;
      if (!refused) throw error;
      const { stdout, stderr } = await read([]);
      const { warnings, notes } = messages(stderr);
      return { stdout: '', markdown: stdout, warnings: [refused, ...warnings], notes };
    }
  }
  const tmpDir = mkdtempSync(join(tmpdir(), 'md2nativedocx-word-'));
  const output = join(tmpDir, 'output.md');
  try {
    // Under its own name, which the CLI's messages give.
    mkdirSync(join(tmpDir, 'original'));
    const copy = join(tmpDir, 'original', basename(original.path));
    writeFileSync(copy, original.text);
    // Images and bibliographies the Markdown names resolve from its own folder.
    const { stdout, stderr } = await runWordCli([cliBin, sourcePath, '-o', output, '--merge-into', copy, ...large], dirname(original.path), env, output);
    return { stdout, markdown: readFileSync(output, 'utf8'), ...messages(stderr) };
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}
