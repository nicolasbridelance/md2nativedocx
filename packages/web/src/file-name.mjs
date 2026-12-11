/**
 * The names offered for the files the converters write, the same on the site, in the Word add-in and in the
 * Obsidian plugin (the VS Code extension has the timestamp's twin in its `outputFileName.ts`).
 *
 * - Text that comes from no file is named as Word names a new document on its first save: after the
 *   document's title, else its first line of text, as written (spaces, accents and every script kept).
 * - A file converted from another file keeps that file's name, followed by the date and time of the
 *   conversion: converting again never replaces the previous result, which may be open in Word.
 *
 * The CLI and the MCP server name nothing themselves: they write where they are told (`-o`).
 */

/** The longest name taken from a document's text, in characters: Word's suggestion is about as long. */
const MAX_LENGTH = 80;

/** Names Windows reserves for devices, whatever the extension after them. */
const RESERVED = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;

const FENCE = /^ {0,3}(`{3,}|~{3,})/;

/**
 * `name` made safe as a file name on Windows, macOS and Linux: the characters one of them refuses (`\ / : * ? " < > |`
 * and control characters) dropped, spaces gathered, no dot or space at either end, no device name. Letters
 * of every script, accents and spaces are kept, as Word keeps them.
 * @param {string} name
 * @returns {string} Empty when nothing usable is left.
 */
export function cleanFileName(name) {
  let base = name
    .normalize('NFC')
    // eslint-disable-next-line no-control-regex -- control characters are exactly what the systems refuse
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.]+|[\s.]+$/g, '');
  if (RESERVED.test(base)) base = `${base}_`;
  return base;
}

/**
 * A line of Markdown as it reads: headings' marks, emphasis, code marks, links and images' syntax removed.
 * @param {string} line
 */
function plainText(line) {
  return line
    .replace(/^ {0,3}(?:#{1,6}\s+|>\s*|[-*+]\s+|\d+[.)]\s+)/, '')
    .replace(/\s#+\s*$/, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`~]+/g, '')
    .trim();
}

/** At most `MAX_LENGTH` characters, cut between two words when there is one to cut at. @param {string} text */
function shortened(text) {
  const chars = [...text];
  if (chars.length <= MAX_LENGTH) return text;
  const cut = chars.slice(0, MAX_LENGTH).join('');
  const space = cut.lastIndexOf(' ');
  return space > MAX_LENGTH / 2 ? cut.slice(0, space) : cut;
}

/**
 * The document's own name for itself, as Word would offer it: the `title:` of its YAML header, else its
 * first heading, else its first line of text. Code blocks and diagrams are not text to name a document
 * after (a diagram pasted alone gives no name).
 * @param {string} markdown
 * @returns {string} The bare name (no extension), empty when the text gives none.
 */
export function documentTitle(markdown) {
  const lines = markdown.replace(/^\uFEFF/, '').split(/\r?\n/);
  let i = 0;
  if (lines[0]?.trim() === '---') {
    const end = lines.findIndex((line, j) => j > 0 && /^(?:---|\.\.\.)\s*$/.test(line));
    if (end > 0) {
      for (const line of lines.slice(1, end)) {
        const title = /^title:\s*(.*?)\s*$/.exec(line)?.[1];
        if (title) {
          const name = cleanFileName(shortened(plainText(title.replace(/^(["'])(.*)\1$/, '$2'))));
          if (name) return name;
        }
      }
      i = end + 1;
    }
  }
  /** @type {string | null} */
  let fence = null;
  let firstLine = '';
  for (; i < lines.length; i++) {
    const line = /** @type {string} */ (lines[i]);
    const marker = FENCE.exec(line)?.[1];
    if (fence !== null) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length && line.trim() === marker) fence = null;
      continue;
    }
    if (marker) {
      fence = marker;
      continue;
    }
    if (/^ {0,3}<!--/.test(line) || /^ {0,3}(?:[-*_]\s*){3,}$/.test(line) || /^ {0,3}(?:=+|-+)\s*$/.test(line)) continue;
    const text = cleanFileName(shortened(plainText(line)));
    if (!text) continue;
    // A heading names the document; a setext one is its text with a line of = or - under it.
    if (/^ {0,3}#{1,6}\s/.test(line) || /^ {0,3}(?:=+|-+)\s*$/.test(lines[i + 1] ?? '')) return text;
    if (!firstLine) firstLine = text;
  }
  return firstLine;
}

/** @param {number} n */
const two = (n) => String(n).padStart(2, '0');

/**
 * `base` followed by the date and time, local, to the minute: `rapport 2026-12-10 14-32`. Sorts by date in
 * a folder, and is a valid name everywhere (no colon).
 * @param {string} base
 * @param {Date} [date]
 */
export function timestamped(base, date = new Date()) {
  const stamp = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}-${two(date.getMinutes())}`;
  return `${base} ${stamp}`;
}

/**
 * The bare name of a file without its extension: `notes.md` → `notes`, `C:\a\b.docx` → `b`.
 * @param {string} fileName A name or a path.
 */
export function baseName(fileName) {
  const last = fileName.split(/[\\/]/).pop() ?? '';
  return last.replace(/\.[^.]+$/, '');
}

/**
 * The name for a converted file.
 * @param {object} from
 * @param {string} [from.sourceName] The name or path of the file converted, if the text came from one.
 * @param {string} from.markdown The text, to take a name from when it came from no file.
 * @param {string} from.untitled The name when neither gives one ("Document", in the reader's language).
 * @param {string} from.extension With its dot: `.docx`.
 * @param {Date} [from.date] When, for the timestamp.
 */
export function outputFileName({ sourceName = '', markdown, untitled, extension, date = new Date() }) {
  const source = cleanFileName(baseName(sourceName));
  if (source) return `${timestamped(source, date)}${extension}`;
  return `${documentTitle(markdown) || cleanFileName(untitled) || 'Document'}${extension}`;
}
