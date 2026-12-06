/**
 * Text taken out of Word's XML and written into a Mermaid source, for the add-in's way back (ADR 0014): shared
 * by the readers of our SmartArt (`word-smartart.mjs`) and of Word charts (`word-chart.mjs`).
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
