/**
 * Pandoc's body-text styles replaced by the destination document's own, before a paste is inserted.
 *
 * A `.docx` from Pandoc styles its ordinary paragraphs `Body Text`, `First Paragraph` (the first after a
 * heading) and `Compact` (list items, table cells), its captions `Table Caption` and `Image Caption`, and
 * the paragraph holding a picture `Figure` or `Captioned Figure`. Inserted as they are, Word adds these
 * styles to the document pasted into, with the look of the bundled reference.docx, so the pasted text does
 * not look like the rest of the document. Here those paragraphs take the styles every Word document has:
 * `Normal` for text and pictures, `Caption` for captions, so the destination's own definitions apply.
 * Where the Pandoc style kept a caption or a captioned picture with what follows (`w:keepNext`), the
 * paragraph keeps that as direct formatting.
 *
 * Word also adds every style an inserted style is based on, links to or is followed by, and Pandoc's
 * headings, `Block Text`, `Hyperlink` and footnote styles all point at `Body Text` or `Body Text Char`. So
 * the package's `word/styles.xml` loses the replaced styles too, and what pointed at them points at their
 * replacement (`Normal`, `Caption`, `Default Paragraph Font`), or at nothing for a link.
 *
 * Every other style stays: headings, `Block Text`, `Hyperlink` and the footnote styles are Word's own, and
 * a destination that defines them keeps its definition; `Source Code`, its highlighting styles, `Verbatim
 * Char`, `Definition`, `Definition Term` and the `Table` table style have no Word counterpart and carry a
 * look the content needs.
 *
 * Only for the add-in's insertion: the `.docx` the CLI and the web converter write stays as Pandoc wrote
 * it. Works on a package this project's pipeline produced, not on outside documents.
 */

/**
 * Each replaced Pandoc style: the Word style it becomes (`null`: `Normal`, written as no `w:pStyle`), and
 * whether the Pandoc style kept its paragraph with the next one.
 */
const PARAGRAPH = new Map([
  ['BodyText', { style: null, keepNext: false }],
  ['FirstParagraph', { style: null, keepNext: false }],
  ['Compact', { style: null, keepNext: false }],
  ['Figure', { style: null, keepNext: false }],
  ['CaptionedFigure', { style: null, keepNext: true }],
  ['ImageCaption', { style: 'Caption', keepNext: false }],
  ['TableCaption', { style: 'Caption', keepNext: true }],
]);

/** The replaced styles' ids in `word/styles.xml`, with the id what pointed at them points at instead. */
const STYLE_REFERENCE = new Map([
  ...[...PARAGRAPH].map(([id, { style }]) => [id, style ?? 'Normal']),
  ['BodyTextChar', 'DefaultParagraphFont'],
]);

/**
 * `word/document.xml` with Pandoc's body-text paragraph styles replaced (see the module comment).
 * @param {string} xml
 * @returns {string}
 */
export function adoptDestinationParagraphStyles(xml) {
  return xml.replace(/<w:pPr>([\s\S]*?)<\/w:pPr>/g, (whole, inner) => {
    const m = /<w:pStyle w:val="([^"]*)"\s*\/>/.exec(inner);
    const target = m && PARAGRAPH.get(m[1]);
    if (!m || !target) return whole;
    const keepNext = target.keepNext && !/<w:keepNext\b/.test(inner) ? '<w:keepNext/>' : '';
    const style = target.style ? `<w:pStyle w:val="${target.style}"/>` : '';
    return `<w:pPr>${inner.replace(m[0], style + keepNext)}</w:pPr>`;
  });
}

/**
 * `word/styles.xml` without the replaced styles, and with what pointed at them pointing at their
 * replacement (see the module comment).
 * @param {string} xml
 * @returns {string}
 */
export function adoptDestinationStyleDefinitions(xml) {
  return xml
    .replace(/<w:style\b[^>]*\bw:styleId="([^"]*)"[^>]*>[\s\S]*?<\/w:style>\s*/g, (whole, id) =>
      STYLE_REFERENCE.has(id) ? '' : whole,
    )
    .replace(/<w:link w:val="([^"]*)"\s*\/>/g, (whole, id) => (STYLE_REFERENCE.has(id) ? '' : whole))
    .replace(/<w:(basedOn|next) w:val="([^"]*)"\s*\/>/g, (whole, element, id) => {
      const replacement = STYLE_REFERENCE.get(id);
      return replacement ? `<w:${element} w:val="${replacement}"/>` : whole;
    });
}

/**
 * The opened archive, its `word/document.xml` and `word/styles.xml` read through
 * {@link adoptDestinationParagraphStyles} and {@link adoptDestinationStyleDefinitions}.
 * @template {{ readText: (name: string) => string }} P
 * @param {P} pkg
 * @returns {P}
 */
export function withDestinationStyles(pkg) {
  return {
    ...pkg,
    readText(name) {
      const text = pkg.readText(name);
      if (name === 'word/document.xml') return adoptDestinationParagraphStyles(text);
      if (name === 'word/styles.xml') return adoptDestinationStyleDefinitions(text);
      return text;
    },
  };
}
