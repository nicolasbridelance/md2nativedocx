/**
 * A class diagram (Mermaid or PlantUML) -> one draw.io page (`mxGraphModel`), for a `.drawio` file (ADR 0020).
 *
 * The placement is the Word output's (`./layout.ts`), the boxes measured in draw.io's fonts. What is written
 * is what draw.io's own UML palette makes, so the page edits like one drawn by hand in draw.io:
 *
 * - A class is a `swimlane` with a stack layout: the name in its header (the first annotation, `«interface»`,
 *   above it), then one text cell per attribute, a `line` cell, one text cell per method. A member added,
 *   removed or resized in draw.io restacks the others and resizes the class.
 * - A relationship is an edge attached to its two classes, straight as in Word, with draw.io's UML ends:
 *   hollow triangle (inheritance, realization), filled or hollow diamond (composition, aggregation), filled
 *   arrow (association, dependency). Its label sits on it; each cardinality is a label hanging on one end
 *   of the edge, so it moves with it.
 * - A namespace is a container holding its classes and inner namespaces, as a flowchart subgraph is.
 * - A note is draw.io's `note` shape, joined to its class by a dotted edge; a provided interface is a small
 *   circle joined to its class, its name beside it on the far side.
 *
 * Security (AGENTS.md rules 2 and 3, ADR 0020 "Sécurité"): every text from the source goes through
 * `drawio-cells.ts`, escaped as HTML and again for its attribute; styles come from the tables here, the one
 * value from the source in a style being a colour, through `validateHexColor`; ids are generated here.
 */

import type { GraphLimits } from '../../layout/graph-limits.js';
import { estimateTextWidth } from '../../layout/layout.js';
import { textColorFor } from '../../translator/text-color.js';
import { validateHexColor } from '../../translator/xml-escape.js';
import { edge, edgeLabel, graphModel, groupStyle, linesHtml, ORIGIN_MARGIN_PX, px, ratio, textHtml, vertex, type CellBox } from '../../translator/drawio-cells.js';
import { CARDINALITY_ALONG, CARDINALITY_ASIDE, layoutClassDiagram, LOLLIPOP_D, LOLLIPOP_LABEL_GAP, NOTE_FONT_PX, NOTE_PAD, relationEnds, type BoxSize, type Point } from './layout.js';
import type { ClassBox, ClassDiagram, ClassMember, ClassRelationType } from './types.js';

/** The Word output's colours, so a class diagram looks the same in both. */
const LINE_COLOR = '2F5496';
const TITLE_FILL = 'D9E2F3';
const NOTE_FILL = 'FFF5AD';
const NOTE_LINE = 'AAAA33';

/** Text sizes in px, draw.io's unit: Word's 11 pt name, 9 pt members, 8 pt line labels, 10 pt namespace titles. */
const TITLE_FONT_PX = 14;
const MEMBER_FONT_PX = 12;
const LABEL_FONT_PX = 11;
const NAMESPACE_FONT_PX = 13;

/**
 * Box metrics. A member row as tall as draw.io's 12 px text needs with its spacing; the header as tall as the
 * name (and the annotation line above it); the `line` cell between attributes and methods as draw.io's
 * palette makes it.
 */
const ROW_H = 20;
const TITLE_H = 30;
const ANNOTATED_TITLE_H = 46;
const DIVIDER_H = 8;
const PAD_X = 8;
const MIN_WIDTH = 100;
/**
 * `estimateTextWidth` is calibrated on the Word output's font; draw.io's default (Helvetica, or Arial where
 * it is missing) is wider by about this much, so the boxes are measured with it to keep names on one line.
 */
const DRAWIO_FONT_WIDTH = 1.12;

/** Ends of each relationship type, from draw.io's UML palette; `dashed` for the dotted kinds. */
const LINE_BY_TYPE: Readonly<Record<Exclude<ClassRelationType, 'lollipop'>, { dashed: boolean; arrow: string; fill: 0 | 1; size: number }>> = {
  inheritance: { dashed: false, arrow: 'block', fill: 0, size: 12 },
  realization: { dashed: true, arrow: 'block', fill: 0, size: 12 },
  composition: { dashed: false, arrow: 'diamondThin', fill: 1, size: 14 },
  aggregation: { dashed: false, arrow: 'diamondThin', fill: 0, size: 14 },
  association: { dashed: false, arrow: 'block', fill: 1, size: 8 },
  dependency: { dashed: true, arrow: 'block', fill: 1, size: 8 },
  link: { dashed: false, arrow: 'none', fill: 0, size: 0 },
  dashedLink: { dashed: true, arrow: 'none', fill: 0, size: 0 },
};

function memberDisplay(m: ClassMember): string {
  return m.visibility ? `${m.visibility}${m.text}` : m.text;
}

/** A width in draw.io's font. */
function textWidth(text: string, fontPx: number): number {
  return estimateTextWidth(text, fontPx) * DRAWIO_FONT_WIDTH;
}

/** A class box measured in draw.io's fonts. `attrH` holds the divider when there are methods too. */
function boxSizeFor(box: ClassBox): BoxSize {
  const annotation = box.annotations?.[0];
  let width = textWidth(box.label, TITLE_FONT_PX) + 2 * PAD_X + 16;
  if (annotation !== undefined) width = Math.max(width, textWidth(`«${annotation}»`, TITLE_FONT_PX) + 2 * PAD_X);
  for (const m of [...box.attributes, ...box.methods]) width = Math.max(width, textWidth(memberDisplay(m), MEMBER_FONT_PX) + 2 * PAD_X + 8);
  const both = box.attributes.length > 0 && box.methods.length > 0;
  const titleH = annotation === undefined ? TITLE_H : ANNOTATED_TITLE_H;
  const attrH = box.attributes.length * ROW_H + (both ? DIVIDER_H : 0);
  const methodH = box.methods.length * ROW_H;
  return { width: Math.ceil(Math.max(MIN_WIDTH, width)), height: titleH + attrH + methodH, titleH, attrH, methodH };
}

/** A class: its swimlane, then its member rows and divider, children of it in its own coordinates. */
function classCells(id: string, parent: string, box: ClassBox, size: BoxSize, at: CellBox): string[] {
  // A styled fill covers the whole box, header included, as in Mermaid and in Word; unstyled, the header
  // keeps its tint over a white body. Text is the `color:` given, else black or white to suit its ground.
  const styledFill = box.fill === undefined ? undefined : validateHexColor(box.fill, 'FFFFFF');
  const bodyFill = styledFill ?? 'FFFFFF';
  const titleFill = styledFill ?? TITLE_FILL;
  const line = validateHexColor(box.stroke, LINE_COLOR);
  const textOn = (fill: string): string => validateHexColor(box.textColor, textColorFor(fill));
  const annotation = box.annotations?.[0];
  const title = annotation === undefined ? textHtml(box.label) : `${textHtml(`«${annotation}»`)}<br><b>${textHtml(box.label)}</b>`;
  const swimlane = [
    'swimlane',
    `fontStyle=${annotation === undefined ? 1 : 0}`,
    'align=center',
    'verticalAlign=middle',
    'childLayout=stackLayout',
    'horizontal=1',
    `startSize=${px(size.titleH)}`,
    'horizontalStack=0',
    'resizeParent=1',
    'resizeParentMax=0',
    'resizeLast=0',
    'collapsible=1',
    'marginBottom=0',
    'whiteSpace=wrap',
    'html=1',
    `fillColor=#${titleFill}`,
    `swimlaneFillColor=#${bodyFill}`,
    `strokeColor=#${line}`,
    `fontColor=#${textOn(titleFill)}`,
    `fontSize=${TITLE_FONT_PX}`,
  ].join(';');
  const cells = [vertex(id, parent, title, `${swimlane};`, at)];
  const row = (memberId: string, member: ClassMember, y: number): string =>
    vertex(
      memberId,
      id,
      textHtml(memberDisplay(member)),
      `text;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;spacingLeft=${PAD_X};spacingRight=${PAD_X};overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;html=1;fontColor=#${textOn(bodyFill)};fontSize=${MEMBER_FONT_PX};`,
      { x: 0, y, width: at.width, height: ROW_H },
    );
  let y = size.titleH;
  box.attributes.forEach((m, k) => {
    cells.push(row(`${id}a${k + 1}`, m, y));
    y += ROW_H;
  });
  if (box.attributes.length > 0 && box.methods.length > 0) {
    cells.push(
      vertex(
        `${id}d`,
        id,
        '',
        `line;strokeWidth=1;fillColor=none;align=left;verticalAlign=middle;spacingTop=-1;spacingLeft=3;spacingRight=3;rotatable=0;labelPosition=right;points=[];portConstraint=eastwest;strokeColor=#${line};html=1;`,
        { x: 0, y, width: at.width, height: DIVIDER_H },
      ),
    );
    y += DIVIDER_H;
  }
  box.methods.forEach((m, k) => {
    cells.push(row(`${id}m${k + 1}`, m, y));
    y += ROW_H;
  });
  return cells;
}

/** Where an edge is fixed on its two cells, in each cell's own frame (draw.io's `exitX`/`entryX`...). */
interface Attachment {
  exit: Point;
  entry: Point;
}

/**
 * The style of a relationship's edge: straight, its UML ends at the class(es) carrying them. A relation sharing
 * its two classes with another is fixed at its own points (`attachment`), so the two stay side by side when a
 * class moves; any other floats, aimed at the other class as in Word.
 */
function relationStyle(type: Exclude<ClassRelationType, 'lollipop'>, markerEnd: 'from' | 'to' | 'both' | 'none', attachment: Attachment | undefined): string {
  const kind = LINE_BY_TYPE[type];
  const end = (at: 'start' | 'end', on: boolean): string[] =>
    on && kind.arrow !== 'none' ? [`${at}Arrow=${kind.arrow}`, `${at}Fill=${kind.fill}`, `${at}Size=${kind.size}`] : [`${at}Arrow=none`];
  const keys = [
    'html=1',
    'rounded=0',
    `strokeColor=#${LINE_COLOR}`,
    ...end('start', markerEnd === 'from' || markerEnd === 'both'),
    ...end('end', markerEnd === 'to' || markerEnd === 'both'),
    'fontColor=#000000',
    `fontSize=${LABEL_FONT_PX}`,
    'labelBackgroundColor=#FFFFFF',
  ];
  if (kind.dashed) keys.push('dashed=1');
  if (attachment) {
    const { exit, entry } = attachment;
    keys.push(`exitX=${ratio(exit.x)}`, `exitY=${ratio(exit.y)}`, 'exitDx=0', 'exitDy=0', `entryX=${ratio(entry.x)}`, `entryY=${ratio(entry.y)}`, 'entryDx=0', 'entryDy=0');
  }
  return `${keys.join(';')};`;
}

/** Where an interface's name goes beside its circle: on the side facing away from its class. */
function lollipopLabelStyle(away: Point): string {
  if (Math.abs(away.x) > Math.abs(away.y)) {
    return away.x > 0 ? 'labelPosition=right;align=left;verticalLabelPosition=middle;verticalAlign=middle' : 'labelPosition=left;align=right;verticalLabelPosition=middle;verticalAlign=middle';
  }
  return away.y > 0 ? 'labelPosition=center;align=center;verticalLabelPosition=bottom;verticalAlign=top' : 'labelPosition=center;align=center;verticalLabelPosition=top;verticalAlign=bottom';
}

/** Options of {@link translateClassDiagramToDrawio}. */
export interface ClassDrawioOptions extends GraphLimits {
  /** Warnings about what could not be drawn exactly are appended here. */
  warnings: string[];
}

/**
 * Translate a class diagram into one draw.io `mxGraphModel`, or `undefined` when it has no class (the caller
 * then writes a note page, as the Word output writes a note).
 *
 * @throws {DiagramTooLargeError} when the graph exceeds the limits.
 * @throws {RangeError} on a non-finite coordinate, which would be an internal error of the layout.
 */
export function translateClassDiagramToDrawio(chart: ClassDiagram, options: ClassDrawioOptions): string | undefined {
  if (chart.classes.length === 0) return undefined;
  const placed = layoutClassDiagram(chart, boxSizeFor, options);
  const { sizes, centres, namespaces, namespaceBoxes, interfaceCentres } = placed;
  const interfaces = chart.interfaces ?? [];

  // Where an interface's name ends up, to keep it on the page: beside its circle, away from its class.
  const away = (itfClass: string, c: Point): Point => {
    const owner = centres.get(itfClass);
    if (!owner) return { x: 0, y: 1 };
    const length = Math.hypot(c.x - owner.x, c.y - owner.y) || 1;
    return { x: (c.x - owner.x) / length, y: (c.y - owner.y) / length };
  };

  // The drawing's top-left corner, moved to the page's margin.
  let minX = Infinity;
  let minY = Infinity;
  const extend = (x: number, y: number): void => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
  };
  for (const cls of chart.classes) {
    const c = centres.get(cls.id)!;
    const size = sizes.get(cls.id)!;
    extend(c.x - size.width / 2, c.y - size.height / 2);
  }
  for (const note of placed.notes) extend(note.centre.x - note.size.width / 2, note.centre.y - note.size.height / 2);
  for (const box of namespaceBoxes.values()) extend(box.x, box.y);
  for (const itf of interfaces) {
    const c = interfaceCentres.get(itf.id);
    if (!c) continue;
    const u = away(itf.classId, c);
    const nameWidth = textWidth(itf.label, MEMBER_FONT_PX);
    const reach = LOLLIPOP_D / 2 + LOLLIPOP_LABEL_GAP;
    extend(c.x - LOLLIPOP_D / 2 - (Math.abs(u.x) > Math.abs(u.y) && u.x < 0 ? reach + nameWidth : 0), c.y - LOLLIPOP_D / 2 - (Math.abs(u.x) <= Math.abs(u.y) && u.y < 0 ? reach + 16 : 0));
  }
  const dx = ORIGIN_MARGIN_PX - minX;
  const dy = ORIGIN_MARGIN_PX - minY;

  // Cell ids are generated here, never taken from the source: `0` and `1` are draw.io's root and layer.
  const nsCell = new Map<string, string>();
  const nsAbsolute = new Map<string, CellBox>();
  const nsParent = new Map(namespaces.map((ns) => [ns.id, ns.parent]));
  /** The innermost drawn namespace holding `id` (itself if drawn), or `undefined` for the page. */
  const drawnContainer = (id: string | undefined): string | undefined => {
    const seen = new Set<string>();
    for (let current = id; current !== undefined && !seen.has(current); current = nsParent.get(current)) {
      seen.add(current);
      if (namespaceBoxes.has(current)) return current;
    }
    return undefined;
  };
  const place = (container: string | undefined, box: CellBox): { parent: string; box: CellBox } => {
    const origin = container === undefined ? undefined : nsAbsolute.get(container);
    return origin
      ? { parent: nsCell.get(container!)!, box: { ...box, x: box.x - origin.x, y: box.y - origin.y } }
      : { parent: '1', box };
  };

  const cells: string[] = [];

  // Namespaces first, a parent before its children (the order `layout.ts` keeps).
  namespaces.forEach((ns, i) => {
    const raw = namespaceBoxes.get(ns.id);
    if (!raw) return;
    const id = `g${i + 1}`;
    const box = { x: raw.x + dx, y: raw.y + dy, width: raw.width, height: raw.height };
    const { parent, box: relative } = place(drawnContainer(ns.parent), box);
    nsCell.set(ns.id, id);
    nsAbsolute.set(ns.id, box);
    cells.push(vertex(id, parent, textHtml(ns.label), groupStyle(NAMESPACE_FONT_PX), relative));
  });

  // Classes, each with its members.
  const classCell = new Map<string, string>();
  const classContainer = new Map<string, string | undefined>();
  chart.classes.forEach((cls, i) => {
    const c = centres.get(cls.id)!;
    const size = sizes.get(cls.id)!;
    const id = `c${i + 1}`;
    const container = drawnContainer(cls.namespace);
    const { parent, box } = place(container, { x: c.x - size.width / 2 + dx, y: c.y - size.height / 2 + dy, width: size.width, height: size.height });
    classCell.set(cls.id, id);
    classContainer.set(cls.id, container);
    cells.push(...classCells(id, parent, cls, size, box));
  });

  /** Where an edge between two classes lives: the innermost namespace holding both, else the page. */
  const commonContainer = (a: string, b: string): string | undefined => {
    const chain = (id: string | undefined): string[] => {
      const out: string[] = [];
      for (let cur = id; cur !== undefined; cur = drawnContainer(nsParent.get(cur))) out.push(cur);
      return out;
    };
    const fromChain = new Set(chain(classContainer.get(a)));
    return chain(classContainer.get(b)).find((ns) => fromChain.has(ns));
  };
  const edgeParent = (container: string | undefined): string => (container === undefined ? '1' : (nsCell.get(container) ?? '1'));

  // Relationships, with their cardinalities hanging on their ends.
  const ends = relationEnds(chart, placed);
  /** A point on a class's border as draw.io's relative point on that class. */
  const onClass = (classId: string, p: Point): Point => {
    const c = centres.get(classId)!;
    const size = sizes.get(classId)!;
    return { x: (p.x - (c.x - size.width / 2)) / size.width, y: (p.y - (c.y - size.height / 2)) / size.height };
  };
  chart.relationships.forEach((rel, i) => {
    if (rel.type === 'lollipop') return;
    const source = classCell.get(rel.from);
    const target = classCell.get(rel.to);
    const placedEnds = ends.get(i);
    if (source === undefined || target === undefined || !placedEnds) return;
    const id = `r${i + 1}`;
    const p1 = placedEnds.start;
    const p2 = placedEnds.end;
    const attachment = placedEnds.shifted ? { exit: onClass(rel.from, p1), entry: onClass(rel.to, p2) } : undefined;
    cells.push(edge(id, edgeParent(commonContainer(rel.from, rel.to)), rel.label ? textHtml(rel.label) : '', relationStyle(rel.type, rel.markerEnd, attachment), source, target, [], placedEnds.labelAt === 0.5 ? undefined : 2 * placedEnds.labelAt - 1));
    for (const [text, at, end, other, suffix] of [
      [rel.fromCardinality, -1, p1, p2, 'a'],
      [rel.toCardinality, 1, p2, p1, 'b'],
    ] as const) {
      if (text === undefined) continue;
      // Just off the end, on one side of the line, clear of its marker: where the Word output puts it.
      const length = Math.hypot(other.x - end.x, other.y - end.y) || 1;
      const ux = (other.x - end.x) / length;
      const uy = (other.y - end.y) / length;
      const offset = { x: ux * CARDINALITY_ALONG - uy * CARDINALITY_ASIDE, y: uy * CARDINALITY_ALONG + ux * CARDINALITY_ASIDE };
      cells.push(
        edgeLabel(`${id}${suffix}`, id, textHtml(text), `edgeLabel;html=1;resizable=0;align=center;verticalAlign=middle;fontColor=#000000;fontSize=${LABEL_FONT_PX};labelBackgroundColor=none;`, at, offset),
      );
    }
  });

  // Notes, each joined to its class by a dotted edge.
  (chart.notes ?? []).forEach((note, i) => {
    const { size, centre } = placed.notes[i]!;
    const id = `t${i + 1}`;
    cells.push(
      vertex(
        id,
        '1',
        linesHtml(note.text.split('\n')),
        `shape=note;size=12;whiteSpace=wrap;html=1;align=left;verticalAlign=top;spacingLeft=${NOTE_PAD};spacingTop=${NOTE_PAD / 2};fillColor=#${NOTE_FILL};strokeColor=#${NOTE_LINE};fontColor=#000000;fontSize=${NOTE_FONT_PX};`,
        { x: centre.x - size.width / 2 + dx, y: centre.y - size.height / 2 + dy, width: size.width, height: size.height },
      ),
    );
    const target = note.for === undefined ? undefined : classCell.get(note.for);
    if (target !== undefined) cells.push(edge(`${id}e`, '1', '', `html=1;endArrow=none;startArrow=none;dashed=1;strokeColor=#${NOTE_LINE};`, id, target));
  });

  // Provided interfaces: a small circle joined to its class, its name beside it.
  interfaces.forEach((itf, i) => {
    const c = interfaceCentres.get(itf.id);
    const owner = classCell.get(itf.classId);
    if (!c || owner === undefined) return;
    const id = `f${i + 1}`;
    // On the page, like a note: Dagre places it outside any namespace's box.
    const box = { x: c.x - LOLLIPOP_D / 2 + dx, y: c.y - LOLLIPOP_D / 2 + dy, width: LOLLIPOP_D, height: LOLLIPOP_D };
    cells.push(
      vertex(id, '1', textHtml(itf.label), `ellipse;html=1;fillColor=#FFFFFF;strokeColor=#${LINE_COLOR};fontColor=#000000;fontSize=${MEMBER_FONT_PX};${lollipopLabelStyle(away(itf.classId, c))};`, box),
      edge(`${id}e`, '1', '', `html=1;endArrow=none;startArrow=none;strokeColor=#${LINE_COLOR};`, owner, id),
    );
  });

  return graphModel(cells);
}
