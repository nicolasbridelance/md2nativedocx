/**
 * What Word drops when it saves because the style already says it, put back before Pandoc reads the document.
 *
 * Word writes no formatting that changes nothing to the eye: bold in a heading its style makes bold, italic in a
 * caption, `w:jc="left"`. The Markdown said it (`# The **main** point`, `|:---|`), so
 * `packages/pandoc-filter/codeblocks.lua` puts it in a hidden bookmark, which Word keeps (the form of the names is
 * described there, keep the two in step):
 *
 *   _md2nEmph_<8 hexadecimal digits>_<b|i>    bold or italic text, where a style may be bold or italic
 *   _md2nLeft_<8 hexadecimal digits>          in the first cell of a column aligned left
 *
 * The bookmark alone is not enough: someone may have taken the bold out in Word. It is put back only where the
 * paragraph's or the table's style gives it, since there Word writes a bold taken out as `w:b w:val="0"`, and one it
 * found useless as nothing at all. Elsewhere the text says for itself whether it is bold.
 *
 * Pandoc takes a column's alignment only when all its cells have it: each paragraph of the column gets it, those of a row
 * added in Word too, unless it has an alignment of its own.
 */

/** @typedef {{ b?: boolean, i?: boolean }} Emphasis */
/** @typedef {Emphasis & { basedOn?: string, firstRow: Emphasis }} Style */

const TAGS = /<(\/?)w:(p|r|tbl|tr|tc|bookmarkStart|bookmarkEnd)(?=[\s/>])[^>]*>/g;
const NAME = /\sw:name="_md2n(?:Emph_[0-9a-f]{8}_([bi])|(Left)_[0-9a-f]{8})"/;
const idOf = (/** @type {string} */ tag) => /\sw:id="([^"]*)"/.exec(tag)?.[1] ?? '';

/** What a `w:rPr` says of bold and italic; nothing for what it leaves to the style. @param {string} properties @returns {Emphasis} */
function emphasisOf(properties) {
  /** @type {Emphasis} */
  const out = {};
  // The formatting before a tracked change is not the text's own.
  for (const m of properties.replace(/<w:rPrChange\b[\s\S]*?<\/w:rPrChange>/g, '').matchAll(/<w:([bi])(?:\s+w:val="([^"]*)")?\s*\/>/g)) {
    out[/** @type {'b' | 'i'} */ (m[1])] = !['0', 'false', 'off'].includes(m[2]);
  }
  return out;
}

/** The run properties that open `xml`, whole, and `''` when there are none. @param {string} xml */
const runProperties = (xml) => /^\s*(?:<w:rPr\s*\/>|<w:rPr>[\s\S]*?<\/w:rPr>)/.exec(xml.replace(/<w:rPrChange\b[\s\S]*?<\/w:rPrChange>/g, (m) => ' '.repeat(m.length)))?.[0] ?? '';

/** @param {string} styles `word/styles.xml` */
function readStyles(styles) {
  /** @type {Map<string, Style>} */
  const byId = new Map();
  let usual = '';
  for (const [style] of styles.matchAll(/<w:style\s[\s\S]*?<\/w:style>/g)) {
    const id = /\sw:styleId="([^"]*)"/.exec(style)?.[1];
    if (id === undefined) continue;
    if (/^<w:style\b[^>]*\sw:type="paragraph"[^>]*>/.test(style) && /^<w:style\b[^>]*\sw:default="(?:1|true|on)"/.test(style)) usual = id;
    const firstRow = /<w:tblStylePr\s+w:type="firstRow"\s*>[\s\S]*?<\/w:tblStylePr>/.exec(style)?.[0] ?? '';
    const own = style.replace(/<w:tblStylePr\b[\s\S]*?<\/w:tblStylePr>/g, '');
    byId.set(id, { ...emphasisOf(own), firstRow: emphasisOf(firstRow), basedOn: /<w:basedOn\s+w:val="([^"]*)"/.exec(own)?.[1] });
  }
  /** Whether a style, or the one it is based on, gives it. @param {string} id @param {'b' | 'i'} kind @param {(style: Style) => Emphasis} from */
  const gives = (id, kind, from) => {
    const seen = new Set();
    for (let style = byId.get(id); style && !seen.has(style); style = byId.get(style.basedOn ?? '')) {
      const value = from(style)[kind];
      if (value !== undefined) return value;
      seen.add(style);
    }
    return false;
  };
  return {
    paragraph: (/** @type {string | undefined} */ id, /** @type {'b' | 'i'} */ kind) => gives(id ?? usual, kind, (style) => style),
    firstRow: (/** @type {string} */ id, /** @type {'b' | 'i'} */ kind) => gives(id, kind, (style) => style.firstRow),
  };
}

/**
 * `document.xml` with the bold, italic and left alignment Word dropped put back, and these bookmarks taken out.
 * @param {string} xml @param {string} styles `word/styles.xml`
 * @returns {string}
 */
export function withDroppedFormatting(xml, styles) {
  if (!/_md2n(?:Emph|Left)_/.test(xml)) return xml;
  const style = readStyles(styles);
  let out = '';
  let at = 0;
  /** The bold and italic bookmarks open here, by Word's id. @type {Map<string, 'b' | 'i'>} */
  const open = new Map();
  /** Every bookmark of ours, whose end is taken out too, even past the paragraph where it stopped counting. @type {Set<string>} */
  const own = new Set();
  /** The tables open here; `left`: the columns aligned left. @type {Array<{ style: string, rows: number, column: number, span: number, left: Set<number> }>} */
  const tables = [];
  /** @type {string | undefined} */
  let paragraphStyle;
  /** The open paragraph's left alignment, and its place in `out`; null when the paragraph says its own. @type {{ xml: string, at: number } | null} */
  let alignment = null;
  /** Copies up to `to`, then continues from `from`. @param {number} to @param {number} [from] */
  const copy = (to, from = to) => {
    out += xml.slice(at, to);
    at = from;
  };
  const alignLeft = () => {
    if (alignment) out = out.slice(0, alignment.at) + alignment.xml + out.slice(alignment.at);
    alignment = null;
  };
  for (const m of xml.matchAll(TAGS)) {
    const [tag, closing, name] = m;
    const end = m.index + tag.length;
    const empty = tag.endsWith('/>');
    if (name === 'bookmarkStart') {
      const kind = NAME.exec(tag);
      if (!kind) continue;
      const id = idOf(tag);
      own.add(id);
      copy(m.index, end);
      if (kind[2]) {
        const table = tables[tables.length - 1];
        table?.left.add(table.column);
        // The paragraph it is in was already begun; if Word wrote it before one, the column is enough.
        alignLeft();
      } else open.set(id, /** @type {'b' | 'i'} */ (kind[1]));
    } else if (name === 'bookmarkEnd') {
      const id = idOf(tag);
      if (!own.has(id)) continue;
      open.delete(id);
      copy(m.index, end);
    } else if (name === 'tbl') {
      if (closing) tables.pop();
      else {
        const properties = /^\s*<w:tblPr>[\s\S]*?<\/w:tblPr>/.exec(xml.slice(end, end + 4000))?.[0] ?? '';
        const hasFirstRow = !/<w:tblLook\b[^>]*\sw:firstRow="(?:0|false|off)"/.test(properties);
        tables.push({ style: hasFirstRow ? /<w:tblStyle\s+w:val="([^"]*)"/.exec(properties)?.[1] ?? '' : '', rows: 0, column: 0, span: 0, left: new Set() });
      }
    } else if (name === 'tr') {
      const table = tables[tables.length - 1];
      if (!closing && table) Object.assign(table, { rows: table.rows + 1, column: 0, span: 0 });
    } else if (name === 'tc') {
      const table = tables[tables.length - 1];
      if (closing || !table) continue;
      table.column += table.span;
      table.span = Number(/^\s*<w:tcPr>(?:(?!<\/w:tcPr>)[\s\S])*?<w:gridSpan\s+w:val="(\d+)"/.exec(xml.slice(end, end + 2000))?.[1] ?? 1);
    } else if (name === 'p') {
      // A heading cut in two in Word: what follows is another paragraph, of another style.
      if (closing) open.clear();
      alignment = null;
      if (closing || empty) continue;
      const properties = /^\s*<w:pPr>[\s\S]*?<\/w:pPr>/.exec(xml.slice(end, xml.indexOf('</w:p>', end)))?.[0] ?? '';
      paragraphStyle = /<w:pStyle\s+w:val="([^"]*)"/.exec(properties)?.[1];
      if (/<w:jc\s/.test(properties)) continue;
      const jc = '<w:jc w:val="left"/>';
      copy(properties ? end + properties.length - '</w:pPr>'.length : end);
      alignment = { xml: properties ? jc : `<w:pPr>${jc}</w:pPr>`, at: out.length };
      const table = tables[tables.length - 1];
      if (table?.left.has(table.column)) alignLeft();
    } else if (!closing && !empty && open.size) {
      const properties = runProperties(xml.slice(end, xml.indexOf('</w:r>', end)));
      const said = emphasisOf(properties);
      const table = tables[tables.length - 1];
      const dropped = [...new Set(open.values())].filter(
        (kind) => said[kind] === undefined && (style.paragraph(paragraphStyle, kind) || (table?.rows === 1 && style.firstRow(table.style, kind))),
      );
      if (!dropped.length) continue;
      const added = dropped.map((kind) => `<w:${kind}/>`).join('');
      if (/^\s*<w:rPr>/.test(properties)) {
        const inside = xml.indexOf('<w:rPr>', end) + '<w:rPr>'.length;
        copy(inside);
        out += added;
      } else {
        copy(end, end + properties.length);
        out += `<w:rPr>${added}</w:rPr>`;
      }
    }
  }
  copy(xml.length);
  return out;
}
