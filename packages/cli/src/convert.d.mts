/**
 * Types of `@md2nativedocx/cli`'s library entry point (`convert.mjs`). Hand-written: the package is plain
 * JavaScript with no build step. Keep in step with `convert.mjs` and `envOptions.mjs`.
 */

/** Page and typography of the bundled reference document. Ignored under {@link ConvertOptions.referenceDoc}. */
export interface LayoutOptions {
  /** `A3`, `A4` (default), `Letter` or `Legal`. An unknown value falls back to A4. */
  pageSize?: string;
  /** `portrait` (default) or `landscape`. */
  orientation?: string;
  /** Word's presets: `normal` (default), `narrow`, `moderate`, `wide`. */
  margins?: string;
  /** Custom margins in centimetres; each side overrides the preset. */
  marginsCustomCm?: { top?: number; right?: number; bottom?: number; left?: number };
  headingFont?: string;
  bodyFont?: string;
  /** Body text size in points. */
  fontSizePt?: number;
  /** `single`, `1.15`, `1.5`, `double`; anything else keeps the template's spacing. */
  lineSpacing?: string;
  /** `both`, `right` or `center`; anything else leaves body text left-aligned. */
  justify?: string;
  /** Theme accent colour, `RRGGBB`. */
  accentColor?: string;
  /** Table header fill, `RRGGBB`. */
  tableHeaderColor?: string;
  /** A centred page number in the footer. */
  footerPageNumber?: boolean;
  /** Put each heading immediately followed by a table in its own landscape section. */
  landscapeTables?: boolean;
  /**
   * Put a flowchart on a landscape page when that takes its node text from below 7 pt to 7 pt or more,
   * with the heading and the short paragraph before it. Diagrams separated by little text share one
   * section. The page before may be left partly empty. Applies to flowcharts drawn as shapes, at the top
   * level of the document (not in a list, a quote or a table). Ignored on a landscape document and with
   * {@link ConvertOptions.maxDrawingCx} or `maxDrawingCy`. Default `false`; without it, a warning says
   * when it would help.
   */
  landscapeDiagrams?: boolean;
}

/** How {@link convert} builds the document. Every field is optional; the defaults match the CLI's. */
export interface ConvertOptions {
  /**
   * `docx` (default) or `odt`. A `.odt` draws flowcharts as native LibreOffice shapes (other diagram types
   * become a note for now); `layout`, `emojiFont`, SmartArt and native charts apply to `.docx` only, and
   * `referenceDoc`, when given, must then be a `.odt`. A `pdf` (ADR 0022) is the document as the live preview
   * draws it, printed by the Chrome, Edge or Chromium installed ({@link browserBin}): page size, orientation and
   * margins of `layout` apply; the PNG, JPEG, GIF, WebP and BMP pictures of the disk are in it unless {@link sandbox};
   * other images, the table of contents, headers and footers are left out, with a warning. A `drawio` (ADR 0020)
   * holds the diagrams only, one draw.io page each: no Pandoc, and no other option applies. Without a diagram,
   * `convert()` rejects with a `ConversionError` (`stage: 'setup'`). A `pptx` is the whole document as slides, its
   * diagrams as editable shapes (ADR 0019); a Markdown of diagrams only gives one slide per diagram, without Pandoc
   * (ADR 0010). `lang`, `sandbox`, `bibliography`, `csl` and the slide options below apply; pictures as for a `pdf`.
   */
  format?: 'docx' | 'odt' | 'pdf' | 'pptx' | 'drawio';
  /** `pptx` only: the heading level that starts a slide, 1 to 6. Default: 2 (`##`), or the document's own when it has none. */
  slideLevel?: number;
  /** `pptx` only: one slide per diagram, the text left out. Needs no Pandoc. Default `false`. */
  diagramsOnly?: boolean;
  /** `pptx` only: one slide per diagram, its source in a panel beside it (implies {@link diagramsOnly}). */
  showSource?: boolean;
  /** `pdf` only: the browser that prints. Default: the first of Edge, Chrome and Chromium found installed. */
  browserBin?: string;
  /** Pandoc's working directory, against which relative image paths resolve. Default: `process.cwd()`. */
  cwd?: string;
  /** A `.docx` template to use instead of the bundled one (Pandoc's `--reference-doc`). Must exist. */
  referenceDoc?: string;
  layout?: LayoutOptions;
  /**
   * The document's language when the Markdown's metadata sets no `lang`: a BCP 47 tag such as `fr-FR`, which
   * Word checks spelling and grammar in. A tag without a region gets its likely one (`fr` becomes `fr-FR`,
   * `zh` becomes `zh-CN`). A value that is not a language tag makes `convert()` reject with a
   * `ConversionError` (`stage: 'setup'`). Default: the reference document's language, `en-US` for the
   * bundled one, so the same Markdown gives the same document on every machine.
   */
  lang?: string;
  /** A table of contents after the title, refreshed when Word opens the file. Default `false`. */
  toc?: boolean;
  /** Heading levels in the table of contents, 2 to 4. Default 3. */
  tocDepth?: number;
  /** Force a colour emoji font on emoji runs. Default `true`. */
  emojiFont?: boolean;
  /** SmartArt for the diagrams that can be one. Default `true`. */
  smartArt?: boolean;
  /** SmartArt look; unknown values fall back to `subtle`. */
  smartArtStyle?: string;
  /** Ship the pre-rendered SmartArt drawing, so Word and LibreOffice show the same geometry. Default `true`. */
  smartArtDrawing?: boolean;
  /**
   * Keep each diagram's Mermaid or PlantUML text in the `.docx` (ADR 0018), in a custom XML part Word does not show,
   * so that the Word add-in's editor, Word → Markdown and the merge read it back as it was written. Default `true`.
   * The text may say more than the drawing (a `%%` comment, for instance): turn it off for a document sent outside.
   */
  diagramSource?: boolean;
  /** Native Word charts for `pie` / `xychart` / `radar`: `true` (default), `false`, or the types to chart. */
  nativeCharts?: boolean | readonly string[];
  /** Largest diagram width in EMU. Default: the page's usable width. */
  maxDrawingCx?: number;
  /** Largest diagram height in EMU. Default: the page's usable height. */
  maxDrawingCy?: number;
  /** Pandoc executable. Default `pandoc`, looked up on `PATH`. */
  pandocBin?: string;
  /**
   * Longest time Pandoc may run, in milliseconds. On expiry Pandoc is killed and `convert()` rejects with a
   * `ConversionError` (`stage: 'pandoc'`). Default: no limit (the CLI sets 10 minutes, see
   * `MD2NATIVEDOCX_TIMEOUT_MS`).
   */
  timeoutMs?: number;
  /**
   * Run Pandoc with `--sandbox`: it reads only the input and the reference document, never an image, a local
   * file, a URL or a network share named in the Markdown. Images are left out, each with a warning. Use it for
   * Markdown you did not write: a network-share image can leak the Windows user's NTLM hash, a local path can
   * copy a file into the document, a URL makes the machine fetch it. Citations still work from `references:`
   * written in the document and from {@link bibliography} and {@link csl}; a bibliography or style the document
   * names is not read, with a warning. Default `false`.
   */
  sandbox?: boolean;
  /**
   * Bibliography files (BibTeX, BibLaTeX, CSL JSON or YAML) that `[@key]` citations resolve from, as Pandoc's
   * `--bibliography`: they replace any the document names. Relative paths resolve from {@link cwd}. A file
   * that does not exist makes `convert()` reject with a `ConversionError` (`stage: 'setup'`). Citations are
   * resolved only when a bibliography is given here or in the document, or the document has `references:`.
   */
  bibliography?: string | readonly string[];
  /** A CSL style file for the citations and the bibliography, as Pandoc's `--csl`. Default: Chicago author-date. */
  csl?: string;
  /** Node executable the Lua filter runs the diagram bridge with. Default: `process.execPath`. */
  nodeBin?: string;
}

/** One non-fatal problem (or one note), with where it is in the Markdown when that is known. */
export interface ConversionDiagnostic {
  /** What happened, as the engine says it, without its place. */
  message: string;
  /** The diagram it is about: 1 for the first ```mermaid / ```plantuml block of the document, and so on. */
  diagram?: number;
  /** That diagram's fence language as written: `mermaid`, `plantuml` or `puml`. */
  language?: string;
  /**
   * Line (1-based) of the block's opening fence in the Markdown, or of the unclosed fence. Left out when it
   * cannot be found for certain (the source's fences do not match the diagrams Pandoc read one for one).
   */
  line?: number;
}

/** A finished document. */
export interface ConvertResult {
  /** `pptx` only: how many slides the deck has. */
  slideCount?: number;
  /** The `.docx` (or `.odt`, `.pdf` or `.drawio`) file's bytes. */
  document: Buffer;
  /**
   * Non-fatal problems in the diagrams (syntax ignored, a SmartArt or chart that failed and was drawn as
   * shapes instead), one line each, place first: `warning: diagram 2, line 14: ...`. The same as
   * {@link diagnostics}, as text.
   */
  warnings: string[];
  /** The same problems as data: message, diagram number, language and line, in document order. */
  diagnostics: ConversionDiagnostic[];
  /**
   * Rendering choices that ask for no change, placed like the problems: a flowchart SmartArt cannot take (a
   * loop, a merge, a subgraph) drawn as shapes, with the reason. Not counted among {@link warnings}.
   */
  notes: ConversionDiagnostic[];
  /** Everything Pandoc and the filter wrote to stderr, for a log. */
  pandocStderr: string;
}

/** A conversion that produced no document. */
export declare class ConversionError extends Error {
  /** `setup`: filter or reference document · `pandoc`: Pandoc failed or is missing · `postprocess` · `print`: the browser wrote no PDF · `write`: the output file could not be written (open in Word, locked). */
  readonly stage: 'setup' | 'pandoc' | 'postprocess' | 'print' | 'write';
  /** Pandoc's stderr, when it ran. */
  readonly pandocStderr: string;
}

/**
 * Convert a Markdown document to `.docx`: Pandoc with the md2nativedocx filter, every ```mermaid block as
 * editable Word shapes, SmartArt or a native chart. Needs Pandoc installed. Never reads `MD2NATIVEDOCX_*`
 * environment variables: behavior comes from `options` only.
 *
 * @param source Markdown text, or `{ path }` of a file: Markdown (`.md`, `.markdown`, `.mdown`, `.mkd`, `.mkdn`,
 *   `.qmd`, `.Rmd`, read as Markdown), one diagram (`.mmd`, `.mermaid`, `.puml`, `.plantuml`), a draw.io file
 *   (`.drawio`, to `docx` or `odt` only: each page drawn as native shapes; refused past the limits of ADR 0017, with
 *   `stage: 'setup'`), or any other file whose extension picks Pandoc's reader.
 * @throws {ConversionError} when no document could be produced.
 */
export declare function convert(source: string | { path: string }, options?: ConvertOptions): Promise<ConvertResult>;

/** What {@link docxToMarkdown} changed on the way: nothing is dropped without being counted. */
export interface WordMarkdownReport {
  /** Links that kept their text but lost a target other than `http`, `https`, `mailto` or `tel`. */
  unsafeLinks: number;
  /** Pictures written as `[image: …]`: all without `imageFolder`, else those no Markdown viewer shows, or linked. */
  images: number;
  /** Drawings md2nativedocx did not write, kept as `[drawing: …]` with their alternative text. */
  drawings: number;
  /** Arrows attached to nothing at one end, and labels without their arrow, left out of a flowchart. */
  looseEnds: number;
  /** Tables with a cell of several lines, each such cell brought to one line. */
  tablesFlattened: number;
  /** Tracked insertions, deletions and replacements written as CriticMarkup. */
  revisions: number;
  /** Comments written as CriticMarkup. */
  comments: number;
  /** Headers and footers the front matter cannot say, left out; absent when there is none. */
  headersLeft?: number;
  /** What else Markdown has no words for, each kind with the text where it is; absent when there is none. Said in `warnings` too. */
  beyond?: Array<{ kind: 'merged' | 'control' | 'object' | 'endnote' | 'field' | 'unknown'; name?: string; places: string[]; count: number }>;
}

/**
 * Convert a Word document to Markdown (GitHub-flavoured, title block as YAML front matter): tracked changes
 * and comments as CriticMarkup, callouts as `> [!NOTE]`, captions and cross-references as `{#fig:x}` and
 * `@fig:x`, and the diagrams md2nativedocx wrote as ```mermaid blocks. Needs Pandoc installed; it runs with
 * `--sandbox`.
 *
 * The file is read under ADR 0014 §B: decompressed bytes counted while inflating; above 50 MB only with
 * `allowLarge`, above 200 MB never; at most 10 000 entries; no ZIP64, encryption or multi-disk archive; no
 * document type or entity declaration.
 *
 * @param source The `.docx` bytes, or `{ path }` of the file.
 * @throws {ConversionError} `stage: 'setup'` when the file cannot be read, is refused or is too large, `pandoc` when Pandoc fails.
 */
export declare function docxToMarkdown(
  source: Uint8Array | { path: string },
  options?: {
    allowLarge?: boolean;
    pandocBin?: string;
    timeoutMs?: number;
    /** Folder the Markdown names pictures in, relative to it (`report-images`). Nothing is written: see `images`. */
    imageFolder?: string;
  },
): Promise<{
  markdown: string;
  /** The files `imageFolder` must hold, named by md2nativedocx (`image-1.png`), each picture once. */
  images: Array<{ name: string; data: Uint8Array }>;
  report: WordMarkdownReport;
  /** What else the Markdown does not say as the document does, with its place: merged cells, a form control, an endnote… */
  warnings: string[];
}>;
