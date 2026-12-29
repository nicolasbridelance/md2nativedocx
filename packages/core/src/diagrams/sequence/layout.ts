/**
 * Where everything of a sequence diagram goes: the columns (participants and their lifelines), then the items
 * stacked top to bottom in source order.
 *
 * Shared by the Word translator (`translator.ts`) and the draw.io one (`drawio-translator.ts`), which draw the
 * same placement (ADR 0020). Column spacing is derived from label widths with a simple per-gap rule rather than
 * Mermaid's own algorithm. All positions are in logical px, the drawing's top-left corner at 0,0.
 */

import type { SequenceDiagram, SequenceHead, SequenceItem } from './types.js';
import { estimateTextWidth } from '../../layout/layout.js';
import { wrapText } from '../../translator/boxes.js';
import { GLYPH_BAND, glyph, glyphKind, type Glyph } from './participant-glyph.js';

const PAD = 20;
/** Text sizes: participants, messages and group titles; block tags, guards and notes. */
export const FONT = 11;
export const SMALL = 10;
/** Line heights: messages and group titles; participants; notes. */
export const LINE_H = 15;
const NOTE_W = 130;
const BAR_W = 10;
const GAP_MIN = 140;
const MSG_MAX_W = 240;
/** How far a `collections` box's back copy sits from its front one. */
export const STACK = 6;
/** Space between a participant group's band and the heads inside it. */
const BAND_M = 12;
/** Radius of a central connection's dot. */
export const DOT_R = 5;
/** A self-message's loop: how far it reaches right of the lifeline, and its height. */
export const SELF_LOOP_W = 30;
export const SELF_LOOP_H = 20;

/** A participant's column. */
export interface SequenceColumn {
  /** Its lifeline's x. */
  cx: number;
  /** Its head's width, height and top; the head is centred on the lifeline. */
  headW: number;
  headH: number;
  top: number;
  /** Its label, wrapped to the head. */
  lines: string[];
  /** The symbol its head is drawn as, above the label; absent for a box. */
  glyph?: Glyph;
  /** Where its lifeline stops; `destroyed` when a `destroy` ended it there. */
  end: number;
  destroyed: boolean;
  /** Activations still open at the end of the diagram. */
  openBars: SequenceBar[];
}

/** An activation on a lifeline. */
export interface SequenceBar {
  type: 'bar';
  /** Unique in the diagram, from 1. */
  id: number;
  participant: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SequenceNote {
  type: 'note';
  /** The columns it is over, or beside (the same twice). */
  from: number;
  to: number;
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
}

/** A block (`loop`, `alt`...), or the tinted background of a `rect`. */
export interface SequenceFrame {
  type: 'frame';
  /** Its number among the diagram's blocks, from 1, in the order they open. */
  index: number;
  kind: string;
  label: string;
  color?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Width of the tag holding its kind. */
  tagW: number;
  /** Its `else` / `and` / `option` lines. */
  dividers: Array<{ y: number; label: string }>;
}

export interface SequenceMessage {
  type: 'message';
  /** Columns of the sender and the receiver; the same for a self-message. */
  from: number;
  to: number;
  self: boolean;
  /** 1 towards the right, -1 towards the left. */
  dir: 1 | -1;
  /** The activation it leaves or reaches, when it does ({@link SequenceBar.id}). */
  fromBar?: number;
  toBar?: number;
  /** Its arrow's ends; for a self-message, both where its loop leaves and joins the lifeline. */
  x1: number;
  x2: number;
  /** The arrow's height; a self-message's loop starts there and ends {@link SELF_LOOP_H} lower. */
  y: number;
  /** Whether it creates its receiver: it ends on the receiver's head. */
  created: boolean;
  dashed: boolean;
  head: SequenceHead;
  both: boolean;
  /** A dot on the lifeline at the sender's or the receiver's end (a central connection). */
  dotFrom: boolean;
  dotTo: boolean;
  /** Its text, above the arrow or right of the loop. */
  text: { x: number; y: number; w: number; lines: string[] };
  /** Its `autonumber` badge, centred on the arrow at `x`. */
  number?: { value: number; x: number };
}

/** The cross ending a destroyed participant's lifeline. */
export interface SequenceEnd {
  type: 'end';
  participant: number;
  x: number;
  y: number;
}

export type SequenceElement = SequenceBar | SequenceNote | SequenceFrame | SequenceMessage | SequenceEnd;

/** The band behind a participant group (`box`). */
export interface SequenceBand {
  /** The first and last columns it spans. */
  lo: number;
  hi: number;
  x: number;
  y: number;
  w: number;
  h: number;
  title: string[];
  /** Its fill as written, bare 6-digit hex; absent for an outline. */
  color?: string;
}

/** A placed sequence diagram. */
export interface SequenceLayout {
  width: number;
  height: number;
  columns: SequenceColumn[];
  bands: SequenceBand[];
  /** What the items draw, in the order it is completed (a block after what it holds). */
  elements: SequenceElement[];
  /** Top of the second row of heads, under the lifelines, for an output that repeats them there. */
  bottomHeads: number;
}

/** Whether a colour is a bare 6-digit hex, the only form drawn. */
export const isHex = (v: string | undefined): v is string => v !== undefined && /^[0-9A-Fa-f]{6}$/.test(v);

interface OpenFrame {
  index: number;
  kind: string;
  label: string;
  startY: number;
  lo: number;
  hi: number;
  depth: number;
  color?: string;
  dividers: Array<{ y: number; label: string }>;
  /** Rightmost x its content reaches beyond the lifelines (a self-message's text, an inner frame). */
  right: number;
}

/** Width of the widest of `lines`. */
export const widest = (lines: string[], fontPx: number): number => Math.max(0, ...lines.map((l) => estimateTextWidth(l, fontPx)));

/**
 * Place a sequence diagram (at least one participant). `fontWidth` is how much wider the output's font is than
 * the one `estimateTextWidth` is calibrated on: 1 for Word.
 */
export function layoutSequence(ast: SequenceDiagram, fontWidth = 1): SequenceLayout {
  const n = ast.participants.length;
  const font = FONT * fontWidth;
  const small = SMALL * fontWidth;

  const idx = new Map(ast.participants.map((p, i) => [p.id, i] as const));
  const at = (id: string): number => idx.get(id) ?? 0;

  // Participant heads: widths from their labels; a box holds its label, a symbol (stick figure, boundary...)
  // stands above it. Heads share the band of the tallest; each sits on the lifeline's top end.
  const bw = ast.participants.map((p) => Math.min(180, Math.max(90, widest(wrapText(p.label, font, 160), font) + 24)));
  const boxLines = ast.participants.map((p, i) => wrapText(p.label, font, (bw[i] as number) - 12).slice(0, 3));
  const glyphs: Array<Glyph | undefined> = ast.participants.map((p) => {
    const kind = glyphKind(p);
    return kind ? glyph(kind) : undefined;
  });
  const headH = boxLines.map((l, i) => (glyphs[i] ? GLYPH_BAND + 4 + l.length * 14 : Math.max(34, l.length * 14 + 14) + (ast.participants[i]?.kind === 'collections' ? STACK : 0)));
  const boxH = Math.max(...headH);
  /** Where in its head a creating message points: a symbol's middle, a box's middle. */
  const headAnchor = (i: number): number => {
    const g = glyphs[i];
    return g ? GLYPH_BAND - g.h / 2 : (headH[i] as number) / 2;
  };
  /** Horizontal reach of a head from its lifeline, toward a message arriving from the left (`dir` 1) or the right. */
  const headReach = (i: number, dir: number): number => {
    const g = glyphs[i];
    if (!g) return (bw[i] as number) / 2;
    return dir > 0 ? g.axis : g.w - g.axis;
  };

  const msgLines = (text: string, maxW: number): string[] => (text === '' ? [] : wrapText(text, font, maxW).slice(0, 5));

  // Horizontal gaps between adjacent lifelines: label widths, then message / note demands.
  const gap: number[] = [];
  for (let i = 0; i < n - 1; i++) gap.push(Math.max(GAP_MIN, (bw[i] as number) / 2 + (bw[i + 1] as number) / 2 + 20));
  let leftNeed = (bw[0] as number) / 2;
  let rightNeed = (bw[n - 1] as number) / 2;
  for (const item of ast.items) {
    if (item.type === 'message') {
      const a = at(item.from);
      const b = at(item.to);
      if (a === b) {
        const w = widest(msgLines(item.text, 160), font) + 60;
        if (a < n - 1) gap[a] = Math.max(gap[a] as number, w);
        else rightNeed = Math.max(rightNeed, w);
      } else {
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        const need = (widest(msgLines(item.text, MSG_MAX_W), font) + 40) / (hi - lo);
        for (let g = lo; g < hi; g++) gap[g] = Math.max(gap[g] as number, need);
      }
    } else if (item.type === 'note') {
      const i = at(item.actors[0] ?? '');
      if (item.placement === 'right') {
        if (i < n - 1) gap[i] = Math.max(gap[i] as number, NOTE_W + 30);
        else rightNeed = Math.max(rightNeed, NOTE_W + 20);
      } else if (item.placement === 'left') {
        if (i > 0) gap[i - 1] = Math.max(gap[i - 1] as number, NOTE_W + 30);
        else leftNeed = Math.max(leftNeed, NOTE_W + 20);
      } else if (i === 0) leftNeed = Math.max(leftNeed, NOTE_W / 2);
      else if (i === n - 1) rightNeed = Math.max(rightNeed, NOTE_W / 2);
    }
  }
  // Participant groups (`box`): the columns each spans, its title, and how far its band reaches past the
  // outer lifelines; a title wider than its columns widens the band evenly. Gaps then keep neighbouring
  // bands (or a band and a lone head) apart.
  const bands = (ast.boxes ?? []).flatMap((b) => {
    const cols = b.participants.map((id) => idx.get(id)).filter((i): i is number => i !== undefined);
    if (cols.length === 0) return [];
    const lo = Math.min(...cols);
    const hi = Math.max(...cols);
    let inner = (bw[lo] as number) / 2 + (bw[hi] as number) / 2 + 2 * BAND_M;
    for (let g = lo; g < hi; g++) inner += gap[g] as number;
    const title = b.label === '' ? [] : wrapText(b.label, font, Math.max(inner - 16, 160)).slice(0, 3);
    const extra = Math.max(0, (widest(title, font) + 16 - inner) / 2);
    return [{ lo, hi, title, color: isHex(b.color) ? b.color : undefined, left: (bw[lo] as number) / 2 + BAND_M + extra, right: (bw[hi] as number) / 2 + BAND_M + extra }];
  });
  const reachRight = (i: number): number => bands.find((b) => b.hi === i)?.right ?? (bw[i] as number) / 2;
  const reachLeft = (i: number): number => bands.find((b) => b.lo === i)?.left ?? (bw[i] as number) / 2;
  for (const b of bands) {
    if (b.lo > 0) gap[b.lo - 1] = Math.max(gap[b.lo - 1] as number, reachRight(b.lo - 1) + b.left + 10);
    else leftNeed = Math.max(leftNeed, b.left);
    if (b.hi < n - 1) gap[b.hi] = Math.max(gap[b.hi] as number, b.right + reachLeft(b.hi + 1) + 10);
    else rightNeed = Math.max(rightNeed, b.right);
  }
  const bandTitleH = bands.length === 0 ? 0 : Math.max(0, ...bands.map((b) => b.title.length)) * LINE_H + 10;

  const cx: number[] = [PAD + leftNeed];
  for (let i = 1; i < n; i++) cx.push((cx[i - 1] as number) + (gap[i - 1] as number));
  const W = (cx[n - 1] as number) + rightNeed + PAD;

  // Which participants each block touches (so its frame spans only those).
  const spans = new Map<number, { lo: number; hi: number }>();
  const open: number[] = [];
  ast.items.forEach((item, k) => {
    if (item.type === 'blockStart') {
      open.push(k);
      spans.set(k, { lo: n, hi: -1 });
    } else if (item.type === 'blockEnd') {
      open.pop();
    } else if (item.type === 'message' || item.type === 'note') {
      const ids = item.type === 'message' ? [item.from, item.to] : item.actors;
      for (const s of open) {
        const sp = spans.get(s) as { lo: number; hi: number };
        for (const id of ids) {
          sp.lo = Math.min(sp.lo, at(id));
          sp.hi = Math.max(sp.hi, at(id));
        }
      }
    }
  });

  const elements: SequenceElement[] = [];
  const titleH = ast.title ? 30 : 0;
  const bandTop = titleH + PAD / 2;
  const topY = bandTop + bandTitleH;
  let y = topY + boxH + 24;

  const starts: Array<Array<{ id: number; y: number }>> = ast.participants.map(() => []);
  let barCount = 0;
  const openBar = (i: number, from: number): void => void starts[i]?.push({ id: ++barCount, y: from });
  const frames: OpenFrame[] = [];
  let frameCount = 0;
  const createTop = new Map<number, number>();
  const destroyAt = new Map<number, number>();
  const pendingCreate = new Set<number>();
  const pendingDestroy = new Set<number>();
  const barX = (i: number, level: number): number => (cx[i] as number) - BAR_W / 2 + level * 4;
  const closeBar = (i: number, endY: number): void => {
    const start = starts[i]?.pop();
    if (start === undefined) return;
    const level = starts[i]?.length ?? 0;
    elements.push({ type: 'bar', id: start.id, participant: i, x: barX(i, level), y: start.y, w: BAR_W, h: Math.max(6, endY - start.y) });
  };
  const edge = (i: number): number => ((starts[i]?.length ?? 0) > 0 ? BAR_W / 2 + ((starts[i]?.length ?? 1) - 1) * 4 : 0);

  /** The activation a message's end touches: the innermost open one, unless a dot or a head is there instead. */
  const barOf = <K extends 'fromBar' | 'toBar'>(key: K, i: number, instead: boolean): Partial<Record<K, number>> => {
    const top = starts[i]?.[(starts[i]?.length ?? 0) - 1];
    return top === undefined || instead ? {} : ({ [key]: top.id } as Partial<Record<K, number>>);
  };

  const closeFrame = (): void => {
    const f = frames.pop() as OpenFrame;
    const x0 = (cx[f.lo] as number) - 36 + f.depth * 6;
    const x1 = Math.max((cx[f.hi] as number) + 36 - f.depth * 6, f.right);
    const h = y - f.startY;
    const parent = frames[frames.length - 1];
    if (parent) parent.right = Math.max(parent.right, x1 + 6);
    elements.push({ type: 'frame', index: f.index, kind: f.kind, label: f.label, ...(f.color === undefined ? {} : { color: f.color }), x: x0, y: f.startY, w: x1 - x0, h, tagW: widest([f.kind], small) + 16, dividers: f.dividers });
  };

  ast.items.forEach((item: SequenceItem, k) => {
    switch (item.type) {
      case 'create':
        pendingCreate.add(at(item.actor));
        break;
      case 'destroy':
        pendingDestroy.add(at(item.actor));
        break;
      case 'activate':
        openBar(at(item.actor), y);
        break;
      case 'deactivate':
        closeBar(at(item.actor), Math.max(y - 8, (starts[at(item.actor)]?.[(starts[at(item.actor)]?.length ?? 1) - 1]?.y ?? 0) + 6));
        break;
      case 'note': {
        const i = at(item.actors[0] ?? '');
        const j = item.placement === 'over' && item.actors[1] !== undefined ? at(item.actors[1]) : i;
        const w = item.placement === 'over' ? Math.max(NOTE_W, Math.abs((cx[j] as number) - (cx[i] as number)) + 20) : NOTE_W;
        const x = item.placement === 'left' ? (cx[i] as number) - 10 - w : item.placement === 'right' ? (cx[i] as number) + 10 : Math.min(cx[i] as number, cx[j] as number) - (w - Math.abs((cx[j] as number) - (cx[i] as number))) / 2;
        const lines = wrapText(item.text, small, w - 12).slice(0, 8);
        const h = Math.max(1, lines.length) * 12 + 10;
        elements.push({ type: 'note', from: Math.min(i, j), to: Math.max(i, j), x, y, w, h, lines });
        y += h + 10;
        break;
      }
      case 'blockStart': {
        const sp = spans.get(k) as { lo: number; hi: number };
        const empty = sp.hi < 0;
        frames.push({ index: ++frameCount, kind: item.kind, label: item.label, startY: y, lo: empty ? 0 : sp.lo, hi: empty ? n - 1 : sp.hi, depth: frames.length, color: item.color, dividers: [], right: -Infinity });
        y += item.kind === 'rect' ? 8 : 26;
        break;
      }
      case 'blockElse':
        frames[frames.length - 1]?.dividers.push({ y: y + 2, label: item.label });
        y += 24;
        break;
      case 'blockEnd':
        if (frames.length > 0) {
          closeFrame();
          y += 14;
        }
        break;
      case 'message': {
        const a = at(item.from);
        const b = at(item.to);
        const self = a === b;
        const dir = b >= a ? 1 : -1;
        const lines = msgLines(item.text, self ? 160 : Math.min(MSG_MAX_W, Math.max(100, Math.abs((cx[b] as number) - (cx[a] as number)) - 20)));
        const textH = lines.length * LINE_H;
        const arrowY = y + textH + 8;
        if (item.activate) openBar(b, arrowY);
        const created = pendingCreate.has(b) && !self;
        if (created) {
          createTop.set(b, arrowY - headAnchor(b));
          pendingCreate.delete(b);
        }
        // A central connection's dot sits on the lifeline itself; the arrow stops at its rim.
        const dotFrom = item.central === 'from' || item.central === 'both';
        const dotTo = (item.central === 'to' || item.central === 'both') && !created;
        const xFrom = (cx[a] as number) + dir * (dotFrom ? DOT_R : edge(a));
        const xTo = created ? (cx[b] as number) - dir * headReach(b, dir) : (cx[b] as number) - dir * (dotTo ? DOT_R : edge(b));
        // A self-message's text sits right of its loop; another's is centred on its arrow, and a short arrow (e.g.
        // to a late-created box) must not clip it: the text box is widened around the midpoint.
        const x0 = (cx[a] as number) + edge(a);
        const textW = self ? widest(lines, font) + 4 : Math.max(Math.abs(xTo - xFrom) - 8, widest(lines, font) + 8);
        const textX = self ? x0 + SELF_LOOP_W + 6 : (xFrom + xTo) / 2 - textW / 2;
        // The enclosing frames widen to hold the text, which sits right of the loop.
        if (self && lines.length > 0) for (const f of frames) f.right = Math.max(f.right, textX + textW + 8);
        elements.push({
          type: 'message',
          from: a,
          to: b,
          self,
          dir,
          ...barOf('fromBar', a, dotFrom),
          ...barOf('toBar', b, dotTo || created),
          x1: self ? x0 : xFrom,
          x2: self ? x0 : xTo,
          y: arrowY,
          created,
          dashed: item.dashed,
          head: item.head,
          both: item.both,
          dotFrom,
          dotTo,
          text: { x: textX, y, w: textW, lines },
          // Clear of a central connection's dot, or of an arrowhead, at the sender.
          ...(item.number === undefined ? {} : { number: { value: item.number, x: self ? xFrom + 8 : xFrom + dir * (item.both ? 22 : dotFrom ? 14 : 10) } }),
        });
        if (item.deactivate) closeBar(a, arrowY);
        for (const who of [a, b]) {
          if (pendingDestroy.has(who)) {
            destroyAt.set(who, arrowY);
            pendingDestroy.delete(who);
            elements.push({ type: 'end', participant: who, x: cx[who] as number, y: arrowY });
          }
        }
        y = Math.max(self ? arrowY + SELF_LOOP_H + 14 : arrowY + 14, created ? arrowY - headAnchor(b) + (headH[b] as number) + 8 : 0);
        break;
      }
    }
  });
  while (frames.length > 0) closeFrame();

  const bottomY = y + 6;
  const bandBottom = bottomY + boxH + (bands.length > 0 ? 8 : 0);
  const H = bandBottom + PAD;

  return {
    width: W,
    height: H,
    columns: ast.participants.map((_, i) => {
      const g = glyphs[i];
      return {
        cx: cx[i] as number,
        headW: bw[i] as number,
        headH: headH[i] as number,
        // At the top, every head ends where the lifelines start; a late-created one where its message points.
        top: createTop.get(i) ?? topY + boxH - (headH[i] as number),
        lines: boxLines[i] as string[],
        ...(g ? { glyph: g } : {}),
        end: destroyAt.get(i) ?? bottomY,
        destroyed: destroyAt.has(i),
        openBars: (starts[i] ?? []).map((start) => ({ type: 'bar' as const, id: start.id, participant: i, x: barX(i, 0), y: start.y, w: BAR_W, h: Math.max(6, bottomY - 10 - start.y) })),
      };
    }),
    bands: bands.map((b) => {
      const x = (cx[b.lo] as number) - b.left;
      return { lo: b.lo, hi: b.hi, x, y: bandTop, w: (cx[b.hi] as number) + b.right - x, h: bandBottom - bandTop, title: b.title, ...(b.color === undefined ? {} : { color: b.color }) };
    }),
    elements,
    bottomHeads: bottomY,
  };
}
