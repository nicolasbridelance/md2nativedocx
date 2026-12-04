/**
 * OOXML translator for a Mermaid `block-beta`. Family D strategy (calculated
 * shapes on a `wpc:wpc` canvas): a column grid where every block takes `span`
 * columns and wraps to the next row when the row is full, nested groups laying
 * out their own inner grid, then links drawn on top as straight connectors
 * between block borders (with an optional label chip). Differences from
 * Mermaid: links are straight lines (they can cross intermediate blocks),
 * every row is one uniform height unless a nested group makes it taller, a
 * shape fills its cell (a circle is an ellipse there), a group's title sits
 * at its top rather than in its middle, and `config` / theme
 * styling is ignored (only `style`, `classDef` and `class` colors are
 * honored). Shapes are Word's presets, the flowchart's for the shapes both
 * types share; a block arrow points the way it was given.
 */

import type { BlockArrowDirection, BlockCell, BlockDiagram, BlockShape } from './types.js';
import type { LabelToken } from '../../types.js';
import { estimateTextWidth } from '../../layout/layout.js';
import { fitFont, noteParagraph } from '../../translator/boxes.js';
import {
  createIdAllocator,
  scaledExtent,
  scaledFontSizeHalfPt,
  scaledLineWidthEmu,
  wrapDrawingCanvas,
  type CanvasOptions,
} from '../../translator/canvas.js';
import {
  connector,
  diamond,
  edgePoint,
  ellipse,
  presetShape,
  rect,
  scalePt,
  textBoxLines,
  type PresetTransform,
} from '../../translator/graph-shapes.js';
import { PRST_BY_SHAPE } from '../../translator/ooxml-translator.js';

const FONT_PX = 13;
const PAD = 20;
const GAP = 12;
const BLOCK_H = 56;
/** Line height as a share of the font size, and the room above and below a leaf's text (px). */
const LINE_HEIGHT = 1.3;
const LEAF_PAD_Y = 12;
const GROUP_PAD = 10;
const MIN_CELL_W = 110;
const BLOCK_FILL = 'DAE8FC';
const BLOCK_STROKE = '6C8EBF';
const GROUP_FILL = 'F5F5F5';
const GROUP_STROKE = 'BFBFBF';
const LINK_COLOR = '404040';
/** Distance between the two rings of a `doubleCircle` (px). */
const DOUBLE_RING_GAP = 4;

/**
 * Share of a block's width kept free of text on each side, where its outline leaves less room than a
 * rectangle (the slanted sides, the arrow heads). Others: 0.06.
 */
const INSET_BY_SHAPE: Partial<Record<BlockShape, number>> = {
  circle: 0.3,
  doubleCircle: 0.3,
  diamond: 0.3,
  hexagon: 0.15,
  parallelogram: 0.15,
  parallelogramAlt: 0.15,
  trapezoid: 0.15,
  trapezoidAlt: 0.15,
  asymmetric: 0.12,
  blockArrow: 0.2,
};

/**
 * The preset that points where a block arrow does. Word has a preset for one direction, two opposite ones, all
 * four, three (left, right and up) and two at right angles (left and up); every other set is one of those
 * mirrored or turned, which is why the label is drawn in its own box. No direction at all (Mermaid then
 * draws a bare point) keeps the plain rectangle, label included, the parser having warned.
 */
function blockArrowPreset(directions: readonly BlockArrowDirection[]): PresetTransform & { prst: string } {
  switch (directions.join('|')) {
    case 'right':
      return { prst: 'rightArrow' };
    case 'left':
      return { prst: 'leftArrow' };
    case 'up':
      return { prst: 'upArrow' };
    case 'down':
      return { prst: 'downArrow' };
    case 'right|left':
      return { prst: 'leftRightArrow' };
    case 'up|down':
      return { prst: 'upDownArrow' };
    case 'right|left|up|down':
      return { prst: 'quadArrow' };
    case 'right|left|up':
      return { prst: 'leftRightUpArrow' };
    case 'right|left|down':
      return { prst: 'leftRightUpArrow', flipV: true };
    // A quarter turn clockwise: left becomes up, up right, right down.
    case 'right|up|down':
      return { prst: 'leftRightUpArrow', quarterTurns: 1 };
    case 'left|up|down':
      return { prst: 'leftRightUpArrow', quarterTurns: 3 };
    case 'left|up':
      return { prst: 'leftUpArrow' };
    case 'right|up':
      return { prst: 'leftUpArrow', flipH: true };
    case 'left|down':
      return { prst: 'leftUpArrow', flipV: true };
    case 'right|down':
      return { prst: 'leftUpArrow', flipH: true, flipV: true };
    default:
      return { prst: 'rect' };
  }
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Placed extends Rect {
  cell: BlockCell;
}

/** Columns used by a group: explicit, else every child on one row. */
function columnsOf(group: BlockCell): number {
  const total = group.children.reduce((n, c) => n + c.span, 0);
  return Math.max(1, Math.min(24, group.columns ?? total));
}

/**
 * Lay out `group`'s children inside a box `innerW` wide starting at `(ox, oy)`.
 * Appends to `out` (skipped when `out` is undefined, i.e. a measuring pass) and
 * returns the total inner height.
 */
function layoutGroup(group: BlockCell, innerW: number, ox: number, oy: number, out: Placed[] | undefined): number {
  const cols = columnsOf(group);
  const cw = (innerW - (cols - 1) * GAP) / cols;
  const rows: Array<Array<{ cell: BlockCell; col: number; span: number }>> = [];
  let col = 0;
  for (const cell of group.children) {
    const span = Math.min(cell.span, cols);
    if (col + span > cols || rows.length === 0) {
      rows.push([]);
      col = 0;
    }
    (rows[rows.length - 1] as Array<{ cell: BlockCell; col: number; span: number }>).push({ cell, col, span });
    col += span;
  }
  const widthOf = (span: number): number => span * cw + (span - 1) * GAP;
  let y = oy;
  rows.forEach((row, ri) => {
    const heights = row.map(({ cell, span }) =>
      cell.kind === 'group' ? layoutGroup(cell, widthOf(span) - 2 * GROUP_PAD, 0, 0, undefined) + 2 * GROUP_PAD + titleBand(cell) : leafHeight(cell),
    );
    const rowH = Math.max(BLOCK_H, ...heights);
    for (const { cell, col: c, span } of row) {
      const box: Placed = { cell, x: ox + c * (cw + GAP), y, w: widthOf(span), h: rowH };
      if (cell.kind === 'space') continue;
      out?.push(box);
      if (cell.kind === 'group') layoutGroup(cell, box.w - 2 * GROUP_PAD, box.x + GROUP_PAD, box.y + GROUP_PAD + titleBand(cell), out);
    }
    y += rowH + (ri < rows.length - 1 ? GAP : 0);
  });
  return y - oy;
}

/**
 * A label's rich text (the parser's `labelRuns`, else the plain `label` as it is), and the plain text of each
 * of its lines, for measuring.
 */
function shownLabel(item: { label?: string; labelRuns?: LabelToken[] }): { runs: LabelToken[]; lines: string[] } {
  const runs = item.labelRuns ?? [{ text: item.label ?? '' }];
  const lines = [''];
  for (const run of runs) {
    if ('break' in run) lines.push('');
    else lines[lines.length - 1] += run.text;
  }
  return { runs, lines };
}

/** Room a group's title takes above its blocks (px), none without a title. */
function titleBand(group: BlockCell): number {
  return group.label === '' ? 0 : Math.ceil(shownLabel(group).lines.length * FONT_PX * LINE_HEIGHT) + GROUP_PAD / 2;
}

/** A leaf's height: one row's, or more when its label has more lines than fit there. */
function leafHeight(cell: BlockCell): number {
  if (cell.kind !== 'block') return BLOCK_H;
  return Math.max(BLOCK_H, Math.ceil(shownLabel(cell).lines.length * FONT_PX * LINE_HEIGHT) + 2 * LEAF_PAD_Y);
}

/** Widest per-column width any leaf label needs, so text rarely has to shrink. */
function neededCellWidth(group: BlockCell): number {
  let need = MIN_CELL_W;
  for (const c of group.children) {
    if (c.kind === 'group') need = Math.max(need, neededCellWidth(c));
    else if (c.kind === 'block') {
      const widest = Math.max(...shownLabel(c).lines.map((line) => estimateTextWidth(line, FONT_PX)));
      need = Math.max(need, (widest + 28 - (c.span - 1) * GAP) / c.span);
    }
  }
  return Math.min(need, 320);
}

/** Translate a parsed block diagram into a self-contained WordprocessingML paragraph. */
export function translateBlockToOoxml(diagram: BlockDiagram, options: CanvasOptions = {}): string {
  const root = diagram.root;
  if (!root.children.some((c) => c.kind !== 'space')) return noteParagraph('A block diagram needs at least one block to render.');

  const cols = columnsOf(root);
  const cellW = Math.ceil(neededCellWidth(root));
  const innerW = cols * cellW + (cols - 1) * GAP;
  const placed: Placed[] = [];
  const innerH = layoutGroup(root, innerW, PAD, PAD, placed);
  const canvasW = innerW + 2 * PAD;
  const canvasH = innerH + 2 * PAD;

  const { scale: s } = scaledExtent(canvasW, canvasH, options);
  const emu = (v: number): number => scalePt(v, s);
  const nextId = createIdAllocator();
  const parts: string[] = [];
  const byId = new Map<string, Rect>();

  for (const p of placed) {
    if (p.cell.id) byId.set(p.cell.id, p);
    const st = p.cell.style;
    if (p.cell.kind === 'group') {
      parts.push(rect(nextId(), emu(p.x), emu(p.y), emu(p.w), emu(p.h), st.fill ?? GROUP_FILL, st.stroke ?? GROUP_STROKE, `Group ${p.cell.id ?? ''}`.trim(), true));
      if (p.cell.label !== '') {
        // The title in its band at the top (Mermaid centres it in the group, where its blocks hide it).
        const title = shownLabel(p.cell);
        const band = titleBand(p.cell) - GROUP_PAD / 2;
        const fit = fitFont(title.lines, FONT_PX, p.w - 2 * GROUP_PAD, 8);
        parts.push(
          textBoxLines(nextId(), emu(p.x + GROUP_PAD), emu(p.y + GROUP_PAD), emu(p.w - 2 * GROUP_PAD), emu(band), [title.runs], scaledFontSizeHalfPt(fit.fontPx * 2 - 4, s), {
            align: 'ctr',
            color: st.color ?? '000000',
          }),
        );
      }
      continue;
    }
    const fill = st.fill ?? BLOCK_FILL;
    const stroke = st.stroke ?? BLOCK_STROKE;
    const [x, y, w, h] = [emu(p.x), emu(p.y), emu(p.w), emu(p.h)] as const;
    const name = `Block ${p.cell.id ?? ''}`.trim();
    const shape = p.cell.shape;
    if (shape === 'circle') parts.push(ellipse(nextId(), x, y, w, h, fill, stroke));
    else if (shape === 'doubleCircle') {
      // Two rings, as Mermaid draws it: the filled outer one, an inner one inset by DOUBLE_RING_GAP.
      const gap = emu(DOUBLE_RING_GAP);
      parts.push(ellipse(nextId(), x, y, w, h, fill, stroke));
      parts.push(presetShape(nextId(), x + gap, y + gap, w - 2 * gap, h - 2 * gap, 'ellipse', undefined, stroke, `${name} inner ring`));
    } else if (shape === 'diamond') parts.push(diamond(nextId(), x, y, w, h, fill, stroke));
    else if (shape === 'rect' || shape === 'round') parts.push(rect(nextId(), x, y, w, h, fill, stroke, name, shape === 'round'));
    // Half the shorter side: the ends are half circles.
    else if (shape === 'stadium') parts.push(rect(nextId(), x, y, w, h, fill, stroke, name, true, 50000));
    else if (shape === 'blockArrow') {
      const arrow = blockArrowPreset(p.cell.arrowDirections ?? []);
      parts.push(presetShape(nextId(), x, y, w, h, arrow.prst, fill, stroke, name, arrow));
    } else parts.push(presetShape(nextId(), x, y, w, h, PRST_BY_SHAPE[shape], fill, stroke, name, { flipH: shape === 'parallelogramAlt' }));
    const inset = INSET_BY_SHAPE[shape] ?? 0.06;
    const label = shownLabel(p.cell);
    const fit = fitFont(label.lines, FONT_PX, p.w * (1 - 2 * inset), 8);
    parts.push(textBoxLines(nextId(), x, y, w, h, [label.runs], scaledFontSizeHalfPt(fit.fontPx * 2 - 4, s), { align: 'ctr', color: st.color ?? '000000' }));
  }

  for (const link of diagram.links) {
    const a = byId.get(link.from);
    const b = byId.get(link.to);
    if (!a || !b || a === b) continue;
    const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
    const bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const p1 = edgePoint(ac.x, ac.y, a.w / 2, a.h / 2, bc.x, bc.y);
    const p2 = edgePoint(bc.x, bc.y, b.w / 2, b.h / 2, ac.x, ac.y);
    // Ends as the flowchart draws them: no DrawingML marker draws a cross, a diamond stands in for it.
    const toEnd = !link.arrow ? 'none' : link.toMarker === 'cross' ? 'diamond' : link.toMarker === 'circle' ? 'oval' : 'triangle';
    const width = scaledLineWidthEmu(link.thick ? 25400 : 12700, s);
    parts.push(
      connector(nextId(), emu(p1.x), emu(p1.y), emu(p2.x), emu(p2.y), LINK_COLOR, width, link.dashed ? 'dash' : 'solid', link.arrowAtFrom ? 'triangle' : 'none', 'sm', toEnd, 'sm'),
    );
    if (link.label) {
      const label = shownLabel(link);
      const w = Math.ceil(Math.max(...label.lines.map((line) => estimateTextWidth(line, FONT_PX - 2)))) + 12;
      const h = Math.ceil(label.lines.length * (FONT_PX - 2) * LINE_HEIGHT) + 2;
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const [lx, ly, lw, lh] = [emu(mx - w / 2), emu(my - h / 2), emu(w), emu(h)] as const;
      parts.push(rect(nextId(), lx, ly, lw, lh, 'FFFFFF', undefined, 'Link label background'));
      parts.push(textBoxLines(nextId(), lx, ly, lw, lh, [label.runs], scaledFontSizeHalfPt((FONT_PX - 2) * 2 - 4, s), { align: 'ctr', color: '000000' }));
    }
  }

  return wrapDrawingCanvas(parts.join('\n'), canvasW, canvasH, nextId(), 'Block diagram', options);
}
