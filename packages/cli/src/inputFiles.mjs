/**
 * The input files a conversion accepts, by extension, in one place for `convert()`, the `.pptx` export and
 * `--merge-into`:
 *
 * - **Markdown**, read by Pandoc's Markdown reader whatever the extension says: `.md` and `.markdown`, the rarer
 *   `.mdown`, `.mkd` and `.mkdn`, Quarto's `.qmd` and R Markdown's `.Rmd` (Pandoc Markdown plus front matter and
 *   code chunks; their ```` ```{mermaid} ```` cells are rewritten by `quartoFences.mjs`). Pandoc picks its reader
 *   from the extension and knows neither `.qmd` nor `.Rmd`, so the reader is named.
 * - **A diagram file**, the whole file being one diagram with no fence of its own: Mermaid (`.mmd`, `.mermaid`)
 *   or PlantUML (`.puml`, `.plantuml`). It is converted as one fenced block, the same document a ```` ```mermaid ````
 *   block alone would make.
 *
 * - **A draw.io file** (`.drawio`), for a `.docx` or a `.odt` only: `drawioMarkdown.mjs` draws its pages.
 *
 * Any other extension is left to Pandoc, as before.
 */

import { extname } from 'node:path';

/** Extensions read as Markdown, lowercase, with the dot. */
export const MARKDOWN_EXTENSIONS = Object.freeze(['.md', '.markdown', '.mdown', '.mkd', '.mkdn', '.qmd', '.rmd']);

/** Extensions of a file that is one diagram, lowercase, with the fence language it is converted under. */
export const DIAGRAM_FILE_LANGUAGES = Object.freeze({ '.mmd': 'mermaid', '.mermaid': 'mermaid', '.puml': 'plantuml', '.plantuml': 'plantuml' });

/** Whether `path` names a Markdown file (case ignored). */
export function isMarkdownPath(path) {
  return MARKDOWN_EXTENSIONS.includes(extname(path).toLowerCase());
}

/** Whether `path` names a draw.io file (case ignored). */
export function isDrawioPath(path) {
  return extname(path).toLowerCase() === '.drawio';
}

/**
 * The fence language of a diagram file, or `undefined` when `path` is not one.
 * @param {string} path
 * @returns {'mermaid' | 'plantuml' | undefined}
 */
export function diagramFileLanguage(path) {
  return Object.hasOwn(DIAGRAM_FILE_LANGUAGES, extname(path).toLowerCase()) ? DIAGRAM_FILE_LANGUAGES[extname(path).toLowerCase()] : undefined;
}

/**
 * The Markdown a file's text stands for: the text itself, or for a diagram file the text in one fenced block.
 * A diagram's warnings are located at its fence line, here line 1, which is also where the diagram starts in
 * the file. The fence is longer than any run of backquotes in the text, so nothing in it can close the block.
 * @param {string} text
 * @param {string} path
 */
export function markdownOfFile(text, path) {
  const language = diagramFileLanguage(path);
  if (language === undefined) return text;
  const longestRun = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(Math.max(3, longestRun + 1));
  return `${fence}${language}\n${text.replace(/\s+$/, '')}\n${fence}\n`;
}
