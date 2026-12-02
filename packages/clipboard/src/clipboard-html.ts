/**
 * The HTML document put on the clipboard: the namespaces Word's HTML reader expects, the connection rules
 * in the head (`o:shapelayout`, where Word writes them itself, and where it reads them back), and the body
 * between `<!--StartFragment-->` / `<!--EndFragment-->`.
 *
 * Browsers wrap this in the platform's own clipboard format (CF_HTML on Windows) when the page writes it
 * with `navigator.clipboard.write`; a desktop caller writes it with the system's clipboard tools.
 */

import { DiagramTooLargeError, buildDiagramTooLargeNoteXml, renderDiagram } from '@md2nativedocx/core';
import { ClipboardConversionError } from './errors.js';
import { fragmentText, fragmentToVml } from './vml-converter.js';

/** Clipboard content, in the two forms an application may read. */
export interface ClipboardContent {
  /** The `text/html` document. */
  html: string;
  /** The `text/plain` alternative: the diagram's text, line by line. */
  text: string;
  /** Conversion warnings for the person copying. */
  warnings: string[];
}

/**
 * The definition of Word's built-in "No Spacing" style, which shape text uses (`paragraphHtml`). Without it
 * Word creates the style from HTML defaults (Times New Roman, automatic spacing); with it, a document that
 * lacks the style gets Word's own (theme fonts, no spacing), and one that has it keeps its own.
 */
const NO_SPACING_STYLE =
  '<style>p.MsoNoSpacing{mso-style-priority:1;mso-style-unhide:no;mso-style-qformat:yes;margin:0cm;' +
  'mso-ascii-theme-font:minor-latin;mso-hansi-theme-font:minor-latin;mso-fareast-theme-font:minor-fareast;mso-bidi-theme-font:minor-bidi}</style>';

/**
 * Wrap body HTML (one or several diagrams, paragraphs around them) into the clipboard document.
 *
 * @param body - HTML for the `<body>`, from `fragmentToVml()` results or Pandoc's HTML with them inside.
 * @param rules - Every diagram's connection rules, gathered.
 * @param options - `css`: more style rules for the head (the caller's own, never user text), such as
 *   table borders for a whole document.
 */
export function clipboardHtml(body: string, rules: readonly string[], options: { css?: string } = {}): string {
  const css = options.css ?? '';
  if (/<\/?style|<!--|-->/i.test(css)) throw new ClipboardConversionError('css must be plain style rules');
  const layout = rules.length > 0
    ? `<!--[if gte mso 9]><xml><o:shapelayout v:ext="edit"><o:idmap v:ext="edit" data="1"/><o:rules v:ext="edit">${rules.join('')}</o:rules></o:shapelayout></xml><![endif]-->`
    : '';
  return (
    '<html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" ' +
    'xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' +
    '<head><meta http-equiv=Content-Type content="text/html; charset=utf-8"><meta name=Generator content="md2nativedocx">' +
    `${NO_SPACING_STYLE}${css ? `<style>${css}</style>` : ''}${layout}</head><body>\n<!--StartFragment-->\n${body}\n<!--EndFragment-->\n</body></html>`
  );
}

/** Options for {@link diagramToClipboard}. */
export interface DiagramClipboardOptions {
  /** Unique per diagram when several are copied into one document. Default `md2n`. */
  idPrefix?: string;
  /** Largest drawing, in EMU (default: the core's, a Letter/A4 text width). */
  maxDrawingCx?: number;
  maxDrawingCy?: number;
}

/**
 * One Mermaid or PlantUML diagram as clipboard content Word pastes as native shapes.
 *
 * SmartArt and native charts are not produced (they cannot travel through pasted HTML): those diagrams
 * come as shapes, as they do in a `.pptx`. A diagram over the size limits becomes the core's note.
 *
 * @throws {Error} the core's parse errors, when the source is not a diagram it can read.
 */
export function diagramToClipboard(source: string, options: DiagramClipboardOptions = {}): ClipboardContent {
  let fragment: string;
  const warnings: string[] = [];
  try {
    const result = renderDiagram(source, {
      smartArt: false,
      nativeCharts: false,
      ...(options.maxDrawingCx !== undefined ? { maxDrawingCx: options.maxDrawingCx } : {}),
      ...(options.maxDrawingCy !== undefined ? { maxDrawingCy: options.maxDrawingCy } : {}),
    });
    fragment = result.fragment;
    warnings.push(...result.metadata.warnings);
  } catch (err) {
    if (!(err instanceof DiagramTooLargeError)) throw err;
    warnings.push(err.message);
    fragment = buildDiagramTooLargeNoteXml(err);
  }
  const vml = fragmentToVml(fragment, options.idPrefix !== undefined ? { idPrefix: options.idPrefix } : {});
  warnings.push(...vml.warnings);
  return { html: clipboardHtml(vml.html, vml.rules), text: fragmentText(fragment), warnings };
}
