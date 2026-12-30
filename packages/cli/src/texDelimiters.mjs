// LaTeX's own delimiters, `\(…\)` and `\[…\]`, as AI assistants often write formulas. Pandoc's Markdown reads them as
// escaped parentheses and brackets, so the formula came out as text, or lost its commands. Before Pandoc reads the
// text, those that hold a formula become `$…$` and `$$…$$`, which it does read.
//
// Pandoc's `tex_math_single_backslash` would take every pair for a formula, but `\[note\]` is also how a bracket is
// kept a bracket, in Markdown that people and converters write: only what reads as a formula is changed (`isFormula`).
//
// Shared by the CLI (and so the VS Code extension and the MCP server) and the browser converter.

const FENCE = /^[ \t>]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)*(`{3,}(?!.*`)|~{3,})/;
/** A line that ends a paragraph, a quotation's included. */
const BLANK = /^[ \t>]*\r?\n?$/;
const LIST_ITEM = /^([ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+)\S/;

/** A TeX command. In escaped text the backslash is doubled, `\\alpha`: no command. */
const COMMAND = /(?<!\\)(?:\\\\)*\\[A-Za-z]/;
/** What Markdown holds and a formula does not: code, emphasis, a link, an address, an escaped star or underscore. */
const MARKUP = /`|\*\*|\]\(|:\/\/|\\[*_#<>]/;

/**
 * Whether the text between two delimiters is a formula.
 * @param {string} content @param {boolean} display `\[…\]` @param {boolean} alone Nothing else in its paragraph.
 */
function isFormula(content, display, alone) {
  if (!/\S/.test(content) || content.replace(/\\\$/g, '').includes('$')) return false; // a `$` would end the equation
  if (COMMAND.test(content)) return true;
  if (MARKUP.test(content)) return false;
  // Two words in a row, or one of Chinese: a sentence.
  if (/(?<!\p{L})\p{L}{3,}[\s,;:]+\p{L}{3,}|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]{2,}/u.test(content)) return false;
  if (/[=^_]/.test(content)) return !display || /^\s/.test(content) || (alone && !/\p{L}{4,}/u.test(content));
  // Without a sign: `\(n\)`, `\(f(x)\)`, but neither `\(rate\)` nor the box of a task, `\[ x \]`.
  return !display && !/\p{L}{3,}/u.test(content);
}

/**
 * Each formula of one paragraph between LaTeX's delimiters. Every search for a closing sign starts where the last one
 * ended, or is not made again once it failed: the time taken grows with the length of the text, no faster.
 * @param {string} text
 * @returns {Array<{ start: number, end: number, display: boolean }>} Offsets, delimiters included.
 */
function formulasIn(text) {
  const found = [];
  /** @type {Set<string>} Closing signs known to be nowhere further on. */
  const absent = new Set();
  const closing = (/** @type {string} */ sign, /** @type {number} */ from) => {
    if (absent.has(sign)) return -1;
    const at = text.indexOf(sign, from);
    if (at === -1) absent.add(sign);
    return at;
  };
  const token = /`+|\$\$|<!--|\\[\s\S]/g;
  for (let m = token.exec(text); m !== null; m = token.exec(text)) {
    const [sign] = m;
    const from = m.index + sign.length;
    if (sign[0] === '`') {
      // Code: up to a run of as many backticks.
      if (absent.has(sign)) continue;
      const run = new RegExp(`(?<!\`)${sign}(?!\`)`, 'g');
      run.lastIndex = from;
      if (run.exec(text)) token.lastIndex = run.lastIndex;
      else absent.add(sign);
      continue;
    }
    if (sign === '$$' || sign === '<!--') {
      const close = sign === '$$' ? '$$' : '-->';
      const at = closing(close, from);
      if (at !== -1) token.lastIndex = at + close.length;
      continue;
    }
    if (sign !== '\\(' && sign !== '\\[') continue;
    const display = sign === '\\[';
    // The next delimiter must be the closing one: any other escape is part of the content.
    const inner = /\\[\s\S]/g;
    inner.lastIndex = from;
    let next = inner.exec(text);
    while (next !== null && !'()[]'.includes(next[0][1] ?? '')) next = inner.exec(text);
    if (next === null) break;
    if (next[0] !== (display ? '\\]' : '\\)')) {
      token.lastIndex = next.index;
      continue;
    }
    const end = next.index + 2;
    token.lastIndex = end;
    const before = text[m.index - 1] ?? '';
    const after = text[end] ?? '';
    // Not in a word or an address (`Set_\(a\)`), nor a link's text; `$x$2` is money to Pandoc.
    if (display ? /[([:]/.test(after) : /[\w/$]/.test(before) || /[\d$]/.test(after)) continue;
    const content = text.slice(from, next.index).replace(/\n[ \t]*>[ \t>]*/g, '\n');
    // `\(1\)` that opens a paragraph is a numbered point.
    if (!display && /^\s*\d+\s*$/.test(content) && /^[ \t>]*$/.test(text.slice(0, m.index))) continue;
    const alone = /^[ \t>]*$/.test(text.slice(0, m.index)) && !/\S/.test(text.slice(end));
    if (isFormula(content, display, alone)) found.push({ start: m.index, end, display });
  }
  return found;
}

/**
 * `markdown` with each formula between LaTeX's delimiters replaced by what `write` gives. Code blocks are left alone,
 * fenced or indented.
 * @param {string} markdown @param {(content: string, display: boolean) => string} write
 */
function replaceFormulas(markdown, write) {
  if (!/\\[([]/.test(markdown)) return markdown;
  let out = '';
  let paragraph = '';
  const flush = () => {
    let from = 0;
    for (const { start, end, display } of formulasIn(paragraph)) {
      out += paragraph.slice(from, start) + write(paragraph.slice(start + 2, end - 2), display);
      from = end;
    }
    out += paragraph.slice(from);
    paragraph = '';
  };
  const lines = markdown.split(/(?<=\n)/); // each line keeps its line break
  /** Where the text of the current list item starts: code is indented by four more. */
  let item = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const marker = FENCE.exec(line)?.[1];
    if (marker) {
      flush();
      const close = new RegExp(`^[ \\t>]*${marker[0]}{${marker.length},}[ \\t]*\\r?\\n?$`);
      let j = i + 1;
      while (j < lines.length && !close.test(lines[j] ?? '')) j++;
      out += lines.slice(i, j + 1).join('');
      i = j;
      continue;
    }
    if (BLANK.test(line)) {
      flush();
      out += line;
      continue;
    }
    if (paragraph === '') {
      const indent = (/^[ \t]*/.exec(line)?.[0] ?? '').replace(/\t/g, '    ').length;
      if (indent >= item + 4) {
        out += line;
        continue;
      }
      item = Math.min(item, indent);
    }
    const listed = LIST_ITEM.exec(line)?.[1];
    if (listed) item = listed.replace(/\t/g, '    ').length;
    paragraph += line;
  }
  flush();
  return out;
}

/**
 * `markdown` with its `\(…\)` and `\[…\]` formulas between `$` and `$$`. Lines are neither added nor removed.
 * @param {string} markdown
 * @returns {string}
 */
export function withDollarDelimiters(markdown) {
  return replaceFormulas(markdown, (content, display) => {
    if (display) return `$$${content}$$`;
    // Pandoc wants no space inside the dollars. A line break stays, outside; a final `\ ` keeps its space.
    const tex = content.trim();
    const edges = [content.slice(0, content.length - content.trimStart().length), content.slice(content.trimEnd().length)];
    const [open, close] = edges.map((edge) => (edge.includes('\n') ? '\n' : ''));
    return `${open}$${tex}${/(?<!\\)(?:\\\\)*\\$/.test(tex) ? ' {}' : ''}$${close}`;
  });
}

/**
 * Markdown this project wrote from a Word document, where equations are already between dollars: a text in brackets or
 * parentheses that {@link withDollarDelimiters} would take for a formula is written so that it stays a text.
 * @param {string} markdown
 * @returns {string}
 */
export function withPlainBrackets(markdown) {
  return replaceFormulas(markdown, (content, display) => (display ? `\\[${content}&#93;` : `\\(${content})`));
}
