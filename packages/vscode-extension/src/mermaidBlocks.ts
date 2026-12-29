/**
 * Parses ```mermaid fenced code blocks out of raw Markdown text.
 *
 * Deliberately VS Code-API-free: takes and returns plain strings/numbers, not
 * `vscode.TextDocument`. That makes it testable with a plain `node:test` run,
 * no Extension Development Host required — mirrors packages/core's "pure
 * function, no I/O" convention for anything that can be one.
 */

export interface MermaidBlock {
  /** 0-based index among mermaid blocks in the document, in source order. */
  index: number;
  /** 0-based line of the opening ` ```mermaid ` fence. */
  fenceLine: number;
  /** 0-based line of the closing ` ``` ` fence. */
  closingFenceLine: number;
  /** Diagram source, fences excluded. A PlantUML block missing its `@startuml`/`@enduml` lines gets them
   * added (as the Pandoc filter does), since the core recognises PlantUML by that header. */
  source: string;
  /** Fence language, lowercase: `mermaid`, `plantuml` or `puml`. */
  lang: DiagramFenceLang;
  /** Nearest preceding ATX heading (`# ...`) text, or null if none. */
  precedingHeading: string | null;
}

/** Fence languages converted to a diagram (same list as the Pandoc filter). */
export type DiagramFenceLang = 'mermaid' | 'plantuml' | 'puml';

const ANY_FENCE = /^(`{3,}|~{3,})/;
const OPEN_FENCE = /^(`{3,})\s*(mermaid|plantuml|puml)\s*$/i;

/** `source` as the core must see it: a PlantUML block may leave out `@startuml`/`@enduml` (GitLab and Kroki
 * accept that). Mirrors `packages/pandoc-filter/md2nativedocx.lua`. */
function normalizeSource(source: string, lang: DiagramFenceLang): string {
  if (lang === 'mermaid' || /^\s*@start/.test(source)) return source;
  return `@startuml\n${source}\n@enduml`;
}
const HEADING = /^#{1,6}\s+(.+?)\s*#*$/;

export function parseMermaidBlocks(text: string): MermaidBlock[] {
  const lines = text.split(/\r\n|\r|\n/);
  const blocks: MermaidBlock[] = [];
  let currentHeading: string | null = null;
  let index = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    const openMatch = OPEN_FENCE.exec(trimmed);
    if (!openMatch) {
      // A non-mermaid fence (```js, ```bash, ~~~...) still opens a code
      // block that must be skipped wholesale — otherwise a shell/Python
      // comment line ("# some comment") inside it would be misread as a
      // Markdown heading and corrupt the title used for block-only export.
      const otherFence = ANY_FENCE.exec(trimmed);
      if (otherFence) {
        const marker = otherFence[1] ?? '```';
        const closeRe = new RegExp(`^${marker}\\s*$`);
        let j = i + 1;
        while (j < lines.length && !closeRe.test((lines[j] ?? '').trim())) j++;
        i = j; // if unterminated, j reaches EOF and the outer loop ends
        continue;
      }
      const headingMatch = HEADING.exec(line);
      if (headingMatch) {
        currentHeading = headingMatch[1] ?? null;
      }
      continue;
    }

    const fenceMarker = openMatch[1] ?? '```';
    const closeRe = new RegExp(`^${fenceMarker}\\s*$`);
    let closingFenceLine = -1;
    for (let j = i + 1; j < lines.length; j++) {
      if (closeRe.test((lines[j] ?? '').trim())) {
        closingFenceLine = j;
        break;
      }
    }
    // An unterminated fence (no closing ``` before EOF) is not a usable
    // block — nothing to export, and Pandoc itself would treat the rest of
    // the document as inside the code block. Skip it rather than guess.
    if (closingFenceLine === -1) break;

    const lang = (openMatch[2] ?? 'mermaid').toLowerCase() as DiagramFenceLang;
    blocks.push({
      index: index++,
      fenceLine: i,
      closingFenceLine,
      source: normalizeSource(lines.slice(i + 1, closingFenceLine).join('\n'), lang),
      lang,
      precedingHeading: currentHeading,
    });
    i = closingFenceLine;
  }

  return blocks;
}

/** After a blank line, what starts a block of Markdown and no line of a diagram. */
const MARKDOWN_BLOCK = /^(?:[-*+] |\d+[.)] |> |\||(?:-{3,}|\*{3,})\s*$)/;
/** What a line of a diagram has and a sentence has not. */
const DIAGRAM_SIGNS = /--|==|->|<-|-[)x]|::|[[\]{}|]|^note (?:over|left|right)\b/i;
/** Four words or more (or Chinese), a capital first, a full stop last. */
const SENTENCE = /^(?:\p{Lu}\S*(?:\s+\S+){3,}|\p{Lo}.*)[.!?…:。！？：]["»”)]*$/u;

function isProse(line: string, indent: number): boolean {
  const text = line.trim();
  if (line.length - line.trimStart().length > indent) return false;
  return MARKDOWN_BLOCK.test(text) || (SENTENCE.test(text) && !DIAGRAM_SIGNS.test(text));
}

/** A ```mermaid fence that is never closed (TODO §R1.5). Pandoc alone would turn it into a code block running to
 * the end of the file; the export closes it where {@link UnclosedMermaidFence.suggestedCloseBeforeLine} says. */
export interface UnclosedMermaidFence {
  /** 0-based line of the opening fence. */
  fenceLine: number;
  /** The fence marker to close with (```` ``` ```` or longer). */
  marker: string;
  /** 0-based line before which a closing fence is most likely meant: the next heading or fenced block
   * after the opening, or Markdown after a blank line, else the end of the file (`lineCount`). */
  suggestedCloseBeforeLine: number;
}

/** Every unclosed ```mermaid fence in `text` (at most one: an unterminated fence runs to the end of the
 * file, so nothing after it is parsed). Other fenced blocks are skipped wholesale, as Pandoc does.
 * Mirrors `packages/cli/src/unclosedFences.mjs`. */
export function findUnclosedMermaidFences(text: string): UnclosedMermaidFence[] {
  const lines = text.split(/\r\n|\r|\n/);
  for (let i = 0; i < lines.length; i++) {
    const trimmed = (lines[i] ?? '').trim();
    const mermaid = OPEN_FENCE.exec(trimmed);
    const marker = mermaid?.[1] ?? ANY_FENCE.exec(trimmed)?.[1];
    if (!marker) continue;
    const closeRe = new RegExp(`^${marker}\\s*$`);
    let j = i + 1;
    while (j < lines.length && !closeRe.test((lines[j] ?? '').trim())) j++;
    if (j >= lines.length) {
      if (!mermaid) return [];
      const opening = lines[i] ?? '';
      const indent = opening.length - opening.trimStart().length;
      let at = i + 1;
      while (at < lines.length) {
        const line = lines[at] ?? '';
        if (HEADING.test(line) || ANY_FENCE.test(line.trim()) || (at > i + 1 && (lines[at - 1] ?? '').trim() === '' && isProse(line, indent))) break;
        at++;
      }
      return [{ fenceLine: i, marker, suggestedCloseBeforeLine: at }];
    }
    i = j;
  }
  return [];
}

/** Find the block whose fence spans a given 0-based line, if any. */
export function blockAtLine(blocks: MermaidBlock[], line: number): MermaidBlock | null {
  return blocks.find((b) => line >= b.fenceLine && line <= b.closingFenceLine) ?? null;
}

/** Wrap raw Mermaid source in a minimal, standalone Markdown document (title
 * + one mermaid block) — the same envelope shape used by the corpus
 * generator (scripts/generate-corpus.mjs). Pandoc/the Lua filter only ever
 * see a ` ```mermaid ` fenced block inside Markdown, so this is also how a
 * raw `.mmd` file (which has no fences of its own) becomes exportable. */
export function wrapMermaidSource(source: string, title: string, lang: DiagramFenceLang = 'mermaid'): string {
  return `# ${title}\n\n\`\`\`${lang}\n${source}\n\`\`\`\n`;
}

/** Wrap a single diagram's source in a minimal, standalone Markdown document
 * — reused here for "export this block only". */
export function wrapBlockAsDocument(block: MermaidBlock): string {
  return wrapMermaidSource(block.source, block.precedingHeading ?? 'Diagramme', block.lang);
}

/** Markdown extensions, lowercase, with the dot: `.md` and its rarer spellings, Quarto's `.qmd` and R Markdown's
 * `.Rmd`. ` ```mermaid ` fences in any of them parse the same way; the CLI names Pandoc's Markdown reader for all
 * of them (`packages/cli/src/inputFiles.mjs`, the same list), since Pandoc knows neither `.qmd` nor `.Rmd`. */
export const MARKDOWN_EXTENSIONS = ['.md', '.markdown', '.mdown', '.mkd', '.mkdn', '.qmd', '.rmd'] as const;

/** Extensions of a file that is one diagram, with no fence of its own, and the fence language it is exported
 * under (same list as `packages/cli/src/inputFiles.mjs`). */
export const DIAGRAM_FILE_LANGS: Readonly<Record<string, 'mermaid' | 'plantuml'>> = { '.mmd': 'mermaid', '.mermaid': 'mermaid', '.puml': 'plantuml', '.plantuml': 'plantuml' };

/** File extensions this extension can export, lowercase, with the leading dot — kept in one place so the
 * command handlers, the status bar, and the CodeLens provider agree on what counts as "exportable" without
 * depending on a document's `languageId` (a `.mmd` or `.puml` file has no guaranteed language association
 * unless some other extension defines one). */
export const EXPORTABLE_EXTENSIONS: readonly string[] = [...MARKDOWN_EXTENSIONS, ...Object.keys(DIAGRAM_FILE_LANGS)];

/** Glob patterns (document selectors) for the same files. A pattern is matched with its case, so R Markdown's
 * usual `.Rmd` is named beside `.rmd`. */
export const MARKDOWN_GLOB = `**/*.{${[...MARKDOWN_EXTENSIONS.map((ext) => ext.slice(1)), 'Rmd'].join(',')}}`;
export const EXPORTABLE_GLOB = `**/*.{${[...EXPORTABLE_EXTENSIONS.map((ext) => ext.slice(1)), 'Rmd'].join(',')}}`;

/** `filePath`'s extension, lowercase, with the dot (`''` when it has none). */
function extensionOf(filePath: string): string {
  const name = filePath.slice(Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\')) + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot).toLowerCase() : '';
}

/** Whether `filePath`'s extension is one this extension can export
 * (case-insensitive). */
export function isExportablePath(filePath: string): boolean {
  return EXPORTABLE_EXTENSIONS.includes(extensionOf(filePath));
}

/** Whether `filePath` is a draw.io file: exported to Word or LibreOffice only (ADR 0017), and no text the previews,
 * CodeLenses or block commands read, so not one of {@link EXPORTABLE_EXTENSIONS}. */
export function isDrawioPath(filePath: string): boolean {
  return extensionOf(filePath) === '.drawio';
}

/** The fence language of a diagram file (`.mmd`, `.mermaid`, `.puml`, `.plantuml`), or `undefined` for a
 * Markdown file, which may contain zero or more fenced diagram blocks. */
export function diagramFileLang(filePath: string): 'mermaid' | 'plantuml' | undefined {
  const ext = extensionOf(filePath);
  return Object.hasOwn(DIAGRAM_FILE_LANGS, ext) ? DIAGRAM_FILE_LANGS[ext] : undefined;
}

/** Whether `filePath` is a diagram file rather than Markdown. */
export function isDiagramFilePath(filePath: string): boolean {
  return diagramFileLang(filePath) !== undefined;
}

/** The diagram a diagram file holds, as the core must see it (`@startuml` added to PlantUML that leaves it out). */
export function diagramFileSource(text: string, filePath: string): string {
  return normalizeSource(text, diagramFileLang(filePath) ?? 'mermaid');
}
