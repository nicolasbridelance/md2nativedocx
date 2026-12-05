/**
 * The document language on the text of the SmartArt and chart parts this project adds to a `.docx`.
 *
 * Word checks the spelling of DrawingML text in the language its run carries (`a:rPr/@lang`), not in the
 * document's: a run without `lang` falls back to Word's own editing language, not to the document's default
 * (seen in Word 16.0.20625 on 2026-12-05, `lang: de-DE` document on a French Word: SmartArt nodes and chart
 * title read as French without `lang`, as the tag written with it). Core cannot know the document language
 * (it renders one diagram), the package can: Pandoc writes it in `word/styles.xml`, the document defaults'
 * `w:lang`. This module reads it there and writes it on the parts' runs as they are added, in the CLI, the
 * browser converter and the Word add-in alike (all assemble through `postprocess.mjs` and `chartParts.mjs`).
 *
 * No Node import here: the browser converter uses this module.
 */

import { documentLanguageTag } from './documentLanguage.mjs';

/** @typedef {import('./docxPackage.mjs').DocxPackage} DocxPackage */

/** The document defaults' run language in `word/styles.xml`. */
const DOC_DEFAULTS_LANG = /<w:docDefaults\b[\s\S]*?<w:lang\b[^>]*?\bw:val="([^"]*)"[\s\S]*?<\/w:docDefaults>/;

/** The opening tag of a DrawingML run's or end-of-paragraph's properties, which carry `lang`. */
const RUN_PROPERTIES = /<a:(rPr|endParaRPr)\b([^>]*?)(\/?)>/g;

/**
 * The language Pandoc wrote as the document's default, as a tag safe to write in an attribute, or
 * `undefined` when the package has none (or an unreadable one: the parts are then left as they are).
 *
 * @param {DocxPackage} pkg
 * @returns {string | undefined}
 */
export function packageLanguage(pkg) {
  let stylesXml;
  try {
    stylesXml = pkg.readText('word/styles.xml');
  } catch {
    // Pandoc always writes the part; without it there is no document language to follow, and the parts
    // keep their own tags.
    return undefined;
  }
  const match = DOC_DEFAULTS_LANG.exec(stylesXml);
  // The value comes from the author's `lang:`; documentLanguageTag lets through letters, digits and hyphens
  // only, so it needs no escaping in the attribute.
  return match ? documentLanguageTag(match[1]) : undefined;
}

/**
 * Write `tag` as the language of every run and end of paragraph in a DrawingML part (SmartArt data or
 * drawing, chart), replacing the one core wrote.
 *
 * @param {string} xml
 * @param {string} tag a tag from {@link packageLanguage}
 * @returns {string}
 */
export function withDrawingLanguage(xml, tag) {
  return xml.replace(RUN_PROPERTIES, (_whole, name, attributes, selfClosing) => {
    const rest = attributes.replace(/\s+lang="[^"]*"/, '');
    return `<a:${name} lang="${tag}"${rest}${selfClosing}>`;
  });
}

/**
 * Write `tag` as a chart's language (`c:lang`, the language of its text without a run of its own, such as
 * axis and data labels) and on its runs ({@link withDrawingLanguage}). `c:lang` comes right after
 * `c:date1904` in `CT_ChartSpace`, first when that is absent.
 *
 * @param {string} chartXml
 * @param {string} tag a tag from {@link packageLanguage}
 * @returns {string}
 */
export function withChartLanguage(chartXml, tag) {
  const element = `<c:lang val="${tag}"/>`;
  let xml = chartXml.replace(/<c:lang\b[^>]*\/>/, '');
  if (/<c:date1904\b[^>]*\/>/.test(xml)) xml = xml.replace(/<c:date1904\b[^>]*\/>/, (date) => date + element);
  else xml = xml.replace(/<c:chartSpace\b[^>]*>/, (open) => open + element);
  return withDrawingLanguage(xml, tag);
}
