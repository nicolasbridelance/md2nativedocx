// Unclosed ```mermaid fences (TODO §R1.5). Pandoc turns an unterminated fence into a code block running to the end
// of the file, without any warning: the diagram and everything after it silently stop being converted. The fence is
// closed here before Pandoc reads the text, and the export log says where. The usual cause is an AI assistant's answer
// copied from its ```markdown block: the diagram's own closing fence ended that block, so it is not in the copy.
//
// Where the block ends is mirrored by `packages/vscode-extension/src/mermaidBlocks.ts` (`findUnclosedMermaidFences`):
// the extension is TypeScript and bundles this package as a vendored copy, so the few lines are kept in both places.

const ANY_FENCE = /^(`{3,}|~{3,})/;
const OPEN_MERMAID = /^(`{3,})\s*mermaid\s*$/i;
const HEADING = /^#{1,6}\s/;
/** After a blank line, what starts a block of Markdown and no line of a diagram. */
const MARKDOWN_BLOCK = /^(?:[-*+] |\d+[.)] |> |\||(?:-{3,}|\*{3,})\s*$)/;
/** What a line of a diagram has and a sentence has not. */
const DIAGRAM_SIGNS = /--|==|->|<-|-[)x]|::|[[\]{}|]|^note (?:over|left|right)\b/i;
/** Four words or more (or Chinese), a capital first, a full stop last. */
const SENTENCE = /^(?:\p{Lu}\S*(?:\s+\S+){3,}|\p{Lo}.*)[.!?…:。！？：]["»”)]*$/u;

/** @param {string} line @param {number} indent The opening fence's. */
const isProse = (line, indent) => {
  const text = line.trim();
  if (line.length - line.trimStart().length > indent) return false;
  return MARKDOWN_BLOCK.test(text) || (SENTENCE.test(text) && !DIAGRAM_SIGNS.test(text));
};

/**
 * `text` with every unclosed ```mermaid fence closed: before the next heading, fence, or Markdown after a blank line,
 * else at the end. The closing line takes the place of a blank one where there is one, so that the lines after it keep
 * their numbers. Other fenced blocks are skipped wholesale, as Pandoc does, so a mermaid fence shown inside a longer
 * ````-fenced example, or after another block left open, is not touched.
 * @param {string} text
 * @returns {{ text: string, closed: Array<{ line: number, end: number }> }} `closed`: each fence's line and the last line
 *   of its diagram, 1-based, in `text` as given.
 */
export function closeMermaidFences(text) {
  const lines = text.split(/\r\n|\r|\n/);
  /** @type {Array<{ line: number, end: number }>} */
  const closed = [];
  let inserted = 0;
  for (let i = 0; i < lines.length; i++) {
    const opening = lines[i] ?? '';
    const mermaid = OPEN_MERMAID.exec(opening.trim());
    const marker = mermaid?.[1] ?? ANY_FENCE.exec(opening.trim())?.[1];
    if (!marker) continue;
    const close = new RegExp(`^${marker}\\s*$`);
    let j = i + 1;
    while (j < lines.length && !close.test((lines[j] ?? '').trim())) j++;
    if (j >= lines.length) {
      if (!mermaid) break; // runs to the end of the file: nothing after it is parsed either
      const indent = opening.length - opening.trimStart().length;
      let at = i + 1;
      while (at < lines.length) {
        const line = lines[at] ?? '';
        if (HEADING.test(line) || ANY_FENCE.test(line.trim()) || (at > i + 1 && (lines[at - 1] ?? '').trim() === '' && isProse(line, indent))) break;
        at++;
      }
      let last = at;
      while (last > i + 1 && (lines[last - 1] ?? '').trim() === '') last--;
      closed.push({ line: i + 1 - inserted, end: last - inserted });
      const fence = `${opening.slice(0, indent)}${marker}`;
      if (last < at) lines[last] = fence;
      else {
        lines.splice(last, 0, fence);
        inserted++;
      }
      j = last;
    }
    i = j;
  }
  if (closed.length === 0) return { text, closed };
  const eol = /\r\n|\r|\n/.exec(text)?.[0] ?? '\n';
  const out = lines.join(eol);
  return { text: out.endsWith(eol) ? out : out + eol, closed };
}

/**
 * One diagnostic per unclosed ```mermaid fence in `text`: its line, and where it was closed.
 * @param {string} text
 * @returns {Array<{ message: string, line: number }>}
 */
export function unclosedFenceDiagnostics(text) {
  return closeMermaidFences(text).closed.map(({ line, end }) => ({
    message: `the \`\`\`mermaid block is never closed: read as if it ended after line ${end}. Add a closing \`\`\` line there.`,
    line,
  }));
}

/**
 * Export-log warnings for every unclosed ```mermaid fence in `text`.
 * @param {string} text
 * @returns {string[]}
 */
export function unclosedFenceWarnings(text) {
  return unclosedFenceDiagnostics(text).map((d) => `warning: line ${d.line}: ${d.message}`);
}
