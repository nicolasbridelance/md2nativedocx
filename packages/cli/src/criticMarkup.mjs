// CriticMarkup (TODO §5.1, lot B): `{++ added ++}`, `{-- deleted --}`, `{~~ old ~> new ~~}`,
// `{>> comment <<}` and `{== highlighted ==}`. Pandoc has no reader for it, and its Markdown reader breaks
// the delimiters apart: smart punctuation turns `{--` into `{–`, and `~~` opens a strikeout. So before
// Pandoc reads the text, each delimiter of a complete construct becomes one character of a private-use
// range, which Pandoc keeps as plain text; `packages/pandoc-filter/criticmarkup.lua` turns those
// characters into Pandoc's own revision and comment spans, the ones its `.docx` writer makes Word
// revisions and comments of, and puts the delimiters back wherever the text is code.
//
// Shared by the CLI (and so the VS Code extension and the MCP server) and the browser converter.

/** The delimiters, in the order of their private-use characters (U+FFF80 onwards, Supplementary PUA-A). */
const DELIMITERS = ['{++', '++}', '{--', '--}', '{~~', '~>', '~~}', '{>>', '<<}', '{==', '==}'];
const FIRST_MARK = 0xfff80;
const mark = (delimiter) => String.fromCodePoint(FIRST_MARK + DELIMITERS.indexOf(delimiter));
const ANY_MARK = /[\u{FFF80}-\u{FFF8A}]/u;

/** One construct, delimiters and content; `[\s\S]` because a construct may run over a line break. */
const CONSTRUCT = /\{\+\+([\s\S]*?)\+\+\}|\{--([\s\S]*?)--\}|\{~~([\s\S]*?)~>([\s\S]*?)~~\}|\{>>([\s\S]*?)<<\}|\{==([\s\S]*?)==\}/g;
/** CriticMarkup stays inside a paragraph: a construct over a blank line is not one. */
const BLANK_LINE = /\n[ \t]*\r?\n/;
const ANY_FENCE = /^ {0,3}(`{3,}|~{3,})/;

/**
 * `text` (no fenced code inside) with the delimiters of every complete construct replaced by their marks.
 * @param {string} text
 */
function markConstructs(text) {
  let out = '';
  let from = 0;
  const construct = new RegExp(CONSTRUCT); // its own position: the content of a construct may hold others
  for (let m = construct.exec(text); m !== null; m = construct.exec(text)) {
    if (BLANK_LINE.test(m[0])) {
      construct.lastIndex = m.index + 1; // not a construct; one starting later inside it still may be
      continue;
    }
    let marked;
    if (m[1] !== undefined) marked = `${mark('{++')}${markConstructs(m[1])}${mark('++}')}`;
    else if (m[2] !== undefined) marked = `${mark('{--')}${markConstructs(m[2])}${mark('--}')}`;
    else if (m[3] !== undefined) marked = `${mark('{~~')}${m[3]}${mark('~>')}${m[4]}${mark('~~}')}`;
    else if (m[5] !== undefined) marked = `${mark('{>>')}${m[5]}${mark('<<}')}`;
    else marked = `${mark('{==')}${markConstructs(m[6])}${mark('==}')}`;
    out += text.slice(from, m.index) + marked;
    from = m.index + m[0].length;
  }
  return out + text.slice(from);
}

/**
 * `markdown` with every CriticMarkup construct's delimiters replaced by the private-use characters
 * `criticmarkup.lua` reads. Fenced code blocks are left alone (a diagram is never touched); a construct
 * inside inline or indented code is marked but put back by the filter. Lines are neither added nor removed.
 * Text that already holds one of those characters is returned unchanged, so a mark always means a
 * delimiter.
 * @param {string} markdown
 * @returns {string}
 */
export function markCriticMarkup(markdown) {
  if (!/\{(?:\+\+|--|~~|>>|==)/.test(markdown) || ANY_MARK.test(markdown)) return markdown;
  const lines = markdown.split(/(?<=\n)/); // each line keeps its line break
  let out = '';
  let prose = '';
  for (let i = 0; i < lines.length; i++) {
    const fence = ANY_FENCE.exec(lines[i] ?? '')?.[1];
    if (!fence) {
      prose += lines[i];
      continue;
    }
    out += markConstructs(prose);
    prose = '';
    const closing = new RegExp(`^ {0,3}${fence[0] === '`' ? '`' : '~'}{${fence.length},}[ \\t]*\\r?\\n?$`);
    let j = i + 1;
    while (j < lines.length && !closing.test(lines[j] ?? '')) j++;
    out += lines.slice(i, j + 1).join('');
    i = j;
  }
  return out + markConstructs(prose);
}
