/**
 * A sequence diagram (Mermaid, PlantUML or ZenUML) -> one draw.io page (`mxGraphModel`), for a `.drawio` file
 * (ADR 0020).
 *
 * The placement is the Word output's (`./layout.ts`), the texts measured in draw.io's fonts. What is written is
 * what draw.io's own UML palette makes, so the page edits like one drawn by hand in draw.io:
 *
 * - A participant is a `umlLifeline`: its head and its dashed line in one cell, the head a box, or draw.io's
 *   symbol for an actor, a boundary, a control, an entity or a database. Moved, it takes along its activations,
 *   its notes and every message attached to it. The heads Mermaid repeats at the bottom are not written: they
 *   would be a second name to keep up to date.
 * - An activation is a bar inside its lifeline. A message is an edge attached to the bar or the lifeline at its
 *   own height, its text above it, its `autonumber` badge riding on it. A self-message is an edge of its
 *   lifeline's own, so its loop moves with it.
 * - A block (`loop`, `alt`...) is a `umlFrame` holding its guards and dividers, a `rect` a tinted rectangle, a
 *   participant group a container of its lifelines, a destroyed participant ends on `umlDestroy`.
 *
 * Security (AGENTS.md rules 2 and 3, ADR 0020 "Sécurité"): every text from the source goes through
 * `drawio-cells.ts`, escaped as HTML and again for its attribute; styles come from this file, the only values
 * from the source in a style being colours, through `validateHexColor`; ids are generated here.
 */

import { validateHexColor } from '../../translator/xml-escape.js';
import { tint } from '../../translator/boxes.js';
import { edge, edgeBadge, graphModel, linesHtml, px, textHtml, vertex, type CellBox } from '../../translator/drawio-cells.js';
import { glyphKind, type GlyphKind } from './participant-glyph.js';
import {
  DOT_R,
  FONT,
  layoutSequence,
  LINE_H,
  SELF_LOOP_H,
  SELF_LOOP_W,
  SMALL,
  type SequenceBar,
  type SequenceColumn,
  type SequenceFrame,
  type SequenceMessage,
} from './layout.js';
import type { SequenceDiagram, SequenceHead, SequenceParticipant } from './types.js';

/** The Word output's colours, so a sequence diagram looks the same in both. */
const INK = '333333';
const MESSAGE_LINE = '595959';
const PART_FILL = 'ECECFF';
const PART_LINE = '9370DB';
const BAR_FILL = 'F2F2F2';
const NOTE_FILL = 'FFF2A8';
const NOTE_LINE = 'BFA900';
const FRAME_LINE = '7F7F7F';
const FRAME_TAG = 'E6E6E6';
const RECT_FILL = 'EFEFEF';
const BAND_LINE = 'BFBFBF';
/** How far a group's or a `rect`'s colour is lightened, as in Word. */
const TINT = 0.55;

/** draw.io's default font is wider than the one text is measured in by about this much, as for class diagrams. */
const DRAWIO_FONT_WIDTH = 1.12;

/** What draw.io draws at the head of a lifeline for each symbol. */
const HEAD_BY_GLYPH: Readonly<Record<GlyphKind, string>> = {
  actor: 'umlActor',
  boundary: 'umlBoundary',
  control: 'umlControl',
  entity: 'umlEntity',
  // The cylinders draw.io offers elsewhere take their cap from `size`, which is the head's height here.
  database: 'datastore',
};

/** The end of a message at its receiver. */
const ARROW_BY_HEAD: Readonly<Record<SequenceHead, { arrow: string; fill: 0 | 1; size: number }>> = {
  none: { arrow: 'none', fill: 0, size: 0 },
  arrow: { arrow: 'block', fill: 1, size: 6 },
  open: { arrow: 'open', fill: 0, size: 6 },
  cross: { arrow: 'cross', fill: 0, size: 6 },
};

/** How far a participant group reaches below its lifelines. */
const BAND_FOOT = 10;
const BADGE_SIZE = 14;
/** Height of a block's tag, and of a guard's line. */
const TAG_H = 16;
const GUARD_H = 14;
/** Room around a divider's line, for it to be clicked. */
const DIVIDER_H = 8;

const join = (keys: readonly string[]): string => `${keys.join(';')};`;

/** A participant's cell: from the top of its head to the end of its lifeline, the line in its middle. `ground` is the colour behind it. */
function lifelineCell(participant: SequenceParticipant, column: SequenceColumn, ground: string): { box: CellBox; style: string } {
  const { glyph, cx, top, end } = column;
  const kind = glyphKind(participant);
  const keys = [
    'shape=umlLifeline',
    'perimeter=lifelinePerimeter',
    'html=1',
    'container=1',
    'dropTarget=0',
    'collapsible=0',
    'recursiveResize=0',
    'outlineConnect=0',
    'portConstraint=eastwest',
    `fillColor=#${PART_FILL}`,
    `strokeColor=#${PART_LINE}`,
    `fontColor=#${INK}`,
    `fontSize=${FONT}`,
  ];
  if (!glyph || !kind) {
    return { box: { x: cx - column.headW / 2, y: top, width: column.headW, height: end - top }, style: join([...keys, 'whiteSpace=wrap', `size=${px(column.headH)}`]) };
  }
  // The symbol at the head, its name under it, over the lifeline: its ground keeps the line off the text.
  const lineH = 14;
  const y = top + column.headH - column.lines.length * lineH - 4 - glyph.h;
  return {
    box: { x: cx - glyph.w / 2, y, width: glyph.w, height: end - y },
    style: join([...keys, `participant=${HEAD_BY_GLYPH[kind]}`, `size=${px(glyph.h)}`, 'verticalAlign=top', `spacingTop=${px(glyph.h)}`, `labelBackgroundColor=#${ground}`]),
  };
}

/** Where an edge is fixed on a cell: a share of its width, then px from there and from its top. */
interface Anchor {
  cell: string;
  x: number;
  dx: number;
  dy: number;
}

const anchorKeys = (end: 'exit' | 'entry', a: Anchor): string[] => [`${end}X=${a.x}`, `${end}Y=0`, `${end}Dx=${px(a.dx)}`, `${end}Dy=${px(a.dy)}`, `${end}Perimeter=0`];

/** What the messages are attached to: every lifeline's and every activation's cell, with its box on the page. */
interface Placed {
  lifelines: Array<{ id: string; box: CellBox }>;
  bars: Map<number, { id: string; bar: SequenceBar }>;
}

function messageCells(id: string, m: SequenceMessage, placed: Placed): string[] {
  const lifeline = (i: number, x: number, y: number): Anchor => {
    const { id: cell, box } = placed.lifelines[i]!;
    return { cell, x: 0.5, dx: x - (box.x + box.width / 2), dy: y - box.y };
  };
  const anchor = (i: number, bar: number | undefined, x: number, y: number): Anchor => {
    const at = bar === undefined ? undefined : placed.bars.get(bar);
    return at ? { cell: at.id, x: 0, dx: x - at.bar.x, dy: y - at.bar.y } : lifeline(i, x, y);
  };
  const end = ARROW_BY_HEAD[m.head];
  const keys = [
    'html=1',
    'rounded=0',
    `strokeColor=#${MESSAGE_LINE}`,
    `endArrow=${end.arrow}`,
    `endFill=${end.fill}`,
    `endSize=${end.size}`,
    // Arrowheads at both ends: the same at the sender's.
    ...(m.both ? [`startArrow=${end.arrow === 'none' ? 'block' : end.arrow}`, `startFill=${end.arrow === 'none' ? 1 : end.fill}`, 'startSize=6'] : ['startArrow=none']),
    `fontColor=#${INK}`,
    `fontSize=${FONT}`,
    'labelBackgroundColor=none',
  ];
  if (m.dashed) keys.push('dashed=1');
  const label = linesHtml(m.text.lines);
  const badge = (parent: string): string[] =>
    m.number === undefined
      ? []
      : [
          edgeBadge(
            `${id}n`,
            parent,
            textHtml(String(m.number.value)),
            `ellipse;html=1;fillColor=#${INK};strokeColor=none;fontColor=#FFFFFF;fontSize=8;fontStyle=1;spacing=0;`,
            BADGE_SIZE,
            { x: m.number.x - m.x1 - BADGE_SIZE / 2, y: -BADGE_SIZE / 2 },
          ),
        ];

  if (m.self) {
    // An edge of the lifeline's, its bends in the lifeline's coordinates: they move with it.
    const from = lifeline(m.from, m.x1, m.y);
    const to = lifeline(m.from, m.x2, m.y + SELF_LOOP_H);
    const { box } = placed.lifelines[m.from]!;
    const right = m.x1 + SELF_LOOP_W - box.x;
    const style = join([...keys, 'align=left', 'verticalAlign=middle', ...anchorKeys('exit', from), ...anchorKeys('entry', to)]);
    const points = [
      { x: right, y: m.y - box.y },
      { x: right, y: m.y + SELF_LOOP_H - box.y },
    ];
    const textMiddle = m.text.y + (m.text.lines.length * LINE_H) / 2;
    const offset = { x: m.text.x - (m.x1 + SELF_LOOP_W), y: textMiddle - (m.y + SELF_LOOP_H / 2) };
    return [edge(id, from.cell, label, style, from.cell, from.cell, points, undefined, offset), ...badge(id)];
  }
  const from = anchor(m.from, m.fromBar, m.x1, m.y);
  // A created participant is reached on its head's side; any other on its lifeline or its activation.
  const to = m.created ? { ...lifeline(m.to, 0, m.y), x: m.dir === 1 ? 0 : 1, dx: 0 } : anchor(m.to, m.toBar, m.x2, m.y);
  const style = join([...keys, 'align=center', 'verticalAlign=bottom', ...anchorKeys('exit', from), ...anchorKeys('entry', to)]);
  return [edge(id, '1', label, style, from.cell, to.cell, [], undefined, { x: 0, y: -4 }), ...badge(id)];
}

/** A block's frame with its guard, and its dividers with theirs, children of it. */
function frameCells(id: string, f: SequenceFrame): string[] {
  const guard = (guardId: string, label: string, x: number, y: number): string =>
    vertex(
      guardId,
      id,
      textHtml(`[${label}]`),
      `text;html=1;align=left;verticalAlign=middle;spacing=0;fillColor=none;strokeColor=none;fontColor=#${INK};fontSize=${SMALL};`,
      { x, y, width: Math.max(10, f.w - x - 6), height: GUARD_H },
      ' connectable="0"',
    );
  const cells = [
    vertex(
      id,
      '1',
      textHtml(f.kind),
      `shape=umlFrame;html=1;pointerEvents=0;recursiveResize=0;collapsible=0;width=${px(f.tagW)};height=${TAG_H};fillColor=#${FRAME_TAG};swimlaneFillColor=none;strokeColor=#${FRAME_LINE};fontColor=#${INK};fontSize=${SMALL};fontStyle=1;`,
      { x: f.x, y: f.y, width: f.w, height: f.h },
      ' connectable="0"',
    ),
  ];
  if (f.label) cells.push(guard(`${id}g`, f.label, f.tagW + 6, 1));
  f.dividers.forEach((d, k) => {
    const y = d.y - f.y;
    cells.push(
      vertex(`${id}d${k + 1}`, id, '', `line;html=1;strokeWidth=1;dashed=1;fillColor=none;strokeColor=#${FRAME_LINE};`, { x: 0, y: y - DIVIDER_H / 2, width: f.w, height: DIVIDER_H }, ' connectable="0"'),
    );
    if (d.label) cells.push(guard(`${id}g${k + 1}`, d.label, 6, y + 2));
  });
  return cells;
}

/**
 * Translate a sequence diagram into one draw.io `mxGraphModel`, or `undefined` when it has no participant (the
 * caller then writes a note page, as the Word output writes a note). What cannot be drawn exactly is appended to
 * `warnings`.
 *
 * @throws {RangeError} on a non-finite coordinate, which would be an internal error of the layout.
 */
export function translateSequenceToDrawio(ast: SequenceDiagram, warnings: string[]): string | undefined {
  if (ast.participants.length === 0) return undefined;
  const layout = layoutSequence(ast, DRAWIO_FONT_WIDTH);
  const { columns, elements } = layout;

  const unlike = [...new Set(ast.participants.flatMap((p) => (p.kind === 'collections' || p.kind === 'queue' ? [p.kind] : [])))];
  if (unlike.length > 0) warnings.push(`draw.io has no ${unlike.join(' or ')} head for a lifeline: drawn as a box.`);

  // Cell ids are generated here, never taken from the source: `0` and `1` are draw.io's root and layer.
  const cells: string[] = [];
  const text = (id: string, lines: string[], style: string, box: CellBox): void => {
    cells.push(vertex(id, '1', linesHtml(lines), `text;html=1;align=center;verticalAlign=middle;fillColor=none;strokeColor=none;fontColor=#${INK};${style}`, box));
  };
  if (ast.title) text('title', [ast.title], `fontStyle=1;fontSize=${FONT + 3};`, { x: 0, y: 6, width: layout.width, height: 18 });

  const frames = elements.filter((e) => e.type === 'frame');
  const backgrounds = frames.filter((f) => f.kind === 'rect');

  // Participant groups at the back, each the container of its lifelines. With a `rect` as well, whose tint goes
  // between the group and the lifelines, the lifelines stay on the page: a container's contents are drawn with it.
  const bandOf = new Map<number, { id: string; box: CellBox; fill: string }>();
  layout.bands.forEach((b, i) => {
    const id = `g${i + 1}`;
    // Down to the lifelines' ends: there are no second heads below them to hold.
    const box = { x: b.x, y: b.y, width: b.w, height: layout.bottomHeads + BAND_FOOT - b.y };
    const fill = b.color === undefined ? undefined : tint(validateHexColor(b.color, RECT_FILL), TINT);
    const look = fill === undefined ? `fillColor=none;strokeColor=#${BAND_LINE};` : `fillColor=#${fill};strokeColor=none;`;
    cells.push(vertex(id, '1', linesHtml(b.title), `rounded=0;whiteSpace=wrap;html=1;container=1;collapsible=0;recursiveResize=0;verticalAlign=top;align=center;fontColor=#${INK};fontSize=${FONT};${look}`, box));
    for (let c = b.lo; c <= b.hi; c++) bandOf.set(c, { id, box, fill: fill ?? 'FFFFFF' });
  });

  // Outer backgrounds first: a block is listed after what it holds.
  [...backgrounds].reverse().forEach((f, i) => {
    const fill = f.color === undefined ? RECT_FILL : tint(validateHexColor(f.color, RECT_FILL), TINT);
    cells.push(vertex(`k${i + 1}`, '1', '', `rounded=0;html=1;fillColor=#${fill};strokeColor=none;pointerEvents=0;`, { x: f.x, y: f.y, width: f.w, height: f.h }));
  });

  // Lifelines, each with its activations, a nested one over the one around it.
  const lifelines: Placed['lifelines'] = [];
  const bars: Placed['bars'] = new Map();
  const allBars = [...elements.filter((e) => e.type === 'bar'), ...columns.flatMap((c) => c.openBars)].sort((a, b) => a.id - b.id);
  ast.participants.forEach((p, i) => {
    const column = columns[i]!;
    const { box, style } = lifelineCell(p, column, bandOf.get(i)?.fill ?? 'FFFFFF');
    const id = `p${i + 1}`;
    const band = backgrounds.length === 0 ? bandOf.get(i) : undefined;
    lifelines.push({ id, box });
    cells.push(vertex(id, band?.id ?? '1', linesHtml(column.lines), style, band ? { ...box, x: box.x - band.box.x, y: box.y - band.box.y } : box));
    for (const bar of allBars) {
      if (bar.participant !== i) continue;
      const barId = `b${bar.id}`;
      bars.set(bar.id, { id: barId, bar });
      cells.push(
        vertex(barId, id, '', `html=1;points=[[0,0,0,0,5],[0,1,0,0,-5],[1,0,0,0,5],[1,1,0,0,-5]];perimeter=orthogonalPerimeter;outlineConnect=0;targetShapes=umlLifeline;portConstraint=eastwest;fillColor=#${BAR_FILL};strokeColor=#${INK};`, {
          x: bar.x - box.x,
          y: bar.y - box.y,
          width: bar.w,
          height: bar.h,
        }),
      );
    }
  });
  /** A small shape on a lifeline, centred at a point of it. */
  const onLifeline = (id: string, participant: number, x: number, y: number, size: number, style: string): void => {
    const { id: parent, box } = lifelines[participant]!;
    cells.push(vertex(id, parent, '', style, { x: x - size / 2 - box.x, y: y - size / 2 - box.y, width: size, height: size }, ' connectable="0"'));
  };

  frames.filter((f) => f.kind !== 'rect').reverse().forEach((f, i) => cells.push(...frameCells(`f${i + 1}`, f)));

  let notes = 0;
  let messages = 0;
  const messageXml: string[] = [];
  for (const e of elements) {
    if (e.type === 'note') {
      // Beside or over one participant, it is that lifeline's and moves with it; across several, the page's.
      const owner = e.from === e.to ? lifelines[e.from] : undefined;
      const origin = owner?.box ?? { x: 0, y: 0 };
      cells.push(
        vertex(
          `n${++notes}`,
          owner?.id ?? '1',
          linesHtml(e.lines),
          `shape=note;size=8;whiteSpace=wrap;html=1;align=left;verticalAlign=middle;spacingLeft=4;spacingRight=4;fillColor=#${NOTE_FILL};strokeColor=#${NOTE_LINE};fontColor=#${INK};fontSize=${SMALL};`,
          { x: e.x - origin.x, y: e.y - origin.y, width: e.w, height: e.h },
        ),
      );
    } else if (e.type === 'end') {
      onLifeline(`x${e.participant + 1}`, e.participant, e.x, e.y, 14, `shape=umlDestroy;html=1;strokeWidth=2;strokeColor=#${INK};`);
    } else if (e.type === 'message') {
      const id = `m${++messages}`;
      const dot = `ellipse;html=1;fillColor=#${INK};strokeColor=none;`;
      if (e.dotFrom) onLifeline(`${id}s`, e.from, columns[e.from]!.cx, e.y, 2 * DOT_R, dot);
      if (e.dotTo) onLifeline(`${id}t`, e.to, columns[e.to]!.cx, e.self ? e.y + SELF_LOOP_H : e.y, 2 * DOT_R, dot);
      messageXml.push(...messageCells(id, e, { lifelines, bars }));
    }
  }

  return graphModel([...cells, ...messageXml]);
}
