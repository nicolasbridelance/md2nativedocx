/**
 * Markdown cut into its top-level blocks, with where each one is, for the merge of Word's edits (ADR 0015).
 *
 * Not a Markdown parser (Pandoc is the only one, AGENTS.md rule 1): blank lines outside code fences, `:::` divs,
 * comments and lists. The merge checks every cut against what Pandoc makes of it (`word-merge.mjs`), and joins two
 * blocks again when the cut changed something.
 */

const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const DIV_OPEN = /^ {0,3}:{3,}\s*[^\s:]/;
const DIV_CLOSE = /^ {0,3}:{3,}\s*$/;
const LIST_ITEM = /^ {0,3}(?:[-*+]|\(?(?:\d+|[a-zA-Z#@])[.)]|\(@[^)]*\))(?:\s|$)/;
const CAPTION = /^ {0,3}(?::\s|Table:\s)/;
const HEADING = /^#{1,6}\s/;

/**
 * @typedef {{ text: string, start: number, end: number, line: number }} Block `line` counts from 0.
 */

/**
 * The YAML block at the top, with its delimiters and line end, or `''`.
 * @param {string} markdown
 */
export function frontMatterOf(markdown) {
  return /^---[ \t]*\n(?:(?!---[ \t]*$|\.\.\.[ \t]*$).*\n)*(?:---|\.\.\.)[ \t]*(?:\n|$)/m.exec(markdown.startsWith('---') ? markdown : '')?.[0] ?? '';
}

/**
 * The blocks of a Markdown text (LF line ends), in order. What lies between two of them is white space.
 * @param {string} markdown @param {number} [from] Where the body starts, after the front matter.
 * @returns {Block[]}
 */
export function markdownBlocks(markdown, from = 0) {
  /** @type {Block[]} */
  const blocks = [];
  let lineNumber = markdown.slice(0, from).split('\n').length - 1;
  let fence = '';
  let divs = 0;
  let comment = false;
  let blank = true;
  let offset = from;
  for (const line of markdown.slice(from).split('\n')) {
    const end = offset + line.length;
    const last = blocks[blocks.length - 1];
    const enclosed = fence !== '' || divs > 0 || comment;
    if (line.trim() !== '' || (enclosed && last)) {
      const joined =
        enclosed ||
        (last !== undefined &&
          (blank
            ? // After a blank line: an indented line goes on with its list or note, another item with its list, a
              // caption with the table or the diagram above it.
              /^(?: {2,}|\t)\S?/.test(line) && /^(?:\[\^| {0,3}(?:[-*+:~]|\(?[\w#@]+[.)])\s)/.test(last.text) ||
              (LIST_ITEM.test(line) && LIST_ITEM.test(last.text)) ||
              (CAPTION.test(line) && !CAPTION.test(last.text) && /(?:^|\n) {0,3}(?:\||\+[-=]|`{3,}|~{3,}|-{3,}[ -]*$)[^\n]*$/.test(last.text))
            : !(HEADING.test(last.text) && !last.text.includes('\n'))));
      if (joined && last) {
        last.text = markdown.slice(last.start, end);
        last.end = end;
      } else {
        blocks.push({ text: line, start: offset, end, line: lineNumber });
      }
      const mark = FENCE.exec(line);
      if (fence) {
        if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && mark[2].trim() === '') fence = '';
      } else if (mark && !(mark[1][0] === '`' && mark[2].includes('`'))) {
        fence = mark[1];
      } else {
        if (DIV_OPEN.test(line)) divs++;
        else if (DIV_CLOSE.test(line) && divs > 0) divs--;
        const opened = line.lastIndexOf('<!--');
        if (opened >= 0 && line.indexOf('-->', opened) < 0) comment = true;
        else if (comment && line.includes('-->')) comment = false;
      }
    }
    blank = line.trim() === '' && !fence;
    offset = end + 1;
    lineNumber++;
  }
  return blocks;
}

/**
 * @typedef {object} DiagramFence A fenced diagram in the source.
 * @property {number} start @property {number} end Offsets of the whole fence, its indentation left out.
 * @property {number} line The opening fence's, counted from 0.
 * @property {string} open The opening line. @property {string} close The closing line, its indentation included.
 * @property {string} body The diagram's source, with its line ends and indentation.
 * @property {string} language `mermaid`, `plantuml` or `puml`.
 * @property {string} [label] The figure's label (`fig:flow`). @property {string} [caption] Its caption, unescaped.
 */

/**
 * The diagrams of a text, wherever they are (a list item, a quote).
 * @param {string} text @returns {DiagramFence[]}
 */
export function diagramFences(text) {
  /** @type {DiagramFence[]} */
  const out = [];
  const opening = /^([ \t>]*(?:(?:[-*+]|\d+[.)])[ \t]+)?)(`{3,}|~{3,})([^\n]*)\n/gm;
  for (let m = opening.exec(text); m; m = opening.exec(text)) {
    const bodyStart = m.index + m[0].length;
    const closing = new RegExp(`^[ \\t>]*${m[2][0]}{${m[2].length},}[ \\t]*$`, 'm').exec(text.slice(bodyStart));
    const closeAt = closing ? bodyStart + closing.index : text.length;
    const end = closing ? closeAt + closing[0].length : text.length;
    opening.lastIndex = end;
    const info = m[3].trim();
    const language = /^(?:\{\s*\.?)?(mermaid|plantuml|puml)\b/i.exec(info)?.[1].toLowerCase();
    if (!language || !closing) continue;
    const start = m.index + m[1].length;
    const body = text.slice(bodyStart, closeAt);
    const label = /#([\w:.-]+)/.exec(info.startsWith('{') ? info.replace(/"(?:\\.|[^"\\])*"/g, '') : '')?.[1] ?? /^[ \t>]*%%\|\s*label:\s*(\S+)/m.exec(body)?.[1];
    const caption = /\bcaption="((?:\\.|[^"\\])*)"/.exec(info)?.[1];
    out.push({
      start,
      end,
      line: text.slice(0, start).split('\n').length - 1,
      open: text.slice(start, bodyStart),
      close: closing[0],
      body,
      language,
      ...(label ? { label: label.replace(/^(fig|tbl)-/, '$1:') } : {}),
      ...(caption !== undefined ? { caption: caption.replace(/\\(.)/g, '$1') } : {}),
    });
  }
  return out;
}
