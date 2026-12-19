/**
 * OOXML translator for a Mermaid `cynefin-beta` diagram — Family D per
 * `FUTURE_full_mermaid_coverage_SPEC.md` (calculated shapes on a `wpc:wpc`
 * canvas, no Dagre, no `c:chart` — same shape as `../quadrant/translator.ts`/
 * `../venn/translator.ts`), not a reuse of `quadrantChart`'s own translator:
 * see `types.ts`'s doc comment for why the two AST shapes actually differ
 * once the real grammar was checked.
 *
 * The five domains sit at Mermaid's own documented fixed screen positions
 * (Complex top-left, Complicated top-right, Chaotic bottom-left, Clear
 * bottom-right, Confusion center) regardless of source declaration order —
 * this project has no notion of a configurable layout for them either
 * (`width`/`height`/`padding` are frontmatter-only, unsupported, see
 * `types.ts`'s doc comment).
 *
 * Two deliberate v1 simplifications, both surfaced as documented, not
 * silent, gaps:
 * - **The signature wavy/organic domain boundary is a plain straight
 *   line** (each domain's own `rect()` border) — reproducing Mermaid's
 *   deterministic-but-organic boundary would need a hand-authored
 *   `a:custGeom` freeform path; a straight divider is this project's usual
 *   "computed geometry, not exact visual fidelity" trade-off for Family D
 *   (see `venn-beta`'s own "classic symmetric layouts, not true N-way
 *   proportional Venn" precedent).
 * - **`showDomainDescriptions` is always on** (hardcoded to Mermaid's own
 *   default `true`, the only value reachable without frontmatter support)
 *   — each domain's decision-model/practice-type subtitle is sourced
 *   directly from the docs' own domain descriptions, not invented.
 */

import type { CynefinDiagram, CynefinDomain } from './types.js';
import { estimateTextWidth, pxFromHalfPt } from '../../layout/layout.js';
import {
  createIdAllocator,
  scaledExtent,
  scaledFontSizeHalfPt,
  scaledLineWidthEmu,
  wrapDrawingCanvas,
  type CanvasOptions,
} from '../../translator/canvas.js';
import { connector, ellipse, parallelEdgeOffset, perpendicularUnit, rect, scalePt, shiftPoint, textBoxLines } from '../../translator/graph-shapes.js';

const GRID_SIZE = 480;
/** Text sizes, in half-points: an item's badge, a transition's label. */
const ITEM_SIZE_HALFPT = 13;
const TRANSITION_LABEL_SIZE_HALFPT = 14;
const MARGIN = 30;
const MARGIN_BOTTOM = 20;
const TITLE_H = 34;
const NO_TITLE_TOP_MARGIN = 16;
const CONFUSION_R = 68;
/** Half the length of an arrow crossing the border of two domains, and the height of a transition's label. */
const ARROW_REACH = 18;
const LABEL_H = 18;
const GRID_BORDER = 'BFBFBF';
const ARROW_COLOR = '595959';

const DOMAIN_FILL: Readonly<Record<CynefinDomain, string>> = {
  complex: 'FFF2CC',
  complicated: 'D9E2F3',
  clear: 'E2EFDA',
  chaotic: 'F8CBAD',
  confusion: 'D9D9D9',
};

const DOMAIN_LABEL: Readonly<Record<CynefinDomain, string>> = {
  complex: 'Complex',
  complicated: 'Complicated',
  clear: 'Clear',
  chaotic: 'Chaotic',
  confusion: 'Confusion',
};

/** Sourced verbatim from `docs/syntax/cynefin.md`'s own domain
 * descriptions, not invented. */
const DOMAIN_SUBTITLE: Readonly<Record<CynefinDomain, string>> = {
  complex: 'Probe → Sense → Respond — emergent practices',
  complicated: 'Sense → Analyse → Respond — good practices',
  clear: 'Sense → Categorise → Respond — best practices',
  chaotic: 'Act → Sense → Respond — novel practices',
  confusion: 'Move items to a known domain',
};

interface Region {
  cx: number;
  cy: number;
  /** Top-left box origin for the 4 rectangular domains; confusion (an
   * ellipse) has no box, `undefined`. */
  box?: { x: number; y: number; w: number; h: number };
}

function regionsFor(gridX0: number, gridY0: number): Record<CynefinDomain, Region> {
  const half = GRID_SIZE / 2;
  const box = (x: number, y: number): Region => ({ cx: x + half / 2, cy: y + half / 2, box: { x, y, w: half, h: half } });
  return {
    complex: box(gridX0, gridY0),
    complicated: box(gridX0 + half, gridY0),
    chaotic: box(gridX0, gridY0 + half),
    clear: box(gridX0 + half, gridY0 + half),
    confusion: { cx: gridX0 + half, cy: gridY0 + half },
  };
}

function itemBadge(nextId: () => number, text: string, x: number, y: number, s: number): { xml: string[]; height: number } {
  const w = estimateTextWidth(text, pxFromHalfPt(ITEM_SIZE_HALFPT)) + 12;
  const h = 16;
  return {
    xml: [
      rect(nextId(), scalePt(x, s), scalePt(y, s), scalePt(w, s), scalePt(h, s), 'FFFFFF', GRID_BORDER, `Item ${text}`, true),
      textBoxLines(nextId(), scalePt(x, s), scalePt(y, s), scalePt(w, s), scalePt(h, s), [text], scaledFontSizeHalfPt(ITEM_SIZE_HALFPT, s), { align: 'ctr', color: '404040' }),
    ],
    height: h,
  };
}

/** The side of the grid's centre a domain is on: -1 left or top, 1 right or bottom, 0 for Confusion, at the centre. */
const SIDE: Readonly<Record<CynefinDomain, { x: -1 | 0 | 1; y: -1 | 0 | 1 }>> = {
  complex: { x: -1, y: -1 },
  complicated: { x: 1, y: -1 },
  chaotic: { x: -1, y: 1 },
  clear: { x: 1, y: 1 },
  confusion: { x: 0, y: 0 },
};

interface PlacedTransition {
  p1: { x: number; y: number };
  p2: { x: number; y: number };
  label?: { text: string; x: number; y: number; w: number };
}

/**
 * Where each transition is drawn. Two neighbouring domains touch, so there is no gap to draw an arrow in: a short
 * one crosses their border instead, at a place the domains' own text leaves free (near the Confusion circle, or near
 * the bottom of the grid between Chaotic and Clear, whose text starts under the circle). Opposite domains only meet
 * behind the circle: their arrow runs along the diagonal and shows on both sides of it. One with Confusion stops at
 * the circle's edge. Transitions sharing a border or a diagonal are set apart from each other, labels included.
 */
function placeTransitions(transitions: CynefinDiagram['transitions'], centre: { cx: number; cy: number }): PlacedTransition[] {
  const { cx, cy } = centre;
  const laneOf = (t: CynefinDiagram['transitions'][number]): string => {
    const from = SIDE[t.from];
    const to = SIDE[t.to];
    if (from.x * to.x === -1 && from.y === to.y) return `row${from.y}`;
    if (from.y * to.y === -1 && from.x === to.x) return `column${from.x}`;
    const corner = t.from === 'confusion' ? to : from;
    return `diagonal${corner.x * corner.y}`;
  };
  const lanes = new Map<string, number>();
  for (const t of transitions) lanes.set(laneOf(t), (lanes.get(laneOf(t)) ?? 0) + 1);
  const taken = new Map<string, number>();

  return transitions.map((t) => {
    const lane = laneOf(t);
    const count = lanes.get(lane) ?? 1;
    const index = taken.get(lane) ?? 0;
    taken.set(lane, index + 1);
    const from = SIDE[t.from];
    const to = SIDE[t.to];
    const w = t.label ? estimateTextWidth(t.label, pxFromHalfPt(TRANSITION_LABEL_SIZE_HALFPT)) + 12 : 0;
    // Beside the point (x, y), away from the centre on the given side, and never out of the drawing.
    const beside = (x: number, side: number, y: number): Pick<PlacedTransition, 'label'> =>
      t.label ? { label: { text: t.label, w, x: Math.max(0, Math.min(side < 0 ? x - w : x, cx * 2 - w)), y } } : {};

    if (lane.startsWith('row')) {
      const y = (from.y < 0 ? cy - CONFUSION_R - 24 : cy + GRID_SIZE / 2 - 14) - index * 30;
      return { p1: { x: cx + from.x * ARROW_REACH, y }, p2: { x: cx + to.x * ARROW_REACH, y }, ...beside(cx - w / 2, 1, y - LABEL_H - 1) };
    }
    if (lane.startsWith('column')) {
      const x = cx + from.x * (CONFUSION_R + 20 + index * 14);
      const labelX = cx + from.x * (CONFUSION_R + 24 + (count - 1) * 14);
      return { p1: { x, y: cy + from.y * ARROW_REACH }, p2: { x, y: cy + to.y * ARROW_REACH }, ...beside(labelX, from.x, cy - LABEL_H - 2 - index * LABEL_H) };
    }
    // A diagonal: each end on its domain's side, `offset` away from the diagonal itself.
    const corner = t.from === 'confusion' ? to : from;
    const offset = parallelEdgeOffset(index, count, 24);
    const { ux, uy } = perpendicularUnit({ x: -1, y: -corner.x * corner.y }, { x: 1, y: corner.x * corner.y });
    const at = (side: { x: number; y: number }, distance: number): { x: number; y: number } =>
      shiftPoint({ x: cx + side.x * distance * Math.SQRT1_2, y: cy + side.y * distance * Math.SQRT1_2 }, ux, uy, offset);
    const circleEdge = Math.sqrt(Math.max(0, CONFUSION_R ** 2 - offset ** 2));
    const outer = CONFUSION_R + 30;
    const p1 = t.from === 'confusion' ? at(to, circleEdge) : at(from, outer);
    const p2 = t.to === 'confusion' ? at(from, circleEdge) : at(to, outer);
    const end = t.from === 'confusion' ? p2 : p1;
    return { p1, p2, ...beside(end.x + corner.x * 2, corner.x, end.y - LABEL_H / 2) };
  });
}

/** Translate a parsed Cynefin diagram into a self-contained WordprocessingML
 * paragraph. The 5 fixed domains always render, even with zero items on
 * every one — matching the docs' own "Empty framework" example — so there
 * is no "zero content" note path here unlike every other Family D
 * translator (a Cynefin diagram is never truly empty). */
export function translateCynefinToOoxml(chart: CynefinDiagram, options: CanvasOptions = {}): string {
  const nextId = createIdAllocator();
  const hasTitle = Boolean(chart.title);
  const topMargin = hasTitle ? TITLE_H : NO_TITLE_TOP_MARGIN;
  const canvasW = MARGIN * 2 + GRID_SIZE;
  const canvasH = topMargin + GRID_SIZE + MARGIN_BOTTOM;
  const { scale: s } = scaledExtent(canvasW, canvasH, options);

  const gridX0 = MARGIN;
  const gridY0 = topMargin;
  const regions = regionsFor(gridX0, gridY0);
  const parts: string[] = [];

  if (chart.title) {
    parts.push(
      textBoxLines(nextId(), 0, 0, scalePt(canvasW, s), scalePt(TITLE_H, s), [chart.title], scaledFontSizeHalfPt(28, s), { bold: true, align: 'ctr' }),
    );
  }

  for (const domain of ['complex', 'complicated', 'chaotic', 'clear'] as const) {
    const { box } = regions[domain];
    if (!box) continue;
    // Clear's top-left corner is the grid's centre, under the Confusion circle: its text starts below the circle,
    // or the circle hides its title, its description and its first item. The other three start at a corner of
    // the grid, away from it.
    const top = box.y + (domain === 'clear' ? CONFUSION_R : 0);
    parts.push(rect(nextId(), scalePt(box.x, s), scalePt(box.y, s), scalePt(box.w, s), scalePt(box.h, s), DOMAIN_FILL[domain], GRID_BORDER, DOMAIN_LABEL[domain]));
    parts.push(
      textBoxLines(nextId(), scalePt(box.x + 6, s), scalePt(top + 4, s), scalePt(box.w - 12, s), scalePt(20, s), [DOMAIN_LABEL[domain]], scaledFontSizeHalfPt(20, s), {
        bold: true,
        color: '404040',
      }),
    );
    parts.push(
      textBoxLines(nextId(), scalePt(box.x + 6, s), scalePt(top + 24, s), scalePt(box.w - 12, s), scalePt(16, s), [DOMAIN_SUBTITLE[domain]], scaledFontSizeHalfPt(12, s), {
        color: '808080',
      }),
    );
    let itemY = top + 46;
    for (const item of chart.items[domain]) {
      const badge = itemBadge(nextId, item, box.x + 6, itemY, s);
      parts.push(...badge.xml);
      itemY += badge.height + 4;
    }
  }

  // Transitions over the four domains, which would hide them, and under the Confusion circle, which a diagonal one
  // passes behind.
  const placed = placeTransitions(chart.transitions, regions.confusion);
  for (const { p1, p2, label } of placed) {
    parts.push(
      connector(nextId(), scalePt(p1.x, s), scalePt(p1.y, s), scalePt(p2.x, s), scalePt(p2.y, s), ARROW_COLOR, scaledLineWidthEmu(12700, s), 'solid', 'none', 'sm', 'triangle', 'sm'),
    );
    if (label) {
      parts.push(
        textBoxLines(nextId(), scalePt(label.x, s), scalePt(label.y, s), scalePt(label.w, s), scalePt(LABEL_H, s), [label.text], scaledFontSizeHalfPt(TRANSITION_LABEL_SIZE_HALFPT, s), {
          align: 'ctr',
          color: ARROW_COLOR,
        }),
      );
    }
  }

  // Confusion: a small center ellipse, items capped at 3 with a "+N more"
  // overflow badge — both behaviors sourced directly from the docs.
  const confusion = regions.confusion;
  parts.push(
    ellipse(nextId(), scalePt(confusion.cx - CONFUSION_R, s), scalePt(confusion.cy - CONFUSION_R, s), scalePt(CONFUSION_R * 2, s), scalePt(CONFUSION_R * 2, s), DOMAIN_FILL.confusion, GRID_BORDER),
  );
  parts.push(
    textBoxLines(nextId(), scalePt(confusion.cx - CONFUSION_R + 4, s), scalePt(confusion.cy - CONFUSION_R + 4, s), scalePt(CONFUSION_R * 2 - 8, s), scalePt(16, s), [DOMAIN_LABEL.confusion], scaledFontSizeHalfPt(16, s), {
      bold: true,
      align: 'ctr',
      color: '404040',
    }),
  );
  const confusionItems = chart.items.confusion;
  const shown = confusionItems.slice(0, 3);
  const overflow = confusionItems.length - shown.length;
  let confusionItemY = confusion.cy - CONFUSION_R + 22;
  for (const item of shown) {
    const badge = itemBadge(nextId, item, confusion.cx - CONFUSION_R + 8, confusionItemY, s);
    parts.push(...badge.xml);
    confusionItemY += badge.height + 3;
  }
  if (overflow > 0) {
    const badge = itemBadge(nextId, `+${overflow} more`, confusion.cx - CONFUSION_R + 8, confusionItemY, s);
    parts.push(...badge.xml);
  }

  const content = parts.join('\n');
  const docPrId = nextId();
  return wrapDrawingCanvas(content, canvasW, canvasH, docPrId, chart.title ?? 'Cynefin framework', options);
}
