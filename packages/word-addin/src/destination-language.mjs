/**
 * The language of the document a paste goes into, read from the Flat OPC Word returns for a paragraph of
 * it (`Paragraph.getOoxml()`, WordApi 1.1), which carries the document's styles: the default paragraph
 * style's (`Normal`, through `w:basedOn`), otherwise the document's default run properties'.
 *
 * That is the language the pasted text gets anyway: its paragraphs come in as `Normal`, headings and the
 * like (`destination-styles.mjs`), without the destination paragraph's own style or direct formatting, so
 * they take the destination's styles and their language. The content is converted in the same language
 * (`destinationLang`), so the styles the paste brings in (a table's) and the text of SmartArt graphics and
 * charts agree with it: a table no longer comes out in English in a French document. A language set on
 * the destination paragraph alone is not read: the pasted text would not have it either.
 *
 * Only the Latin-script `w:val` is read: the engine takes one tag. Reads Word's own output with regular
 * expressions, as `destination-styles.mjs` does; no XML parser, so no DTD or entity is ever resolved.
 */

/** Longest `w:basedOn` chain followed: Word's own are a few levels deep; a loop stops here. */
const MAX_STYLE_DEPTH = 16;

const STYLE = /<w:style\b[^>]*>[\s\S]*?<\/w:style>/g;

/**
 * @param {string} flatOpc The Flat OPC of a paragraph of the document, as `getOoxml()` returns it.
 * @returns {string | undefined} A tag such as `fr-FR`, or `undefined` when the package sets none.
 */
export function documentLanguage(flatOpc) {
  const styles = between(flatOpc, '<w:styles', '</w:styles>') ?? '';
  let style = [...styles.matchAll(STYLE)].map((m) => m[0]).find((s) => /^<w:style\b(?=[^>]*\bw:type="paragraph")(?=[^>]*\bw:default="(?:1|true|on)")/.test(s));
  for (let depth = 0; style && depth < MAX_STYLE_DEPTH; depth += 1) {
    const lang = langIn(between(style, '<w:rPr>', '</w:rPr>') ?? '');
    if (lang) return lang;
    const parent = /<w:basedOn w:val="([^"]*)"/.exec(style)?.[1];
    style = parent === undefined ? undefined : paragraphStyle(styles, parent);
  }
  return langIn(between(styles, '<w:docDefaults>', '</w:docDefaults>') ?? '');
}

/** @param {string} styles @param {string} id */
function paragraphStyle(styles, id) {
  return [...styles.matchAll(STYLE)]
    .map((m) => m[0])
    .find((s) => /^<w:style\b[^>]*\bw:type="paragraph"/.test(s) && /^<w:style\b[^>]*\bw:styleId="([^"]*)"/.exec(s)?.[1] === id);
}

/** @param {string} xml */
function langIn(xml) {
  return /<w:lang\b[^>]*\bw:val="([^"]+)"/.exec(xml)?.[1];
}

/** @param {string} text @param {string} open @param {string} close */
function between(text, open, close) {
  const start = text.indexOf(open);
  if (start < 0) return undefined;
  const end = text.indexOf(close, start);
  return end < 0 ? undefined : text.slice(start, end + close.length);
}
