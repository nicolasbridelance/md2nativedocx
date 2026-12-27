/**
 * A label's rich text (`types.ts`'s `LabelToken[]`) as WordprocessingML runs, shared by the shape
 * translators that draw Markdown labels (flowchart nodes and edge labels, mindmap nodes).
 */

import type { LabelRun } from '../types.js';
import { escapeXml } from './xml-escape.js';

/**
 * Render a label's rich-text body (bold/italic runs and `<br/>` line breaks)
 * as the `w:r`/`w:br` children of one `w:p`. A break token is its own run
 * holding a bare `w:br` — WordprocessingML requires the break element inside a
 * run, but that run carries no `w:rPr`/`w:t` of its own — so a `<br/>` moves to
 * a new line within this same paragraph instead of starting a new
 * (differently-spaced) paragraph. Every text run is XML-escaped here. A token's `colour` (six hexadecimal
 * digits, already checked) replaces `color` for its run.
 */
export function renderLabelRuns(tokens: ReadonlyArray<(LabelRun & { underline?: boolean; colour?: string }) | { break: true }>, color: string, sizeHalfPt: number): string {
  return tokens
    .map((token) => {
      if ('break' in token) {
        return ['          <w:r>', '            <w:br/>', '          </w:r>'].join('\n');
      }
      // CT_RPr is an ordered sequence (ECMA-376 §17.3.2.28): b, i, color, sz, u.
      const rPr: string[] = [];
      if (token.bold) rPr.push('<w:b/>');
      if (token.italic) rPr.push('<w:i/>');
      rPr.push(`<w:color w:val="${token.colour ?? color}"/>`, `<w:sz w:val="${sizeHalfPt}"/>`);
      if (token.underline) rPr.push('<w:u w:val="single"/>');
      return [
        '          <w:r>',
        `            <w:rPr>${rPr.join('')}</w:rPr>`,
        `            <w:t xml:space="preserve">${escapeXml(token.text)}</w:t>`,
        '          </w:r>',
      ].join('\n');
    })
    .join('\n');
}
