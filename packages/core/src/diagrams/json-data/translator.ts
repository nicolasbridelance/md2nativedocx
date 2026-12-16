/**
 * OOXML translator for a data diagram (PlantUML's `@startjson`). Family D strategy (calculated shapes on a
 * `wpc:wpc` canvas), laid out as PlantUML draws it: one rounded, light grey table per object (bold keys on the
 * left, values on the right) or array (one column); a row whose value is an object or an array ends in a dot,
 * from which a dotted curved arrow runs to that value's own table, placed to the right. Empty objects and arrays
 * are small empty boxes; `true`, `false` and `null` show as `☒ true`, `☐ false` and `␀`. Highlighted rows are
 * filled yellow-green, PlantUML's default.
 *
 * Each table is a tree: its children are stacked to its right, and the table is centred on them (or they on it).
 * The arrows are Word connectors attached to the dot and to the left side of the child table, so they follow
 * when a table is moved.
 */

import type { JsonData, JsonDiagram } from './types.js';
import { boxShape, noteParagraph, scalePt, type BoxStyle } from '../../translator/boxes.js';
import { createIdAllocator, scaledExtent, scaledFontSizeHalfPt, scaledLineWidthEmu, wrapDrawingCanvas, type CanvasOptions } from '../../translator/canvas.js';
import { connector, ellipse } from '../../translator/graph-shapes.js';
import { estimateTextWidth } from '../../layout/layout.js';

/** Font size passed to {@link boxShape} (it writes `2 × px − 4` half-points: 11 pt). */
const FONT_PX = 13;
/** The text's real size in pixels, for measuring it. */
const TEXT_PX = ((FONT_PX * 2 - 4) / 2) * (4 / 3);
const LINE_H = 19;
const ROW_PAD = 3;
const CELL_PAD = 6;
const PAD = 12;
/** Width of a value cell that holds only the dot of a nested value. */
const DOT_CELL = 22;
const DOT = 6;
const EMPTY_W = 30;
const EMPTY_H = 16;
/** Between a table and the tables of its nested values. */
const H_GAP = 56;
/** Between the stacked tables of one parent. */
const V_GAP = 14;
const RADIUS = 5;

const FILL = 'F1F1F1';
const LINE = '000000';
/** PlantUML's default `#highlight` colour. */
const HIGHLIGHT = 'CCFF02';
const BORDER_EMU = 14288;
const SEPARATOR_EMU = 9525;
const ARROW_EMU = 9525;

/** Connection sites (`a:stCxn/@idx`) measured in Word 16 (`translator/connection-sites.ts`). */
const ELLIPSE_RIGHT = 6;
const ROUND_RECT_LEFT = 1;

/** What a cell shows: its lines, and bold or italic when markup covered the whole text. */
interface CellText {
  lines: string[];
  bold: boolean;
  italic: boolean;
}

interface Row {
  key?: CellText;
  value: CellText;
  child?: Table;
  highlighted: boolean;
  /** Top, relative to the table. */
  y: number;
  h: number;
}

interface Table {
  rows: Row[];
  /** Objects have a key column; arrays and a lone value do not. */
  keyed: boolean;
  keyW: number;
  w: number;
  h: number;
  /** Height of the band the table and everything nested in it take. */
  band: number;
  x: number;
  y: number;
}

/** Reduce PlantUML's creole and HTML-like markup to plain text, keeping whole-cell bold or italic. */
function cellText(raw: string): CellText {
  let text = raw;
  let bold = false;
  let italic = false;
  const whole = (re: RegExp): boolean => {
    const m = re.exec(text);
    if (m) text = m[1] ?? '';
    return m !== null;
  };
  if (whole(/^\*\*([\s\S]+)\*\*$/) || whole(/^<b>([\s\S]*?)(?:<\/b>)?$/i)) bold = true;
  if (whole(/^\/\/([\s\S]+)\/\/$/) || whole(/^<i>([\s\S]*?)(?:<\/i>)?$/i)) italic = true;
  const lines = text.split(/\r\n|\r|\n/).map((line) =>
    line
      .replace(/\t/g, '    ')
      .replace(/\[\[([^\]]*)\]\]/g, (_, inner: string) => (inner.includes(' ') ? inner.slice(inner.indexOf(' ') + 1) : inner)) // [[url label]] -> label; never a link
      .replace(/<img:[^>]*>/gi, '') // an image (a file or a URL) is never fetched or kept
      .replace(/<U\+([0-9A-F]{4,6})>/gi, (_, hex: string) => String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff)))
      .replace(/<:((?=[0-9a-f]*\d)[0-9a-f]{4,6}):>/gi, (_, hex: string) => String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff)))
      .replace(/<:[\w-]+:>\s?|<&[\w-]+>/g, '') // named emoji and icons: no glyph to draw them with
      .replace(/<\/?(?:b|i|u|s|color|size|font|back|strike|w|plain)\b[^>]*>/gi, '')
      // Paired creole markers lose their markers; `~` escapes the marker after it.
      .replace(/(?<!~)(\*\*|\/\/|__|~~|--)(?=\S)(.*?\S)\1/g, '$2')
      .replace(/~(\*\*|\/\/|__|~~|--)/g, '$1'),
  );
  return { lines, bold, italic };
}

/**
 * PlantUML shows `☑ true`; `☒` is the checked box Word's own check boxes use, and unlike `☑` it has no emoji
 * form, which Word would draw in colour.
 */
const SCALARS: Readonly<Record<string, string>> = { true: '☒ true', false: '☐ false', null: '␀' };

function valueCell(value: JsonData): CellText {
  if (value.kind !== 'scalar') return { lines: [''], bold: false, italic: false };
  const shown = SCALARS[value.type];
  return shown !== undefined ? { lines: [shown], bold: false, italic: false } : cellText(value.text);
}

const textWidth = (cell: CellText, bold: boolean): number =>
  Math.max(0, ...cell.lines.map((l) => estimateTextWidth(l, TEXT_PX))) * (bold || cell.bold ? 1.08 : 1);

/** Build and measure the table of `value` and, recursively, of everything nested in it. */
function buildTable(value: JsonData, path: string[], highlighted: Set<string>): Table {
  const table: Table = { rows: [], keyed: value.kind === 'object', keyW: 0, w: 0, h: 0, band: 0, x: 0, y: 0 };
  const entries: { key?: string; value: JsonData; path: string[] }[] =
    value.kind === 'object'
      ? value.entries.map((e) => ({ key: e.key, value: e.value, path: [...path, e.key] }))
      : value.kind === 'array'
        ? value.items.map((item, i) => ({ value: item, path: [...path, String(i)] }))
        : [{ value, path }];
  let valueW = 0;
  let y = 0;
  for (const entry of entries) {
    const nested = entry.value.kind !== 'scalar';
    const row: Row = {
      ...(entry.key !== undefined ? { key: cellText(entry.key) } : {}),
      value: valueCell(entry.value),
      ...(nested ? { child: buildTable(entry.value, entry.path, highlighted) } : {}),
      highlighted: highlighted.has(entry.path.join('\u0000')),
      y,
      h: 0,
    };
    const lines = Math.max(row.key?.lines.length ?? 1, row.value.lines.length);
    row.h = lines * LINE_H + ROW_PAD * 2;
    y += row.h;
    if (row.key) table.keyW = Math.max(table.keyW, Math.ceil(textWidth(row.key, true)) + CELL_PAD * 2);
    valueW = Math.max(valueW, nested ? DOT_CELL : Math.ceil(textWidth(row.value, false)) + CELL_PAD * 2);
    table.rows.push(row);
  }
  if (table.rows.length === 0) {
    table.w = EMPTY_W;
    table.h = EMPTY_H;
  } else {
    table.w = table.keyW + Math.max(valueW, DOT_CELL);
    table.h = y;
  }
  const children = table.rows.flatMap((r) => (r.child ? [r.child] : []));
  const stack = children.reduce((sum, c) => sum + c.band, 0) + V_GAP * Math.max(0, children.length - 1);
  table.band = Math.max(table.h, stack);
  return table;
}

/** Place `table` in the band starting at `top`, and its nested tables to its right. Returns the right edge. */
function place(table: Table, x: number, top: number): number {
  table.x = x;
  table.y = top + (table.band - table.h) / 2;
  const children = table.rows.flatMap((r) => (r.child ? [r.child] : []));
  const stack = children.reduce((sum, c) => sum + c.band, 0) + V_GAP * Math.max(0, children.length - 1);
  let y = top + (table.band - stack) / 2;
  let right = x + table.w;
  for (const child of children) {
    right = Math.max(right, place(child, x + table.w + H_GAP, y));
    y += child.band + V_GAP;
  }
  return right;
}

interface Layout {
  root: Table;
  width: number;
  height: number;
}

function layoutJson(root: JsonData, highlights: string[][]): Layout {
  const table = buildTable(root, [], new Set(highlights.map((p) => p.join('\u0000'))));
  const right = place(table, PAD, PAD);
  return { root: table, width: right + PAD, height: table.band + PAD * 2 };
}

/** Size in points of the text once the diagram is scaled to the drawing area, and whether the height set the scale. */
export function jsonDiagramTextFit(diagram: JsonDiagram, options: CanvasOptions = {}): { fontPt: number; tooTall: boolean } {
  if (!diagram.root) return { fontPt: (FONT_PX * 2 - 4) / 2, tooTall: false };
  const { width, height } = layoutJson(diagram.root, diagram.highlights);
  const { scale } = scaledExtent(width, height, options);
  const byWidth = scaledExtent(width, 1, options).scale;
  return { fontPt: scaledFontSizeHalfPt(FONT_PX * 2 - 4, scale) / 2, tooTall: scale < byWidth };
}

/** A dotted, curved connector attached to the dot (`fromId`) and to the left of the child table (`toId`). */
function arrow(id: number, fromId: number, toId: number, x1: number, y1: number, x2: number, y2: number, widthEmu: number): string {
  const flipV = y2 < y1 ? ' flipV="1"' : '';
  return [
    '<wps:wsp>',
    `  <wps:cNvPr id="${id}" name="Arrow ${id}"/>`,
    '  <wps:cNvCnPr>',
    `    <a:stCxn id="${fromId}" idx="${ELLIPSE_RIGHT}"/>`,
    `    <a:endCxn id="${toId}" idx="${ROUND_RECT_LEFT}"/>`,
    '  </wps:cNvCnPr>',
    '  <wps:spPr>',
    `    <a:xfrm${flipV}><a:off x="${x1}" y="${Math.min(y1, y2)}"/><a:ext cx="${Math.max(1, x2 - x1)}" cy="${Math.abs(y2 - y1)}"/></a:xfrm>`,
    '    <a:prstGeom prst="curvedConnector3"><a:avLst/></a:prstGeom>',
    `    <a:ln w="${widthEmu}">`,
    `      <a:solidFill><a:srgbClr val="${LINE}"/></a:solidFill>`,
    '      <a:prstDash val="sysDash"/>',
    '      <a:tailEnd type="triangle" w="sm" len="sm"/>',
    '    </a:ln>',
    '  </wps:spPr>',
    '  <wps:bodyPr/>',
    '</wps:wsp>',
  ].join('\n');
}

/** Translate a parsed data diagram into a self-contained WordprocessingML paragraph. */
export function translateJsonToOoxml(diagram: JsonDiagram, options: CanvasOptions = {}): string {
  if (!diagram.root) return noteParagraph('This JSON diagram holds no JSON that could be read.');
  const layout = layoutJson(diagram.root, diagram.highlights);
  const nextId = createIdAllocator();
  const { scale: s } = scaledExtent(layout.width, layout.height, options);
  const emu = (v: number): number => scalePt(v, s);
  const separatorEmu = scaledLineWidthEmu(SEPARATOR_EMU, s);
  const tables: string[] = [];
  const arrows: string[] = [];

  /** Draw `table` and its nested tables; returns the id of its outline, which arrows attach to. */
  const draw = (table: Table): number => {
    const outlineId = nextId();
    const radius = (RADIUS / Math.max(1, Math.min(table.w, table.h))) * 100000;
    tables.push(
      boxShape(outlineId, emu(table.x), emu(table.y), emu(table.w), emu(table.h), [], {
        fill: FILL,
        line: LINE,
        color: LINE,
        prst: 'roundRect',
        cornerAdj: Math.min(50000, radius),
        lineEmu: BORDER_EMU,
      }, FONT_PX, s),
    );
    const left = table.x;
    const right = table.x + table.w;
    const valueX = left + table.keyW;
    const separator = (x1: number, y1: number, x2: number, y2: number): string =>
      connector(nextId(), emu(x1), emu(y1), emu(x2), emu(y2), LINE, separatorEmu, 'solid', 'none', 'sm', 'none', 'sm');
    for (const [i, row] of table.rows.entries()) {
      const top = table.y + row.y;
      if (row.highlighted) {
        tables.push(boxShape(nextId(), emu(left + 1), emu(top + 1), emu(table.w - 2), emu(row.h - 2), [], { fill: HIGHLIGHT, color: LINE }, FONT_PX, s));
      }
      if (i > 0) tables.push(separator(left, top, right, top));
      const cell = (x: number, w: number, text: CellText, bold: boolean): string => {
        const style: BoxStyle = { color: LINE, bold: bold || text.bold, italic: text.italic, align: 'left', noWrap: true };
        return boxShape(nextId(), emu(x + CELL_PAD - 2), emu(top), emu(w - CELL_PAD * 2 + 4), emu(row.h), text.lines, style, FONT_PX, s);
      };
      if (row.key) tables.push(cell(left, table.keyW, row.key, true));
      if (row.child) {
        const dotId = nextId();
        const cx = right - CELL_PAD - DOT / 2 - 2;
        const cy = top + row.h / 2;
        tables.push(ellipse(dotId, emu(cx - DOT / 2), emu(cy - DOT / 2), emu(DOT), emu(DOT), LINE));
        const childId = draw(row.child);
        arrows.push(
          arrow(nextId(), dotId, childId, emu(cx + DOT / 2), emu(cy), emu(row.child.x), emu(row.child.y + row.child.h / 2), scaledLineWidthEmu(ARROW_EMU, s)),
        );
      } else if (row.value.lines.some((l) => l !== '')) {
        tables.push(cell(valueX, right - valueX, row.value, false));
      }
    }
    if (table.keyed && table.rows.length > 0) tables.push(separator(valueX, table.y, valueX, table.y + table.h));
    return outlineId;
  };
  draw(layout.root);
  return wrapDrawingCanvas([...tables, ...arrows].join('\n'), layout.width, layout.height, nextId(), 'JSON data', options);
}
