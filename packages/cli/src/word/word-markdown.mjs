/**
 * Word → Markdown, the add-in's way back (ADR 0014): Word's own content, as the *flat OPC* document
 * `getOoxml()` returns, becomes GitHub-flavoured Markdown through the same `pandoc.wasm` that writes the
 * other direction.
 *
 * This is the one place where the project reads a Word document it did not write, so every step below is
 * a decision of ADR 0014, and nothing is dropped or refused without saying so:
 * - the flat OPC text is measured before anything else: above {@link WORD_CONTENT_LIMITS}`.confirmAbove`
 *   it is read only once the person has said so (default: not read); above `refuseAbove`, never;
 * - a document type or entity declaration anywhere is refused, with no way round it (AGENTS.md rule 5):
 *   Word never writes one, so its presence means the content is not what Word produced;
 * - part names are checked (no `..`, no backslash, no absolute path) before they become archive entries;
 * - the archive handed to Pandoc is built here, entries *stored*: Pandoc inflates nothing, so no ratio
 *   or decompressed-size attack is possible from this input (the zip bomb row of AGENTS.md's table
 *   concerns a `.docx` opened from a file, which this module never does);
 * - Pandoc runs in `pandoc.wasm`: no network, no file outside its in-memory file system;
 * - a SmartArt this project wrote comes back as a ```` ```mermaid ```` block, read from its data, edits made in
 *   Word included (`word-smartart.mjs`); so does a pie, bar, line or radar chart, read from the values its chart
 *   part keeps (`word-chart.mjs`);
 * - any other drawing Pandoc does not read (shapes, other SmartArt, other charts) leaves
 *   `[drawing: its alternative text]` where it was, and is counted, instead of vanishing;
 * - links whose target could run code when the Markdown is shown elsewhere (`javascript:`, `data:`,
 *   `vbscript:`, any scheme not in {@link SAFE_SCHEMES}) keep their text and lose their target; raw
 *   HTML is never written. Both are counted and reported to the person;
 * - a table of contents comes back as a nested list of links to the headings, without page numbers
 *   (`word-toc.mjs`);
 * - a table whose cells hold more than a line (paragraphs, a list, a nested table) stays a table, each
 *   such cell brought to one line, and is counted (`word-table-cells.mjs`), instead of becoming `[TABLE]`;
 * - a list of one-paragraph items comes back tight, one item per line, not with a blank line between
 *   items as Pandoc reads every list Word made (`word-lists.mjs`);
 * - a title, subtitle, author, date or abstract paragraph comes back as YAML front matter, the form the
 *   Markdown → Word direction turns into those paragraphs again ({@link BODY_METADATA}); a whole document's language,
 *   header, footer and page number too, a header this form cannot say being counted (`word-front-matter.mjs`);
 * - a callout table this project wrote comes back as a GitHub alert, `> [!NOTE]` (`word-callouts.mjs`);
 * - a code block is fenced, with its language when this project wrote the document (`word-code.mjs`);
 * - a table, a drawing or a callout stays in its list item, and a quotation keeps the list, code or quotation inside it,
 *   when this project wrote the document (`word-nesting.mjs`);
 * - underlined text, small capitals and superscripts are written in Pandoc's Markdown, and a definition list as one
 *   (`word-inlines.mjs`): GitHub's has none of them;
 * - a bookmark a link leads to is written `[]{#name}` (`word-anchors.mjs`);
 * - this project's numbered captions and cross-references come back in crossrefs.lua's syntax, `@fig:x`
 *   (`word-crossrefs.mjs`);
 * - tracked changes and comments come back as CriticMarkup (`{++ ++}`, `{-- --}`, `{>> <<}`), counted, the
 *   form the Markdown → Word direction turns into revisions and comments again (`word-critic.mjs`);
 * - a picture becomes `[image: its alternative text]`, counted, unless the caller takes pictures
 *   (`options.pictures`): then it is named, `![…](…)`, and its bytes are the caller's (`word-pictures.mjs`).
 */

import { beyondMarkdown } from './word-beyond.mjs';
import { isNamed } from '../merge/element-edit.mjs';
import { withAnchors } from './word-anchors.mjs';
import { bodyParagraphTexts } from './word-paragraphs.mjs';
import { withTableOfContentsAsList, withoutTableOfContents, withoutTablesOfFigures } from './word-toc.mjs';
import { withDroppedFormatting } from './word-emphasis.mjs';
import { withRelativeLinksIn } from './word-links.mjs';
import { frontMatterFromPackage, withoutAbstractTitle } from './word-front-matter.mjs';
import { withPageBreakMarkers, withPageBreaks } from './word-page-breaks.mjs';
import { withSingleLineCells } from './word-table-cells.mjs';
import { withListMarkers, withMarkedLists, withTableCaptions, withTasksInOneList, withTightLists } from './word-lists.mjs';
import { withDollarMath, withMatrixColumns, withMatrixMarkers } from './word-math.mjs';
import { withPlainBrackets } from '../texDelimiters.mjs';
import { plainText, withInlineMarks, withoutSpareSelectors } from './word-inlines.mjs';
import { withCriticMarkup } from './word-critic.mjs';
import { withCalloutMarkers, withCallouts } from './word-callouts.mjs';
import { withCodeLanguages, withCodeMarkers } from './word-code.mjs';
import { withNesting, withNestingMarkers } from './word-nesting.mjs';
import { keptLabels, tableCaptionNumbers, withCaptionLinks, withCrossReferences, withoutCaptionLinks } from './word-crossrefs.mjs';
import { pictureTargets, withoutSvgTwins, withPictureCaptions } from './word-pictures.mjs';
import { mermaidFromSmartArt } from './word-smartart.mjs';
import { mermaidFromChart } from './word-chart.mjs';
import { canvasShapes, connectorRules, mermaidFromCanvas } from './word-flowchart.mjs';
import { elementEnd, xmlText } from './mermaid-text.mjs';
import { storedZip } from './stored-zip.mjs';
import { readInSections } from './word-read-cache.mjs';
import { idOf } from './diagram-source.mjs';

/** Sizes, in characters of the flat OPC text (Word's XML, images in base64). */
export const WORD_CONTENT_LIMITS = Object.freeze({
  /**
   * Above this, the person is asked before the content is read: converting it may slow or freeze the pane
   * for a while (Pandoc holds the whole document in memory). 50 MB is far above a long text document
   * (a 300-page report without images is a few MB) and reached mostly by documents full of images.
   */
  confirmAbove: 50 * 1024 * 1024,
  /**
   * Never read above this, whatever the person says: the pane runs in Word's web view, where a few
   * hundred MB of text, decoded and handed to Pandoc several times over, can crash the pane and lose the
   * person's work in progress.
   */
  refuseAbove: 200 * 1024 * 1024,
  /** Parts in one package (same cap as the project's ZIP reader). */
  maxParts: 10_000,
});

/** URL schemes a link keeps. Anything else keeps its text only. */
export const SAFE_SCHEMES = Object.freeze(['http', 'https', 'mailto', 'tel']);

/**
 * Metadata written back as YAML front matter. Pandoc's docx reader takes paragraphs styled Title, Subtitle,
 * Author, Date and Abstract out of the body into these fields; without them the document's title would
 * vanish from the Markdown. Any other field is left out, so that nothing but the selected text (no file
 * property, should a package ever carry `docProps`) can reach the clipboard. `lof` and `lot` are added when the
 * body holds a table of figures (`withoutTablesOfFigures`), read from its field, not from any property. A document
 * read whole (`whole`) also gives its language, direction, header and footer (`word-front-matter.mjs`).
 */
const BODY_METADATA = new Set(['title', 'subtitle', 'author', 'date', 'abstract']);

const FRONT_MATTER_ORDER = ['title', 'subtitle', 'author', 'date', 'lang', 'dir', 'headertext', 'footertext', 'page-numbering', 'titlepage', 'lof', 'lot', 'abstract-title', 'abstract'];

/** The content is larger than a limit: `canOverride` says whether the person may choose to go on. */
export class WordContentTooLargeError extends Error {
  /**
   * @param {number} size
   * @param {number} limit
   * @param {boolean} canOverride
   */
  constructor(size, limit, canOverride) {
    super(
      `md2nativedocx: the selection is ${megabytes(size)} MB of Word content, above the ${megabytes(limit)} MB ` +
        (canOverride ? 'read without asking' : 'that can ever be read'),
    );
    this.name = 'WordContentTooLargeError';
    this.size = size;
    this.limit = limit;
    this.canOverride = canOverride;
  }
}

/** The content is refused for what it holds, not its size; no choice of the person changes that. */
export class WordContentRefusedError extends Error {
  /** @param {string} reason */
  constructor(reason) {
    super(`md2nativedocx: this Word content is refused: ${reason}`);
    this.name = 'WordContentRefusedError';
    this.reason = reason;
  }
}

/** @param {number} n */
function megabytes(n) {
  return Math.round((n / (1024 * 1024)) * 10) / 10;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** An attribute value back to text (Word escapes `&` and `<` in part names). @param {string} value */
function decodeAttribute(value) {
  return value.replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => ENTITIES[/** @type {keyof typeof ENTITIES} */ (name)]);
}

/** Base64 to bytes, refusing anything else. @param {string} text @param {string} name */
function fromBase64(text, name) {
  const clean = text.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) throw new WordContentRefusedError(`the part ${name} is not valid base64`);
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * The parts of a flat OPC document, checked.
 *
 * @param {string} flatOpc What `getOoxml()` returned.
 * @param {{ allowLarge?: boolean, limits?: typeof WORD_CONTENT_LIMITS }} [options] `allowLarge`: the
 *   person chose to read content above `confirmAbove` (never above `refuseAbove`); `limits`: for tests.
 * @returns {Array<{ name: string, contentType: string, data: string | Uint8Array }>} Names without the
 *   leading `/`, XML parts as text, binary parts as bytes.
 * @throws {WordContentTooLargeError | WordContentRefusedError}
 */
export function partsFromFlatOpc(flatOpc, { allowLarge = false, limits = WORD_CONTENT_LIMITS } = {}) {
  const size = flatOpc.length;
  if (size > limits.refuseAbove) throw new WordContentTooLargeError(size, limits.refuseAbove, false);
  if (size > limits.confirmAbove && !allowLarge) throw new WordContentTooLargeError(size, limits.confirmAbove, true);
  if (/<!DOCTYPE|<!ENTITY/i.test(flatOpc)) {
    throw new WordContentRefusedError('it declares a document type or entities, which Word never writes (XML external entity risk)');
  }
  if (!/<pkg:package\b/.test(flatOpc)) throw new WordContentRefusedError('it is not a Word package (no pkg:package)');

  const parts = [];
  for (const m of flatOpc.matchAll(/<pkg:part\b([^>]*)>([\s\S]*?)<\/pkg:part>/g)) {
    if (parts.length >= limits.maxParts) {
      throw new WordContentRefusedError(`it has more than ${limits.maxParts} parts`);
    }
    const attrs = Object.fromEntries([...m[1].matchAll(/([\w:]+)\s*=\s*"([^"]*)"/g)].map((a) => [a[1], decodeAttribute(a[2])]));
    const rawName = attrs['pkg:name'] ?? '';
    const contentType = attrs['pkg:contentType'] ?? '';
    if (!/^\/[^\\]+$/.test(rawName) || rawName.split('/').some((s) => s === '..' || s === '.') || rawName.includes('//')) {
      throw new WordContentRefusedError(`the part name ${JSON.stringify(rawName)} is not a plain path inside the package`);
    }
    if (contentType === '') throw new WordContentRefusedError(`the part ${rawName} has no content type`);
    const name = rawName.slice(1);
    const body = m[2];
    // Word says there what an XML file it did not write (an SVG picture) declared: `pkg:originalXmlStandalone="no"`.
    const xml = /^\s*<pkg:xmlData(?:\s[^<>]*)?>([\s\S]*)<\/pkg:xmlData>\s*$/.exec(body);
    const binary = /^\s*<pkg:binaryData>([\s\S]*)<\/pkg:binaryData>\s*$/.exec(body);
    // Word ends the lines of some parts as Windows does (a SmartArt's texts): to XML that is a line feed (§2.11).
    if (xml) parts.push({ name, contentType, data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${xml[1].replace(/\r\n?/g, '\n')}` });
    else if (binary) parts.push({ name, contentType, data: fromBase64(binary[1], rawName) });
    else throw new WordContentRefusedError(`the part ${rawName} holds neither XML nor binary data`);
  }
  if (!parts.some((p) => p.name === '_rels/.rels')) throw new WordContentRefusedError('it has no package relationships (_rels/.rels)');
  return parts;
}

/** @param {string} s */
const attr = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/**
 * A `.docx` archive of the parts, every entry stored (not compressed), with the `[Content_Types].xml`
 * the flat form leaves implicit.
 * @param {Array<{ name: string, contentType: string, data: string | Uint8Array }>} parts
 * @returns {Uint8Array}
 */
export function docxFromParts(parts) {
  const overrides = parts.map((p) => `<Override PartName="/${attr(p.name)}" ContentType="${attr(p.contentType)}"/>`).join('');
  const types =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${overrides}</Types>`;
  return storedZip([['[Content_Types].xml', types], ...parts.map((p) => /** @type {[string, string | Uint8Array]} */ ([p.name, p.data]))]);
}

/**
 * What the conversion changed on the way, for the pane's summary: nothing is dropped silently.
 * @typedef {object} WordMarkdownReport
 * @property {number} unsafeLinks Links that kept their text but lost a target outside {@link SAFE_SCHEMES}.
 * @property {number} images Pictures written as `[image: …]`: all of them, or with `pictures` those not taken.
 * @property {number} drawings Drawings Pandoc does not read (shapes, charts Mermaid cannot draw, SmartArt not
 *   drawn by this project) written as `[drawing: …]`. A SmartArt this project wrote, a pie, bar, line or radar
 *   chart and a canvas of shapes and connectors that reads as a flowchart come back as Mermaid, not counted.
 * @property {number} looseEnds Arrows attached to nothing at one end, and labels without their arrow, left out of a
 *   flowchart: what stays in Word when a box or an arrow is deleted (`word-flowchart.mjs`).
 * @property {number} tablesFlattened Tables with a cell holding more than lines (a list, a nested table…),
 *   written as lines split by `<br>` (`word-table-cells.mjs`), which Markdown would otherwise lose whole.
 * @property {number} revisions Tracked insertions, deletions and replacements written as CriticMarkup
 *   (`word-critic.mjs`), instead of accepted without a word.
 * @property {number} comments Comments written as CriticMarkup, instead of dropped.
 * @property {number} [headersLeft] Headers and footers of a document read whole that `headertext`, `footertext` and
 *   `page-numbering` cannot say (`word-front-matter.mjs`), left out; absent when there is none.
 * @property {number} [keptSources] Diagrams written from the Mermaid or PlantUML text kept with them in the document
 *   (ADR 0016, ADR 0018) rather than read from their drawing: with `markdownFromWord`'s `kept`, absent when none was.
 * @property {number} [keptChanges] Changes made in Word carried into those texts (`keptDiagramSources()`'s `applied`),
 *   set by the caller that brought them up to date.
 * @property {number} [keptNotCarried] Kept texts whose drawing was changed in Word in ways they cannot take (`notCarried`).
 * @property {{ unsafeLinks: string[], tablesFlattened: string[] }} [places] With `markdownFromWord`'s `places`: the text of
 *   each of these, to say where it is.
 * @property {import('./word-beyond.mjs').Beyond[]} [beyond] What else Markdown has no words for (merged cells, a check box, a
 *   field…), and where; absent when there is none, and with `merge`.
 * @property {number} [keptSetAside] Kept texts not in the form this project writes, set aside (`setAside`).
 */

/**
 * The content controls of `word/document.xml` that name a kept diagram source (ADR 0016, ADR 0018) and hold exactly one
 * drawing: where each starts and ends, and the source's id. A control holding several drawings (one pasted next to the
 * diagram in Word) names none of them.
 * @param {string} xml
 * @returns {Array<{ start: number, end: number, id: string }>}
 */
function sourceControls(xml) {
  const found = [];
  const start = /<w:sdt(?=[\s>])[^>]*>/g;
  for (let m = start.exec(xml); m; m = start.exec(xml)) {
    const end = elementEnd(xml, 'w:sdt', m.index);
    if (end < 0) break;
    // Inner controls are found too: the scan goes on from the start tag, not from the end.
    const props = /^<w:sdt\b[^>]*>\s*<w:sdtPr\b[^>]*>([\s\S]*?)<\/w:sdtPr>/.exec(xml.slice(m.index, end))?.[1] ?? '';
    const tag = /<w:tag\s+w:val="([^"]*)"/.exec(props)?.[1];
    const id = idOf(tag === undefined ? undefined : decodeAttribute(tag));
    if (!id) continue;
    const inside = xml.slice(m.index, end);
    const count = (/** @type {RegExp} */ re) => (inside.match(re) ?? []).length;
    const drawings = count(/<w:drawing[\s>]/g);
    if (drawings === 1 || (drawings === 0 && count(/<w:pict[\s>]/g) === 1)) found.push({ start: m.index, end, id });
  }
  return found;
}

/**
 * The notes standing for a diagram that could not be drawn (an empty map, a diagram too large), in the content control
 * naming its kept source. Known by the grey italics `core` writes them in (`noteParagraph()`, `buildNoteParagraph()`):
 * a control emptied of its drawing in Word, or typed in since, is not one.
 * @param {string} xml `word/document.xml`.
 * @returns {Array<{ start: number, end: number, id: string, text: string, plain: boolean }>} `text`: what it says now;
 *   `plain`: one paragraph, with nothing of Word's own in it (a comment, a tracked change).
 */
export function diagramNotes(xml) {
  const found = [];
  for (const m of xml.matchAll(/<w:sdt(?=[\s>])[^>]*>/g)) {
    const end = elementEnd(xml, 'w:sdt', m.index);
    if (end < 0) break;
    const control = xml.slice(m.index, end);
    const id = idOf(/<w:tag\s+w:val="([^"]*)"/.exec(control)?.[1]);
    if (!id || control.indexOf('<w:sdt>', 1) > 0 || /<w:(?:drawing|pict|tbl)[\s>]/.test(control)) continue;
    const runs = control.match(/<w:r(?=[\s>])[^>]*>[\s\S]*?<\/w:r>/g) ?? [];
    const textOf = (/** @type {string} */ part) => [...part.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((t) => xmlText(t[1])).join('');
    if (!runs.some((run) => /<w:i\s*\/>/.test(run) && /<w:color\s+w:val="808080"/.test(run) && textOf(run).trim())) continue;
    const plain = (control.match(/<\/w:p>/g) ?? []).length === 1 && !/<w:(?:ins|del|moveFrom|moveTo|commentReference|commentRangeStart|footnoteReference|endnoteReference)\b/.test(control);
    found.push({ start: m.index, end, id, text: textOf(control).trim(), plain });
  }
  return found;
}

/** The key, in `kept`, of a note that still says what `core` wrote. @param {string} id @param {string} text */
export const noteKey = (id, text) => `${id}=${text}`;

/**
 * `document.xml` with a marker for each diagram that a note stands for: in place of the note, or after it when it was
 * changed in Word, so that nothing written there is lost.
 * @param {string} xml @param {ReadonlyMap<string, string>} kept @param {(source: string, text: string) => string} marker
 */
function withNotesAsDiagrams(xml, kept, marker) {
  let out = '';
  let at = 0;
  for (const { start, end, id, text, plain } of diagramNotes(xml)) {
    const source = kept.get(id);
    if (source === undefined) continue;
    const run = `<w:r><w:t>${marker(source, text)}</w:t></w:r>`;
    const control = xml.slice(start, end);
    let first = true;
    const written = plain && kept.has(noteKey(id, text))
      ? control.replace(/<w:r(?=[\s>])[^>]*>[\s\S]*?<\/w:r>/g, () => {
          const here = first ? run : '';
          first = false;
          return here;
        })
      : control.replace(/<\/w:p>(?![\s\S]*<\/w:p>)/, () => `${run}</w:p>`);
    out += xml.slice(at, start) + written;
    at = end;
  }
  return out + xml.slice(at);
}

/**
 * `document.xml` with every drawing that holds no picture replaced by a text placeholder carrying its
 * alternative text. Two forms, both met in what Word gives:
 * - DrawingML, `w:drawing`: a picture is a `pic:pic`, which Pandoc reads; anything else takes `wp:docPr`'s
 *   `title`, else its `descr`. The outermost `mc:AlternateContent` around such a drawing goes with it, its
 *   VML fallback included.
 * - VML, `w:pict`: a picture is a `v:imagedata`, which Pandoc reads; anything else (shapes, a group,
 *   a drawing canvas) takes the `alt` of its first shape or group. Word writes this form for a drawing canvas
 *   in a document in compatibility mode (verified 2026-12-05: a `.docx` written by Pandoc, opened in Word
 *   16.0.20625, our flowchart and sequence diagram came back from `WordOpenXML` as `v:group`), and Pandoc
 *   drops such a group without a trace.
 *
 * A picture linked from outside the document (`r:link` without `r:embed`), which Pandoc drops without a trace, leaves
 * `[image: …]` and is counted as a picture.
 *
 * A drawing for which `diagramSource` gives a Mermaid source (our SmartArt, a chart, a flowchart drawn as shapes)
 * is not counted: it leaves a marker instead, a word found nowhere in the document, which
 * {@link withMermaidBlocks} turns into the diagram's block once Pandoc has read the paragraphs.
 *
 * A drawing in a content control naming a kept source ({@link sourceControls}) has a key, `<id>:<n>`, `n` counting the
 * drawings before it with that id (Word copies the control with the drawing). `kept` may give the source to write for
 * that key; `describe` gives the key in `drawings`. The title paragraph this project writes above such a drawing goes
 * with it, since the kept source says it already ({@link withoutTitleAbove}). A diagram that could not be drawn has a
 * note in place of the drawing ({@link withNotesAsDiagrams}).
 *
 * A horizontal rule, which Word and Pandoc write as a VML rectangle marked `o:hr`, is not a drawing: it leaves a marker
 * too, for {@link withMermaidBlocks} to write `---` (Pandoc reads it by itself, but not yet in 3.1.3).
 * @param {string} xml @param {WordMarkdownReport} report
 * @param {(block: string) => string | null} diagramSource
 * @param {((block: string) => Omit<MergeDrawing, 'token' | 'source' | 'placeholder'>) | undefined} describe For the
 *   merge: every drawing, read or not, leaves its marker as its source, and is described in `drawings`.
 * @param {ReadonlyMap<string, string>} [kept] The source to write for a key, in place of the drawing's own reading.
 * @returns {{ xml: string, diagrams: Map<string, Diagram>, drawings: MergeDrawing[] }}
 */
function withDrawingPlaceholders(xml, report, diagramSource, describe, kept) {
  let prefix = 'MDNDXDIAGRAM';
  while (xml.includes(prefix)) prefix += 'X';
  /** @type {Map<string, Diagram>} */
  const diagrams = new Map();
  if (kept && !describe) {
    xml = withNotesAsDiagrams(xml, kept, (source, text) => {
      const token = `${prefix}${diagrams.size}Z`;
      diagrams.set(token, { source, placeholder: text });
      report.keptSources = (report.keptSources ?? 0) + 1;
      return token;
    });
  }
  const controls = sourceControls(xml);
  /** @type {Map<string, number>} */
  const seen = new Map();
  /** The key of the drawing starting at `at`, from the innermost control around it. @param {number} at */
  const keyAt = (at) => {
    const id = controls.filter((c) => c.start <= at && at < c.end).sort((a, b) => b.start - a.start)[0]?.id;
    if (!id) return undefined;
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    return `${id}:${n}`;
  };
  /** @type {MergeDrawing[]} */
  const drawings = [];
  let out = '';
  let at = 0;
  const start = /<mc:AlternateContent[\s>]|<w:drawing[\s>]|<w:pict[\s>]/g;
  for (let m = start.exec(xml); m; m = start.exec(xml)) {
    const tag = m[0].startsWith('<mc:') ? 'mc:AlternateContent' : m[0].startsWith('<w:drawing') ? 'w:drawing' : 'w:pict';
    const end = elementEnd(xml, tag, m.index);
    if (end < 0) break;
    const block = xml.slice(m.index, end);
    start.lastIndex = end;
    const drawingML = block.includes('<w:drawing');
    const linked = drawingML && /<a:blip\b[^>]*\br:link=/.test(block) && !/\br:embed="[^"]/.test(block);
    if (linked) {
      const name = / descr="([^"]*)"/.exec(/<wp:docPr\b[^>]*>/.exec(block)?.[0] ?? '')?.[1].replace(/&#x?[0-9a-fA-F]+;/g, ' ');
      report.images++;
      out += xml.slice(at, m.index) + `<w:t xml:space="preserve">${name ? `[image: ${name}]` : '[image]'}</w:t>`;
      at = end;
      continue;
    }
    if (drawingML ? block.includes('<pic:pic') : !block.includes('<w:pict') || block.includes('<v:imagedata')) continue;
    if (!drawingML && /<v:rect\b[^>]*\so:hr="t"/.test(block)) {
      const rule = `${prefix}${diagrams.size}Z`;
      diagrams.set(rule, { source: '', placeholder: '', rule: true });
      out += xml.slice(at, m.index) + `<w:t xml:space="preserve">${rule}</w:t>`;
      at = end;
      continue;
    }
    let alt = '';
    if (drawingML) {
      const docPr = /<wp:docPr\b[^>]*>/.exec(block)?.[0] ?? '';
      alt = / title="([^"]*)"/.exec(docPr)?.[1] || / descr="([^"]*)"/.exec(docPr)?.[1] || '';
    } else {
      const shape = /<v:(?:group|shape|rect|roundrect|oval|line|polyline|arc|curve)\b[^>]*>/.exec(block)?.[0] ?? '';
      alt = / alt="([^"]*)"/.exec(shape)?.[1] || '';
    }
    // `alt` is still escaped XML text: it goes back into XML as it is.
    const text = alt ? `[drawing: ${alt.replace(/&#x?[0-9a-fA-F]+;/g, ' ')}]` : '[drawing]';
    const key = keyAt(m.index);
    const keptSource = key === undefined ? undefined : kept?.get(key);
    // A kept source stands for the drawing: its own reading is not needed, and `keptDiagramSources()` counts its loose ends.
    const source = keptSource ?? diagramSource(block);
    if (keptSource !== undefined) report.keptSources = (report.keptSources ?? 0) + 1;
    let replacement = text;
    if (describe) {
      replacement = `${prefix}${diagrams.size}Z`;
      diagrams.set(replacement, { source: replacement, placeholder: replacement });
      drawings.push({ token: replacement, source, placeholder: decodeAttribute(text), ...describe(block), ...(key ? { kept: key } : {}) });
    } else if (source) {
      // Ended by a letter, so that no marker begins another (`…1Z`, `…11Z`) and digits after it stay text.
      replacement = `${prefix}${diagrams.size}Z`;
      diagrams.set(replacement, { source, placeholder: decodeAttribute(text) });
    } else {
      report.drawings++;
    }
    const above = keptSource === undefined ? xml.slice(at, m.index) : withoutTitleAbove(xml.slice(at, m.index), keptSource);
    out += above + `<w:t xml:space="preserve">${replacement}</w:t>`;
    at = end;
  }
  return { xml: out + xml.slice(at), diagrams, drawings };
}

/**
 * What comes before a drawing whose source is kept, without the paragraph holding the diagram's title when that
 * paragraph is the last one before the drawing's content control: `core` writes one (bold, kept with the next) for a
 * title the drawing has no place for. Left in, it would be a paragraph more at each round trip. A title changed in Word
 * no longer says what the source says: it stays, as the text it now is. The control is around the drawing's paragraph as
 * this project writes it, and inside it once someone has typed at the end of a document that ends with the diagram.
 * @param {string} before Ends inside the drawing's own paragraph. @param {string} source The kept source.
 */
function withoutTitleAbove(before, source) {
  const paragraphAt = (/** @type {number} */ from) => (from < 0 ? -1 : Math.max(before.lastIndexOf('<w:p>', from), before.lastIndexOf('<w:p ', from)));
  let control = Math.max(before.lastIndexOf('<w:sdt>'), before.lastIndexOf('<w:sdt '));
  let start = paragraphAt(control);
  if (start >= 0 && !before.slice(start, control).includes('</w:p>')) {
    control = start;
    start = paragraphAt(control - 1);
  }
  if (start < 0) return before;
  const paragraph = before.slice(start, control);
  if (!/<\/w:p>\s*$/.test(paragraph) || !/<w:keepNext\s*\/>/.test(paragraph) || !/<w:b\s*\/>/.test(paragraph)) return before;
  const text = [...paragraph.matchAll(/<w:t\b[^>]*>([^<]*)<\/w:t>/g)].map((t) => xmlText(t[1])).join('').trim();
  // Mermaid's front matter (`title: "…"`) and its or PlantUML's statement (`title …`).
  const said = source.split('\n').some((line) => /^\s*title\b/.test(line) && line.trim().replace(/^title\s*:?\s*/, '').replace(/^(["'])(.*)\1$/, '$2') === text);
  return text && said ? before.slice(0, start) + before.slice(control) : before;
}

/**
 * A diagram found in the document: its Mermaid source, and the placeholder it falls back to where a block
 * cannot go (a heading, a link's text). `rule`: a horizontal rule instead.
 * @typedef {{ source: string, placeholder: string, rule?: boolean }} Diagram
 */

/**
 * A drawing as the merge of Word's edits compares it (ADR 0015).
 * @typedef {object} MergeDrawing
 * @property {string} token What stands for it in the Markdown, alone in its code block.
 * @property {string | null} source Its Mermaid source, as the ordinary reading gives it; null when it has none.
 * @property {string} placeholder `[drawing: …]`, what the ordinary reading writes when it has none.
 * @property {'shapes' | 'smartart' | 'chart' | 'other'} kind
 * @property {string} exact Its source with every colour (`word-flowchart.mjs`), or, without a source, the text of
 *   its shapes, one paragraph a line.
 * @property {import('../merge/element-edit.mjs').ShapeText[]} [shapes] The shapes of a drawing without a source whose
 *   names say which element of the diagram each one draws.
 * @property {number} [looseEnds] Arrows and arrow labels attached to nothing, which `exact` leaves out.
 * @property {string} [kept] The key of the source kept with it in the document (`<id>:<n>`, {@link withDrawingPlaceholders}).
 */

/** The text of a drawing's shapes, one paragraph a line, its VML copy left out. @param {string} block */
function drawingText(block) {
  const own = block.includes('<w:drawing') ? block.replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '') : block;
  return [...own.matchAll(/<w:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/w:p>)/g)]
    .map((p) => [...(p[1] ?? '').matchAll(/<w:t\b[^>]*>([^<]*)<\/w:t>/g)].map((t) => xmlText(t[1])).join('').trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * A function giving the Mermaid source of a drawing block when it is a SmartArt this project wrote, a chart
 * Mermaid can draw again or a canvas of shapes and connectors that reads as a flowchart: its data part (`r:dm`)
 * or chart part (`c:chart`'s `r:id`) is found through the main document's relationships, never outside the
 * package; a VML canvas's connectors are found in the settings part's connector rules.
 * @param {Array<{ name: string, data: string | Uint8Array }>} parts @param {WordMarkdownReport} report
 * @returns {{ source: (block: string) => string | null, describe: (block: string) => Pick<MergeDrawing, 'kind' | 'exact' | 'shapes' | 'looseEnds'> }}
 */
function diagramSources(parts, report) {
  const settings = parts.find((p) => p.name === 'word/settings.xml')?.data;
  const rules = connectorRules(typeof settings === 'string' ? settings : undefined);
  const rels = parts.find((p) => p.name === 'word/_rels/document.xml.rels')?.data;
  /** @type {Map<string, { type: string, name: string }>} */
  const targets = new Map();
  if (typeof rels === 'string') {
    for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
      const a = Object.fromEntries([...m[0].matchAll(/(\w+)="([^"]*)"/g)].map((v) => [v[1], decodeAttribute(v[2])]));
      const type = /\/(diagramData|chart)$/.exec(a.Type ?? '')?.[1];
      if (a.Id && a.Target && a.TargetMode !== 'External' && type) {
        targets.set(a.Id, { type, name: a.Target.startsWith('/') ? a.Target.slice(1) : `word/${a.Target}` });
      }
    }
  }
  /** @param {string | undefined} relId @param {string} type */
  const part = (relId, type) => {
    const target = relId ? targets.get(decodeAttribute(relId)) : undefined;
    const data = target?.type === type ? parts.find((p) => p.name === target.name)?.data : undefined;
    return typeof data === 'string' ? data : undefined;
  };
  const smartArtOf = (/** @type {string} */ block) => part(/<dgm:relIds\b[^>]*\br:dm="([^"]+)"/.exec(block)?.[1], 'diagramData');
  const chartOf = (/** @type {string} */ block) => part(/<c:chart\b[^>]*\br:id="([^"]+)"/.exec(block)?.[1], 'chart');
  return {
    source: (block) => {
      const smartArt = smartArtOf(block);
      if (smartArt !== undefined) return mermaidFromSmartArt(smartArt);
      const chart = chartOf(block);
      if (chart !== undefined) return mermaidFromChart(chart);
      return mermaidFromCanvas(block, rules, report);
    },
    describe: (block) => {
      const smartArt = smartArtOf(block);
      const chart = chartOf(block);
      const loose = { looseEnds: 0 };
      const read =
        smartArt !== undefined
          ? { kind: /** @type {const} */ ('smartart'), exact: mermaidFromSmartArt(smartArt) }
          : chart !== undefined
            ? { kind: /** @type {const} */ ('chart'), exact: mermaidFromChart(chart) }
            : { kind: /** @type {const} */ ('shapes'), exact: mermaidFromCanvas(block, rules, loose, { exact: true }) };
      if (read.exact !== null) return { kind: read.kind, exact: read.exact, ...loose };
      // Text of a SmartArt or chart this project cannot read is in its part, not in the block.
      const texts = [...(smartArt ?? chart ?? '').matchAll(/<(a:t|c:v)>([^<]*)<\/\1>/g)].map((m) => xmlText(m[2]));
      const shapes = smartArt === undefined && chart === undefined ? canvasShapes(block, rules) : undefined;
      return { kind: 'other', exact: texts.length ? texts.join('\n') : drawingText(block), ...(isNamed(shapes) ? { shapes } : {}) };
    },
  };
}

/**
 * Rewrites the Pandoc AST: each paragraph holding a diagram's marker is cut there, the diagram becoming a
 * ```` ```mermaid ```` code block between the two halves. A marker anywhere else (a heading, a link's text)
 * becomes the diagram's placeholder text and is counted as a drawing.
 * @param {unknown} node @param {Map<string, Diagram>} diagrams @param {WordMarkdownReport} report
 * @param {Set<unknown>} created Receives the code blocks made here.
 * @returns {unknown}
 */
export function withMermaidBlocks(node, diagrams, report, created) {
  if (diagrams.size === 0) return node;
  const pattern = [...diagrams.keys()].join('|');
  const marker = new RegExp(pattern, 'g');
  const hasMarker = (/** @type {unknown} */ text) => typeof text === 'string' && new RegExp(pattern).test(text);
  /** @param {unknown} n @returns {unknown} */
  const walk = (n) => {
    if (Array.isArray(n)) {
      return n.flatMap((item) => {
        const el = /** @type {{ t?: string, c?: any }} */ (item);
        if ((el?.t === 'Para' || el?.t === 'Plain') && el.c.some((/** @type {any} */ i) => i.t === 'Str' && hasMarker(i.c))) {
          return splitAtMarkers(el.t, el.c);
        }
        return [walk(item)];
      });
    }
    if (n && typeof n === 'object') {
      const el = /** @type {{ t?: string, c?: any }} */ (n);
      if (el.t === 'Str' && hasMarker(el.c)) {
        return { t: 'Str', c: el.c.replace(marker, (key) => {
          const diagram = diagrams.get(key);
          if (!diagram?.rule) report.drawings++;
          return diagram?.placeholder ?? '';
        }) };
      }
      for (const key of Object.keys(el)) /** @type {any} */ (el)[key] = walk(/** @type {any} */ (el)[key]);
    }
    return n;
  };
  /** @param {string} t @param {any[]} inlines @returns {unknown[]} */
  const splitAtMarkers = (t, inlines) => {
    /** @type {unknown[]} */
    const blocks = [];
    /** @type {any[]} */
    let current = [];
    const flush = () => {
      while (current.length && ['Space', 'SoftBreak', 'LineBreak'].includes(current[current.length - 1].t)) current.pop();
      while (current.length && ['Space', 'SoftBreak', 'LineBreak'].includes(current[0].t)) current.shift();
      if (current.length) blocks.push({ t, c: walk(current) });
      current = [];
    };
    for (const inline of inlines) {
      if (inline.t !== 'Str' || !hasMarker(inline.c)) {
        current.push(inline);
        continue;
      }
      let last = 0;
      for (const m of /** @type {string} */ (inline.c).matchAll(marker)) {
        if (m.index > last) current.push({ t: 'Str', c: inline.c.slice(last, m.index) });
        flush();
        last = m.index + m[0].length;
        if (diagrams.get(m[0])?.rule) {
          blocks.push({ t: 'HorizontalRule' });
          continue;
        }
        const source = diagrams.get(m[0])?.source ?? '';
        // A kept PlantUML source (ADR 0018) is written as the block it was read from; every other reading is Mermaid.
        const block = { t: 'CodeBlock', c: [['', [/^\s*@start/.test(source) ? 'plantuml' : 'mermaid'], []], source] };
        created.add(block);
        blocks.push(block);
      }
      if (last < inline.c.length) current.push({ t: 'Str', c: inline.c.slice(last) });
    }
    flush();
    return blocks;
  };
  return walk(node);
}

/**
 * Each code block still a block (not read into a table cell) as raw Markdown, fenced as people write it: Pandoc's `gfm`
 * writer would put a space in ```` ``` mermaid ````, and indent a block without a language, which joins two in a row.
 * The fence is longer than any run of backticks in the source. The block ends with a line break: without it,
 * Pandoc writes two raw blocks in a row with no blank line between them (seen with Pandoc 3.1.3, two charts in
 * consecutive paragraphs).
 * @param {unknown} node
 * @returns {unknown}
 */
export function withRawFences(node) {
  if (Array.isArray(node)) return node.map(withRawFences);
  if (!node || typeof node !== 'object') return node;
  if (/** @type {{ t?: string }} */ (node).t === 'CodeBlock') {
    const [[id, classes, attributes], source] = /** @type {{ c: [[string, string[], Array<[string, string]>], string] }} */ (node).c;
    const fence = '`'.repeat(Math.max(3, ...[...source.matchAll(/`+/g)].map((m) => m[0].length + 1)));
    // A numbered diagram (word-crossrefs.mjs): its label and caption as Pandoc attributes, the caption's
    // backslashes and quotes escaped inside its quoted value.
    const caption = attributes.find(([key]) => key === 'caption')?.[1];
    const info = id ? `{.${classes[0] ?? 'mermaid'} #${id}${caption ? ` caption="${caption.replace(/[\\"]/g, '\\$&')}"` : ''}}` : (classes[0] ?? '');
    return { t: 'RawBlock', c: ['gfm', `${fence}${info}\n${source}\n${fence}\n`] };
  }
  for (const key of Object.keys(node)) /** @type {any} */ (node)[key] = withRawFences(/** @type {any} */ (node)[key]);
  return node;
}

/**
 * `document.xml` without the `w:dir` and `w:bdo` around text of the other direction, which Pandoc before 3.15 (seen with
 * 3.1.3) drops with that text. The letters say their direction by themselves.
 * @param {string} xml
 */
const withoutDirectionWrappers = (xml) => xml.replace(/<\/?w:(?:dir|bdo)(?=[\s>/])[^>]*>/g, '');

/** @param {string} url */
function isSafeTarget(url) {
  const trimmed = url.trim();
  const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(trimmed);
  if (!scheme) return true; // relative, `#anchor`
  return SAFE_SCHEMES.includes(scheme[1].toLowerCase());
}

/**
 * Rewrites the Pandoc AST in place: unsafe link targets removed, pictures as their alternative text
 * unless `pictureTarget` gives them one.
 * @param {unknown} node
 * @param {WordMarkdownReport} report
 * @param {(source: string) => string | null} pictureTarget
 * @returns {unknown}
 */
export function sanitize(node, report, pictureTarget) {
  if (Array.isArray(node)) {
    return node.flatMap((item) => {
      const out = sanitize(item, report, pictureTarget);
      return out && typeof out === 'object' && '__splice' in out ? /** @type {{ __splice: unknown[] }} */ (out).__splice : [out];
    });
  }
  if (!node || typeof node !== 'object') return node;
  const el = /** @type {{ t?: string, c?: any }} */ (node);
  if (el.t === 'Link') {
    const [, content, [url]] = el.c;
    if (!isSafeTarget(String(url))) {
      report.unsafeLinks++;
      report.places?.unsafeLinks.push(plainText(content));
      return { __splice: /** @type {unknown[]} */ (sanitize(content, report, pictureTarget)) };
    }
  }
  if (el.t === 'Image') {
    const alt = /** @type {unknown[]} */ (sanitize(el.c[1], report, pictureTarget));
    const target = pictureTarget(String(el.c[2][0]));
    if (target !== null) return { t: 'Image', c: [el.c[0], alt, [target, '']] };
    report.images++;
    return { __splice: [{ t: 'Str', c: '[image' }, ...(alt.length ? [{ t: 'Str', c: ':' }, { t: 'Space' }, ...alt] : []), { t: 'Str', c: ']' }] };
  }
  if (el.t === 'RawInline' || el.t === 'RawBlock') return { __splice: [] };
  for (const key of Object.keys(el)) /** @type {any} */ (el)[key] = sanitize(/** @type {any} */ (el)[key], report, pictureTarget);
  return el;
}

/**
 * The drawings of Word content as the merge describes them (ADR 0015), each with the key of its kept source if it has
 * one: no Pandoc run. For `keptDiagramSources()` (`kept-diagrams.mjs`), which compares a drawing with its kept source.
 * @param {Array<{ name: string, contentType: string, data: string | Uint8Array }>} parts From {@link partsFromFlatOpc}.
 * @returns {MergeDrawing[]}
 */
export function drawingsOf(parts) {
  const main = parts.find((p) => p.name === 'word/document.xml')?.data;
  if (typeof main !== 'string') return [];
  /** @type {WordMarkdownReport} Unused: nothing of this reading is written. */
  const report = { unsafeLinks: 0, images: 0, drawings: 0, looseEnds: 0, tablesFlattened: 0, revisions: 0, comments: 0 };
  const diagramsOf = diagramSources(parts, report);
  return withDrawingPlaceholders(main, report, diagramsOf.source, diagramsOf.describe).drawings;
}

/**
 * Word content to Markdown.
 *
 * @param {(options: Record<string, unknown>, stdin: string, files?: Record<string, Uint8Array | string>) => { stdout: string, stderr: string }} convert
 *   One `pandoc.wasm` run (`startPandoc(...).convert`).
 * @param {string} flatOpc What `getOoxml()` returned for the selection or the document.
 * @param {{ allowLarge?: boolean, limits?: typeof WORD_CONTENT_LIMITS, paragraphs?: boolean, merge?: boolean, pictures?: import('./word-pictures.mjs').PictureStore, cache?: import('./word-read-cache.mjs').ReadCache, kept?: ReadonlyMap<string, string>, whole?: boolean, textLanguage?: string, places?: boolean }} [options]
 *   `allowLarge`, `limits`: see {@link partsFromFlatOpc}; `paragraphs`: also return the text of each body
 *   paragraph as Word counts them (`word-paragraphs.mjs`), for the add-in's live Markdown; `cache`: read the
 *   body section by section, keeping each section's reading there for the next call (`word-read-cache.mjs`,
 *   the live Markdown again, which reads the same document after each change); `merge`: the reading the merge of
 *   Word's edits compares (ADR 0015): drawings as tokens described in `drawings`, labels that do not depend on the
 *   captions' words, no table of contents; `pictures`: receives each picture's bytes and names it in the Markdown;
 *   `kept`: the source to write for a drawing whose kept source is known, by its key (`keptDiagramSources()`,
 *   `kept-diagrams.mjs`), counted in `keptSources`; `whole`: this is a whole document, not a passage: its language,
 *   header and footer are written too (`word-front-matter.mjs`), with `merge` its header and footer only: no one edits
 *   the document's language property, and it depends on the conversion's settings; `textLanguage`: the language of the
 *   document's text, for one given without its properties (the add-in's); `places`: also say, in the report, where some of what it counts is.
 * @returns {{ markdown: string, report: WordMarkdownReport, paragraphs?: string[], drawings?: MergeDrawing[] }}
 * @throws {WordContentTooLargeError | WordContentRefusedError}
 */
export function markdownFromWord(convert, flatOpc, options = {}) {
  /** @type {WordMarkdownReport} */
  const report = { unsafeLinks: 0, images: 0, drawings: 0, looseEnds: 0, tablesFlattened: 0, revisions: 0, comments: 0, ...(options.places ? { places: { unsafeLinks: [], tablesFlattened: [] } } : {}) };
  const received = withRelativeLinksIn(partsFromFlatOpc(flatOpc, options));
  const given = withTasksInOneList(received);
  const main = received.find((p) => p.name === 'word/document.xml');
  // Not for the merge, which leaves alone what Markdown cannot say.
  const beyond = options.merge ? [] : beyondMarkdown(given);
  if (beyond.length) report.beyond = beyond;
  const paragraphs = options.paragraphs && typeof main?.data === 'string' ? bodyParagraphTexts(main.data) : undefined;
  const diagramsOf = diagramSources(given, report);
  /** @type {MergeDrawing[]} */
  let drawings = [];
  /** @type {Map<string, Diagram>} */
  let diagrams = new Map();
  let calloutPrefix = '';
  let codePrefix = '';
  let matrixPrefix = '';
  let nestingPrefix = '';
  let listPrefix = '';
  let pagePrefix = '';
  const textOf = (/** @type {string} */ name) => {
    const data = given.find((part) => part.name === name)?.data;
    return typeof data === 'string' ? data : '';
  };
  // Tables of figures first: they are `TOC` fields too, and come back as `lof`/`lot`, not as a list of links.
  const figureLists = withoutTablesOfFigures(given);
  const abstract = withoutAbstractTitle(figureLists.parts, options.textLanguage);
  const parts = (options.merge ? withoutTableOfContents(abstract.parts) : withTableOfContentsAsList(abstract.parts)).map((p) => {
    if (p.name !== 'word/document.xml' || typeof p.data !== 'string') return p;
    // For the merge too, or bold Word dropped from a heading would pass for bold someone took out.
    const matrices = withMatrixMarkers(p.data);
    matrixPrefix = matrices.prefix;
    const formatted = withDroppedFormatting(withoutDirectionWrappers(matrices.xml), textOf('word/styles.xml'));
    const placed = withDrawingPlaceholders(withoutSpareSelectors(formatted), report, diagramsOf.source, options.merge ? diagramsOf.describe : undefined, options.kept);
    diagrams = placed.diagrams;
    drawings = placed.drawings;
    const marked = withCalloutMarkers(options.pictures ? withoutSvgTwins(placed.xml) : placed.xml);
    calloutPrefix = marked.prefix;
    // Not for the merge: it compares with a document that may have been written before these bookmarks, or have lost
    // them in another editor, and would take each language missing there for one removed.
    // Page breaks are read for the merge too: without them a `\newpage` of the author has no place to stay.
    if (options.merge) {
      const pages = withPageBreakMarkers(marked.xml);
      pagePrefix = pages.prefix;
      return { ...p, data: pages.xml };
    }
    const code = withCodeMarkers(marked.xml);
    codePrefix = code.prefix;
    const styles = textOf('word/styles.xml');
    const lists = withListMarkers(code.xml, styles, textOf('word/numbering.xml'));
    listPrefix = lists.prefix;
    const nesting = withNestingMarkers(lists.xml, styles);
    nestingPrefix = nesting.prefix;
    // Last: a marker paragraph between two items would end the list for the passes above.
    const pages = withPageBreakMarkers(nesting.xml);
    pagePrefix = pages.prefix;
    return { ...p, data: pages.xml };
  });
  // `track-changes: all`: revisions and comments come as spans, written as CriticMarkup below (Pandoc's default
  // would accept every revision and drop every comment, silently).
  let failure = '';
  /** @param {typeof parts} ps */
  const readDocx = (ps) => {
    const linked = ps.map((p) => (p.name === 'word/document.xml' && typeof p.data === 'string' ? { ...p, data: withCaptionLinks(p.data) } : p));
    const run = convert({ from: 'docx', to: 'json', 'input-files': ['input.docx'], 'track-changes': 'all' }, '', { 'input.docx': docxFromParts(linked) });
    if (!run.stdout) failure = run.stderr.trim();
    return withoutCaptionLinks(run.stdout);
  };
  const read = { stdout: options.cache ? readInSections(readDocx, parts, options.cache) : readDocx(parts) };
  if (!read.stdout) throw new WordContentRefusedError(`Pandoc could not read it (${failure || 'no detail'})`);
  // Diagram blocks go in after `sanitize` (which drops raw blocks) and before the cells are flattened, so that a
  // diagram inside a table cell is read into its line, and the table counted, like any other block there.
  /** @type {Set<unknown>} */
  const created = new Set();
  // CriticMarkup and callouts after `sanitize`, which drops raw inlines: their delimiters are raw Markdown. Callouts
  // before the cells are flattened, which would otherwise count each callout as a table of several lines.
  // The emoji selectors again: Word saves one in a run of its own, which Pandoc joins to the emoji.
  const tree = withMatrixColumns(JSON.parse(withoutSpareSelectors(read.stdout)), matrixPrefix);
  if (nestingPrefix) tree.blocks = withNesting(tree.blocks, nestingPrefix);
  withMarkedLists(tree.blocks, listPrefix);
  const clean = sanitize(codePrefix ? withCodeLanguages(tree, codePrefix) : tree, report, options.pictures ? pictureTargets(given, options.pictures) : () => null);
  const read_ = withCriticMarkup(options.pictures ? withPictureCaptions(clean) : clean, report);
  const withDiagrams = withMermaidBlocks(calloutPrefix ? withCallouts(read_, calloutPrefix) : read_, diagrams, report, created);
  // Captions and references once the diagrams are blocks, each caption written as one line of Markdown by Pandoc.
  /** @param {unknown[][]} captions @returns {string[]} */
  const renderCaptions = (captions) => {
    if (captions.length === 0) return [];
    const doc = { ...JSON.parse(read.stdout), meta: {}, blocks: withInlineMarks(withDollarMath(captions.map((c) => ({ t: 'Para', c })))) };
    const md = convert({ from: 'json', to: 'gfm-raw_html', wrap: 'none' }, JSON.stringify(doc)).stdout;
    return md.replace(/\r\n/g, '\n').trimEnd().split('\n\n');
  };
  const mainXml = typeof main?.data === 'string' ? main.data : '';
  const numbered = withCrossReferences(withDiagrams, created, renderCaptions, options.merge, tableCaptionNumbers(mainXml), keptLabels(mainXml));
  // Lists made tight last: the pass copies the AST, and the fences above find their blocks by identity.
  const ast = /** @type {{ meta: Record<string, unknown>, blocks: unknown[] }} */ (
    withInlineMarks(withDollarMath(withTightLists(withRawFences(withSingleLineCells(withTableCaptions(withPageBreaks(numbered, pagePrefix), listPrefix), report, options.merge)))))
  );
  ast.blocks = withAnchors(ast.blocks);
  ast.meta = Object.fromEntries(Object.entries(ast.meta).filter(([key]) => BODY_METADATA.has(key)));
  for (const key of /** @type {const} */ (['lof', 'lot'])) if (figureLists[key]) ast.meta[key] = { t: 'MetaBool', c: true };
  // Not for the merge: the title Pandoc writes by itself depends on its version, and is no one's edit.
  if (abstract.title && !options.merge) ast.meta['abstract-title'] = abstract.title;
  if (options.whole) {
    const { meta, headersLeft } = frontMatterFromPackage(given, options.textLanguage);
    if (options.merge) for (const key of ['lang', 'dir']) delete meta[key];
    // An empty document has a language too: it stays empty.
    const empty = ast.blocks.length === 0 && [ast.meta, meta].every((m) => Object.keys(m).every((key) => key === 'lang' || key === 'dir'));
    if (!empty) Object.assign(ast.meta, meta);
    if (headersLeft) report.headersLeft = headersLeft;
  }
  // In the order people write them, the abstract last: it may be long.
  const rank = (/** @type {string} */ key) => FRONT_MATTER_ORDER.indexOf(key) + 1 || FRONT_MATTER_ORDER.length + 1;
  ast.meta = Object.fromEntries(Object.entries(ast.meta).sort(([a], [b]) => rank(a) - rank(b)));
  // `-raw_html`: Markdown that stays Markdown, no HTML a viewer could run; `wrap: none`: one line per paragraph;
  // `definition_lists`: `Term` / `: Definition`, which only Pandoc's own styles make;
  // `fancy_lists`: a list keeps the marker `withMarkedLists` left it, every other one being numbered;
  // `standalone` with `yaml_metadata_block`: the metadata kept above as front matter, nothing when there is none.
  const written = convert(
    { from: 'json', to: 'gfm-raw_html+yaml_metadata_block+fancy_lists+definition_lists', wrap: 'none', standalone: true },
    JSON.stringify(ast),
  );
  return { markdown: withPlainBrackets(written.stdout), report, ...(paragraphs ? { paragraphs } : {}), ...(options.merge ? { drawings } : {}) };
}
