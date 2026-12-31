/**
 * The HTML Word, Excel or PowerPoint puts on the clipboard, made into plain HTML Pandoc reads well: the first half of
 * "Paste from Office as Markdown" (ADR 0014 §D; the second half is `word-clipboard.mjs`).
 *
 * A browser and VS Code give a page or an extension the HTML form of what Word copied, never its OOXML. That HTML
 * holds far more than its tags say (measured on Word 16.0, 2026-12-13): lists are paragraphs with `mso-list` in
 * their style and the bullet typed as text, footnotes and comments are anchors to blocks at the end, tracked
 * changes are `ins` and `del`, and shapes are VML inside a conditional comment, the connectors' ends in the head.
 * A field's result is plain text, its instruction in conditional comments around it; a form control is a `w:Sdt`
 * element, its kind an attribute (2026-12-31).
 *
 * Excel gives a table, its first row the header; PowerPoint gives paragraphs whose bullet is typed as text and whose
 * level is a class, bold and italic in the style of a `span` (both measured on Office 16.0, 2026-12-19).
 *
 * Any other page's HTML with headings, a table or a diagram's code goes the same way ({@link isStructuredHtml}): an AI
 * assistant's answer first of all, whose plain text has lost them (measured on ChatGPT without an account, 2026-12-29).
 *
 * Nothing of the source is copied through. The text is read token by token and **written again from an allowlist**:
 * the few tags below, with attributes this file writes itself (a link's `href` apart, checked later by `sanitize`).
 * Scripts, styles, frames, objects, comments and every other attribute have no way out, so the classes `md2n-…`
 * found in Pandoc's reading can only come from here. No file or address named by the HTML is ever opened: a picture
 * is written as its alternative text.
 */

import { attributes, xmlText } from './mermaid-text.mjs';
import { addBeyond, unreadField } from './word-beyond.mjs';
import { connectorRules, mermaidFromCanvas } from './word-flowchart.mjs';

/**
 * The Office application that put the HTML on the clipboard: Word (or Outlook, which writes with Word's engine), Excel
 * or PowerPoint. Null for anything else, this project's own *Copy for Word* included: its plain text is already the
 * Markdown.
 * @param {string} html @returns {'word' | 'excel' | 'powerpoint' | null}
 */
export function officeApp(html) {
  const head = html.slice(0, 20_000);
  if (/<meta\s+name=["']?Generator["']?\s+content=["']?md2nativedocx/i.test(head)) return null;
  if (/xmlns:w=["']urn:schemas-microsoft-com:office:word["']|<meta\s+name=["']?(?:Generator|ProgId)["']?\s+content=["']?(?:Microsoft Word|Word\.Document)/i.test(head)) return 'word';
  const other = /<meta\s+name=["']?(?:Generator|ProgId)["']?\s+content=["']?(?:Microsoft )?(Excel|PowerPoint)\b/i.exec(head)?.[1];
  return other ? /** @type {'excel' | 'powerpoint'} */ (other.toLowerCase()) : null;
}

/**
 * True when an Office application put the HTML on the clipboard and it says more than its plain text: one cell of
 * Excel is a word or a number, not a table.
 * @param {string} html
 */
export function isOfficeHtml(html) {
  const app = officeApp(html);
  return app === 'excel' ? /<td\b[\s\S]*?<td\b/i.test(html) : app !== null;
}

/** A table's rule or a fence: what the plain text of a page has when it is the page's Markdown. */
const IS_MARKDOWN = /^ {0,3}(?:`{3}|~{3}|\|? *:?-{3,}:? *\|)/m;

/**
 * True when the plain text has the page's headings as Markdown. A `# ` alone does not say so: it also starts a comment
 * in Python or in a shell, in an answer whose own headings stand bare (Copilot's *Copy*, 2026-12-29).
 * @param {string} html @param {string} plain
 */
function hasMarkdownHeadings(html, plain) {
  if (!/^ {0,3}#{1,6} /m.test(plain)) return false;
  const lines = new Set(plain.split('\n').map((line) => line.replace(/\s+/g, ' ').trim()));
  let found = false;
  for (const [, content] of html.matchAll(/<h[1-6]\b[^<>]{0,1000}>([^]{0,1000}?)<\/h[1-6]>/gi)) {
    const heading = xmlText(content.replace(/<[^<>]*>/g, '').replace(/&nbsp;/g, ' ')).replace(/\s+/g, ' ').trim();
    if (lines.has(heading)) return false;
    found = true;
  }
  return found;
}

/**
 * A block of code as Copilot copies it (2026-12-29): an empty paragraph, then a `div` a line, and no word of what it is.
 */
const LINES_OF_CODE = /<p><span><\/span><\/p>((?:<div><span>[^<]*<\/span><\/div>)+)(?:<p><\/p>)?/g;

/** How a Mermaid diagram starts, for a block of code whose language was not copied. */
const MERMAID_START =
  /^\s*(?:%%\{|(?:flowchart|graph)[ \t]+(?:TB|TD|BT|RL|LR)\b|(?:sequenceDiagram|classDiagram(?:-v2)?|stateDiagram(?:-v2)?|erDiagram|gantt|mindmap|timeline|gitGraph|journey|quadrantChart|requirementDiagram|(?:xychart|sankey|block|packet|architecture|radar)(?:-beta)?|C4(?:Context|Container|Component|Dynamic|Deployment)):?[ \t]*(?:\n|$)|pie(?:[ \t]+(?:showData|title)\b|[ \t]*\n))/;

/** Copilot's blocks of code as any other page writes them. @param {string} html */
function withPreformattedCode(html) {
  return html.replace(LINES_OF_CODE, (_, /** @type {string} */ lines) => {
    const code = lines.slice('<div><span>'.length, -'</span></div>'.length).split('</span></div><div><span>').join('\n').replace(/&nbsp;|\u00a0/g, ' ').trimEnd();
    if (!code) return '';
    const language = MERMAID_START.test(code) ? 'mermaid' : /^\s*@start(?:uml|mindmap|wbs|gantt|json|yaml)\b/.test(code) ? 'plantuml' : '';
    return `<pre><code${language ? ` class="language-${language}"` : ''}>${code}</code></pre>`;
  });
}

/** The longest formula looked for in a text, and how many places are tried in a page: the time stays that of reading it. */
const MAX_FORMULA = 400;
const MAX_FORMULA_TRIES = 10_000;

/**
 * True for TeX left as text: a command, and nothing that reads as a sentence or as a Windows path.
 * @param {string} text Still escaped.
 */
function isTex(text) {
  const tex = text.replace(/&#?\w{1,31};/g, ' ');
  if (!/(?:^|[^\w\\:])\\[A-Za-z]+/.test(tex) || /[A-Za-z]:\\|^\\\\/.test(tex)) return false;
  return !/\p{L}{4}/u.test(tex.replace(/\\(?:text|mathrm|operatorname)\{[^{}]*\}|\\[A-Za-z]+/g, ' '));
}

/**
 * The formula written from `at` in a text, between dollars or, their backslashes lost, between the parentheses of
 * `\(…\)`; null when there is none.
 * @param {string} text @param {number} at Where a `$` or a `(` is. @returns {string | null}
 */
function formulaAt(text, at) {
  const limit = Math.min(text.length, at + MAX_FORMULA);
  let end = -1;
  if (text[at] === '$') {
    end = text.slice(at + 1, limit).indexOf('$');
    if (end >= 0) end += at + 1;
  } else {
    for (let i = at, depth = 0; i < limit; i++) {
      if (text[i] === '(') depth++;
      else if (text[i] === ')' && --depth === 0) {
        end = i;
        break;
      }
    }
  }
  const tex = end < 0 ? '' : text.slice(at + 1, end);
  return isTex(tex) ? tex : null;
}

/** TeX without the Markdown escapes Copilot leaves in it (`\_`), those of a text inside it apart. @param {string} tex */
const withoutEscapes = (tex) => tex.replace(/(\\(?:text\w{0,2}|mathrm|operatorname)\{[^{}]*\})|\\([_*])/g, (_, text, sign) => text ?? sign);

/** A list item at the margin, then one under another, in Markdown. */
const ITEM = /^(?:[-*+]|\d{1,9}[.)])[ \t]/m;
const NESTED_ITEM = /^(?: {2,}|\t)\s*(?:[-*+]|\d{1,9}[.)])[ \t]/m;

/** True when a list of the HTML is inside another one's item. @param {string} html */
function hasNestedList(html) {
  let items = 0;
  for (const [, close, tag] of html.matchAll(/<(\/?)(li|ul|ol)(?=[\s>])/gi)) {
    if (tag.toLowerCase() === 'li') items = Math.max(0, items + (close ? -1 : 1));
    else if (!close && items > 0) return true;
  }
  return false;
}

/**
 * True when a page other than Office put on the clipboard HTML with headings, a table or a diagram's code, and a plain
 * text that is not their Markdown (ChatGPT, Copilot), or whose nested lists have lost their indentation (Gemini's *Copy*, 2026-12-29). A
 * page that gives its Markdown as plain text is otherwise left alone, and so is this project's own *Copy for Word*.
 * @param {string} html @param {string} plain
 */
export function isStructuredHtml(html, plain) {
  if (officeApp(html) !== null || /<meta\s+name=["']?Generator["']?\s+content=["']?md2nativedocx/i.test(html.slice(0, 20_000))) return false;
  if (!/<(?:h[1-6]|table)[\s>]|\b(?:data-code-language=["']?|lang(?:uage)?-)(?:mermaid|plantuml)\b/i.test(html) && html.search(LINES_OF_CODE) < 0) return false;
  return !(IS_MARKDOWN.test(plain) || hasMarkdownHeadings(html, plain)) || (ITEM.test(plain) && !NESTED_ITEM.test(plain) && hasNestedList(html));
}

/** The language a page gives its code, as a word safe in an attribute, or ''. @param {Record<string, string>} a */
function codeLanguage(a) {
  const name = a['data-code-language'] ?? a['data-language'] ?? /(?:^|\s)lang(?:uage)?-(\S+)/.exec(a.class ?? '')?.[1] ?? '';
  return /^[A-Za-z][\w+#.-]{0,29}$/.test(name) ? name.toLowerCase() : '';
}

/**
 * The cells of Excel's plain text that hold something, in order; null when it does not read as such.
 * @param {string} plain @returns {string[] | null}
 */
function filledCells(plain) {
  /** @type {string[]} */
  const cells = [];
  const text = plain.replace(/\r\n?/g, '\n');
  for (let at = 0; at < text.length; ) {
    const rest = /[\t\n]|$/g;
    rest.lastIndex = at;
    let end = /** @type {RegExpExecArray} */ (rest.exec(text)).index;
    let cell = text.slice(at, end);
    // A cell of several lines is between quotes, its own quotes doubled.
    if (cell.startsWith('"') && text[end] === '\n' && (cell.match(/"/g)?.length ?? 0) % 2 === 1) {
      let close = at + 1;
      while (close < text.length && (text[close] !== '"' || text[close + 1] === '"')) close += text[close] === '"' ? 2 : 1;
      if (close >= text.length || !/^[\t\n]?$/.test(text.slice(close + 1, close + 2))) return null;
      cell = text.slice(at + 1, close).replace(/""/g, '"');
      end = close + 1;
    }
    if (cell.trim()) cells.push(cell.trim());
    at = end + 1;
  }
  return cells;
}

/**
 * @typedef {object} CleanHtml
 * @property {string} html For Pandoc's `html` reader.
 * @property {Map<string, { source: string, placeholder: string }>} diagrams Flowcharts drawn as shapes, by the word
 *   that stands for each in `html`.
 * @property {string} calloutPrefix What starts the title of each callout table (see `word-callouts.mjs`).
 * @property {string[]} equations Word's equations (OMML), in the order of the spans `md2n-math` that call them.
 * @property {Array<{ tex: string, display: boolean }>} formulas A page's equations, in the order of the spans `md2n-tex`.
 * @property {boolean} formatted Something in it plain text would lose: a heading, a list, a table, bold, a link…
 */

/**
 * Elements open at once above which one more is read as its content alone. Word's own stay under 30; without a limit,
 * a page made for it costs a time that grows with the square of its length, here and in Pandoc.
 */
const MAX_DEPTH = 200;

/** Elements with no end tag. */
const VOID = new Set(['br', 'hr', 'img', 'meta', 'link', 'input', 'col', 'base', 'area', 'wbr', 'source', 'embed', 'param']);
/** Elements dropped with everything they hold; their content is not read as HTML. */
const DROPPED = new Set(['style', 'script', 'title', 'xml', 'iframe', 'object', 'svg', 'noscript', 'template', 'textarea', 'select', 'math']);
/** Inline elements kept, under the name they are written with. */
const INLINE = /** @type {Record<string, string>} */ ({
  b: 'strong', strong: 'strong', i: 'em', em: 'em', s: 's', strike: 's', sub: 'sub', sup: 'sup', code: 'code', tt: 'code', samp: 'code', kbd: 'code', mark: 'mark',
});
/** Block elements kept as they are. */
const BLOCKS = new Set(['ul', 'ol', 'li', 'blockquote', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th']);

/** A block this file wrote. */
const HAS_BLOCK = /<(?:p|pre|h[1-6]|ul|ol|table|blockquote|div|hr)\b/;

/** The end of one, where a page's `<br>` is only room for the eye. */
const ENDS_WITH_BLOCK = /(?:<\/(?:p|pre|h[1-6]|ul|ol|table|blockquote|div)>|<hr>)\s*$/;

/** A text with nothing to read in it. @param {string} html */
const isBlank = (html) => !/md2n-(?:note|math|tex)/.test(html) && !/[^\s\u00a0]/.test(html.replace(/&nbsp;|&#160;/g, ' ').replace(/<[^>]*>/g, ''));
/** @param {string} s */
const escapeText = (s) => s.replace(/&(?!(?:#\d{1,7}|#x[0-9a-fA-F]{1,6}|[A-Za-z][A-Za-z0-9]{1,31});)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Text without the blanks at its end. Not one expression: that takes the square of a long run of blanks. @param {string} s */
function withoutEndBlanks(s) {
  let out = s.trimEnd(); // U+00A0 included
  while (out.endsWith('&nbsp;')) out = out.slice(0, -'&nbsp;'.length).trimEnd();
  return out;
}
/** An attribute value (still escaped in the source) written between double quotes. @param {string} s */
const escapeAttribute = (s) => escapeText(s).replace(/"/g, '&quot;');

/** A start tag's attributes, quoted either way or not at all, names in lower case. @param {string} tag */
function htmlAttributes(tag) {
  /** @type {Record<string, string>} */
  const out = Object.create(null);
  for (const m of tag.matchAll(/(?<![^\s"'<>/=])([^\s"'<>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
    out[m[1].toLowerCase()] = (m[2] ?? m[3] ?? m[4] ?? '').replace(/[\r\n]+/g, ' ');
  }
  return out;
}

/**
 * The end (after the `>`) of the tag starting at `from`, quoted values skipped, or -1.
 * @param {string} html @param {number} from
 */
function tagEnd(html, from) {
  let quote = '';
  for (let i = from; i < html.length; i++) {
    const c = html[i];
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === '>') return i + 1;
    // A quote opens a value only after `=`: an apostrophe anywhere else is text.
    else if ((c === '"' || c === "'") && /=\s*$/.test(html.slice(Math.max(from, i - 4), i))) quote = c;
  }
  return -1;
}

/**
 * HTML's tokens, in order. Conditional parts come as Word writes them: `<!--[if …]>…<![endif]-->` is one comment,
 * `<![if …]>` and `<![endif]>` are marks around content that is there.
 * @param {string} html
 * @returns {Generator<{ kind: 'text' | 'comment' | 'if' | 'endif' | 'close' | 'math', text: string } | { kind: 'open', text: string, name: string, a: Record<string, string>, empty: boolean }>} `text`: the name in lower case.
 */
function* tokens(html) {
  let at = 0;
  while (at < html.length) {
    const lt = html.indexOf('<', at);
    if (lt < 0 || lt > at) yield { kind: 'text', text: html.slice(at, lt < 0 ? html.length : lt) };
    if (lt < 0) return;
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      yield { kind: 'comment', text: html.slice(lt + 4, end < 0 ? html.length : end) };
      at = end < 0 ? html.length : end + 3;
      continue;
    }
    const isTag = /^<[A-Za-z!/?]/.test(html.slice(lt, lt + 2));
    const end = isTag ? tagEnd(html, lt) : -1;
    if (isTag && end < 0) return; // never closed: the rest is its attributes, as in a browser
    if (end < 0) {
      yield { kind: 'text', text: '<' };
      at = lt + 1;
      continue;
    }
    at = end;
    const tag = html.slice(lt, end);
    const condition = /^<!\[\s*(if\b[^\]]*|endif)\s*\]/i.exec(tag);
    if (condition) {
      yield /^endif/i.test(condition[1]) ? { kind: 'endif', text: '' } : { kind: 'if', text: condition[1] };
      continue;
    }
    const name = /^<(\/?)([A-Za-z][\w:-]*)/.exec(tag);
    if (!name) continue; // a declaration
    const lower = name[2].toLowerCase();
    if (name[1]) {
      yield { kind: 'close', text: lower };
      continue;
    }
    if (DROPPED.has(lower)) {
      const close = new RegExp(`</${lower}\\s*>`, 'gi');
      close.lastIndex = end;
      if (/\/>$/.test(tag)) continue;
      const m = close.exec(html);
      if (!m) return; // never closed: everything after it is its content, as in a browser
      at = m.index + m[0].length;
      if (lower === 'math') yield { kind: 'math', text: html.slice(lt, m.index) };
      continue;
    }
    yield { kind: 'open', text: lower, name: name[2], a: htmlAttributes(tag), empty: VOID.has(lower) || /\/>$/.test(tag) };
  }
}

/** What a `w:Sdt` element is when it is a form control: a check box, a list or a date. A plain container has none of them. */
const CONTROLS = ['checkbox', 'dropdown', 'combobox', 'calendar'];

/** `_x0020_` back to the character it stands for: how Word writes a shape's name in HTML. @param {string} s */
const shapeName = (s) => s.replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex) => xmlText(`&#x${hex};`).replace(/["&<>]/g, ' '));

/** VML written by Word in HTML as it writes it in a document: values between double quotes, names decoded. @param {string} vml */
function normalisedVml(vml) {
  return vml
    .replace(/\so:gfxdata="[^"]*"/g, '') // a ZIP of the drawing in base64: never read (ADR 0014)
    .replace(/<[vow]:[^<>]*>/g, (tag) =>
      tag
        .replace(/=\s*'([^']*)'/g, (_, value) => `="${value.replace(/"/g, '&quot;').replace(/[\r\n]+\s*/g, '')}"`)
        .replace(/\b(id|idref)="([^"]*)"/g, (_, key, value) => `${key}="${shapeName(value)}"`),
    );
}

/** Text of an HTML text box as Word's own runs, which the flowchart reader takes. @param {string} html */
function textBoxRuns(html) {
  let bold = 0;
  let italic = 0;
  let inParagraph = false;
  let out = '';
  const entities = (/** @type {string} */ s) => s.replace(/&nbsp;/g, '\u00a0').replace(/\s+/g, ' ');
  for (const token of tokens(html)) {
    if (token.kind === 'text') {
      if (inParagraph && token.text.trim()) {
        out += `<w:r><w:rPr>${bold > 0 ? '<w:b/>' : ''}${italic > 0 ? '<w:i/>' : ''}</w:rPr><w:t>${escapeText(entities(token.text))}</w:t></w:r>`;
      } else if (inParagraph && token.text) out += '<w:r><w:t> </w:t></w:r>';
    } else if (token.kind === 'open' || token.kind === 'close') {
      const step = token.kind === 'open' ? 1 : -1;
      if (token.text === 'b' || token.text === 'strong') bold += step;
      else if (token.text === 'i' || token.text === 'em') italic += step;
      else if (token.text === 'br' && inParagraph) out += '<w:r><w:br/></w:r>';
      else if (token.text === 'p') {
        if (inParagraph) out += '</w:p>';
        inParagraph = step > 0;
        if (inParagraph) out += '<w:p>';
      }
    }
  }
  return `<w:txbxContent>${out}${inParagraph ? '</w:p>' : ''}</w:txbxContent>`;
}

/**
 * An equation as Word keeps it in a document: in HTML its runs hold their text bare, among the page's own tags.
 * Only the equation's elements and their `m:val` are written again.
 * @param {string} html @returns {string}
 */
function equationXml(html) {
  let out = '';
  let run = false;
  /** @type {string[]} */
  const open = [];
  for (const token of tokens(html)) {
    if (token.kind === 'text') {
      if (run) out += `<m:t xml:space="preserve">${escapeText(token.text.replace(/&nbsp;/g, '\u00a0').replace(/\n\s*/g, ' '))}</m:t>`;
    } else if (token.kind === 'open' && /^m:[a-z]+$/i.test(token.text)) {
      if (open.length > MAX_DEPTH) continue;
      const value = token.a['m:val'];
      out += `<${token.name}${value === undefined ? '' : ` m:val="${escapeAttribute(value)}"`}${token.empty ? '/' : ''}>`;
      if (token.empty) continue;
      open.push(token.name);
      run = token.name === 'm:r';
    } else if (token.kind === 'close' && open.some((name) => name.toLowerCase() === token.text)) {
      let name;
      do {
        name = /** @type {string} */ (open.pop());
        out += `</${name}>`;
      } while (name.toLowerCase() !== token.text);
      run = open[open.length - 1] === 'm:r';
    }
  }
  return out + open.reverse().map((name) => `</${name}>`).join('');
}

/**
 * What a list paragraph's marker says: a number or a letter followed by a mark is a numbered item, anything else (a
 * symbol, Word's `o` of the second level) a bullet.
 * @param {string} marker @returns {number | null} The item's number, 1 when it is not written in digits; null for a bullet.
 */
function itemNumber(marker) {
  const text = marker.replace(/&nbsp;|\u00a0/g, ' ').trim();
  const digits = /(\d{1,9})[^\dA-Za-z]*$/.exec(text);
  if (digits) return Number(digits[1]);
  return /^[([]?(?:[A-Za-z]{1,6}[.)\]]|[一二三四五六七八九十]+[、.)）])/.test(text) ? 1 : null;
}

/** The first text of what was written here, to say where something is. @param {string} html */
function firstText(html) {
  // eslint-disable-next-line no-control-regex -- the marks of a comment and of a narrow cell, not text
  const texts = html.replace(/([\u0001\u0002])\d+\1/g, '').split(/<\/(?:p|h[1-6]|li|t[dh])>|<br>/).map((part) => xmlText(part.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ')).replace(/\s+/g, ' ').trim());
  return texts.find(Boolean) ?? '';
}

/**
 * An Office application's clipboard HTML, read and written again.
 * @param {string} source
 * @param {{ images: number, drawings: number, looseEnds: number, beyond?: import('./word-beyond.mjs').Beyond[] }} report Counts what became a
 *   placeholder, and what else Markdown has no words for.
 * @param {string} [plain] The clipboard's plain text: it has the numbers Excel's HTML shows as `###`.
 * @returns {CleanHtml}
 */
export function cleanOfficeHtml(source, report, plain = '') {
  const app = officeApp(source);
  // NUL and other controls never belong to HTML; one of them marks below where a comment's text goes.
  // eslint-disable-next-line no-control-regex -- removing them is the point
  // After the page's end there can be what Windows left in the clipboard's memory (seen with Excel and PowerPoint).
  const end = source.lastIndexOf('</html>');
  const page = (end < 0 ? source : source.slice(0, end)).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const input = app === null ? withPreformattedCode(page) : page;
  let prefix = 'MDNDXCLIP';
  while (input.includes(prefix)) prefix += 'X';
  const calloutPrefix = `${prefix}CALLOUT`;
  const bodyAt = input.search(/<body[\s>]/i);
  const rules = connectorRules(normalisedVml(/<o:rules\b(?:(?!<o:rules\b)[\s\S])*?<\/o:rules>/.exec(bodyAt < 0 ? '' : input.slice(0, bodyAt))?.[0] ?? ''));

  /** @type {CleanHtml['diagrams']} */
  const diagrams = new Map();
  /** Comments by number, their text as inline HTML; notes by Word's name for them. @type {Map<string, string>} */
  const comments = new Map();
  /** @type {Map<string, string>} */
  const notes = new Map();
  /** @type {string[]} */
  const equations = [];
  /** @type {CleanHtml['formulas']} */
  const formulas = [];
  let formatted = false;
  /** Excel's cells with something in them, and which of them only say `###`, their column being too narrow. */
  let filled = 0;
  /** @type {number[]} */
  const narrow = [];

  /**
   * An open element: what it wrote so far, and what it becomes once closed. `drop`: nothing inside is written.
   * `beyond`: what a paragraph holds that Markdown has no words for, said with its text once it is whole.
   * @typedef {{ tag: string, out: string, drop: boolean, close: (content: string, self: Frame) => string, marker?: string, code?: boolean, language?: string, tail?: boolean, plain?: boolean, align?: string, paragraph?: boolean, headed?: boolean, merged?: boolean, beyond?: Array<{ kind: import('./word-beyond.mjs').BeyondKind, name?: string }> }} Frame
   */
  /** @type {Frame} */
  const root = { tag: '', out: '', drop: false, close: (c) => c };
  /** @type {Frame[]} */
  const stack = [root];
  const top = () => stack[stack.length - 1];
  const write = (/** @type {string} */ html) => {
    if (!top().drop) top().out += html;
  };
  /** The innermost paragraph or heading being written. @returns {Frame | undefined} */
  const paragraph = () => stack.findLast((f) => f.paragraph || /^(?:p|pre|h[1-6])$/.test(f.tag));
  const pop = () => {
    const frame = /** @type {Frame} */ (stack.pop());
    if (frame.drop) return;
    for (const { kind, name } of frame.beyond ?? []) addBeyond((report.beyond ??= []), kind, firstText(frame.out), name);
    write(frame.close(frame.out, frame));
  };
  /** @param {string} tag @param {Frame['close']} close @param {Partial<Frame>} [more] */
  const push = (tag, close, more = {}) => stack.push({ tag, out: '', drop: top().drop, close, ...more });
  /**
   * Says that Markdown has no words for something here. @param {import('./word-beyond.mjs').BeyondKind} kind
   * @param {string} [name] @param {string} [content] Its own content, for what holds paragraphs instead of being in one.
   */
  const sayBeyond = (kind, name, content = '') => {
    if (top().drop) return;
    const frame = paragraph();
    if (frame) (frame.beyond ??= []).push({ kind, name });
    else addBeyond((report.beyond ??= []), kind, firstText(content), name);
  };
  /** The fields open here, each its instruction; empty once it is said. @type {string[]} */
  const fields = [];
  /** What Word writes around a field's result: where it begins, its instruction, where it ends. @param {string} marks */
  const fieldMarks = (marks) => {
    const say = (/** @type {string} */ instruction) => {
      const unread = unreadField(xmlText(instruction.replace(/&nbsp;/g, ' ')));
      if (unread) sayBeyond('field', unread.name);
    };
    for (const token of tokens(marks)) {
      if (token.kind === 'text' && fields.length) fields[fields.length - 1] += token.text;
      if (token.kind !== 'open') continue;
      const mark = /mso-element:\s*field-(begin|separator|end)/.exec(token.a.style ?? '')?.[1];
      if (mark === 'begin') fields.push('');
      else if (mark === 'end') say(fields.pop() ?? '');
      else if (mark === 'separator' && fields.length) {
        say(fields[fields.length - 1]);
        fields[fields.length - 1] = '';
      }
    }
  };
  /** Content passed on as it is. @param {string} c */
  const through = (c) => c;
  /** An inline element around its text; around nothing but spaces, the spaces. @param {string} open @param {string} close */
  const around = (open, close) => (/** @type {string} */ c) => {
    if (isBlank(c)) return c;
    formatted = true;
    return `${open}${c}${close}`;
  };

  /** A page's equation. @param {string} tex Still escaped. @param {boolean} display */
  const formula = (tex, display) => {
    write(`<span class="md2n-tex" formula="${formulas.length}"></span>`);
    formulas.push({ tex: xmlText(tex).replace(/\u00a0|&nbsp;/g, ' ').trim(), display });
    formatted = true;
  };

  let tries = 0;
  /** A page's text, the formulas left in it as TeX read as such. @param {string} text */
  const writeText = (text) => {
    let from = 0;
    if (text.includes('\\') && !top().drop && !stack.some((f) => f.code || INLINE[f.tag] === 'code')) {
      for (let at = 0; at < text.length && tries < MAX_FORMULA_TRIES; at++) {
        if (text[at] !== '$' && text[at] !== '(') continue;
        tries++;
        const tex = formulaAt(text, at);
        if (tex === null) continue;
        write(escapeText(text.slice(from, at)));
        formula(tex, false);
        from = at + tex.length + 2;
        at = from - 1;
      }
    }
    write(escapeText(text.slice(from)));
  };

  /** A picture or a drawing as its alternative text. @param {'image' | 'drawing'} kind @param {string} alt Still escaped. */
  const placeholder = (kind, alt) => {
    if (stack.some((f) => f.tag === 'marker')) return; // a picture used as a bullet
    report[kind === 'image' ? 'images' : 'drawings']++;
    formatted = true;
    const name = alt.replace(/&#(?:10|13|x[aAdD]);/g, ' ').replace(/\s+/g, ' ').trim();
    write(escapeText(name ? `[${kind}: ${name}]` : `[${kind}]`));
  };

  /** The content of a `<!--[if gte vml 1]>` comment: a flowchart, a picture or another drawing. @param {string} content */
  const drawing = (content) => {
    if (top().drop) return;
    const vml = normalisedVml(content);
    const shape = attributes(/<v:(?:group|shape|rect|roundrect|oval|line|polyline|arc|curve)\b[^>]*>/.exec(vml)?.[0] ?? '');
    const alt = escapeText(shape.alt ?? '');
    if (!vml.includes('<v:group') && vml.includes('<v:imagedata')) return placeholder('image', alt);
    const block = vml.replace(/(<v:textbox\b[^<>]*>)((?:(?!<v:textbox\b)[\s\S])*?)(<\/v:textbox>)/g, (_, open, html, close) => open + textBoxRuns(html) + close);
    const mermaid = mermaidFromCanvas(block, rules, report);
    if (mermaid === null) return placeholder('drawing', alt);
    formatted = true;
    const token = `${prefix}${diagrams.size}Z`;
    diagrams.set(token, { source: mermaid, placeholder: alt ? `[drawing: ${xmlText(alt)}]` : '[drawing]' });
    write(token);
  };

  /** What a paragraph becomes, from its style. The bold of a callout's title is its style's (`plain`). @param {Record<string, string>} a @returns {Frame['close']} */
  const paragraphEnd = (a) => {
    const style = a.style ?? '';
    const cls = a.class ?? '';
    const list = /mso-list:\s*l\d+\s+level(\d)/.exec(style);
    const toc = /^MsoToc(\d)$/.exec(cls);
    return (written, self) => {
      if (isBlank(written)) return '';
      const content = self.code ? written : withoutEndBlanks(written);
      const inComment = stack.some((f) => f.tag === 'comment');
      if (inComment) return `${content} `;
      if (self.code && app === null) {
        formatted = true;
        const language = self.language ?? '';
        // The language, written above the code for the eye.
        const around = /** @type {Frame} */ (top());
        if (language && around.out.length < 1000 && around.out.replace(/<[^>]*>/g, '').trim().toLowerCase() === language) around.out = '';
        return `<pre${language ? ` class="${language}"` : ''}><code>${content.replace(/<[^>]*>/g, '')}</code></pre>`;
      }
      if (self.code) {
        formatted = true;
        return `<pre><code>${content.replace(/<[^>]*>/g, '').replace(/&nbsp;|\u00a0/g, ' ')}</code></pre>`;
      }
      // PowerPoint's level is the paragraph's class, none on the first one; its bullet is what makes it an item.
      const slideLevel = app === 'powerpoint' && self.marker !== undefined ? Number(/^O(\d)$/.exec(cls)?.[1] ?? 0) + 1 : 0;
      const level = (list ?? toc)?.[1] ?? slideLevel;
      if (level) {
        formatted = true;
        // A task's box is its bullet in Word; Pandoc writes `[x]` and `[ ]` from these two signs at the start.
        const box = /[☒☑☐]/.exec(self.marker ?? '')?.[0];
        const task = box ? `${box === '☐' ? '☐' : '☒'} ` : '';
        const number = list || slideLevel ? itemNumber(self.marker ?? '') : null;
        return `<div class="md2n-item" level="${level}"${number === null ? '' : ` number="${number}"`}><p>${task}${content}</p></div>`;
      }
      if (cls === 'MsoTitle') {
        formatted = true;
        return `<h1>${content}</h1>`;
      }
      if (/^(?:MsoQuote|MsoIntenseQuote|MsoBlockText|BlockText)/.test(cls)) {
        formatted = true;
        return `<blockquote><p>${content}</p></blockquote>`;
      }
      return `<p>${content}</p>`;
    };
  };

  /** Marks inside which content is skipped, and how deep the nested marks are. */
  let skipped = 0;
  /** The picture after a VML drawing (`<![if !vml]>`) or an equation (`<![if !msEquation]>`) repeats it. */
  let drawn = false;
  /** Just after a `<br>` of a code paragraph: the line break of the HTML that follows is not the code's. */
  let afterBreak = false;

  for (const token of tokens(bodyAt < 0 ? input : input.slice(bodyAt))) {
    if (skipped > 0) {
      if (token.kind === 'if') skipped++;
      else if (token.kind === 'endif') skipped--;
      continue;
    }
    if (token.kind === 'comment') {
      const equation = /^\[if\s[^\]!]{0,60}\bmsEquation\b[^\]]{0,60}\]>([\s\S]*)$/.exec(token.text);
      if (equation && equation[1].includes('<m:oMath')) {
        if (!top().drop) {
          write(`<span class="md2n-math" equation="${equations.length}"></span>`);
          equations.push(equationXml(equation[1]));
          formatted = true;
        }
        drawn = true;
        continue;
      }
      const field = app === 'word' ? /^\[if\s+supportFields\s*\]>([\s\S]*)$/.exec(token.text) : null;
      if (field) {
        fieldMarks(field[1]);
        continue;
      }
      const vml = /^\[if\s[^\]!]{0,60}\bvml\b[^\]]{0,60}\]>([\s\S]*?)(?:<!\[endif\])?$/.exec(token.text);
      if (vml && /<v:(?!shapetype\b)/.test(vml[1])) {
        drawing(vml[1]);
        drawn = true;
      }
      continue;
    }
    if (token.kind === 'if') {
      // The picture of a drawing read above, the number typed before a note, a break written twice for old browsers.
      if ((drawn && /!\s*(?:vml|msEquation)/.test(token.text)) || /!\s*(?:supportFootnotes|supportLineBreakNewLine)/.test(token.text)) skipped = 1;
      drawn = false;
      continue;
    }
    if (token.kind === 'endif') continue;

    if (token.kind === 'math') {
      // A page's equation: its TeX, which KaTeX and MathJax leave in the MathML for whoever copies.
      const tex = app === null && !top().drop ? /<annotation\b[^>]{0,100}\bapplication\/x-tex\b[^>]{0,100}>([^<]*)</.exec(token.text)?.[1] : undefined;
      if (tex) formula(withoutEscapes(tex), /^<math\b[^>]*\bdisplay=["']?block/i.test(token.text));
      else if (app === null) placeholder('drawing', '');
      continue;
    }

    if (token.kind === 'text') {
      const frame = paragraph();
      if (frame?.tail) continue; // a table of contents' page number
      let text = token.text;
      if (frame?.code && app !== null) {
        // Word breaks the HTML's lines at spaces, and indents them inside a table; the code's own spaces are elsewhere.
        if (afterBreak) text = text.replace(/^\n */, '');
        text = text.replace(/\n */g, ' ');
        afterBreak = false;
      }
      if (app === null) writeText(text);
      else write(escapeText(text));
      continue;
    }

    if (token.kind === 'close') {
      const at = stack.findLastIndex((f) => f.tag === token.text || (token.text === 'div' && (f.tag === 'comment' || f.tag === 'note')) || (token.text === 'span' && f.tag === 'marker'));
      if (at > 0) while (stack.length > at) pop();
      continue;
    }

    const { text: tag, a } = token;
    const style = a.style ?? '';
    const cls = a.class ?? '';
    if (token.empty) {
      const frame = paragraph();
      if (tag === 'br' && !/page-break-before|mso-break-type|clear/.test(`${style}${'clear' in a ? 'clear' : ''}`)) {
        const betweenBlocks = app === null && !frame && ENDS_WITH_BLOCK.test(top().out.slice(-40));
        if (!betweenBlocks) write(frame?.code ? '\n' : '<br>');
        afterBreak = true;
      } else if (tag === 'img' && !top().drop) placeholder('image', a.alt ?? '');
      else if (tag === 'hr' && !/msocomoff/.test(cls)) write('<hr>');
      continue;
    }
    if (stack.length > MAX_DEPTH) continue;
    // A page's buttons, and what it draws a second time for the eye alone (KaTeX), are not its text.
    const forTheEye = app === null && (tag === 'button' || a['aria-hidden'] === 'true');
    if (forTheEye || /display:\s*none|mso-hide:\s*(?:all|screen)/.test(style)) {
      push(tag, through, { drop: true });
      continue;
    }

    // Gemini's equations: their TeX is an attribute, and their content repeats it.
    const tex = app === null && (tag === 'span' || tag === 'div') && !top().drop ? a['data-math']?.trim() : undefined;
    if (tex) {
      if (tag === 'div') write('<p>');
      formula(tex, tag === 'div');
      if (tag === 'div') write('</p>');
      push(tag, through, { drop: true });
      continue;
    }

    if (tag === 'p' || /^h[1-6]$/.test(tag) || tag === 'pre') {
      if (tag !== 'p' && tag !== 'pre') {
        push(tag, (content) => {
          if (isBlank(content)) return '';
          formatted = true;
          return `<${tag}>${content}</${tag}>`;
        });
      } else push(tag, paragraphEnd(a), { code: tag === 'pre' || cls === 'SourceCode', language: codeLanguage(a), plain: cls === 'CalloutTitle' });
      // A column's alignment is its paragraphs' in Word.
      const cell = stack[stack.length - 2];
      if (/^t[dh]$/.test(cell.tag)) cell.align ??= /text-align:\s*(right|center)/.exec(style)?.[1] ?? '';
      const row = cls === 'CalloutTitle' ? stack.findLast((f) => f.tag === 'table') : undefined;
      if (row?.marker) {
        write(row.marker);
        row.marker = undefined;
      }
    } else if (tag === 'a') {
      const note = /mso-(?:footnote|endnote)-id:\s*(\w+)/.exec(style)?.[1];
      const comment = /mso-comment-reference:[^;]{0,300}?_(\d{1,9})\s*(?:;|$)/.exec(style)?.[1];
      const href = a.href ?? '';
      if (note !== undefined) {
        // In the note itself, the number that points back to the text.
        if (!stack.some((f) => f.tag === 'note')) {
          formatted = true;
          if (/mso-endnote-id/.test(style)) sayBeyond('endnote');
          write(`<span class="md2n-note" note="${note}"></span>`);
        }
        push('a', through, { drop: true });
      } else if (/^#_msocom_(\d+)$/.test(href)) {
        write(`<span class="comment-end" comment-id="${href.slice('#_msocom_'.length)}"></span>`);
        push('a', through, { drop: true });
      } else if (/msocomoff/.test(cls)) push('a', through, { drop: true });
      else if (comment !== undefined) {
        formatted = true;
        write(`\u0001${comment}\u0001`);
        push('a', through);
      }
      // A bookmark of Word's own (`_Toc…`, `_Ref…`) is nowhere in the Markdown.
      else if (href === '' || href.startsWith('#_')) push('a', through);
      else push('a', around(`<a href="${escapeAttribute(href)}">`, '</a>'));
    } else if (tag === 'span') {
      if (/mso-list:\s*Ignore/i.test(style) || (app === 'powerpoint' && /mso-special-format:\s*"?(?:num)?bullet/.test(style))) {
        push('marker', (content) => {
          const frame = paragraph();
          if (frame) frame.marker = content.replace(/<[^>]*>/g, '');
          return '';
        });
      } else if (/mso-tab-count/.test(style)) {
        const frame = paragraph();
        // The dotted tab of a table of contents: the page number follows.
        if (frame && /mso-tab-count:\s*\d+\s+(?:dotted|dashed|lined)/.test(style)) frame.tail = true;
        else write(frame?.code ? '    ' : ' ');
        push('span', through, { drop: true });
      } else if (/mso-special-character:\s*(?:comment|footnote)/.test(style)) {
        // Word's blank beside a comment's or a note's mark; the mark itself is inside, and is read.
        push('span', (content) => content.replace(/&nbsp;|\u00a0/g, '').replace(/^\s+$/, ''));
      } else if (/mso-spacerun:\s*yes/.test(style)) push('span', (content) => content.replace(/&nbsp;|\u00a0/g, ' '));
      else if (/mso-highlight:/.test(style)) push('span', around('<mark>', '</mark>'));
      else if (/^(?:VerbatimChar|HTMLCode|MsoHtmlCode)$/i.test(cls) && !paragraph()?.code) push('span', around('<code>', '</code>'));
      else if (app === 'powerpoint' && stack.findLast((f) => f.tag === 'tr')?.marker !== 'th') {
        const bold = around('<strong>', '</strong>');
        const italic = around('<em>', '</em>');
        const isBold = /(?:^|;)\s*font-weight:\s*(?:bold|[6-9]00)/.test(style);
        const isItalic = /(?:^|;)\s*font-style:\s*italic/.test(style);
        push('span', (content) => (isBold ? bold : through)((isItalic ? italic : through)(content)));
      }
      // ChatGPT's line break: a span holding nothing else.
      else if (app === null && !paragraph()?.code) push('span', (content) => (content === '\n' ? '<br>' : content));
      else push('span', through);
    } else if (tag === 'ins' || tag === 'del') {
      push(tag, around(`<span class="${tag === 'ins' ? 'insertion' : 'deletion'}">`, '</span>'));
    } else if (tag === 'div') {
      const note = /mso-element:\s*(?:footnote|endnote)\s*(?:;|$)/.test(style) && a.id;
      const comment = /^_com_(\d+)$/.exec(a.id ?? '')?.[1];
      if (note) push('note', (content) => (notes.set(note, content), ''));
      else if (comment) push('comment', (content) => (comments.set(comment, content.trim()), ''));
      else if (app === 'powerpoint') push('div', paragraphEnd(a), { paragraph: true });
      // A page's lines are often `div`s, with nothing else to part them.
      else if (app === null) push('div', (content) => (isBlank(content) || HAS_BLOCK.test(content) ? content : `<p>${content}</p>`));
      else push('div', through);
    } else if (INLINE[tag]) {
      const code = app === null && tag === 'code' ? paragraph() : undefined;
      if (code?.code) code.language ||= codeLanguage(a);
      const name = INLINE[tag];
      const undone = (name === 'strong' && /(?:^|;)\s*font-weight:\s*normal/.test(style)) || (name === 'em' && /(?:^|;)\s*font-style:\s*normal/.test(style));
      push(tag, undone || paragraph()?.plain || paragraph()?.code ? through : around(`<${name}>`, `</${name}>`));
    } else if (BLOCKS.has(tag)) {
      if (tag === 'table') {
        formatted = true;
        const family = /^Callout(Note|Tip|Important|Warning|Caution)$/.exec(cls)?.[1];
        push(tag, (content, self) => {
          if (self.merged) addBeyond((report.beyond ??= []), 'merged', firstText(content));
          return `<table>${content}</table>`;
        }, family ? { marker: `${calloutPrefix}${family.toLowerCase()}Z` } : {});
      } else if (tag === 'tr') {
        // Word says which row is the header; in Excel and PowerPoint it is the first one, which Markdown needs anyway.
        const table = stack.findLast((f) => f.tag === 'table');
        const first = app !== 'word' && table !== undefined && !table.headed;
        if (first) table.headed = true;
        push(tag, (content) => `<tr>${content}</tr>`, { marker: first || /mso-yfti-firstrow:\s*yes/.test(style) ? 'th' : undefined });
      }
      else if (tag === 'td' || tag === 'th') {
        const name = tag === 'th' || stack.findLast((f) => f.tag === 'tr')?.marker === 'th' ? 'th' : 'td';
        const spans = ['colspan', 'rowspan'].filter((k) => /^\d{1,4}$/.test(a[k] ?? '')).map((k) => ` ${k}="${a[k]}"`).join('');
        const table = stack.findLast((f) => f.tag === 'table');
        if (table && ['colspan', 'rowspan'].some((k) => /^\d{1,4}$/.test(a[k] ?? '') && Number(a[k]) > 1)) table.merged = true;
        const align = app === 'excel' || app === null ? /^(?:right|center)$/i.exec(a.align ?? '')?.[0].toLowerCase() : undefined;
        push(tag, (content, self) => {
          let text = content;
          if (app === 'excel' && !isBlank(content)) {
            if (/^\s*#+\s*$/.test(content)) {
              narrow.push(filled);
              self.align = 'right'; // as the number it stands for
              text = `\u0002${filled}\u0002`;
            }
            filled++;
          }
          return `<${name}${spans}${self.align ? ` align="${self.align}"` : ''}>${text}</${name}>`;
        }, { align });
      } else {
        const part = tag === 'tbody' || tag === 'thead' || tag === 'tfoot';
        // Pandoc takes a first row of `th` for the header only outside a `tbody`, where ChatGPT puts it.
        if (part && app === null) {
          push(tag, through);
          continue;
        }
        if (!part) formatted = true;
        const start = tag === 'ol' && /^\d{1,9}$/.test(a.start ?? '') ? ` start="${a.start}"` : '';
        push(tag, (content) => `<${tag}${start}>${content}</${tag}>`);
      }
    } else if (tag === 'w:sdt' && CONTROLS.some((control) => a[control] === 't')) {
      push(tag, (content) => (sayBeyond('control', undefined, content), content));
    } else push(tag, through);
  }
  while (stack.length > 1) pop();

  const inlineComment = (/** @type {string} */ number) => {
    const text = comments.get(number);
    return text ? `<span class="comment-start" comment-id="${number}">${text}</span>` : '';
  };
  // The same cells in both forms, or the numbers would go to the wrong ones.
  const values = narrow.length > 0 ? filledCells(plain) : null;
  const valueOf = (/** @type {number} */ cell) => escapeText((values?.length === filled && values[cell]) || '###');
  /* eslint-disable no-control-regex -- the marks written above, which the input cannot hold */
  const body = root.out.replace(/\u0001(\d+)\u0001/g, (_, number) => inlineComment(number)).replace(/\u0002(\d+)\u0002/g, (_, cell) => valueOf(Number(cell)));
  /* eslint-enable no-control-regex */
  const noteTexts = [...notes].map(([name, content]) => `<div class="md2n-note-text" note="${name.replace(/\W/g, '')}">${content}</div>`).join('');
  return { html: body + noteTexts, diagrams, calloutPrefix, equations, formulas, formatted };
}
