/**
 * Mermaid label text -> plain text and rich-text runs, shared by every parser that reads Mermaid's label
 * conventions (flowchart, mindmap). Pure: untrusted text in, tokens out; escaping happens in the translators.
 */

import type { LabelRun, LabelToken } from '../types.js';

/** How {@link parseLabel} reads a label. */
export interface ParseLabelOptions {
  /**
   * Read the label as Markdown even without backticks. A flowchart reads Markdown only inside a "`…`"
   * string; a mindmap reads every label as Markdown (Mermaid gives all its nodes `labelType: 'markdown'`).
   */
  markdown?: boolean;
  /**
   * A literal `\n` (backslash, `n`) breaks the line, outside a Markdown string. Only a flowchart reads it so:
   * Mermaid 12.3 draws `A[one\ntwo]` on two lines, but keeps `\n` as written in a state, sequence, class, ER
   * or mindmap label (checked against its rendering, 2026-12-01).
   */
  escapedNewlines?: boolean;
}

/**
 * The HTML elements a label may use for formatting, as Mermaid's HTML labels show them: the tag goes, its text
 * stays, and `b`/`strong` make it bold, `i`/`em` italic. Any other tag (`List<Item>`, `--profile <name>`) stays
 * as written: Mermaid's sanitizer deletes an unknown element, which is almost always text the author meant to
 * show, and a document reader has no source to read it back from.
 */
const FORMATTING_TAGS: ReadonlySet<string> = new Set([
  'a', 'abbr', 'b', 'big', 'center', 'cite', 'code', 'del', 'dfn', 'div', 'em', 'font', 'i', 'ins', 'kbd',
  'mark', 'p', 'q', 's', 'samp', 'small', 'span', 'strike', 'strong', 'sub', 'sup', 'tt', 'u', 'var',
]);
const BOLD_TAGS: ReadonlySet<string> = new Set(['b', 'strong']);
const ITALIC_TAGS: ReadonlySet<string> = new Set(['i', 'em']);
/** A tag (`<b>`, `</span>`, `<a href='x'>`); its name is read apart, so the pattern stays linear. */
const TAG = /<\/?[A-Za-z][^<>]*>/g;

/** Bold and italic opened by HTML tags and not yet closed; shared by every segment of one label. */
interface HtmlDepth {
  bold: number;
  italic: number;
}

/**
 * `run` with its formatting tags taken out ({@link FORMATTING_TAGS}): the text between them, in runs that carry
 * the bold or italic the open tags give. Unknown tags stay in the text.
 */
function applyHtml(run: LabelRun, depth: HtmlDepth): LabelRun[] {
  const out: LabelRun[] = [];
  const push = (text: string): void => {
    if (text.length === 0) return;
    const bold = run.bold === true || depth.bold > 0;
    const italic = run.italic === true || depth.italic > 0;
    out.push({ text, ...(bold ? { bold: true } : {}), ...(italic ? { italic: true } : {}) });
  };
  let last = 0;
  let pending = '';
  for (const m of run.text.matchAll(TAG)) {
    const closing = m[0][1] === '/';
    const name = /^[A-Za-z][A-Za-z0-9]*/.exec(m[0].slice(closing ? 2 : 1))![0].toLowerCase();
    const after = m[0].slice((closing ? 2 : 1) + name.length, -1);
    // `<code>` is a tag, `<codex>` or `<code-x>` is not; anything after the name starts with a space or `/`.
    if (!FORMATTING_TAGS.has(name) || !(after === '' || /^[\s/]/.test(after))) continue;
    pending += run.text.slice(last, m.index);
    last = m.index + m[0].length;
    const step = closing ? -1 : after.trimEnd().endsWith('/') ? 0 : 1;
    // Only bold and italic change the run; any other formatting tag just goes.
    if (step === 0 || !(BOLD_TAGS.has(name) || ITALIC_TAGS.has(name))) continue;
    push(pending);
    pending = '';
    if (BOLD_TAGS.has(name)) depth.bold = Math.max(0, depth.bold + step);
    if (ITALIC_TAGS.has(name)) depth.italic = Math.max(0, depth.italic + step);
  }
  push(pending + run.text.slice(last));
  return out;
}

/**
 * Parse the small set of inline-text conveniences Mermaid supports (found via
 * `docs/markdown-mermaid-compliance-table.md` §5, logged in `TODO.md`) into
 * both a flattened plain-text fallback (`text`, used for box-name attributes
 * and `layout.ts`'s width/height estimation — neither needs to know about a
 * bold/italic span) and a structured rich-text body (`runs`, `types.ts`'s
 * `LabelToken[]` — what the translator actually renders):
 *  - `<br/>` (and `<br>`, `<br />`, case-insensitive) becomes a real line
 *    break: a `{ break: true }` token in `runs` (`text` flattens it to a
 *    single space instead — a fallback string has nowhere to put a second line).
 *  - A "Markdown string" (a label wrapped in backticks, or any label with
 *    `options.markdown`) has its delimiters stripped, a newline in it is a line
 *    break (as Mermaid draws one), and `**bold**`/`__bold__`/`*italic*`/`_italic_`
 *    spans become real `LabelRun.bold`/`.italic` tokens. Outside Markdown, a
 *    literal `**` stays literal: Mermaid's classic label syntax never
 *    interprets it.
 *  - With `options.escapedNewlines`, a literal `\n` outside a Markdown string
 *    is a line break too (a flowchart's convention).
 *  - HTML formatting tags (`<b>`, `<i>`, `<code>`, `<small>`…) are taken out,
 *    their text kept, bold or italic where the tag says so; an unknown tag
 *    stays as written (see {@link FORMATTING_TAGS}).
 */
export function parseLabel(text: string, options: ParseLabelOptions = {}): { text: string; runs: LabelToken[] } {
  let decoded = text;
  const isMarkdownString = decoded.length >= 2 && decoded.startsWith('`') && decoded.endsWith('`');
  if (isMarkdownString) decoded = decoded.slice(1, -1);
  const markdown = isMarkdownString || options.markdown === true;

  const breaks = markdown ? /<br\s*\/?>|\r?\n/gi : options.escapedNewlines === true ? /<br\s*\/?>|\\n/gi : /<br\s*\/?>/gi;
  const segments = decoded.split(breaks);
  const runs: LabelToken[] = [];
  const plainSegments: string[] = [];
  const depth: HtmlDepth = { bold: 0, italic: 0 };
  segments.forEach((segment, i) => {
    if (i > 0) runs.push({ break: true });
    const segmentRuns = (markdown ? parseEmphasis(segment) : [{ text: segment }]).flatMap((run) => applyHtml(run, depth));
    runs.push(...segmentRuns);
    plainSegments.push(segmentRuns.map((r) => r.text).join(''));
  });
  return { text: plainSegments.join(' '), runs };
}

/**
 * Split a Markdown-string segment (no line break in it — {@link parseLabel}
 * already split those out) into plain/bold/italic {@link LabelRun}s.
 * Non-nested and non-overlapping — CommonMark's full emphasis-resolution
 * algorithm is out of scope here; `**`/`__` (bold) is tried before `*`/`_`
 * (italic) at each position so a bold span is never misread as two italic
 * markers. One CommonMark rule is kept because ordinary text depends on it:
 * `_` does not open or close emphasis inside a word, so `snake_case_name`
 * stays as written (Mermaid's Markdown reader, `marked`, does the same).
 */
function parseEmphasis(text: string): LabelRun[] {
  const runs: LabelRun[] = [];
  const re = /\*\*([\s\S]+?)\*\*|(?<![\p{L}\p{N}_])__([\s\S]+?)__(?![\p{L}\p{N}_])|\*([\s\S]+?)\*|(?<![\p{L}\p{N}_])_([\s\S]+?)_(?![\p{L}\p{N}_])/gu;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) runs.push({ text: text.slice(last, m.index) });
    const bold = m[1] ?? m[2];
    if (bold !== undefined) runs.push({ text: bold, bold: true });
    else runs.push({ text: (m[3] ?? m[4])!, italic: true });
    last = re.lastIndex;
  }
  if (last < text.length) runs.push({ text: text.slice(last) });
  return runs;
}
