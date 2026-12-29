/**
 * OOXML translator for a Mermaid `sequenceDiagram` (Family E: lifeline layout,
 * calculated shapes on a `wpc:wpc` canvas). Participants are boxes across the
 * top and (unless destroyed) the bottom joined by dashed lifelines; items are
 * stacked top to bottom in source order: messages (solid/dashed, arrowhead /
 * cross / open, bidirectional, self-messages as a three-segment loop),
 * activation bars (nested ones offset), notes (left of / right of / over), block
 * frames (`loop`/`alt`/`opt`/`par`/`critical`/`break` with a tag, a condition
 * and dashed `else`/`and`/`option` dividers; `rect` is a tinted background),
 * `autonumber` badges and `create`/`destroy` (late box / lifeline-ending cross).
 * Where everything goes is `layout.ts`'s, shared with the draw.io output.
 * Differences from Mermaid: arrowhead variety is limited to what DrawingML line ends offer (a cross is drawn as two strokes,
 * the async open arrow as a small triangle). Participants are drawn as their
 * UML symbol (`participant-glyph.ts`): a box, a stick figure for an actor, the
 * boundary / control / entity circles, a database cylinder, a `collections`
 * stack, a `queue` lying cylinder. `box` groups are a band behind their
 * columns (tinted when coloured, else an outline) with the title on top; a
 * central connection `()` is a dot where the message meets the lifeline.
 * Half-arrows and theme styling are ignored.
 */

import type { SequenceDiagram, SequenceParticipant } from './types.js';
import { boxShape, noteParagraph, scalePt, tint } from '../../translator/boxes.js';
import {
  createIdAllocator,
  scaledExtent,
  scaledLineWidthEmu,
  wrapDrawingCanvas,
  type CanvasOptions,
} from '../../translator/canvas.js';
import { connector, ellipse, rect } from '../../translator/graph-shapes.js';
import { ShapeNames, type ShapeRole } from '../../translator/shape-names.js';
import { GLYPH_BAND, QUEUE_CAP, glyphShape, queueGlyph } from './participant-glyph.js';
import { DOT_R, FONT, layoutSequence, LINE_H, SELF_LOOP_H, SELF_LOOP_W, SMALL, STACK, type SequenceBar, type SequenceColumn, type SequenceFrame, type SequenceMessage } from './layout.js';

const INK = '333333';
const PART_FILL = 'ECECFF';
const PART_LINE = '9370DB';

/** The element a shape draws, for its name (`shape-names.ts`). */
type Drawn = readonly [key: string | number, role: ShapeRole];

/** Translate a parsed sequence diagram into a self-contained WordprocessingML paragraph. */
export function translateSequenceToOoxml(ast: SequenceDiagram, options: CanvasOptions = {}): string {
  const n = ast.participants.length;
  if (n === 0) return noteParagraph('A sequence diagram needs at least one participant to render.');

  const placed = layoutSequence(ast);
  const { width: W, height: H } = placed;

  // Draw layers, assembled bottom to top once the total height is known.
  const groups: string[] = [];
  const bg: string[] = [];
  const framesXml: string[] = [];
  // Block tags and guards (`alt`, `[paid]`, an `else` divider's `[failed]`) sit above the activation bars,
  // which would otherwise hide a guard that starts on a lifeline.
  const frameText: string[] = [];
  const lifelines: string[] = [];
  const bars: string[] = [];
  const notes: string[] = [];
  const msgs: string[] = [];
  const boxes: string[] = [];

  const nextId = createIdAllocator();
  const names = new ShapeNames();
  const named = (shape: string, of: Drawn | undefined): string => (of ? names.name(shape, of[0], of[1]) : shape);
  // Scale depends on the final height, which depends on this pass; the unscaled
  // draw calls are therefore deferred as closures over `emit`.
  const ops: Array<(emu: (v: number) => number, s: number, thin: number) => void> = [];
  const later = (fn: (emu: (v: number) => number, s: number, thin: number) => void): void => void ops.push(fn);

  const text = (layer: string[], x: number, y: number, w: number, lines: string[], opts: { align?: 'left' | 'center'; bold?: boolean; color?: string; fontPx?: number; italic?: boolean; lineH?: number; fill?: string; line?: string; of?: Drawn } = {}): void =>
    later((emu, s) => {
      layer.push(
        named(boxShape(nextId(), emu(x), emu(y), emu(w), emu(lines.length * (opts.lineH ?? LINE_H)), lines, { color: opts.color ?? INK, align: opts.align ?? 'center', bold: opts.bold, italic: opts.italic, noWrap: true, fill: opts.fill, line: opts.line }, opts.fontPx ?? FONT, s), opts.of),
      );
    });
  const line = (layer: string[], x1: number, y1: number, x2: number, y2: number, o: { color?: string; dash?: 'solid' | 'dash'; head?: 'none' | 'triangle'; headSize?: 'sm' | 'lg'; tail?: 'none' | 'triangle'; tailSize?: 'sm' | 'lg'; of?: Drawn } = {}): void =>
    later((emu, _s, thin) => {
      layer.push(named(connector(nextId(), emu(x1), emu(y1), emu(x2), emu(y2), o.color ?? '595959', thin, o.dash ?? 'solid', o.head ?? 'none', o.headSize ?? 'sm', o.tail ?? 'none', o.tailSize ?? 'sm'), o.of));
    });
  const box = (layer: string[], x: number, y: number, w: number, h: number, fill: string | undefined, stroke: string | undefined, name: string): void =>
    later((emu) => void layer.push(rect(nextId(), emu(x), emu(y), emu(w), emu(h), fill, stroke, name)));
  const cross = (layer: string[], x: number, y: number, r: number, of?: Drawn): void => {
    line(layer, x - r, y - r, x + r, y + r, { color: INK, of });
    line(layer, x - r, y + r, x + r, y - r, { color: INK, of });
  };

  if (ast.title) text(msgs, 0, 6, W, [ast.title], { bold: true, fontPx: FONT + 3, lineH: 18, of: [1, 'title'] });

  const drawBar = (b: SequenceBar): void => box(bars, b.x, b.y, b.w, b.h, 'F2F2F2', INK, 'Activation');

  const drawFrame = (f: SequenceFrame): void => {
    if (f.kind === 'rect') {
      box(bg, f.x, f.y, f.w, f.h, f.color ? tint(f.color, 0.55) : 'EFEFEF', undefined, 'Background');
      return;
    }
    box(framesXml, f.x, f.y, f.w, f.h, undefined, '7F7F7F', `Block ${f.kind}`);
    text(frameText, f.x, f.y, f.tagW, [f.kind], { fontPx: SMALL, bold: true, fill: 'E6E6E6', line: '7F7F7F', lineH: 16, of: [f.index, 'block kind'] });
    if (f.label) text(frameText, f.x + f.tagW + 6, f.y, f.w - f.tagW - 12, [`[${f.label}]`], { align: 'left', fontPx: SMALL, lineH: 16, of: [f.index, 'block'] });
    for (const [i, d] of f.dividers.entries()) {
      line(framesXml, f.x, d.y, f.x + f.w, d.y, { color: '7F7F7F', dash: 'dash' });
      if (d.label) text(frameText, f.x + 6, d.y + 2, f.w - 12, [`[${d.label}]`], { align: 'left', fontPx: SMALL, lineH: 14, of: [`${f.index}.${i + 1}`, 'block'] });
    }
  };

  let messageCount = 0;
  const drawMessage = (m: SequenceMessage): void => {
    const index = ++messageCount;
    const of: Drawn = [index, 'message arrow'];
    const dot = (x: number, at: number): void => later((emu) => void msgs.push(ellipse(nextId(), emu(x - DOT_R), emu(at - DOT_R), emu(2 * DOT_R), emu(2 * DOT_R), INK)));
    const cxFrom = placed.columns[m.from]!.cx;
    const cxTo = placed.columns[m.to]!.cx;
    const dash = m.dashed ? 'dash' : 'solid';
    const headKind = m.head === 'arrow' || m.head === 'open' ? 'triangle' : 'none';
    const headSize = m.head === 'open' ? 'sm' : 'lg';
    const endY = m.self ? m.y + SELF_LOOP_H : m.y;
    if (m.self) {
      const right = m.x1 + SELF_LOOP_W;
      line(msgs, m.x1, m.y, right, m.y, { dash, of });
      line(msgs, right, m.y, right, endY, { dash, of });
      line(msgs, right, endY, m.x2, endY, { dash, tail: headKind, tailSize: headSize, of });
      if (m.head === 'cross') cross(msgs, m.x2 + 4, endY, 4, of);
    } else {
      line(msgs, m.x1, m.y, m.x2, m.y, { dash, tail: headKind, tailSize: headSize, head: m.both ? 'triangle' : 'none', headSize, of });
      if (m.head === 'cross') cross(msgs, m.x2 - m.dir * 5, m.y, 4, of);
    }
    if (m.dotFrom) dot(cxFrom, m.y);
    if (m.dotTo) dot(cxTo, endY);
    if (m.text.lines.length > 0) text(msgs, m.text.x, m.text.y, m.text.w, m.text.lines, { ...(m.self ? { align: 'left' } : {}), of: [index, 'message'] });
    if (m.number) {
      const { value, x } = m.number;
      later((emu) => void msgs.push(ellipse(nextId(), emu(x - 7), emu(m.y - 7), emu(14), emu(14), INK)));
      text(msgs, x - 7, m.y - 7, 14, [String(value)], { bold: true, color: 'FFFFFF', fontPx: 8, lineH: 14, of: [index, 'message number'] });
    }
  };

  let noteCount = 0;
  for (const e of placed.elements) {
    switch (e.type) {
      case 'bar':
        drawBar(e);
        break;
      case 'note':
        box(notes, e.x, e.y, e.w, e.h, 'FFF2A8', 'BFA900', 'Note');
        text(notes, e.x + 6, e.y + 5, e.w - 12, e.lines, { align: 'left', fontPx: SMALL, lineH: 12, of: [++noteCount, 'note'] });
        break;
      case 'frame':
        drawFrame(e);
        break;
      case 'message':
        drawMessage(e);
        break;
      case 'end':
        cross(msgs, e.x, e.y, 7);
        break;
    }
  }

  for (const [i, b] of placed.bands.entries()) {
    box(groups, b.x, b.y, b.w, b.h, b.color ? tint(b.color, 0.55) : undefined, b.color ? undefined : 'BFBFBF', 'Participant group');
    if (b.title.length > 0) text(groups, b.x, b.y + 5, b.w, b.title, { of: [i + 1, 'participant group'] });
  }

  /** A participant's head (box, stacked boxes, queue or symbol and label) from `top` down. */
  const head = (p: SequenceParticipant, c: SequenceColumn, top: number, role: ShapeRole): void => {
    const of: Drawn = [p.id, role];
    const { headW: w, headH: h, lines, glyph: g } = c;
    const x = c.cx - w / 2;
    if (g) {
      const gx = c.cx - g.axis;
      const gy = top + GLYPH_BAND - g.h;
      later((emu, _s, thin) => void bg.push(glyphShape(nextId(), emu(gx), emu(gy), emu(g.w), emu(g.h), g, PART_FILL, PART_LINE, thin)));
      text(boxes, x, top + GLYPH_BAND + 4, w, lines, { lineH: 14, of });
      return;
    }
    if (p.kind === 'collections') {
      // Two boxes, the back one up and to the right: a stack of instances.
      box(bg, x + STACK, top, w - STACK, h - STACK, PART_FILL, PART_LINE, `Participant ${p.id}`);
      box(bg, x, top + STACK, w - STACK, h - STACK, PART_FILL, PART_LINE, `Participant ${p.id}`);
      text(boxes, x, top + STACK + (h - STACK - lines.length * 14) / 2, w - STACK, lines, { lineH: 14, of });
      return;
    }
    if (p.kind === 'queue') {
      // A cylinder lying on its side; the label is centred on its body, clear of the end cap.
      const drum = queueGlyph(w, h);
      later((emu, _s, thin) => void bg.push(glyphShape(nextId(), emu(x), emu(top), emu(w), emu(h), drum, PART_FILL, PART_LINE, thin)));
      text(boxes, x, top + (h - lines.length * 14) / 2, w - 2 * QUEUE_CAP, lines, { lineH: 14, of });
      return;
    }
    box(bg, x, top, w, h, PART_FILL, PART_LINE, `Participant ${p.id}`);
    text(boxes, x, top + (h - lines.length * 14) / 2, w, lines, { lineH: 14, of });
  };

  ast.participants.forEach((p, i) => {
    const c = placed.columns[i]!;
    head(p, c, c.top, 'participant');
    if (!c.destroyed) head(p, c, placed.bottomHeads, 'participant below');
    line(lifelines, c.cx, c.top + c.headH, c.cx, c.end, { color: '999999', dash: 'dash', of: [p.id, 'lifeline'] });
    c.openBars.forEach(drawBar);
  });

  const { scale: s } = scaledExtent(W, H, options);
  const emu = (v: number): number => scalePt(v, s);
  const thin = scaledLineWidthEmu(9525, s);
  for (const op of ops) op(emu, s, thin);
  return names.write(wrapDrawingCanvas([...groups, ...bg, ...framesXml, ...lifelines, ...bars, ...frameText, ...notes, ...msgs, ...boxes].join('\n'), W, H, nextId(), 'Sequence diagram', options));
}
