/**
 * The cells of a draw.io page, written the one way every `.drawio` translator writes them (ADR 0020).
 *
 * Shared by the flowchart family's translator (`drawio-translator.ts`) and the other types' (the class
 * diagram's first). What makes the output safe lives here, so no translator can write a cell another way:
 * a label goes in as HTML and is escaped again for its attribute (draw.io renders `html=1` labels as HTML);
 * a style is escaped for its attribute; every number is checked finite. Ids and styles are the caller's own,
 * never the source's.
 */

import { escapeXml } from './xml-escape.js';

/** A cell's box, in draw.io px. */
export interface CellBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Blank space left above and to the left of a drawing, so it does not sit on the page's corner. */
export const ORIGIN_MARGIN_PX = 40;

/** A grouping frame's colours (a flowchart subgraph, a class namespace): the `.docx` and `.odt` outputs' own. */
export const GROUP_FILL = 'E8E8E8';
export const GROUP_LINE = '999999';

/** A number for a style or a geometry: finite (an internal error otherwise), at most two decimals. */
export function px(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError(`non-finite coordinate in a .drawio drawing: ${value}`);
  return String(Math.round(value * 100) / 100);
}

/** A relative position on a cell (0 to 1), at most four decimals. */
export function ratio(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError(`non-finite attachment point in a .drawio drawing: ${value}`);
  return String(Math.round(Math.min(1, Math.max(0, value)) * 10000) / 10000);
}

/** Plain text as the HTML of an `html=1` label (escaped once here, once more as the attribute). */
export function textHtml(text: string): string {
  return escapeXml(text);
}

/** Lines of plain text as the HTML of an `html=1` label, one `<br>` between lines. */
export function linesHtml(lines: readonly string[]): string {
  return lines.map(textHtml).join('<br>');
}

/** One `mxCell` vertex. `valueHtml` is the label's HTML (escaped here for the attribute); `style` is ours. */
export function vertex(id: string, parent: string, valueHtml: string, style: string, box: CellBox, extra = ''): string {
  return (
    `<mxCell id="${id}" value="${escapeXml(valueHtml)}" style="${escapeXml(style)}" vertex="1" parent="${parent}"${extra}>` +
    `<mxGeometry x="${px(box.x)}" y="${px(box.y)}" width="${px(Math.max(1, box.width))}" height="${px(Math.max(1, box.height))}" as="geometry"/>` +
    '</mxCell>'
  );
}

/**
 * One `mxCell` edge attached to its two cells, so it follows when either moves. `points` are its fixed bends,
 * in the coordinates of `parent`; `labelAt` is where its label sits along it, from -1 (source) to 1 (target),
 * the middle when absent, and `labelOffset` how far from there its centre is moved, in px.
 */
export function edge(
  id: string,
  parent: string,
  valueHtml: string,
  style: string,
  source: string,
  target: string,
  points: ReadonlyArray<{ x: number; y: number }> = [],
  labelAt?: number,
  labelOffset?: { x: number; y: number },
): string {
  const pointsXml = points.length > 0 ? `<Array as="points">${points.map((p) => `<mxPoint x="${px(p.x)}" y="${px(p.y)}"/>`).join('')}</Array>` : '';
  const offsetXml = labelOffset ? `<mxPoint x="${px(labelOffset.x)}" y="${px(labelOffset.y)}" as="offset"/>` : '';
  return (
    `<mxCell id="${id}" value="${escapeXml(valueHtml)}" style="${escapeXml(style)}" edge="1" parent="${parent}" source="${source}" target="${target}">` +
    `<mxGeometry${labelAt === undefined ? '' : ` x="${px(Math.max(-1, Math.min(1, labelAt)))}"`} relative="1" as="geometry">${pointsXml}${offsetXml}</mxGeometry></mxCell>`
  );
}

/**
 * A text hanging on an edge (draw.io's `edgeLabel`), at `at` along it (-1 its source end, 0 its middle, 1 its
 * target end), its centre moved by `offset` px: it moves with the edge.
 */
export function edgeLabel(id: string, edgeId: string, valueHtml: string, style: string, at: number, offset: { x: number; y: number }): string {
  return (
    `<mxCell id="${id}" value="${escapeXml(valueHtml)}" style="${escapeXml(style)}" vertex="1" connectable="0" parent="${edgeId}">` +
    `<mxGeometry x="${px(Math.max(-1, Math.min(1, at)))}" relative="1" as="geometry">` +
    `<mxPoint x="${px(offset.x)}" y="${px(offset.y)}" as="offset"/></mxGeometry></mxCell>`
  );
}

/**
 * A small square shape riding on an edge, at its source end moved by `offset` px (its top-left corner): it moves
 * with the edge.
 */
export function edgeBadge(id: string, edgeId: string, valueHtml: string, style: string, size: number, offset: { x: number; y: number }): string {
  return (
    `<mxCell id="${id}" value="${escapeXml(valueHtml)}" style="${escapeXml(style)}" vertex="1" connectable="0" parent="${edgeId}">` +
    `<mxGeometry x="-1" width="${px(size)}" height="${px(size)}" relative="1" as="geometry">` +
    `<mxPoint x="${px(offset.x)}" y="${px(offset.y)}" as="offset"/></mxGeometry></mxCell>`
  );
}

/**
 * A grouping frame (a flowchart subgraph, a class namespace, an ER group): dashed grey, its title at the top, a
 * container in draw.io's sense. `colours` are a styled group's own, hex without `#`, already validated.
 */
export function groupStyle(titleFontPx: number, colours: { fill?: string; line?: string; text?: string } = {}): string {
  return (
    [
      'rounded=0',
      'whiteSpace=wrap',
      'html=1',
      'container=1',
      'dashed=1',
      `fillColor=#${colours.fill ?? GROUP_FILL}`,
      ...(colours.fill === undefined ? ['fillOpacity=40'] : []),
      `strokeColor=#${colours.line ?? GROUP_LINE}`,
      `fontColor=#${colours.text ?? '000000'}`,
      `fontSize=${titleFontPx}`,
      'verticalAlign=top',
      'align=center',
    ].join(';') + ';'
  );
}

/** A page's drawing: draw.io's root cell `0` and default layer `1`, then `cells`. */
export function graphModel(cells: readonly string[]): string {
  return `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel>`;
}

/**
 * A page holding only a note (a diagram not drawn, and why): one borderless text cell, grey and italic. The
 * message is escaped here.
 */
export function buildDrawioNote(message: string): string {
  const style = 'text;html=1;whiteSpace=wrap;align=left;verticalAlign=top;fontStyle=2;fontColor=#808080;fontSize=12;';
  return graphModel([vertex('note', '1', textHtml(message), style, { x: ORIGIN_MARGIN_PX, y: ORIGIN_MARGIN_PX, width: 480, height: 60 })]);
}
