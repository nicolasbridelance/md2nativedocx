/**
 * Text taken out of Word's XML and written into a Mermaid source, for the add-in's way back (ADR 0014): shared
 * by the readers of our SmartArt (`word-smartart.mjs`), of Word charts (`word-chart.mjs`) and of flowcharts drawn
 * as shapes (`word-flowchart.mjs`), and by `word-markdown.mjs`.
 */

const XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** XML character data back to text. @param {string} s */
export function xmlText(s) {
  return s.replace(/&(?:(amp|lt|gt|quot|apos)|#(\d+)|#x([0-9a-fA-F]+));/g, (whole, name, dec, hex) => {
    if (name) return XML_ENTITIES[/** @type {keyof typeof XML_ENTITIES} */ (name)];
    const code = dec ? Number(dec) : Number.parseInt(hex, 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

/** Attributes of a start tag, their values as text. @param {string} tag @returns {Record<string, string>} */
export function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:]+)\s*=\s*"([^"]*)"/g)].map((a) => [a[1], xmlText(a[2])]));
}

/**
 * The end of the element whose start tag begins at `from` (same tag name, nesting counted, a start tag closed by
 * `/>` being the whole element), or -1.
 * @param {string} xml @param {string} tag @param {number} from
 */
export function elementEnd(xml, tag, from) {
  const tags = new RegExp(`<${tag}(?=[\\s>/])[^>]*>|</${tag}>`, 'g');
  tags.lastIndex = from;
  let depth = 0;
  for (let m = tags.exec(xml); m; m = tags.exec(xml)) {
    if (m[0].startsWith('</')) depth--;
    else if (!m[0].endsWith('/>')) depth++;
    if (depth === 0) return m.index + m[0].length;
  }
  return -1;
}

/** Characters written by name rather than code point, for a source people read. */
const ENTITY_NAMES = Object.freeze({ '"': 'quot', '<': 'lt', '>': 'gt' });

/**
 * Text made safe for a Mermaid source: a `#` or `&` that would start an entity, and the characters in
 * `special`, written as Mermaid entities (decoded back by Mermaid and by this project's parsers).
 * @param {string} text @param {string} special
 */
export function escapeMermaid(text, special) {
  // One pass, so that the `;` ending an entity written here is never escaped again when `special` holds `;`.
  return text.replace(
    /(#(?=(?:\d{1,7}|[A-Za-z][A-Za-z0-9]{1,8});))|(&(?=(?:#x?[0-9A-Fa-f]{1,7}|[A-Za-z][A-Za-z0-9]{1,8});))|([\s\S])/gu,
    (_, hash, amp, c) => {
      if (hash) return '#35;';
      if (amp) return '#38;';
      return special.includes(c) && c !== '#' ? `#${ENTITY_NAMES[/** @type {keyof typeof ENTITY_NAMES} */ (c)] ?? c.codePointAt(0)};` : c;
    },
  );
}
