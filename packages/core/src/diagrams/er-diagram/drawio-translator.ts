/**
 * An ER diagram (Mermaid or PlantUML) -> one draw.io page (`mxGraphModel`), for a `.drawio` file (ADR 0020).
 *
 * The placement is the Word output's (`./layout.ts`), the boxes measured in draw.io's fonts. What is written
 * is what draw.io's own entity-relation palette makes:
 *
 * - An entity is a `table`: its name in the header, one `tableRow` per attribute, one cell per column (keys,
 *   type, name; a column no attribute of the entity fills is left out). A row added, removed or resized in
 *   draw.io lays the table out again. An entity without attributes is a plain box, as in that palette.
 * - A relationship is an edge attached to its two entities, straight as in Word, with Word's bends when it
 *   goes round a box, and real crow's-foot ends (which Word has no arrowhead for); dashed when it is not
 *   identifying. Its label sits on it. One from an entity to itself is a loop draw.io
 *   routes itself: with bends written in the file, it would stay behind when the entity moves.
 * - A group is a container holding its entities and inner groups, as a flowchart subgraph is.
 *
 * Security (AGENTS.md rules 2 and 3, ADR 0020 "Sécurité"): every text from the source goes through
 * `drawio-cells.ts`, escaped as HTML and again for its attribute; styles come from this file, the only values
 * from the source in a style being colours, through `validateHexColor`; ids are generated here.
 */

import type { GraphLimits } from '../../layout/graph-limits.js';
import { estimateTextWidth } from '../../layout/layout.js';
import { textColorFor } from '../../translator/text-color.js';
import { validateHexColor } from '../../translator/xml-escape.js';
import { edge, graphModel, groupStyle, ORIGIN_MARGIN_PX, px, ratio, textHtml, vertex, type CellBox } from '../../translator/drawio-cells.js';
import { layoutErDiagram, SELF_LOOP_REACH, type ErMetrics, type ErRoute, type Frame } from './layout.js';
import type { ErAttribute, ErCardinality, ErDiagram, ErEntity, ErGroup, ErRelationship } from './types.js';

/** The Word output's colours, so an ER diagram looks the same in both. */
const LINE_COLOR = '2F5496';
const TITLE_FILL = 'D9E2F3';

/** Text sizes in px, draw.io's unit: Word's 11 pt name, 9 pt attributes, 8 pt labels, 10 pt group titles. */
const TITLE_FONT_PX = 14;
const ATTR_FONT_PX = 12;
const GROUP_FONT_PX = 13;
/** draw.io's default font is wider than the one text is measured in by about this much, as for class diagrams. */
const METRICS: ErMetrics = { labelPx: 11, fontWidth: 1.12 };

const TITLE_H = 30;
const ROW_H = 22;
const PAD_X = 6;
const MIN_WIDTH = 100;

/** draw.io's crow's-foot ends. */
const END_BY_CARDINALITY: Readonly<Record<ErCardinality, string>> = {
  'exactly-one': 'ERmandOne',
  'zero-or-one': 'ERzeroToOne',
  'one-or-many': 'ERoneToMany',
  'zero-or-many': 'ERzeroToMany',
};
const END_SIZE = 10;

/** The columns of an entity's table, in Mermaid's order of reading in Word: keys, type, name. */
const COLUMNS: ReadonlyArray<(a: ErAttribute) => string> = [(a) => a.keys.join(','), (a) => a.type, (a) => a.name];

/** A measured entity: its box, and the columns that hold something, with their widths. */
interface EntityTable {
  width: number;
  height: number;
  columns: Array<{ text: (a: ErAttribute) => string; width: number }>;
}

function textWidth(text: string, fontPx: number): number {
  return estimateTextWidth(text, fontPx) * METRICS.fontWidth;
}

function measure(entity: ErEntity): EntityTable {
  const columns = COLUMNS.map((text) => ({
    text,
    width: Math.ceil(Math.max(0, ...entity.attributes.map((a) => textWidth(text(a), ATTR_FONT_PX)))),
  }))
    .filter((c) => c.width > 0)
    .map((c) => ({ ...c, width: c.width + 2 * PAD_X }));
  const content = columns.reduce((sum, c) => sum + c.width, 0);
  const width = Math.ceil(Math.max(MIN_WIDTH, content, textWidth(entity.label ?? entity.id, TITLE_FONT_PX) + 24));
  // The last column (the names) takes what the title or the minimum adds.
  if (columns.length > 0) columns[columns.length - 1]!.width += width - content;
  return { width, height: TITLE_H + entity.attributes.length * ROW_H, columns };
}

/** An entity: its table, rows and cells, each a child of the one before; or a plain box without attributes. */
function entityCells(id: string, parent: string, entity: ErEntity, table: EntityTable, at: CellBox): string[] {
  // A styled fill covers the whole box, header included, as in Mermaid and in Word.
  const styledFill = entity.fill === undefined ? undefined : validateHexColor(entity.fill, 'FFFFFF');
  const titleFill = styledFill ?? TITLE_FILL;
  const bodyFill = styledFill ?? 'FFFFFF';
  const line = validateHexColor(entity.stroke, LINE_COLOR);
  const textOn = (fill: string): string => validateHexColor(entity.textColor, textColorFor(fill));
  const look = `whiteSpace=wrap;html=1;fillColor=#${titleFill};strokeColor=#${line};fontColor=#${textOn(titleFill)};fontSize=${TITLE_FONT_PX};fontStyle=1;align=center;`;
  const title = textHtml(entity.label ?? entity.id);
  if (table.columns.length === 0) return [vertex(id, parent, title, `rounded=0;verticalAlign=middle;${look}`, at)];

  const cells = [
    vertex(
      id,
      parent,
      title,
      `shape=table;startSize=${px(TITLE_H)};container=1;collapsible=1;childLayout=tableLayout;fixedRows=1;rowLines=0;columnLines=0;resizeLast=1;swimlaneFillColor=#${bodyFill};${look}`,
      at,
    ),
  ];
  entity.attributes.forEach((attribute, r) => {
    const rowId = `${id}r${r + 1}`;
    // PlantUML's rule between two attributes is the bottom border of the row above it.
    const ruled = entity.attributes[r + 1]?.separatorBefore === true;
    cells.push(
      vertex(
        rowId,
        id,
        '',
        `shape=tableRow;horizontal=0;startSize=0;swimlaneHead=0;swimlaneBody=0;fillColor=none;collapsible=0;dropTarget=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;top=0;left=0;right=0;bottom=${ruled ? 1 : 0};strokeColor=#${line};html=1;`,
        { x: 0, y: TITLE_H + r * ROW_H, width: at.width, height: ROW_H },
      ),
    );
    let x = 0;
    table.columns.forEach((column, c) => {
      cells.push(
        vertex(
          `${rowId}c${c + 1}`,
          rowId,
          textHtml(column.text(attribute)),
          `shape=partialRectangle;fillColor=none;top=0;left=0;bottom=0;right=0;align=left;verticalAlign=middle;spacingLeft=${PAD_X};overflow=hidden;whiteSpace=wrap;html=1;fontColor=#${textOn(bodyFill)};fontSize=${ATTR_FONT_PX};`,
          { x, y: 0, width: column.width, height: ROW_H },
          ' connectable="0"',
        ),
      );
      x += column.width;
    });
  });
  return cells;
}

/**
 * The style of a relationship's edge. One that shares its two boxes with another is fixed at its own points, so
 * the two stay side by side when an entity moves; any other floats, aimed at the other box as in Word.
 *
 * A loop is draw.io's own, centred on its side of the entity, `segment` being half its length and half its reach;
 * a second one on the same entity goes round the first. No fixed ends and not the ER palette's edge style: with
 * either, draw.io draws it flat along the entity's border (seen 2026-12-24).
 */
function relationshipStyle(rel: ErRelationship, route: ErRoute, from: Frame, to: Frame, loopRank: number): string {
  const keys = [
    'html=1',
    'rounded=0',
    `strokeColor=#${LINE_COLOR}`,
    `startArrow=${END_BY_CARDINALITY[rel.fromCardinality]}`,
    'startFill=0',
    `startSize=${END_SIZE}`,
    `endArrow=${END_BY_CARDINALITY[rel.toCardinality]}`,
    'endFill=0',
    `endSize=${END_SIZE}`,
    'fontColor=#000000',
    `fontSize=${METRICS.labelPx}`,
    'labelBackgroundColor=#FFFFFF',
  ];
  if (!rel.identifying) keys.push('dashed=1');
  // draw.io names the direction the loop runs in: `west` is on the right side, `south` below.
  if (route.loop) keys.push('edgeStyle=loopEdgeStyle', `direction=${route.loop === 'right' ? 'west' : 'south'}`, `segment=${loopSegment(loopRank)}`);
  if (route.shifted) {
    const start = route.path[0]!;
    const end = route.path[route.path.length - 1]!;
    keys.push(
      `exitX=${ratio((start.x - from.x) / from.width)}`,
      `exitY=${ratio((start.y - from.y) / from.height)}`,
      'exitDx=0',
      'exitDy=0',
      `entryX=${ratio((end.x - to.x) / to.width)}`,
      `entryY=${ratio((end.y - to.y) / to.height)}`,
      'entryDx=0',
      'entryDy=0',
    );
  }
  return `${keys.join(';')};`;
}

/** Half the reach of the `rank`-th loop of an entity: below it, each leaves room for the label of the one before. */
function loopSegment(rank: number): number {
  return SELF_LOOP_REACH / 2 + rank * 9;
}

/**
 * How far a loop's label is from the middle of its outer side; none for a line's. Below the entity, just under its
 * loop. On the right side, past the last loop, the labels of several one under the other.
 */
function loopLabelOffset(route: ErRoute, rank: number, count: number): { x: number; y: number } | undefined {
  if (!route.loop || !route.label) return undefined;
  const { width, height } = route.label;
  if (route.loop === 'bottom') return { x: 0, y: height / 2 + 1 };
  return { x: 2 * (loopSegment(count - 1) - loopSegment(rank)) + width / 2 + 1, y: (rank - (count - 1) / 2) * (height + 2) };
}

/** A group's frame, coloured by its `style` when it has one. */
function groupLook(group: ErGroup): string {
  const fill = group.fill === undefined ? undefined : validateHexColor(group.fill, 'FFFFFF');
  return groupStyle(GROUP_FONT_PX, {
    ...(fill === undefined ? {} : { fill, text: textColorFor(fill) }),
    ...(group.stroke === undefined ? {} : { line: validateHexColor(group.stroke, '999999') }),
  });
}

/**
 * Translate an ER diagram into one draw.io `mxGraphModel`, or `undefined` when it has no entity (the caller then
 * writes a note page, as the Word output writes a note).
 *
 * @throws {DiagramTooLargeError} when the graph exceeds the limits.
 * @throws {RangeError} on a non-finite coordinate, which would be an internal error of the layout.
 */
export function translateErDiagramToDrawio(chart: ErDiagram, limits: GraphLimits = {}): string | undefined {
  if (chart.entities.length === 0) return undefined;
  const tables = new Map(chart.entities.map((entity) => [entity.id, measure(entity)] as const));
  const placed = layoutErDiagram(chart, (entity) => tables.get(entity.id)!, METRICS, limits);
  const { entityFrames, groupFrames, holdersOf, extent } = placed;

  // Cell ids are generated here, never taken from the source: `0` and `1` are draw.io's root and layer.
  const groupIds = new Map(placed.groups.map(({ group }, i) => [group.id, `g${i + 1}`] as const));
  const entityIds = new Map(chart.entities.map((entity, i) => [entity.id, `e${i + 1}`] as const));
  const parentOf = (container: string | undefined): string => (container === undefined ? '1' : groupIds.get(container)!);
  /** A point of the layout in the coordinates of `container`: draw.io counts from the containing cell's corner. */
  const relative = <P extends { x: number; y: number }>(p: P, container: string | undefined): P => {
    const origin = container === undefined ? { x: extent.minX - ORIGIN_MARGIN_PX, y: extent.minY - ORIGIN_MARGIN_PX } : groupFrames.get(container)!;
    return { ...p, x: p.x - origin.x, y: p.y - origin.y };
  };
  /** The innermost drawn group holding `id`. */
  const holderOf = (id: string): string | undefined => holdersOf(id).find((g) => groupFrames.has(g));

  const cells: string[] = [];

  // Groups first, an enclosing one before those inside it: draw.io reads a parent before its children.
  for (const { group } of placed.groups) {
    const frame = groupFrames.get(group.id);
    if (!frame) continue;
    const container = holderOf(group.id);
    cells.push(vertex(groupIds.get(group.id)!, parentOf(container), textHtml(group.label), groupLook(group), relative(frame, container)));
  }

  for (const entity of chart.entities) {
    const frame = entityFrames.get(entity.id);
    if (!frame) continue;
    const container = holderOf(entity.id);
    cells.push(...entityCells(entityIds.get(entity.id)!, parentOf(container), entity, tables.get(entity.id)!, relative(frame, container)));
  }

  // Relationships, each in the innermost group holding both its ends.
  const loops = new Map<string, number[]>();
  for (const [i, route] of placed.routes) {
    const { from } = chart.relationships[i]!;
    if (route.loop) loops.set(from, [...(loops.get(from) ?? []), i]);
  }
  /** The loops, written last to first: an inner one's label is drawn over the lines of those around it. */
  const loopCells: string[] = [];
  for (const [i, route] of placed.routes) {
    const rel = chart.relationships[i]!;
    const around = new Set(holdersOf(rel.from));
    const container = holdersOf(rel.to).find((g) => around.has(g) && groupFrames.has(g));
    const cellOf = (id: string): string => groupIds.get(id) ?? entityIds.get(id)!;
    const frameOf = (id: string): Frame => groupFrames.get(id) ?? entityFrames.get(id)!;
    const ranks = route.loop ? loops.get(rel.from)! : [];
    const loopRank = Math.max(0, ranks.indexOf(i));
    (route.loop ? loopCells : cells).push(
      edge(
        `r${i + 1}`,
        parentOf(container),
        rel.label ? textHtml(rel.label) : '',
        relationshipStyle(rel, route, frameOf(rel.from), frameOf(rel.to), loopRank),
        cellOf(rel.from),
        cellOf(rel.to),
        route.loop ? [] : route.path.slice(1, -1).map((p) => relative(p, container)),
        route.labelAt === 0.5 ? undefined : 2 * route.labelAt - 1,
        loopLabelOffset(route, loopRank, ranks.length),
      ),
    );
  }

  return graphModel([...cells, ...loopCells.reverse()]);
}
