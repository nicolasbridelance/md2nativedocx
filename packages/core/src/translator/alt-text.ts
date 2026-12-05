/**
 * The alternative text of a rendered diagram: Word's "Alt Text", read by screen readers and required by
 * Word's accessibility checker ("Missing alternative text"), written as `descr` (and `title`) on each
 * `wp:docPr` of the fragment, whatever the diagram became (shapes, SmartArt, chart). In a `.odt`, the same
 * text goes in the diagram group's `svg:title` and `svg:desc` (LibreOffice's "Title" and "Description").
 *
 * The author's own words first: Mermaid's `accDescr` (and `accTitle`), the statements Mermaid itself
 * turns into the SVG's description. Without them, the diagram's title and its text in the order it is
 * drawn (node and edge labels, SmartArt text, a chart's title, series and categories), so every diagram
 * says what it holds in its own words and no sentence is invented in a language the document may not use.
 *
 * Every value is unescaped from the XML it was read from, then escaped again with {@link escapeXml}
 * before it reaches the attribute: nothing from the diagram's source can break out of it (AGENTS.md rule 2).
 */

import type { AccessibilityText } from '../parser/metadata-statements.js';
import { escapeXml } from './xml-escape.js';

/** Longest description written, in characters: a screen reader reads it whole. Cut at a label's end. */
export const MAX_ALT_TEXT = 1000;

/** The parts of a rendered diagram the text is read from (`RenderedPart`, kept structural here). */
export type AltTextPart = { kind: 'smartart'; dataXml: string } | { kind: 'chart'; chartXml: string };

/**
 * The drawing's alternative text: `descr` always when the diagram holds any text, `title` when there is
 * a short name (`accTitle`, or the diagram's title).
 * @param fragment The rendered fragment, its shapes' text included.
 * @param parts Its SmartArt and chart parts, which hold their text.
 * @param accessibility What the source's `accTitle` / `accDescr` say.
 * @param title The diagram's title drawn above it, if any (a frontmatter `title:`).
 */
export function diagramAltText(
  fragment: string,
  parts: readonly AltTextPart[],
  accessibility: AccessibilityText,
  title?: string,
): { descr?: string; title?: string } {
  const name = accessibility.title ?? title;
  const out: { descr?: string; title?: string } = name ? { title: name } : {};
  if (accessibility.description) return { ...out, descr: accessibility.description };
  const labels = unique([...textsOf(fragment), ...parts.flatMap(partTexts)]).filter((l) => l !== name);
  const descr = name ? (labels.length ? `${name}: ${labels.join(', ')}` : name) : labels.join(', ');
  return descr ? { ...out, descr: shorten(descr) } : out;
}

/**
 * `fragment` with `descr` and `title` on every `wp:docPr` that has none, after its `id` and `name`
 * (the CLI's renumbering reads those two first).
 */
export function withAltText(fragment: string, alt: { descr?: string; title?: string }): string {
  if (!alt.descr && !alt.title) return fragment;
  const attrs = (alt.descr ? ` descr="${attribute(alt.descr)}"` : '') + (alt.title ? ` title="${attribute(alt.title)}"` : '');
  return fragment.replace(/<wp:docPr\b([^>]*?)(\s*\/?)>/g, (whole, existing: string, end: string) =>
    /\s(?:descr|title)="/.test(existing) ? whole : `<wp:docPr${existing}${attrs}${end}>`,
  );
}

/**
 * `fragment` (an ODF drawing: one `draw:g`) with `svg:title` and `svg:desc` first in its group, where the
 * ODF schema places them, unless the group already has either.
 */
export function withOdfAltText(fragment: string, alt: { descr?: string; title?: string }): string {
  if (!alt.descr && !alt.title) return fragment;
  const elements =
    (alt.title ? `<svg:title>${escapeXml(alt.title)}</svg:title>` : '') +
    (alt.descr ? `<svg:desc>${escapeXml(alt.descr)}</svg:desc>` : '');
  return fragment.replace(/<draw:g\b[^>]*>(?!<svg:(?:title|desc)>)/, (open) => open + elements);
}

/**
 * Text runs of WordprocessingML (`w:t`) and DrawingML (`a:t`), and ODF paragraphs (`text:p`) holding no
 * other paragraph (a shape's text, not the paragraph anchoring the drawing), in document order.
 */
function textsOf(xml: string): string[] {
  // `\b` after the `t`: `<w:t>` and `<w:t xml:space=…>`, never `<w:tab/>` or `<a:tbl>`.
  const runs = /<([wa]):t\b[^>]*>([^<]*)<\/\1:t>|<text:p\b[^>]*>((?:(?!<text:p\b|<\/text:p>)[\s\S])*)<\/text:p>/g;
  return [...xml.matchAll(runs)].map((m) =>
    m[3] === undefined ? clean(m[2] ?? '') : clean(m[3].replace(/<text:line-break\/>/g, ' ').replace(/<[^>]*>/g, '')),
  );
}

function partTexts(part: AltTextPart): string[] {
  if (part.kind === 'smartart') return textsOf(part.dataXml);
  // A chart: its title, then its series' names when it has several (what its legend tells apart; a lone
  // series is the chart itself, and its name may be one the translator made up, as a pie's `Value`), then
  // its categories. The values are left to the chart itself.
  const cached = (element: string): string[] =>
    [...part.chartXml.matchAll(new RegExp(`<c:${element}>[\\s\\S]*?</c:${element}>`, 'g'))].flatMap((m) =>
      [...m[0].matchAll(/<c:v>([^<]*)<\/c:v>/g)].map((v) => clean(v[1] ?? '')),
    );
  const series = (part.chartXml.match(/<c:ser>/g) ?? []).length;
  return [...textsOf(part.chartXml), ...(series > 1 ? cached('tx') : []), ...cached('cat')];
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** XML text back to plain text, whitespace collapsed. */
function clean(xmlText: string): string {
  return xmlText
    .replace(/&(?:#x([0-9a-fA-F]+)|#(\d+)|(amp|lt|gt|quot|apos));/g, (whole, hex?: string, dec?: string, name?: string) => {
      if (name) return ENTITIES[name] ?? whole;
      const code = hex ? parseInt(hex, 16) : Number(dec);
      return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function unique(texts: string[]): string[] {
  return [...new Set(texts.filter((t) => t !== ''))];
}

function shorten(text: string): string {
  if (text.length <= MAX_ALT_TEXT) return text;
  const cut = text.lastIndexOf(', ', MAX_ALT_TEXT - 1);
  return `${text.slice(0, cut > 0 ? cut : MAX_ALT_TEXT - 1)}…`;
}

/** An attribute value: escaped, line breaks kept as character references (a literal one reads as a space). */
function attribute(text: string): string {
  return escapeXml(text).replace(/\r\n|\r|\n/g, '&#xA;');
}
