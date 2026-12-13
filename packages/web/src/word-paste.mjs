/**
 * Word content pasted into the editor, made into Markdown ("Paste Word as Markdown", ADR 0014 §D).
 *
 * The browser pastes the plain text at once, as always; the Markdown then replaces it, in one step the person can
 * undo. So nothing waits for the engine, and a paste that cannot be converted is still pasted.
 */

import { bareDiagramLanguage } from './diagram-input.mjs';

/** What only Markdown or code has at the start of a line or around words. */
const MARKDOWN_SIGNS = /^\s*(?:#{1,6}\s|[-*+]\s|\d+[.)]\s|>|```|~~~|\||-{3,}\s*$|%%|@start)|\*\*\S|__\S|`[^`\n]+`|\]\(|\$\$|--+>|->|=>|[{};]\s*$/m;

/**
 * True when text Word gave without any formatting is already what the person wants in the editor: Markdown or a
 * diagram kept in a Word document, or a single line. Several lines of prose are not: each is a paragraph in Word, and
 * Markdown would join them.
 * @param {string} plain
 */
export function staysPlain(plain) {
  const text = plain.trim();
  return !text.includes('\n') || MARKDOWN_SIGNS.test(text) || bareDiagramLanguage(text) !== null;
}

/**
 * Where a pasted text is now: where it was put, or elsewhere if the text before it changed since, and it is there
 * once only. `-1` when it was edited or removed.
 * @param {string} value @param {string} pasted @param {number} start
 */
export function pastedAt(value, pasted, start) {
  if (value.startsWith(pasted, start)) return start;
  const at = pasted ? value.indexOf(pasted) : -1;
  return at >= 0 && value.indexOf(pasted, at + 1) < 0 ? at : -1;
}

/**
 * Replaces part of a text area as if typed there, so that Undo brings the old text back; the caret stays where the
 * person has it.
 * @param {HTMLTextAreaElement} editor @param {number} start @param {number} end @param {string} text
 */
export function replaceInEditor(editor, start, end, text) {
  const shift = (/** @type {number} */ caret) => (caret >= end ? caret + text.length - (end - start) : Math.min(caret, start));
  const [from, to] = [shift(editor.selectionStart), shift(editor.selectionEnd)];
  const focused = document.activeElement;
  editor.focus({ preventScroll: true });
  editor.setSelectionRange(start, end);
  // The one way to write into a text area that keeps its undo history; deprecated, with nothing in its place.
  if (!document.execCommand('insertText', false, text)) {
    editor.setRangeText(text, start, end, 'end');
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  }
  editor.setSelectionRange(from, to);
  if (focused instanceof HTMLElement && focused !== editor) focused.focus({ preventScroll: true });
}
