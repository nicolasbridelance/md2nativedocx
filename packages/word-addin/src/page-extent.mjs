/**
 * The largest drawing that fits the text area of the section the person pastes into, in EMU: what the
 * converter passes to the core as `maxDrawingCx`/`maxDrawingCy`, so a diagram never runs past the margins
 * of a page other than the bundled reference.docx's.
 *
 * The rule is the CLI's (`resolveMaxDrawingExtentEmu` in packages/cli/src/referenceDocBuilder.mjs): the page
 * less its margins, and less 0.75 in of height so a heading fits above a page-tall diagram. Here the page
 * comes from Word (`Section.pageSetup`, WordApiDesktop 1.3), in points, gutter included. In a section set
 * in columns the width is the narrowest column's: Word does not say which column the cursor is in, and a
 * drawing that fits the narrowest fits them all.
 */

const EMU_PER_PT = 12700;
/** Height kept free above a page-tall diagram (0.75 in), as in the CLI and the core's default. */
const HEADING_ROOM_EMU = 685800;

/**
 * @typedef {object} PageSetupPoints What `Word.PageSetup` gives, in points.
 * @property {number} pageWidth
 * @property {number} pageHeight
 * @property {number} leftMargin
 * @property {number} rightMargin
 * @property {number} topMargin
 * @property {number} bottomMargin
 * @property {number} [gutter]
 * @property {string} [gutterPosition] `Left`, `Right` or `Top` (Word.GutterPosition).
 */

/**
 * @param {PageSetupPoints} page
 * @param {number[]} [columnWidths] Widths of the section's text columns, in points (`PageSetup.textColumns`);
 *   absent, empty or with a single column: the whole text width.
 * @returns {{ cx: number, cy: number } | null} `null` when a value is missing or the text area is empty: the
 *   caller then keeps the core's default.
 */
export function drawingExtentFromPageSetup(page, columnWidths = []) {
  const values = [page.pageWidth, page.pageHeight, page.leftMargin, page.rightMargin, page.topMargin, page.bottomMargin];
  if (!values.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0)) return null;
  const gutter = typeof page.gutter === 'number' && Number.isFinite(page.gutter) && page.gutter > 0 ? page.gutter : 0;
  const top = String(page.gutterPosition ?? '').toLowerCase() === 'top';
  const textWidthPt = page.pageWidth - page.leftMargin - page.rightMargin - (top ? 0 : gutter);
  const columns = columnWidths.filter((w) => Number.isFinite(w) && w > 0);
  const widthPt = columnWidths.length > 1 && columns.length === columnWidths.length ? Math.min(textWidthPt, ...columns) : textWidthPt;
  const heightPt = page.pageHeight - page.topMargin - page.bottomMargin - (top ? gutter : 0);
  const cx = Math.round(widthPt * EMU_PER_PT);
  const cy = Math.round(heightPt * EMU_PER_PT) - HEADING_ROOM_EMU;
  if (cx <= 0 || cy <= 0) return null;
  return { cx, cy };
}

/** The core's default area, the bundled reference.docx's Letter page with 1 in margins, in EMU. */
export const DEFAULT_DRAWING_EXTENT = { cx: 5943600, cy: 8229600 - HEADING_ROOM_EMU };

/**
 * The area of a table cell the person pastes into: the cell's width less its left and right padding, in EMU,
 * never wider than `extent`, the area of its section (or the core's default when the page is unknown). The
 * height stays the section's: a row grows with its content.
 * @param {{ cx: number, cy: number } | null} extent
 * @param {{ width: number, paddingLeft?: number, paddingRight?: number }} cell In points (`TableCell.columnWidth`,
 *   `TableCell.getCellPadding`).
 * @returns {{ cx: number, cy: number } | null} `extent` unchanged when the cell's width is unreadable or leaves
 *   no room.
 */
export function drawingExtentInCell(extent, cell) {
  const pad = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
  if (!(typeof cell.width === 'number' && Number.isFinite(cell.width))) return extent;
  const cx = Math.round((cell.width - pad(cell.paddingLeft) - pad(cell.paddingRight)) * EMU_PER_PT);
  if (cx <= 0) return extent;
  const area = extent ?? DEFAULT_DRAWING_EXTENT;
  return { cx: Math.min(area.cx, cx), cy: area.cy };
}
