// Quarto diagram cells (TODO §5.1). Quarto writes a diagram as ```{mermaid} (an executable cell), where
// Pandoc Markdown wants ```{.mermaid} or ```mermaid. Pandoc does not read `{mermaid}` as an attribute,
// so the fence is not a fence at all: the whole cell becomes inline code in a paragraph and the diagram
// is lost without a warning. Quarto itself rewrites its cells before Pandoc runs; this does the same for
// the diagram languages this project draws, and nothing else.
//
// Shared by the CLI (and so the VS Code extension, which runs it) and the browser converter.

const ANY_FENCE = /^ {0,3}(`{3,}|~{3,})/;
/** A cell opening: the fence, `{`, the language, optional Pandoc attributes after a space, `}`. */
const QUARTO_DIAGRAM_OPEN = /^( {0,3})(`{3,}|~{3,})[ \t]*\{(mermaid|plantuml|puml)((?:[ \t][^}]*)?)\}[ \t]*$/i;

/**
 * `markdown` with every Quarto diagram cell opening (```` ```{mermaid} ````, `{plantuml}`, `{puml}`)
 * rewritten as Pandoc's ```` ```{.mermaid} ````, attributes after the language kept. Lines are neither
 * added nor removed, so line numbers in later warnings still point into the person's file. Fences inside
 * another fenced block (an example of Quarto syntax) are left alone, and the text is returned as is when
 * there is nothing to rewrite.
 * @param {string} markdown
 * @returns {string}
 */
export function rewriteQuartoDiagramCells(markdown) {
  if (!/\{(?:mermaid|plantuml|puml)\b/i.test(markdown)) return markdown;
  const lines = markdown.split(/(\r\n|\r|\n)/); // separators kept at odd indexes, so the text joins back unchanged
  let changed = false;
  for (let i = 0; i < lines.length; i += 2) {
    const line = lines[i] ?? '';
    const fence = ANY_FENCE.exec(line)?.[1];
    if (!fence) continue;
    const cell = QUARTO_DIAGRAM_OPEN.exec(line);
    if (cell) {
      lines[i] = `${cell[1]}${cell[2]}{.${(cell[3] ?? '').toLowerCase()}${cell[4] ?? ''}}`;
      changed = true;
    }
    // Skip to the closing fence (same character, at least as long), as Pandoc does.
    const closing = new RegExp(`^ {0,3}${fence[0] === '`' ? '`' : '~'}{${fence.length},}[ \\t]*$`);
    let j = i + 2;
    while (j < lines.length && !closing.test(lines[j] ?? '')) j += 2;
    i = j;
  }
  return changed ? lines.join('') : markdown;
}
