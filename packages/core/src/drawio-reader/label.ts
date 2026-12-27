/**
 * A draw.io label reduced to its text and five formattings (ADR 0017 §B): bold, italic, underline, colour, line break.
 *
 * draw.io writes an `html=1` label as HTML. That HTML is never given to a browser (no `innerHTML`, no
 * `DOMParser`): it is scanned here, once, front to back. Tags give a formatting of the closed list or nothing;
 * a link keeps its words and loses its target; a picture is dropped; text the person does not see in draw.io
 * (`display:none`, a transparent colour, a script, a comment) is not carried over. The tokens hold plain text, which
 * the translators escape like any other, and colours `colour()` checked.
 */

import { decodeHtmlEntities } from '../parser/entities.js';
import { DRAWIO_LIMITS } from './limits.js';
import { colour } from './style.js';

/** A run of a label's text, all in one formatting. */
export interface DrawioRun {
  text: string;
  bold?: true;
  italic?: true;
  underline?: true;
  /** Six hexadecimal digits, when the label's HTML gives the text a colour of its own. */
  colour?: string;
}

/** A label's content: runs of text and line breaks. Empty when the element has no label. */
export type DrawioLabel = Array<DrawioRun | { break: true }>;

/** What was left out of a label, counted for the report. */
export interface LabelLosses {
  images: number;
  links: number;
  hiddenTexts: number;
  cutLabels: number;
}

/** Bits of draw.io's `fontStyle`. */
const FONT_BOLD = 1;
const FONT_ITALIC = 2;
const FONT_UNDERLINE = 4;

/** Elements whose content is not text, with what ends them. */
const RAW_TEXT_END: ReadonlyMap<string, RegExp> = new Map([
  ['script', /<\/script/gi],
  ['style', /<\/style/gi],
  ['title', /<\/title/gi],
  ['textarea', /<\/textarea/gi],
  ['iframe', /<\/iframe/gi],
  ['noscript', /<\/noscript/gi],
  ['template', /<\/template/gi],
  ['object', /<\/object/gi],
  ['svg', /<\/svg/gi],
]);

const VOID_ELEMENTS: ReadonlySet<string> = new Set(['br', 'img', 'hr', 'input', 'wbr', 'col', 'embed', 'source', 'track', 'area', 'base', 'link', 'meta']);

/** Elements that stand on lines of their own. */
const BLOCKS: ReadonlySet<string> = new Set([
  'address', 'article', 'blockquote', 'center', 'dd', 'div', 'dl', 'dt', 'footer', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'header', 'hr', 'li', 'main', 'ol', 'p', 'pre', 'section', 'table', 'tbody', 'tfoot', 'thead', 'tr', 'ul',
]);

const FORMATTING: ReadonlyMap<string, number> = new Map([
  ['b', FONT_BOLD],
  ['strong', FONT_BOLD],
  ['h1', FONT_BOLD],
  ['h2', FONT_BOLD],
  ['h3', FONT_BOLD],
  ['h4', FONT_BOLD],
  ['h5', FONT_BOLD],
  ['h6', FONT_BOLD],
  ['th', FONT_BOLD],
  ['i', FONT_ITALIC],
  ['em', FONT_ITALIC],
  ['u', FONT_UNDERLINE],
  ['ins', FONT_UNDERLINE],
]);

/** Open elements remembered. Text nested deeper is dropped, and said: no real label comes near. */
const MAX_OPEN_ELEMENTS = 64;

/** An inline style that keeps an element from being seen, in a style without white space, in lower case. */
const HIDING_STYLE = /(?:^|;)(?:display:none|visibility:(?:hidden|collapse)|font-size:0(?:px|pt|em|rem|%)?(?:;|!|$)|opacity:0(?:\.0*)?(?:;|!|$))/;
const BOLD_STYLE = /(?:^|;)font-weight:(?:bold|bolder|[6-9]00)/;
const ITALIC_STYLE = /(?:^|;)font-style:italic/;
const UNDERLINE_STYLE = /(?:^|;)text-decoration(?:-line)?:underline/;
const COLOUR_STYLE = /(?:^|;)color:([^;!]*)/g;

/** How a piece of text looks. `colour`: `undefined` for the element's own, `null` for one that paints nothing. */
interface Look {
  format: number;
  colour: string | null | undefined;
}

/** A colour of the HTML: checked digits, `null` when it paints nothing, `undefined` when it says nothing understood. */
function htmlColour(value: string): string | null | undefined {
  const read = colour(value, '');
  return read === '' ? undefined : (read ?? null);
}

/** Builds a label, joining runs of one formatting and stopping at the length limit. */
class LabelBuilder {
  readonly tokens: DrawioLabel = [];
  private length = 0;
  cut = false;

  text(text: string, { format, colour: own }: Look): void {
    // Characters XML forbids can still come out of an HTML reference (`&#1;`): they are dropped.
    // eslint-disable-next-line no-control-regex -- matching control characters is the whole point
    let clean = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
    const room = DRAWIO_LIMITS.maxLabelLength - this.length;
    if (clean.length > room) {
      this.cut = true;
      // Never half of a character written as two code units.
      clean = clean.slice(0, room).replace(/[\uD800-\uDBFF]$/, '');
    }
    if (clean === '') return;
    this.length += clean.length;
    const run: DrawioRun = { text: clean };
    if (format & FONT_BOLD) run.bold = true;
    if (format & FONT_ITALIC) run.italic = true;
    if (format & FONT_UNDERLINE) run.underline = true;
    if (typeof own === 'string') run.colour = own;
    const last = this.tokens[this.tokens.length - 1];
    if (last && 'text' in last && last.bold === run.bold && last.italic === run.italic && last.underline === run.underline && last.colour === run.colour) last.text += clean;
    else this.tokens.push(run);
  }

  break(): void {
    if (this.length >= DRAWIO_LIMITS.maxLabelLength) {
      this.cut = true;
      return;
    }
    this.length += 1;
    this.tokens.push({ break: true });
  }

  /** The label, without the line breaks that end it. */
  finish(): DrawioLabel {
    while (this.tokens.length > 0 && 'break' in this.tokens[this.tokens.length - 1]!) this.tokens.pop();
    return this.tokens;
  }
}

/** One tag, read from its `<` to past its `>`; `end` is the text's length when it never closes. */
interface Tag {
  name: string;
  closing: boolean;
  hidden: boolean;
  format: number;
  /** Of its `style`, else of `<font color>`; `undefined` when it gives none. */
  colour: Look['colour'];
  hasHref: boolean;
  end: number;
}

const isSpace = (c: string | undefined): boolean => c === ' ' || c === '\n' || c === '\t' || c === '\r' || c === '\f';

/** Read the tag at `at` (`<name` or `</name`, already checked), attribute by attribute, quotes respected. */
function readTag(html: string, at: number): Tag {
  const closing = html[at + 1] === '/';
  let i = at + (closing ? 2 : 1);
  const nameStart = i;
  while (i < html.length && !isSpace(html[i]) && html[i] !== '/' && html[i] !== '>') i++;
  const tag: Tag = { name: html.slice(nameStart, i).toLowerCase(), closing, hidden: false, format: 0, colour: undefined, hasHref: false, end: html.length };
  let styled = false;
  while (i < html.length) {
    while (isSpace(html[i]) || html[i] === '/') i++;
    if (html[i] === '>') {
      tag.end = i + 1;
      return tag;
    }
    const keyStart = i;
    // An `=` opening a name belongs to it, as in HTML: this always moves forward.
    if (i < html.length) i++;
    while (i < html.length && !isSpace(html[i]) && html[i] !== '/' && html[i] !== '>' && html[i] !== '=') i++;
    const key = html.slice(keyStart, i).toLowerCase();
    while (isSpace(html[i])) i++;
    let value = '';
    if (html[i] === '=') {
      i++;
      while (isSpace(html[i])) i++;
      const quote = html[i];
      if (quote === '"' || quote === "'") {
        const end = html.indexOf(quote, i + 1);
        if (end < 0) return tag;
        value = html.slice(i + 1, end);
        i = end + 1;
      } else {
        const valueStart = i;
        while (i < html.length && !isSpace(html[i]) && html[i] !== '>') i++;
        value = html.slice(valueStart, i);
      }
    }
    if (key === 'hidden') tag.hidden = true;
    if (key === 'href' && value !== '') tag.hasHref = true;
    if (key === 'color' && tag.name === 'font' && !styled) tag.colour = htmlColour(decodeHtmlEntities(value));
    if (key === 'style') {
      const style = decodeHtmlEntities(value).replace(/\s+/g, '').toLowerCase();
      if (HIDING_STYLE.test(style)) tag.hidden = true;
      if (BOLD_STYLE.test(style)) tag.format |= FONT_BOLD;
      if (ITALIC_STYLE.test(style)) tag.format |= FONT_ITALIC;
      if (UNDERLINE_STYLE.test(style)) tag.format |= FONT_UNDERLINE;
      for (const [, value] of style.matchAll(COLOUR_STYLE)) {
        const read = htmlColour(value!);
        if (read === undefined) continue;
        tag.colour = read;
        styled = true;
      }
    }
  }
  return tag;
}

/** An `html=1` label. `fontStyle` is the element's own formatting, which every run starts from. */
function readHtmlLabel(html: string, fontStyle: number, losses: LabelLosses): DrawioLabel {
  const out = new LabelBuilder();
  const open: Array<Look & { name: string; hidden: boolean }> = [];
  let tooDeep = 0;
  let hiddenText = false;
  // White space as a browser shows it: one space for a run, none at the start of a line. A block's edge is a
  // line break only once something follows it.
  let lineHasText = false;
  let edge = false;
  /** The look of a space seen but not written yet: the one where it stands, not of what follows. */
  let space: Look | undefined;

  const state = (): Look & { hidden: boolean } => open[open.length - 1] ?? { format: fontStyle, colour: undefined, hidden: false };
  const show = (raw: string): void => {
    const look = state();
    if (look.hidden || look.colour === null || tooDeep > 0) {
      if (raw.trim() !== '') hiddenText = true;
      return;
    }
    for (const piece of raw.split(/([ \t\r\n\f]+)/)) {
      if (piece === '') continue;
      if (isSpace(piece[0])) {
        if (lineHasText && !edge) space ??= look;
        continue;
      }
      if (edge) out.break();
      if (space !== undefined) out.text(' ', space);
      out.text(decodeHtmlEntities(piece), look);
      edge = false;
      space = undefined;
      lineHasText = true;
    }
  };
  const blockEdge = (): void => {
    if (lineHasText) edge = true;
    lineHasText = false;
    space = undefined;
  };

  let at = 0;
  while (at < html.length) {
    const lt = html.indexOf('<', at);
    if (lt < 0) {
      show(html.slice(at));
      break;
    }
    if (lt > at) show(html.slice(at, lt));
    const next = html[lt + 1] ?? '';
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      at = end < 0 ? html.length : end + 3;
      continue;
    }
    if (next === '!' || next === '?') {
      const end = html.indexOf('>', lt);
      at = end < 0 ? html.length : end + 1;
      continue;
    }
    if (!/[A-Za-z]/.test(next === '/' ? (html[lt + 2] ?? '') : next)) {
      show('<');
      at = lt + 1;
      continue;
    }

    const tag = readTag(html, lt);
    at = tag.end;
    if (tag.closing) {
      if (BLOCKS.has(tag.name)) blockEdge();
      if (tooDeep > 0) {
        tooDeep -= 1;
        continue;
      }
      const from = open.map((o) => o.name).lastIndexOf(tag.name);
      if (from >= 0) open.length = from;
      continue;
    }
    if (tag.name === 'img' || tag.name === 'svg') losses.images += 1;
    if (tag.name === 'a' && tag.hasHref) losses.links += 1;
    const rawEnd = RAW_TEXT_END.get(tag.name);
    if (rawEnd) {
      rawEnd.lastIndex = at;
      at = rawEnd.exec(html)?.index ?? html.length;
      continue;
    }
    if (tag.name === 'br') {
      if (state().hidden || tooDeep > 0) continue;
      if (edge) out.break();
      out.break();
      edge = false;
      space = undefined;
      lineHasText = false;
      continue;
    }
    if (BLOCKS.has(tag.name)) blockEdge();
    // Two cells of a table row are two words, not one.
    if ((tag.name === 'td' || tag.name === 'th') && lineHasText) space ??= state();
    if (VOID_ELEMENTS.has(tag.name)) continue;
    if (tooDeep > 0 || open.length >= MAX_OPEN_ELEMENTS) {
      tooDeep += 1;
      continue;
    }
    const outer = state();
    open.push({ name: tag.name, format: outer.format | tag.format | (FORMATTING.get(tag.name) ?? 0), colour: tag.colour === undefined ? outer.colour : tag.colour, hidden: outer.hidden || tag.hidden });
  }
  if (hiddenText) losses.hiddenTexts += 1;
  if (out.cut) losses.cutLabels += 1;
  return out.finish();
}

/** A label without `html=1`: the text as it is, its line breaks included. */
function readPlainLabel(text: string, fontStyle: number, losses: LabelLosses): DrawioLabel {
  const out = new LabelBuilder();
  text.split(/\r\n|\r|\n/).forEach((line, i) => {
    if (i > 0) out.break();
    out.text(line, { format: fontStyle, colour: undefined });
  });
  if (out.cut) losses.cutLabels += 1;
  return out.finish();
}

/** The label of one element, `value` as the XML attribute gives it; what is left out is added to `losses`. */
export function readLabel(value: string, html: boolean, fontStyle: number, losses: LabelLosses): DrawioLabel {
  return html ? readHtmlLabel(value, fontStyle, losses) : readPlainLabel(value, fontStyle, losses);
}

/** The label's plain text, one `\n` for a line break. */
export function labelText(label: DrawioLabel): string {
  return label.map((token) => ('break' in token ? '\n' : token.text)).join('');
}
