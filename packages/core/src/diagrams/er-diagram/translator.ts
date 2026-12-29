/**
 * OOXML translator for a Mermaid `erDiagram` (Family B — reuses Dagre for
 * layout and `../../translator/graph-shapes.ts`'s primitives, same
 * rationale as `../class-diagram/translator.ts`'s module doc comment).
 *
 * Cardinality marker fidelity is a deliberate v1 simplification, same
 * philosophy as `../class-diagram/translator.ts`'s relationship markers:
 * true crow's-foot notation (a circle for "zero", a single perpendicular
 * bar for "one", a splayed 3-line fan for "many", combined in pairs at each
 * end) has no OOXML equivalent at all — `a:headEnd`/`a:tailEnd` offers only
 * `none`/`triangle`/`oval`/`diamond`. Mapped to the closest available preset
 * that keeps all 4 cardinality states visually distinct from each other:
 * `exactly-one` -> no marker, `zero-or-one` -> `oval` (a circle is at least
 * genuinely evocative of crow's-foot's own "zero" glyph), `one-or-many` ->
 * `triangle`, `zero-or-many` -> `diamond` (the remaining bucket — not
 * evocative of anything in real crow's-foot notation, just distinct from
 * the other 3). The identifying (`--`) vs non-identifying (`..`) line style
 * has no such gap: it maps directly and faithfully to solid vs dashed.
 *
 * Where everything goes is `./layout.ts`'s, shared with the draw.io output. Groups are drawn as flowchart
 * subgraphs: a titled box, light grey, dashed.
 */

import type { ErAttribute, ErCardinality, ErDiagram, ErEntity, ErGroup } from './types.js';
import { DRAWING_MARGIN, layoutErDiagram, type ErMetrics, type Frame } from './layout.js';
import { estimateTextWidth, pxFromHalfPt, SUBGRAPH_TITLE_HEIGHT } from '../../layout/layout.js';
import {
  createIdAllocator,
  scaledExtent,
  scaledFontSizeHalfPt,
  scaledLineWidthEmu,
  wrapDrawingCanvas,
  type CanvasOptions,
} from '../../translator/canvas.js';
import { connector, rect, scalePt, textBoxLines, type ArrowMarker } from '../../translator/graph-shapes.js';
import { boxShape } from '../../translator/boxes.js';
import { validateHexColor } from '../../translator/xml-escape.js';
import { textColorFor } from '../../translator/text-color.js';
import { ShapeNames } from '../../translator/shape-names.js';

const LINE_COLOR = '2F5496';
const TITLE_FILL = 'D9E2F3';
const TITLE_FONT_PX = 13;
const ATTR_FONT_PX = 10;
const TITLE_SIZE_HALFPT = 22;
const ATTR_SIZE_HALFPT = 18;
const LABEL_SIZE_HALFPT = 16;
/** Relationship labels measured in the document's font. */
const METRICS: ErMetrics = { labelPx: pxFromHalfPt(LABEL_SIZE_HALFPT), fontWidth: 1 };
/** Height of a relationship label's text box. */
const LABEL_H = 20;
/** Height of the white background under a relationship label (8 pt text), as in the requirement diagram. */
const LABEL_BG_H = 14;
const TITLE_H = 32;
/** One attribute line: 9 pt Aptos lines sit 15.8 px apart in Word, as the class members (`class-diagram/translator.ts`). */
const ROW_H = 16;
const COMPARTMENT_PAD_Y = 6;
const PAD_X = 10;
/** Group box: a flowchart subgraph's look (light grey fill, grey dashed border), as the class namespaces. */
const GROUP_FILL = 'F6F6F6';
const GROUP_LINE = '999999';
const GROUP_TITLE_SIZE_HALFPT = 20;

const MARKER_BY_CARDINALITY: Readonly<Record<ErCardinality, ArrowMarker>> = {
  'exactly-one': 'none',
  'zero-or-one': 'oval',
  'one-or-many': 'triangle',
  'zero-or-many': 'diamond',
};

interface EntitySize {
  width: number;
  height: number;
  titleH: number;
  attrH: number;
}

function attributeDisplay(a: ErAttribute): string {
  const prefix = a.keys.length > 0 ? `${a.keys.join(',')} ` : '';
  return `${prefix}${a.type === '' ? '' : `${a.type} `}${a.name}`;
}

function sizeForEntity(entity: ErEntity): EntitySize {
  let width = estimateTextWidth(entity.label ?? entity.id, TITLE_FONT_PX) + PAD_X * 2 + 16;
  for (const a of entity.attributes) {
    width = Math.max(width, estimateTextWidth(attributeDisplay(a), ATTR_FONT_PX) + PAD_X * 2);
  }
  width = Math.max(90, width);
  const attrH = entity.attributes.length > 0 ? entity.attributes.length * ROW_H + COMPARTMENT_PAD_Y : 0;
  return { width, height: TITLE_H + attrH, titleH: TITLE_H, attrH };
}

function entityShapes(nextId: () => number, names: ShapeNames, entity: ErEntity, size: EntitySize, x: number, y: number, s: number): string[] {
  // A style colours the whole box, title band included; the border and divider take its stroke.
  const fill = entity.fill === undefined ? undefined : validateHexColor(entity.fill, 'FFFFFF');
  const line = validateHexColor(entity.stroke, LINE_COLOR);
  const text = validateHexColor(entity.textColor, textColorFor(fill ?? 'FFFFFF'));
  const titleText = validateHexColor(entity.textColor, textColorFor(fill ?? TITLE_FILL));
  const parts: string[] = [];
  const bx = scalePt(x, s);
  const by = scalePt(y, s);
  const w = scalePt(size.width, s);
  const titleH = scalePt(size.titleH, s);
  const attrH = scalePt(size.attrH, s);
  const totalH = titleH + attrH;
  const borderW = scaledLineWidthEmu(9525, s);

  parts.push(rect(nextId(), bx, by, w, totalH, fill ?? 'FFFFFF', line, entity.label ?? entity.id));
  parts.push(rect(nextId(), bx, by, w, titleH, fill ?? TITLE_FILL, undefined, `${entity.label ?? entity.id} title`));
  if (attrH > 0) {
    parts.push(rect(nextId(), bx, by + titleH - Math.round(borderW / 2), w, borderW, line, undefined, 'Divider'));
  }

  parts.push(names.name(textBoxLines(nextId(), bx, by, w, titleH, [entity.label ?? entity.id], scaledFontSizeHalfPt(TITLE_SIZE_HALFPT, s), { bold: true, align: 'ctr', color: titleText }), entity.id, 'entity'));

  const padX = scalePt(PAD_X, s);
  if (attrH > 0) {
    parts.push(
      names.name(
        textBoxLines(
          nextId(),
          bx + padX,
          by + titleH,
          w - 2 * padX,
          attrH,
          entity.attributes.map(attributeDisplay),
          scaledFontSizeHalfPt(ATTR_SIZE_HALFPT, s),
          { color: text },
        ),
        entity.id,
        'attributes',
      ),
    );
    entity.attributes.forEach((a, i) => {
      if (a.separatorBefore) parts.push(rect(nextId(), bx, by + titleH + scalePt(i * ROW_H, s), w, borderW, line, undefined, 'Separator'));
    });
  }
  return parts;
}

/** A group's dashed box and its title band, coloured by its `style` when it has one. */
function groupShapes(nextId: () => number, names: ShapeNames, group: ErGroup, f: Frame, dx: number, dy: number, s: number): string[] {
  const x = scalePt(f.x + dx, s);
  const y = scalePt(f.y + dy, s);
  const w = scalePt(f.width, s);
  const fill = validateHexColor(group.fill, GROUP_FILL);
  return [
    boxShape(nextId(), x, y, w, scalePt(f.height, s), [''], { fill, line: validateHexColor(group.stroke, GROUP_LINE), color: '000000', dashed: true }, ATTR_FONT_PX, s),
    names.name(
      textBoxLines(nextId(), x, y, w, scalePt(SUBGRAPH_TITLE_HEIGHT, s), [group.label], scaledFontSizeHalfPt(GROUP_TITLE_SIZE_HALFPT, s), { align: 'ctr', color: textColorFor(fill) }),
      group.id,
      'entity group',
    ),
  ];
}

/** Translate a parsed ER diagram into a self-contained WordprocessingML
 * paragraph. An empty diagram renders a visible note, matching the other
 * Family B translators' zero-content convention — never a silent blank
 * canvas. */
export function translateErDiagramToOoxml(chart: ErDiagram, options: CanvasOptions = {}): string {
  if (chart.entities.length === 0) {
    return [
      '<w:p xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">',
      '  <w:pPr><w:spacing w:before="0" w:after="120"/></w:pPr>',
      '  <w:r>',
      '    <w:rPr><w:i/><w:color w:val="808080"/><w:sz w:val="18"/></w:rPr>',
      '    <w:t xml:space="preserve">This ER diagram has no content to render.</w:t>',
      '  </w:r>',
      '</w:p>',
    ].join('\n');
  }

  const sizes = new Map<string, EntitySize>();
  for (const entity of chart.entities) sizes.set(entity.id, sizeForEntity(entity));
  const placed = layoutErDiagram(chart, (entity) => sizes.get(entity.id)!, METRICS, options);
  const { minX, minY, maxX, maxY } = placed.extent;
  const PAD = DRAWING_MARGIN;
  const canvasW = maxX - minX + 2 * PAD;
  const canvasH = maxY - minY + 2 * PAD;
  const dx = -minX + PAD;
  const dy = -minY + PAD;
  const { scale: s } = scaledExtent(canvasW, canvasH, options);

  const nextId = createIdAllocator();
  const names = new ShapeNames();
  const parts: string[] = [];
  /**
   * Label texts, drawn after every line and label background: a background masks the lines under its label,
   * never the text of a label beside it (two labels side by side, 2026-12-01).
   */
  const labelTexts: string[] = [];

  // Group boxes first, an enclosing group before the ones inside it, so they stay behind everything.
  for (const { group } of placed.groups) {
    const f = placed.groupFrames.get(group.id);
    if (f) parts.push(...groupShapes(nextId, names, group, f, dx, dy, s));
  }

  const lineWidth = scaledLineWidthEmu(9525, s);

  for (const [i, { path, label }] of placed.routes) {
    const rel = chart.relationships[i]!;
    // One connector per segment, each cardinality marker on the segment at its end.
    for (let k = 0; k + 1 < path.length; k++) {
      const a = path[k]!;
      const b = path[k + 1]!;
      parts.push(
        names.name(
          connector(
            nextId(),
            scalePt(a.x + dx, s),
            scalePt(a.y + dy, s),
            scalePt(b.x + dx, s),
            scalePt(b.y + dy, s),
            LINE_COLOR,
            lineWidth,
            rel.identifying ? 'solid' : 'dash',
            k === 0 ? MARKER_BY_CARDINALITY[rel.fromCardinality] : 'none',
            'lg',
            k + 2 === path.length ? MARKER_BY_CARDINALITY[rel.toCardinality] : 'none',
            'lg',
          ),
          i + 1,
          'relation',
        ),
      );
    }
    if (rel.label && label) {
      const { width } = label;
      const mid = { x: label.x + width / 2, y: label.y + label.height / 2 };
      // A white background under the label, as Mermaid gives its relationship labels (`labelBkg`): without
      // it the line runs through the text, which then reads as struck through.
      parts.push(
        rect(nextId(), scalePt(mid.x + dx - width / 2, s), scalePt(mid.y + dy - LABEL_BG_H / 2, s), scalePt(width, s), scalePt(LABEL_BG_H, s), 'FFFFFF', undefined, `${rel.label} background`),
      );
      labelTexts.push(
        names.name(
          textBoxLines(
            nextId(),
            scalePt(mid.x + dx - width / 2, s),
            scalePt(mid.y + dy - LABEL_H / 2, s),
            scalePt(width, s),
            scalePt(LABEL_H, s),
            [rel.label],
            scaledFontSizeHalfPt(LABEL_SIZE_HALFPT, s),
            { align: 'ctr' },
          ),
          i + 1,
          'relation label',
        ),
      );
    }
  }
  parts.push(...labelTexts);

  for (const entity of chart.entities) {
    const f = placed.entityFrames.get(entity.id);
    if (f) parts.push(...entityShapes(nextId, names, entity, sizes.get(entity.id)!, f.x + dx, f.y + dy, s));
  }

  const content = parts.join('\n');
  const docPrId = nextId();
  return names.write(wrapDrawingCanvas(content, canvasW, canvasH, docPrId, 'ER diagram', options));
}
