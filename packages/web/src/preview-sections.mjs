/**
 * The Markdown cut into sections for the live preview (preview-engine.mjs): Pandoc reads a 140 000-character
 * document in about a second, too slow to follow typing, so each section is read and written on its own and
 * kept while its text does not change.
 *
 * A section starts at a heading written at the start of a line (`#` or underlined), never inside a fenced
 * code block or a `:::` div, so no construct is cut in two. What a section may use from elsewhere in the
 * document goes with it: the front matter (language, `references:`) and the footnote and link definitions,
 * which Pandoc reads wherever they are.
 */

/**
 * @typedef {object} Section
 * @property {string} text The section's own lines.
 * @property {number} line Its first line in the document, counted from 0.
 *
 * @typedef {object} SplitMarkdown
 * @property {string} frontMatter The YAML block at the top, with its delimiters, or `''`.
 * @property {string} definitions The footnote and link reference definitions, wherever they are.
 * @property {Section[]} sections The rest, in order; blank lines before the first heading make no section.
 * @property {string} openFence The fence of a code block left open at the end (being typed), or `''`.
 * @property {number} openDivs How many `:::` divs are left open at the end.
 */

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const DIV_OPEN = /^ {0,3}:{3,}\s*[^\s:]/;
const DIV_CLOSE = /^ {0,3}:{3,}\s*$/;
const ATX = /^#{1,6}(?:\s|$)/;
const SETEXT = /^(?:=+|-+)\s*$/;
/** A footnote definition (`[^1]: …`) or a link reference definition (`[id]: url`). */
const NOTE_DEFINITION = /^ {0,3}\[\^[^\]]+\]:/;
const LINK_DEFINITION = /^ {0,3}\[[^\]^][^\]]*\]:\s*\S/;

/**
 * @param {string} markdown
 * @returns {SplitMarkdown}
 */
export function splitSections(markdown) {
  const lines = markdown.split('\n');
  let start = 0;
  let frontMatter = '';
  if (/^---\s*$/.test(lines[0] ?? '')) {
    const end = lines.findIndex((line, i) => i > 0 && /^(?:---|\.\.\.)\s*$/.test(line));
    if (end > 0) {
      frontMatter = `${lines.slice(0, end + 1).join('\n')}\n`;
      start = end + 1;
    }
  }

  /** @type {Section[]} */
  const sections = [];
  /** @type {string[]} */
  const definitions = [];
  let fence = '';
  let divs = 0;
  let current = start;
  let inNote = false;
  // Blank lines alone (between the front matter and the first heading, say) are no section: nothing to draw.
  const cut = (at) => {
    const text = lines.slice(current, at).join('\n');
    if (text.trim() !== '') sections.push({ text, line: current });
    current = at;
  };
  for (let i = start; i < lines.length; i++) {
    const line = /** @type {string} */ (lines[i]);
    const fenceMark = FENCE.exec(line)?.[1];
    if (fence) {
      if (fenceMark && fenceMark[0] === fence[0] && fenceMark.length >= fence.length && line.trim() === fenceMark) fence = '';
      continue;
    }
    if (fenceMark) {
      fence = fenceMark;
      continue;
    }
    // A footnote definition goes on over its indented lines and the blank lines between them.
    if (inNote && (line.trim() === '' || /^(?: {4}|\t)/.test(line))) {
      definitions.push(line);
      continue;
    }
    inNote = NOTE_DEFINITION.test(line);
    if (inNote || LINK_DEFINITION.test(line)) definitions.push(line);
    if (DIV_OPEN.test(line)) divs += 1;
    else if (DIV_CLOSE.test(line) && divs > 0) divs -= 1;
    if (divs > 0) continue;
    if (ATX.test(line)) cut(i);
    else if (SETEXT.test(line) && i - 1 > current && (lines[i - 1] ?? '').trim() !== '' && (i - 2 < start || (lines[i - 2] ?? '').trim() === '')) cut(i - 1);
  }
  cut(lines.length);
  return { frontMatter, definitions: definitions.join('\n'), sections, openFence: fence, openDivs: divs };
}

/**
 * Whether the document uses something numbered or gathered across the whole of it (footnotes, citations,
 * cross-references): read section by section, these are numbered per section, so the preview is written
 * once more as a whole when the person pauses.
 * @param {string} markdown
 */
export function needsWholeDocument(markdown) {
  return /\[\^|\[-?@|@(?:fig|tbl|Fig|Tbl)[:-]|#(?:fig|tbl)[:-]|^\s*%%\| label:|^(?:references|bibliography):/m.test(markdown);
}
