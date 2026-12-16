/**
 * A diagram's WordprocessingML as the Word add-in takes it from Word and gives it back through Office.js: whether a
 * selection holds a drawing, how it looks, and what an inserted drawing needs to stay whole. How its source is kept is
 * shared with the CLI and the site (`packages/cli/src/word/diagram-source.mjs`).
 */

/**
 * `word/document.xml` with an empty paragraph after a diagram that ends it. Word merges the last paragraph inserted into
 * the one the cursor is in: without it the diagram joins the text that follows, and the cursor lands in its control.
 * @param {string} xml
 * @returns {string}
 */
export function withRoomAfterDiagram(xml) {
  return xml.replace(/((?:<\/w:sdtContent><\/w:sdt>)?)(\s*(?:<w:sectPr\b(?:(?!<w:sectPr\b)[\s\S])*)?<\/w:body>)/, (whole, control, end, at) => {
    const tail = /<\/(mc:AlternateContent|w:drawing)>\s*<\/w:r>\s*<\/w:p>$/.exec(xml.slice(0, at));
    if (!tail) return whole;
    const picture = tail[1] === 'w:drawing' && xml.slice(xml.lastIndexOf('<w:drawing', at), at).includes('<pic:pic');
    return picture ? whole : `${control}<w:p/>${end}`;
  });
}

/** A drawing object's id, and a connector's reference to the shape at one of its ends. */
const DRAWING_ID = /(<(?:wp:docPr|wps:cNvPr|wpg:cNvPr|pic:cNvPr|a:stCxn|a:endCxn)(?:\s[^>]*?)?\sid=")(\d+)"/g;

/**
 * `word/document.xml` with its drawing ids, numbered from 1 in every conversion, moved to a range the document is not
 * using. When an id is already taken, Word gives every shape of the inserted drawing a new one without following the
 * connectors (16.0.20625): they come loose from their boxes.
 * @param {string} xml
 * @param {number} [base] Added to every id. At random by default, away from the small ids of documents; with the largest
 *   conversions it stays within the 31 bits Word takes.
 * @returns {string}
 */
export function withFreshDrawingIds(xml, base = 2 ** 24 + (crypto.getRandomValues(new Uint32Array(1))[0] % 2 ** 30)) {
  return xml.replace(DRAWING_ID, (_, before, id) => `${before}${base + Number(id)}"`);
}

/** The main document part's body in what `getOoxml()` gave. @param {string} flatOpc */
function bodyOf(flatOpc) {
  const main = /<pkg:part\b[^>]*pkg:name="\/word\/document\.xml"[\s\S]*?<\/pkg:part>/.exec(flatOpc)?.[0] ?? '';
  return /<w:body>([\s\S]*)<\/w:body>/.exec(main)?.[1] ?? '';
}

const DRAWING = /<mc:AlternateContent\b[\s\S]*?<\/mc:AlternateContent>|<w:drawing\b[\s\S]*?<\/w:drawing>|<w:pict\b[\s\S]*?<\/w:pict>/g;

/** A body without its drawings. A text box nests an `mc:AlternateContent` of its own: innermost first, until none is left. @param {string} body */
function withoutDrawings(body) {
  let out = body;
  for (let before = ''; before !== out; ) {
    before = out;
    out = out.replace(/<(mc:AlternateContent|w:drawing|w:pict)\b(?:(?!<(?:mc:AlternateContent|w:drawing|w:pict)\b)[\s\S])*?<\/\1>/g, '');
  }
  return out;
}

/** Whether Word content may be a diagram: a drawing that is not only a picture. @param {string} flatOpc */
export function holdsDrawing(flatOpc) {
  return (bodyOf(flatOpc).match(DRAWING) ?? []).some((d) => !/<pic:pic\b|<v:imagedata\b/.test(d));
}

/** Whether there is text beside the drawings, which replacing the paragraph would lose. @param {string} flatOpc */
export function holdsText(flatOpc) {
  return /<w:t(?:\s[^>]*)?>[^<]*\S[^<]*<\/w:t>/.test(withoutDrawings(bodyOf(flatOpc)));
}

/**
 * A drawing as it is now, to tell within a session whether it has changed: the body and the SmartArt and chart parts,
 * without what Word draws at random at each `getOoxml()` (paragraph and edit ids, a placeholder's GUID).
 * @param {string} flatOpc
 * @returns {string}
 */
export function drawingState(flatOpc) {
  const parts = [...flatOpc.matchAll(/<pkg:part\b[^>]*pkg:name="\/word\/(?:diagrams\/data|charts\/chart)\d*\.xml"[\s\S]*?<\/pkg:part>/g)].map((m) => m[0]);
  return [bodyOf(flatOpc).replace(/<w:sectPr\b[\s\S]*$/, ''), ...parts]
    .join('\n')
    .replace(/ (?:w14:paraId|w14:textId|w:rsid\w*|wp14:anchorId|wp14:editId)="[^"]*"/g, '')
    .replace(/<w:docPart w:val="[^"]*"\s*\/>/g, '');
}

/** What the person may have set on a diagram's paragraph, in the order the schema wants. */
const LOOK = ['keepNext', 'keepLines', 'pageBreakBefore', 'spacing', 'ind', 'jc'];

/**
 * The direct formatting of the drawing's paragraph (kept with its caption, centred, spaced…), for its next version.
 * @param {string} flatOpc
 * @returns {string} Elements of a `w:pPr`, or nothing.
 */
export function paragraphLook(flatOpc) {
  const pPr = /<w:p(?:\s[^>]*)?>\s*<w:pPr>([\s\S]*?)<\/w:pPr>/.exec(withoutDrawings(bodyOf(flatOpc)))?.[1] ?? '';
  return LOOK.map((name) => new RegExp(`<w:${name}(?:\\s[^>]*)?/>`).exec(pPr)?.[0] ?? '').join('');
}

/** `word/document.xml` of a diagram alone, its paragraph given that look. @param {string} xml @param {string} look */
export function withParagraphLook(xml, look) {
  return look ? xml.replace(/(<w:body>\s*<w:p(?:\s[^>]*)?>)(\s*<w:pPr>[\s\S]*?<\/w:pPr>)?/, (_, open) => `${open}<w:pPr>${look}</w:pPr>`) : xml;
}
