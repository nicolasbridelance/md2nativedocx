/**
 * Live Markdown (UX_SPEC §2.4, D11): which line of the document's Markdown each Word paragraph became, so
 * the pane can follow the cursor and a click on a line can take Word to its paragraph, the way VS Code's
 * Markdown preview and its source scroll together.
 *
 * Pandoc says nothing of where a paragraph went, so the paragraphs are found by their text, in order: the
 * document's paragraphs and its Markdown come in the same order, and each paragraph is looked for after
 * the previous one found. Only letters and digits are compared, on both sides: Markdown's marks (`#`, `*`,
 * `|`, `\`…), punctuation and spacing differ between the two, and a link's target, written only in the
 * Markdown, comes after the text that starts the paragraph. A paragraph not found (empty, a drawing, text
 * Pandoc changed) gets the line of the last paragraph before it that was found.
 *
 * In the front matter, only what the body shows is looked in (the title block and the abstract): a header or a
 * language there is no paragraph of the body, and one with the same words would be taken for it.
 */

/** The front matter keys whose text is paragraphs of the body, in the order Word shows them. */
const BODY_KEYS = new Set(['title', 'subtitle', 'author', 'date', 'abstract-title', 'abstract']);

/** As many characters of a paragraph as are looked for: enough to tell it apart, short enough to survive an edit late in it. */
const KEY_LENGTH = 40;

/**
 * Text reduced to what both sides keep: its letters and digits, in lower case.
 * @param {string} text
 */
export function comparable(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
}

/**
 * How many lines the front matter takes at the top, its delimiters included: 0 without one.
 * @param {string[]} lines
 */
export function frontMatterLength(lines) {
  return lines[0] === '---' ? lines.indexOf('---', 1) + 1 : 0;
}

/**
 * The lines as the body's paragraphs are looked for in them: in the front matter, the text of {@link BODY_KEYS} alone.
 * @param {string[]} lines
 */
function bodyText(lines) {
  const end = frontMatterLength(lines);
  let shown = false;
  return lines.map((line, index) => {
    if (index >= end) return line;
    const key = /^([\w-]+):/.exec(line);
    if (key) shown = BODY_KEYS.has(key[1]);
    return shown ? line.slice(key?.[0].length ?? 0) : '';
  });
}

/**
 * The Markdown line of each paragraph, -1 when none could be found.
 * @param {string[]} paragraphs Each Word paragraph's text, in document order.
 * @param {string} markdown The document's Markdown.
 * @returns {number[]}
 */
export function mapParagraphs(paragraphs, markdown) {
  // The whole Markdown as one comparable string, with the line each of its characters came from.
  let flat = '';
  /** @type {number[]} */
  const lineAt = [];
  bodyText(markdown.split('\n')).forEach((line, index) => {
    const part = comparable(line);
    if (!part) return;
    flat += part;
    for (let i = 0; i < part.length; i++) lineAt.push(index);
  });
  let from = 0;
  return paragraphs.map((text) => {
    const key = comparable(text).slice(0, KEY_LENGTH);
    if (!key) return -1;
    const at = flat.indexOf(key, from);
    if (at < 0) return -1;
    from = at + key.length;
    return lineAt[at];
  });
}

/**
 * The line to show for a paragraph: its own, else that of the closest paragraph before it that has one.
 * @param {number[]} lines mapParagraphs' result
 * @param {number} paragraph
 * @returns {number} -1 when no paragraph up to this one was found
 */
export function lineOfParagraph(lines, paragraph) {
  for (let i = Math.min(paragraph, lines.length - 1); i >= 0; i--) if (lines[i] >= 0) return lines[i];
  return -1;
}

/**
 * The paragraph to go to for a line: the first one found on it, else the last one found before it.
 * @param {number[]} lines mapParagraphs' result
 * @param {number} line
 * @returns {number} -1 when no paragraph was found on or before this line
 */
export function paragraphOfLine(lines, line) {
  let best = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] < 0) continue;
    if (lines[i] === line) return i;
    if (lines[i] < line) best = i;
    else break;
  }
  return best;
}
