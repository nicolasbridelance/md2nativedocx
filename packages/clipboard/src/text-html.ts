/**
 * WordprocessingML paragraphs (`w:p`/`w:r`, as the core writes them in its text boxes and notes) -> the
 * HTML paragraphs Word reads back when it pastes: `<p>` with `<span style>` runs.
 *
 * Only the vocabulary the core emits is mapped (the same list as `packages/pptx/src/text-conversion.ts`);
 * anything else is dropped and reported once through `warn`.
 */

import { safeText } from './html-escape.js';
import { type XNode, attrsOf, child, childrenNamed, kids, rawText, tagOf } from './xml-tree.js';

const HEX6 = /^[0-9A-Fa-f]{6}$/;
const FONT_NAME = /^[\w .-]{1,64}$/;
const ALIGN: Record<string, string> = { center: 'center', left: 'left', start: 'left', right: 'right', end: 'right', both: 'justify' };

function isOn(node: XNode): boolean {
  const val = attrsOf(node)['w:val'];
  return val === undefined || !['0', 'false', 'off'].includes(val);
}

function runStyle(rPr: XNode | undefined, warn: (msg: string) => void): string {
  if (!rPr) return '';
  const css: string[] = [];
  const decorations: string[] = [];
  for (const prop of kids(rPr)) {
    const tag = tagOf(prop);
    const a = attrsOf(prop);
    if (tag === 'w:sz') {
      const half = Number.parseInt(a['w:val'] ?? '', 10);
      if (Number.isFinite(half) && half > 0 && half < 3200) css.push(`font-size:${half / 2}pt`);
    } else if (tag === 'w:b') {
      if (isOn(prop)) css.push('font-weight:bold');
    } else if (tag === 'w:i') {
      if (isOn(prop)) css.push('font-style:italic');
    } else if (tag === 'w:u') {
      if ((a['w:val'] ?? 'single') !== 'none') decorations.push('underline');
    } else if (tag === 'w:strike') {
      if (isOn(prop)) decorations.push('line-through');
    } else if (tag === 'w:color') {
      const val = a['w:val'] ?? '';
      if (HEX6.test(val)) css.push(`color:#${val}`);
    } else if (tag === 'w:rFonts') {
      const face = a['w:ascii'] ?? a['w:hAnsi'];
      if (face && FONT_NAME.test(face)) css.push(`font-family:"${face}"`);
    } else if (tag !== '#text') {
      warn(`run property <${tag}> has no clipboard mapping and was dropped`);
    }
  }
  if (decorations.length > 0) css.push(`text-decoration:${decorations.join(' ')}`);
  return css.join(';');
}

/**
 * One `w:p` as an HTML paragraph, its margins at zero unless the paragraph says otherwise.
 *
 * `inBox` paragraphs (a shape's text) take Word's built-in "No Spacing" style (`MsoNoSpacing`): Word's
 * paste reader drops a zero margin on an `MsoNormal` paragraph, so a label would inherit the document's
 * space after and sit high in its box, and a paragraph without a class becomes "Normal (Web)", in another
 * font (measured 2026-12-02). Paragraphs outside a drawing stay `MsoNormal`, like the text around them.
 */
export function paragraphHtml(wp: XNode, warn: (msg: string) => void, options: { inBox?: boolean } = {}): string {
  const pPr = child(wp, 'w:pPr');
  const css = options.inBox ? [] : ['margin:0', 'line-height:normal'];
  const jc = pPr ? child(pPr, 'w:jc') : undefined;
  const align = jc ? ALIGN[attrsOf(jc)['w:val'] ?? ''] : undefined;
  if (align) css.push(`text-align:${align}`);
  const spacing = pPr ? child(pPr, 'w:spacing') : undefined;
  if (spacing) {
    const a = attrsOf(spacing);
    const before = Number.parseInt(a['w:before'] ?? '', 10);
    const after = Number.parseInt(a['w:after'] ?? '', 10);
    if (Number.isFinite(before) && before > 0) css.push(`margin-top:${before / 20}pt`);
    if (Number.isFinite(after) && after > 0) css.push(`margin-bottom:${after / 20}pt`);
  }
  if (pPr && child(pPr, 'w:keepNext')) css.push('page-break-after:avoid');

  const runs: string[] = [];
  for (const run of childrenNamed(wp, 'w:r')) {
    const style = runStyle(child(run, 'w:rPr'), warn);
    const open = style ? `<span style='${style}'>` : '<span>';
    for (const piece of kids(run)) {
      const tag = tagOf(piece);
      if (tag === 'w:t') runs.push(`${open}${safeText(rawText(piece))}</span>`);
      else if (tag === 'w:br') runs.push('<br>');
      else if (tag === 'w:tab') runs.push('<span style=\'mso-tab-count:1\'>&#9;</span>');
      else if (tag !== 'w:rPr' && tag !== '#text') warn(`run content <${tag}> has no clipboard mapping and was dropped`);
    }
  }
  // An empty paragraph still takes a line in Word, as it does in the .docx.
  const cls = options.inBox ? 'MsoNoSpacing' : 'MsoNormal';
  const style = css.length > 0 ? ` style='${css.join(';')}'` : '';
  return `<p class=${cls}${align ? ` align=${align}` : ''}${style}>${runs.length > 0 ? runs.join('') : '&nbsp;'}</p>`;
}
