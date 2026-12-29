/**
 * OOXML translator for a Mermaid `stateDiagram`/`stateDiagram-v2` (Family B —
 * reuses Dagre for layout, same rationale as `../class-diagram/translator.ts`'s
 * module doc comment for why `dagre` is used directly rather than
 * `../../layout/layout.ts`'s own `layout()`). Shares its node/connector shape
 * primitives (`rect`/`ellipse`/`diamond`/`textBoxLines`/`connector`/
 * `edgePoint`) with that module via `../../translator/graph-shapes.ts`.
 *
 * Unlike `classDiagram`'s 8 relationship types, every `stateDiagram`
 * transition renders identically (solid line, one triangle arrowhead at the
 * target end) — no per-type marker/dash table needed here.
 *
 * Pseudo-state shapes follow standard UML state-machine notation: a filled
 * circle for `start`, a filled circle inside a ring for `end`, a diamond for
 * `choice`, and a thin filled bar for `fork`/`join` (oriented perpendicular
 * to its block's flow direction — a horizontal bar for `TD`/`BT`, a
 * vertical one for `LR`/`RL`).
 *
 * Placement (nested blocks, regions, notes, the transitions' lines and labels) is `./layout.ts`'s.
 */

import {
  centre,
  COMPOSITE_TITLE_H,
  extraLabelHeight,
  layoutStateDiagram,
  lines,
  NORMAL_H,
  PAD_X,
  SELF_LOOP_W,
  transitionRoutes,
  type Frame,
  type NodeSize,
  type StateMetrics,
} from './layout.js';
import type { StateDiagram, StateNode } from './types.js';
import { boxShape } from '../../translator/boxes.js';
import { validateHexColor } from '../../translator/xml-escape.js';
import { textColorFor } from '../../translator/text-color.js';
import { pxFromHalfPt } from '../../layout/layout.js';
import {
  createIdAllocator,
  scaledExtent,
  scaledFontSizeHalfPt,
  scaledLineWidthEmu,
  wrapDrawingCanvas,
  type CanvasOptions,
} from '../../translator/canvas.js';
import { connector, diamond, edgePoint, ellipse, rect, scalePt, textBoxLines } from '../../translator/graph-shapes.js';
import { ShapeNames } from '../../translator/shape-names.js';

const LINE_COLOR = '2F5496';
const FILL = 'D9E2F3';
const LABEL_FONT_PX = 11;
const LABEL_SIZE_HALFPT = 18;
const EDGE_LABEL_SIZE_HALFPT = 16;
const EDGE_LABEL_FONT_PX = pxFromHalfPt(EDGE_LABEL_SIZE_HALFPT);
/** Description lines under a state's label (PlantUML `State : text`). */
const DESC_FONT_PX = 10;
const DESC_SIZE_HALFPT = 16;

/** Inset of a composite state's white content area. */
const COMPOSITE_INSET = 4;
/** A composite's corner radius, fixed: Word's default grows with the box and uncovers the content area's corners. */
const COMPOSITE_RADIUS = 8;
/** Note: the class diagram's look (Mermaid's default note colours, folded corner, left-aligned lines). */
const NOTE_FILL = 'FFF5AD';
const NOTE_LINE = 'AAAA33';
const NOTE_FONT_PX = 11;


/**
 * A state's colours and emphasis: its `style` / `classDef` values, validated before they reach the XML
 * (AGENTS.md rule 2), else the default look. Text is the `color:` given, else black or white to suit the fill.
 */
function stateLook(node: StateNode): { fill: string; line: string; text: string; bold?: boolean; italic?: boolean } {
  const fill = validateHexColor(node.fill, FILL);
  return {
    fill,
    line: validateHexColor(node.stroke, LINE_COLOR),
    text: validateHexColor(node.textColor, textColorFor(fill)),
    ...(node.bold !== undefined ? { bold: node.bold } : {}),
    ...(node.italic !== undefined ? { italic: node.italic } : {}),
  };
}

function nodeShapes(nextId: () => number, names: ShapeNames, node: StateNode, size: NodeSize, x: number, y: number, s: number): string[] {
  const bx = scalePt(x, s);
  const by = scalePt(y, s);
  const w = scalePt(size.width, s);
  const h = scalePt(size.height, s);

  switch (node.kind) {
    case 'start':
      return [ellipse(nextId(), bx, by, w, h, '000000')];
    case 'end': {
      const innerPad = Math.round(w * 0.28);
      return [
        ellipse(nextId(), bx, by, w, h, 'FFFFFF', '000000'),
        ellipse(nextId(), bx + innerPad, by + innerPad, w - 2 * innerPad, h - 2 * innerPad, '000000'),
      ];
    }
    case 'choice': {
      const look = stateLook(node);
      return [diamond(nextId(), bx, by, w, h, look.fill, look.line)];
    }
    case 'fork':
    case 'join':
      return [rect(nextId(), bx, by, w, h, '000000', undefined, node.id)];
    default: {
      const description = node.description ?? [];
      const look = stateLook(node);
      if (description.length === 0) {
        return [
          rect(nextId(), bx, by, w, h, look.fill, look.line, node.label, true),
          names.name(
            textBoxLines(nextId(), bx, by, w, h, lines(node.label), scaledFontSizeHalfPt(LABEL_SIZE_HALFPT, s), {
              align: 'ctr',
              color: look.text,
              bold: look.bold ?? false,
              italic: look.italic ?? false,
            }),
            node.id,
            'state',
          ),
        ];
      }
      // Label in the top band (bold unless a style says otherwise), description lines below it, in the same box.
      const titleH = scalePt(NORMAL_H + extraLabelHeight(node.label), s);
      return [
        rect(nextId(), bx, by, w, h, look.fill, look.line, node.label, true),
        names.name(
          textBoxLines(nextId(), bx, by, w, titleH, lines(node.label), scaledFontSizeHalfPt(LABEL_SIZE_HALFPT, s), {
            align: 'ctr',
            color: look.text,
            bold: look.bold ?? true,
            italic: look.italic ?? false,
          }),
          node.id,
          'state',
        ),
        names.name(
          textBoxLines(nextId(), bx + scalePt(PAD_X / 2, s), by + titleH, w - scalePt(PAD_X, s), h - titleH, description, scaledFontSizeHalfPt(DESC_SIZE_HALFPT, s), {
            color: look.text,
          }),
          node.id,
          'description',
        ),
      ];
    }
  }
}

/** A transition from a state to itself: out of the right side, down, and back in with the arrowhead.
 * A straight connector would have zero length there. */
function selfLoop(nextId: () => number, name: (shape: string) => string, cx: number, cy: number, size: NodeSize, s: number): string[] {
  const x0 = cx + size.width / 2;
  const x1 = x0 + SELF_LOOP_W;
  const y1 = cy - size.height / 4;
  const y2 = cy + size.height / 4;
  const width = scaledLineWidthEmu(9525, s);
  const segment = (ax: number, ay: number, bx: number, by: number, head: boolean): string =>
    name(connector(nextId(), scalePt(ax, s), scalePt(ay, s), scalePt(bx, s), scalePt(by, s), LINE_COLOR, width, 'solid', 'none', MARKER_SIZE, head ? 'triangle' : 'none', MARKER_SIZE));
  return [segment(x0, y1, x1, y1, false), segment(x1, y1, x1, y2, false), segment(x1, y2, x0, y2, true)];
}

/** The sizes the boxes are measured in. */
const WORD_METRICS: StateMetrics = { labelPx: LABEL_FONT_PX, descriptionPx: DESC_FONT_PX, transitionPx: EDGE_LABEL_FONT_PX, notePx: NOTE_FONT_PX, fontWidth: 1 };

/** Every transition renders the same way: a solid line, one triangle
 * arrowhead at the `to` end — unlike `classDiagram`'s 8 relationship types,
 * `stateDiagram` has no per-type marker/dash variation to encode. */
const MARKER_SIZE = 'sm';

/** The shapes of a composite state: its box and title band, the white content area below the title. */
function compositeShapes(nextId: () => number, names: ShapeNames, node: StateNode, f: Frame, dx: number, dy: number, s: number): string[] {
  const x = scalePt(f.x + dx, s);
  const y = scalePt(f.y + dy, s);
  const w = scalePt(f.width, s);
  const h = scalePt(f.height, s);
  const titleH = scalePt(COMPOSITE_TITLE_H + extraLabelHeight(node.label), s);
  const inset = scalePt(COMPOSITE_INSET, s);
  // A style colours the box and its title band; the content area stays white, so the states inside keep
  // their own look.
  const look = stateLook(node);
  return [
    rect(nextId(), x, y, w, h, look.fill, look.line, node.label, true, (COMPOSITE_RADIUS / Math.max(1, Math.min(f.width, f.height))) * 100000),
    rect(nextId(), x + inset, y + titleH, w - 2 * inset, h - titleH - inset, 'FFFFFF', look.line, `${node.label} content`),
    names.name(
      textBoxLines(nextId(), x, y, w, titleH, lines(node.label), scaledFontSizeHalfPt(LABEL_SIZE_HALFPT, s), {
        align: 'ctr',
        color: look.text,
        bold: look.bold ?? true,
        italic: look.italic ?? false,
      }),
      node.id,
      'state',
    ),
  ];
}

/** Translate a parsed state diagram into a self-contained WordprocessingML
 * paragraph. An empty diagram renders a visible note, matching the other
 * Family B/C translators' zero-content convention — never a silent blank
 * canvas. */
export function translateStateDiagramToOoxml(chart: StateDiagram, options: CanvasOptions = {}): string {
  if (chart.states.length === 0) {
    return [
      '<w:p xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">',
      '  <w:pPr><w:spacing w:before="0" w:after="120"/></w:pPr>',
      '  <w:r>',
      '    <w:rPr><w:i/><w:color w:val="808080"/><w:sz w:val="18"/></w:rPr>',
      '    <w:t xml:space="preserve">This state diagram has no content to render.</w:t>',
      '  </w:r>',
      '</w:p>',
    ].join('\n');
  }

  const laid = layoutStateDiagram(chart, WORD_METRICS, options);
  const { frames, nesting } = laid;

  const PAD = 24;
  const canvasW = laid.width + 2 * PAD;
  const canvasH = laid.height + 2 * PAD;
  const dx = PAD;
  const dy = PAD;
  const { scale: s } = scaledExtent(canvasW, canvasH, options);

  const nextId = createIdAllocator();
  const names = new ShapeNames();
  const parts: string[] = [];
  const lineWidth = scaledLineWidthEmu(9525, s);

  // Composites first, outer before inner (a composite is listed before what it holds), so they stay behind;
  // then the region dividers, the transitions, and the other states on top.
  for (const node of chart.states) {
    const f = frames.get(node.id);
    if (f && nesting.isComposite(node.id)) parts.push(...compositeShapes(nextId, names, node, f, dx, dy, s));
  }
  // Notes: the dotted line to their state first, then the note itself.
  for (const [index, f] of laid.notes) {
    const note = chart.notes![index]!;
    const target = frames.get(note.for);
    if (target) {
      const nc = centre(f);
      const tc = centre(target);
      const a = edgePoint(nc.x, nc.y, f.width / 2, f.height / 2, tc.x, tc.y);
      const b = edgePoint(tc.x, tc.y, target.width / 2, target.height / 2, nc.x, nc.y);
      parts.push(
        names.name(
          connector(nextId(), scalePt(a.x + dx, s), scalePt(a.y + dy, s), scalePt(b.x + dx, s), scalePt(b.y + dy, s), NOTE_LINE, lineWidth, 'dash', 'none', 'sm', 'none', 'sm'),
          index + 1,
          'note line',
        ),
      );
    }
    parts.push(
      names.name(
        boxShape(
          nextId(),
          scalePt(f.x + dx, s),
          scalePt(f.y + dy, s),
          scalePt(f.width, s),
          scalePt(f.height, s),
          note.lines.length > 0 ? note.lines : [''],
          { fill: NOTE_FILL, line: NOTE_LINE, color: '000000', align: 'left', prst: 'foldedCorner' },
          NOTE_FONT_PX,
          s,
        ),
        index + 1,
        'note',
      ),
    );
  }
  for (const d of laid.dividers) {
    parts.push(connector(nextId(), scalePt(d.x1 + dx, s), scalePt(d.y1 + dy, s), scalePt(d.x2 + dx, s), scalePt(d.y2 + dy, s), LINE_COLOR, lineWidth, 'dash', 'none', 'sm', 'none', 'sm'));
  }

  for (const [transitionIndex, route] of transitionRoutes(chart, laid, WORD_METRICS)) {
    const t = chart.transitions[transitionIndex]!;
    const named = (shape: string): string => names.name(shape, transitionIndex + 1, 'transition');
    if (t.from === t.to) {
      const f = frames.get(t.from)!;
      const c = centre(f);
      parts.push(...selfLoop(nextId, named, c.x + dx, c.y + dy, f, s));
    }
    // One connector per segment, the arrowhead on the last.
    const { path, label: at } = route;
    for (let k = 0; k + 1 < path.length; k++) {
      const a = path[k]!;
      const b = path[k + 1]!;
      const last = k + 2 === path.length;
      parts.push(
        named(connector(nextId(), scalePt(a.x + dx, s), scalePt(a.y + dy, s), scalePt(b.x + dx, s), scalePt(b.y + dy, s), LINE_COLOR, lineWidth, 'solid', 'none', MARKER_SIZE, last ? 'triangle' : 'none', MARKER_SIZE)),
      );
    }
    if (t.label && at) {
      parts.push(
        names.name(
          textBoxLines(nextId(), scalePt(at.x + dx, s), scalePt(at.y + dy, s), scalePt(at.width, s), scalePt(at.height, s), lines(t.label), scaledFontSizeHalfPt(EDGE_LABEL_SIZE_HALFPT, s), {
            align: at.align,
          }),
          transitionIndex + 1,
          'transition label',
        ),
      );
    }
  }

  for (const node of chart.states) {
    const f = frames.get(node.id);
    if (!f || nesting.isComposite(node.id)) continue;
    parts.push(...nodeShapes(nextId, names, node, f, f.x + dx, f.y + dy, s));
  }

  const content = parts.join('\n');
  const docPrId = nextId();
  return names.write(wrapDrawingCanvas(content, canvasW, canvasH, docPrId, 'State diagram', options));
}
