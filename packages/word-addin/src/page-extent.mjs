/**
 * The largest drawing that fits the text area of the section the person pastes into, in EMU: what the
 * converter passes to the core as `maxDrawingCx`/`maxDrawingCy`, so a diagram never runs past the margins
 * of a page other than the bundled reference.docx's.
 *
 * The rule is the CLI's (`resolveMaxDrawingExtentEmu` in packages/cli/src/referenceDocBuilder.mjs): the page
 * less its margins, and less 0.75 in of height so a heading fits above a page-tall diagram. Here the page
 * comes from Word (`Section.pageSetup`, WordApiDesktop 1.3), in points, gutter included.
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
 * @returns {{ cx: number, cy: number } | null} `null` when a value is missing or the text area is empty: the
 *   caller then keeps the core's default.
 */
export function drawingExtentFromPageSetup(page) {
  const values = [page.pageWidth, page.pageHeight, page.leftMargin, page.rightMargin, page.topMargin, page.bottomMargin];
  if (!values.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0)) return null;
  const gutter = typeof page.gutter === 'number' && Number.isFinite(page.gutter) && page.gutter > 0 ? page.gutter : 0;
  const top = String(page.gutterPosition ?? '').toLowerCase() === 'top';
  const widthPt = page.pageWidth - page.leftMargin - page.rightMargin - (top ? 0 : gutter);
  const heightPt = page.pageHeight - page.topMargin - page.bottomMargin - (top ? gutter : 0);
  const cx = Math.round(widthPt * EMU_PER_PT);
  const cy = Math.round(heightPt * EMU_PER_PT) - HEADING_ROOM_EMU;
  if (cx <= 0 || cy <= 0) return null;
  return { cx, cy };
}
