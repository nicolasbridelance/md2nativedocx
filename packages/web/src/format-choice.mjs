/**
 * Which document the page offers first for the text in the editor: a deck when the text is only
 * diagrams (a `.mmd` file, a diagram pasted alone, or diagrams under headings), a Word document as soon as
 * there is anything else to read. Only a default: the person's own choice always wins (main.mjs).
 */

import { repairDiagramInput } from './diagram-input.mjs';

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)/;
const DIAGRAM_LANGUAGES = new Set(['mermaid', 'plantuml', 'puml']);
const HEADING = /^ {0,3}#{1,6}(?:\s|$)/;

/**
 * @param {string} text The editor's content.
 * @returns {'docx' | 'pptx'}
 */
export function suggestedFormat(text) {
  const lines = repairDiagramInput(text).markdown.split(/\r?\n/);
  let i = 0;
  // A YAML header (title, author…) says nothing either way.
  if (lines[0]?.trim() === '---') {
    const end = lines.findIndex((line, j) => j > 0 && /^(?:---|\.\.\.)\s*$/.test(line));
    if (end > 0) i = end + 1;
  }
  let diagrams = 0;
  for (; i < lines.length; i++) {
    const line = /** @type {string} */ (lines[i]);
    const open = FENCE.exec(line);
    if (open) {
      const marker = /** @type {string} */ (open[1]);
      if (!DIAGRAM_LANGUAGES.has((open[2] ?? '').toLowerCase())) return 'docx'; // code to read: a document
      diagrams += 1;
      const close = new RegExp(`^ {0,3}${marker[0] === '`' ? '`' : '~'}{${marker.length},}\\s*$`);
      while (i + 1 < lines.length && !close.test(/** @type {string} */ (lines[i + 1]))) i++;
      i++;
      continue;
    }
    if (line.trim() === '' || HEADING.test(line)) continue;
    return 'docx';
  }
  return diagrams > 0 ? 'pptx' : 'docx';
}
