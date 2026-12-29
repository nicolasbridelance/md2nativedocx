/**
 * OOXML translator for a Mermaid `classDiagram` (Family B — reuses Dagre for
 * layout and the same `wps:wsp`-on-`wpc:wpc` shape primitives as
 * `../quadrant/translator.ts`/`../venn/translator.ts`/`../mindmap/translator.ts`,
 * with a node rendering extended to a 3-compartment box (name / attributes /
 * methods) instead of a single label, and relationship lines carrying one of
 * 4 distinct end markers instead of a single arrow style.
 *
 * Unlike `mindmap`'s radial layout, a class diagram's relationships form an
 * arbitrary graph (not a tree), so it is placed by Dagre directly rather than
 * by the flowchart's `layout()`, which assumes single-label node boxes. That
 * placement lives in `./layout.ts`, shared with the `.drawio` output
 * (`./drawio-translator.ts`); this module measures its boxes in Word's fonts
 * ({@link boxSizeFor}) and draws.
 *
 * Relationship lines are straight (box-center to box-center, each end
 * trimmed to its own box border via {@link edgePoint}), not Dagre-routed
 * multi-point polylines like `ooxml-translator.ts`'s flowchart edges — a
 * deliberate v1 simplification (see `parser.ts`'s doc comment for the rest
 * of the v1 scope) that keeps this module from having to re-derive
 * flowchart's considerably more involved connector-routing/magnetic-anchor
 * machinery for a diagram family that is typically far smaller (a handful of
 * classes, not hundreds of flowchart nodes).
 *
 * Markers: OOXML's `a:headEnd`/`a:tailEnd` are always filled with the line colour, so the hollow UML
 * markers (open triangle for inheritance/realization, open diamond for aggregation) are drawn as their own
 * white polygons over the end of the line (`hollowMarker`, `../../translator/graph-shapes.ts`), while
 * composition (filled diamond) and association/dependency (small triangle) stay line ends. A class box is
 * itself several separate shapes and its lines are not attached to it, so a detached marker loses nothing.
 *
 * Namespaces are drawn as dashed boxes behind their classes with the look of a flowchart subgraph, the
 * title in the band `./layout.ts` adds above each.
 *
 * `edgePoint`/`connector`/`rect`/`textBoxLines` live in
 * `../../translator/graph-shapes.ts`, not here — extracted once
 * `../state-diagram/translator.ts` needed the exact same primitives (see
 * that module's own doc comment).
 */

import type { ClassBox, ClassDiagram, ClassMember, ClassRelationType } from './types.js';
import { boxShape } from '../../translator/boxes.js';
import { validateHexColor } from '../../translator/xml-escape.js';
import { textColorFor } from '../../translator/text-color.js';
import { estimateTextWidth } from '../../layout/layout.js';
import {
  createIdAllocator,
  scaledExtent,
  scaledFontSizeHalfPt,
  scaledLineWidthEmu,
  wrapDrawingCanvas,
  type CanvasOptions,
} from '../../translator/canvas.js';
import { connector, edgePoint, HOLLOW_SIZE_PX, hollowMarker, rect, scalePt, textBoxLines, type ArrowMarker, type HollowMarker } from '../../translator/graph-shapes.js';
import {
  CARDINALITY_ALONG,
  CARDINALITY_ASIDE,
  LABEL_FONT_PX,
  layoutClassDiagram,
  relationEnds,
  LOLLIPOP_D,
  LOLLIPOP_LABEL_GAP,
  NAMESPACE_TITLE_H,
  NAMESPACE_TITLE_SIZE_HALFPT,
  NOTE_FONT_PX,
  type BoxSize,
} from './layout.js';
import { ShapeNames } from '../../translator/shape-names.js';

const LINE_COLOR = '2F5496';
const TITLE_FILL = 'D9E2F3';

const TITLE_FONT_PX = 13;
const MEMBER_FONT_PX = 10;
const TITLE_SIZE_HALFPT = 22;
const MEMBER_SIZE_HALFPT = 18;
const LABEL_SIZE_HALFPT = 16;
/** Height of the white background under a relationship label (8 pt text), as in the requirement diagram. */
const LABEL_BG_H = 14;

const TITLE_H = 32;
/** Extra title height for an annotation line (`«interface»`) above the name. */
const ANNOTATION_H = 16;
/**
 * One member line: Word lays out the 9 pt Aptos lines 11.83 pt (15.8 px) apart under the reference
 * document's 1.08 line spacing (measured in Word 2026-11-27, ten members). The former 22 px left a gap
 * growing under the members, about 6 px a line.
 */
const ROW_H = 16;
const COMPARTMENT_PAD_Y = 6;
const PAD_X = 10;

/** Namespace box: a flowchart subgraph's look (its E8E8E8 fill at 40 % over white, grey dashed border). */
const NAMESPACE_FILL = 'F6F6F6';
const NAMESPACE_LINE = '999999';
/** Note: Mermaid's default note colours (pale yellow, olive border), folded corner, left-aligned lines. */
const NOTE_FILL = 'FFF5AD';
const NOTE_LINE = 'AAAA33';

const STYLE_BY_TYPE: Readonly<Record<ClassRelationType, { dash: 'solid' | 'dash'; marker: ArrowMarker; size: 'sm' | 'lg'; hollow?: HollowMarker }>> = {
  // Inheritance, realization and aggregation end in a hollow marker drawn as its own shape (a line end is always filled).
  inheritance: { dash: 'solid', marker: 'none', size: 'lg', hollow: 'triangle' },
  realization: { dash: 'dash', marker: 'none', size: 'lg', hollow: 'triangle' },
  composition: { dash: 'solid', marker: 'diamond', size: 'lg' },
  aggregation: { dash: 'solid', marker: 'none', size: 'lg', hollow: 'diamond' },
  association: { dash: 'solid', marker: 'triangle', size: 'sm' },
  dependency: { dash: 'dash', marker: 'triangle', size: 'sm' },
  link: { dash: 'solid', marker: 'none', size: 'sm' },
  // Drawn apart (a circle at the interface's end, see `lollipopShapes`); never through this table.
  lollipop: { dash: 'solid', marker: 'none', size: 'sm' },
  dashedLink: { dash: 'dash', marker: 'none', size: 'sm' },
};

function memberDisplay(m: ClassMember): string {
  return m.visibility ? `${m.visibility}${m.text}` : m.text;
}

/** The annotation line drawn above the name, `«interface»`, or `undefined`: only the first, as Mermaid does. */
function annotationLine(box: ClassBox): string | undefined {
  const first = box.annotations?.[0];
  return first === undefined ? undefined : `«${first}»`;
}

function boxSizeFor(box: ClassBox): BoxSize {
  let width = estimateTextWidth(box.label, TITLE_FONT_PX) + PAD_X * 2 + 16;
  const annotation = annotationLine(box);
  if (annotation !== undefined) width = Math.max(width, estimateTextWidth(annotation, MEMBER_FONT_PX) + PAD_X * 2);
  for (const m of [...box.attributes, ...box.methods]) {
    width = Math.max(width, estimateTextWidth(memberDisplay(m), MEMBER_FONT_PX) + PAD_X * 2);
  }
  width = Math.max(90, width);
  const attrH = box.attributes.length > 0 ? box.attributes.length * ROW_H + COMPARTMENT_PAD_Y : 0;
  const methodH = box.methods.length > 0 ? box.methods.length * ROW_H + COMPARTMENT_PAD_Y : 0;
  const titleH = TITLE_H + (annotation === undefined ? 0 : ANNOTATION_H);
  return { width, height: titleH + attrH + methodH, titleH, attrH, methodH };
}

function classBoxShapes(nextId: () => number, names: ShapeNames, box: ClassBox, size: BoxSize, x: number, y: number, s: number): string[] {
  const parts: string[] = [];
  const bx = scalePt(x, s);
  const by = scalePt(y, s);
  const w = scalePt(size.width, s);
  const titleH = scalePt(size.titleH, s);
  const attrH = scalePt(size.attrH, s);
  const methodH = scalePt(size.methodH, s);
  const totalH = titleH + attrH + methodH;
  const borderW = scaledLineWidthEmu(9525, s);

  // Colours from `style` / `classDef`, validated before they reach the XML (AGENTS.md rule 2). A styled fill
  // covers the whole box, title included, as in Mermaid; unstyled, the title band keeps its own tint. Text
  // is the `color:` given, else black or white to suit what it sits on.
  const styledFill = box.fill === undefined ? undefined : validateHexColor(box.fill, 'FFFFFF');
  const bodyFill = styledFill ?? 'FFFFFF';
  const titleFill = styledFill ?? TITLE_FILL;
  const line = validateHexColor(box.stroke, LINE_COLOR);
  const textOn = (fill: string): string => validateHexColor(box.textColor, textColorFor(fill));

  parts.push(rect(nextId(), bx, by, w, totalH, bodyFill, line, box.label));
  parts.push(rect(nextId(), bx, by, w, titleH, titleFill, undefined, `${box.label} title`));

  let dividerY = by + titleH;
  if (attrH > 0) {
    parts.push(rect(nextId(), bx, dividerY - Math.round(borderW / 2), w, borderW, line, undefined, 'Divider'));
    dividerY += attrH;
  }
  if (methodH > 0) {
    parts.push(rect(nextId(), bx, dividerY - Math.round(borderW / 2), w, borderW, line, undefined, 'Divider'));
  }

  const annotation = annotationLine(box);
  if (annotation === undefined) {
    parts.push(names.name(textBoxLines(nextId(), bx, by, w, titleH, [box.label], scaledFontSizeHalfPt(TITLE_SIZE_HALFPT, s), { bold: true, align: 'ctr', color: textOn(titleFill) }), box.id, 'class'));
  } else {
    // `«interface»` in the member size, then the name in bold, in the same title compartment.
    const annotationH = scalePt(ANNOTATION_H + 4, s);
    parts.push(
      names.name(textBoxLines(nextId(), bx, by + scalePt(2, s), w, annotationH, [annotation], scaledFontSizeHalfPt(MEMBER_SIZE_HALFPT, s), { align: 'ctr', color: textOn(titleFill) }), box.id, 'annotation'),
    );
    parts.push(
      names.name(
        textBoxLines(nextId(), bx, by + scalePt(ANNOTATION_H, s), w, titleH - scalePt(ANNOTATION_H, s), [box.label], scaledFontSizeHalfPt(TITLE_SIZE_HALFPT, s), { bold: true, align: 'ctr', color: textOn(titleFill) }),
        box.id,
        'class',
      ),
    );
  }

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
          box.attributes.map(memberDisplay),
          scaledFontSizeHalfPt(MEMBER_SIZE_HALFPT, s),
          { color: textOn(bodyFill) },
        ),
        box.id,
        'attributes',
      ),
    );
  }
  if (methodH > 0) {
    parts.push(
      names.name(
        textBoxLines(
          nextId(),
          bx + padX,
          by + titleH + attrH,
          w - 2 * padX,
          methodH,
          box.methods.map(memberDisplay),
          scaledFontSizeHalfPt(MEMBER_SIZE_HALFPT, s),
          { color: textOn(bodyFill) },
        ),
        box.id,
        'methods',
      ),
    );
  }
  return parts;
}

/** Translate a parsed class diagram into a self-contained WordprocessingML
 * paragraph. An empty diagram renders a visible note, matching
 * `../venn/translator.ts`'s zero-sets convention — never a silent blank
 * canvas. */
export function translateClassDiagramToOoxml(chart: ClassDiagram, options: CanvasOptions = {}): string {
  if (chart.classes.length === 0) {
    return [
      '<w:p xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">',
      '  <w:pPr><w:spacing w:before="0" w:after="120"/></w:pPr>',
      '  <w:r>',
      '    <w:rPr><w:i/><w:color w:val="808080"/><w:sz w:val="18"/></w:rPr>',
      '    <w:t xml:space="preserve">This class diagram has no content to render.</w:t>',
      '  </w:r>',
      '</w:p>',
    ].join('\n');
  }

  const placed = layoutClassDiagram(chart, boxSizeFor, options);
  const { sizes, centres, namespaces, interfaceCentres } = placed;
  const nsBoxes = placed.namespaceBoxes;
  const noteSizes = placed.notes.map((n) => n.size);
  const noteCentres = placed.notes.map((n) => n.centre);
  const notes = chart.notes ?? [];
  const interfaces = chart.interfaces ?? [];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const c of interfaceCentres.values()) {
    // The name may sit on any side of the circle: leave room for it all round.
    const room = LOLLIPOP_D / 2 + LOLLIPOP_LABEL_GAP + 60;
    minX = Math.min(minX, c.x - room);
    maxX = Math.max(maxX, c.x + room);
    minY = Math.min(minY, c.y - room);
    maxY = Math.max(maxY, c.y + room);
  }
  for (const box of chart.classes) {
    const n = centres.get(box.id)!;
    const size = sizes.get(box.id)!;
    minX = Math.min(minX, n.x - size.width / 2);
    maxX = Math.max(maxX, n.x + size.width / 2);
    minY = Math.min(minY, n.y - size.height / 2);
    maxY = Math.max(maxY, n.y + size.height / 2);
  }
  noteCentres.forEach((c, i) => {
    const size = noteSizes[i]!;
    minX = Math.min(minX, c.x - size.width / 2);
    maxX = Math.max(maxX, c.x + size.width / 2);
    minY = Math.min(minY, c.y - size.height / 2);
    maxY = Math.max(maxY, c.y + size.height / 2);
  });
  for (const box of nsBoxes.values()) {
    minX = Math.min(minX, box.x);
    maxX = Math.max(maxX, box.x + box.width);
    minY = Math.min(minY, box.y);
    maxY = Math.max(maxY, box.y + box.height);
  }
  const PAD = 24;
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

  // Namespace boxes first, outer before inner (a parent is listed first), so they stay behind; then
  // relationships (z-order = emission order), so class boxes always render on top of the lines feeding into them.
  for (const ns of namespaces) {
    const box = nsBoxes.get(ns.id);
    if (!box) continue;
    const x = scalePt(box.x + dx, s);
    const y = scalePt(box.y + dy, s);
    const w = scalePt(box.width, s);
    parts.push(boxShape(nextId(), x, y, w, scalePt(box.height, s), [''], { fill: NAMESPACE_FILL, line: NAMESPACE_LINE, color: '000000', dashed: true }, MEMBER_FONT_PX, s));
    parts.push(names.name(textBoxLines(nextId(), x, y, w, scalePt(NAMESPACE_TITLE_H, s), [ns.label], scaledFontSizeHalfPt(NAMESPACE_TITLE_SIZE_HALFPT, s), { align: 'ctr' }), ns.id, 'namespace'));
  }

  // Notes: the dotted line to their class first, then the note itself.
  notes.forEach((note, i) => {
    const c = noteCentres[i]!;
    const size = noteSizes[i]!;
    const target = note.for === undefined ? undefined : centres.get(note.for);
    if (target) {
      const targetSize = sizes.get(note.for!)!;
      const a = edgePoint(c.x, c.y, size.width / 2, size.height / 2, target.x, target.y);
      const b = edgePoint(target.x, target.y, targetSize.width / 2, targetSize.height / 2, c.x, c.y);
      parts.push(
        names.name(
          connector(nextId(), scalePt(a.x + dx, s), scalePt(a.y + dy, s), scalePt(b.x + dx, s), scalePt(b.y + dy, s), NOTE_LINE, scaledLineWidthEmu(9525, s), 'dash', 'none', 'sm', 'none', 'sm'),
          i + 1,
          'note line',
        ),
      );
    }
    parts.push(
      names.name(
        boxShape(
          nextId(),
          scalePt(c.x - size.width / 2 + dx, s),
          scalePt(c.y - size.height / 2 + dy, s),
          scalePt(size.width, s),
          scalePt(size.height, s),
          note.text.split('\n'),
          { fill: NOTE_FILL, line: NOTE_LINE, color: '000000', align: 'left', prst: 'foldedCorner' },
          NOTE_FONT_PX,
          s,
        ),
        i + 1,
        'note',
      ),
    );
  });

  // Lollipops: a line from the class to a hollow circle, the interface's name just beyond it.
  for (const [i, itf] of interfaces.entries()) {
    const c = interfaceCentres.get(itf.id);
    const owner = centres.get(itf.classId);
    if (!c || !owner) continue;
    const ownerSize = sizes.get(itf.classId)!;
    const length = Math.hypot(c.x - owner.x, c.y - owner.y) || 1;
    const ux = (c.x - owner.x) / length;
    const uy = (c.y - owner.y) / length;
    const start = edgePoint(owner.x, owner.y, ownerSize.width / 2, ownerSize.height / 2, c.x, c.y);
    const end = { x: c.x - (ux * LOLLIPOP_D) / 2, y: c.y - (uy * LOLLIPOP_D) / 2 };
    parts.push(
      names.name(
        connector(nextId(), scalePt(start.x + dx, s), scalePt(start.y + dy, s), scalePt(end.x + dx, s), scalePt(end.y + dy, s), LINE_COLOR, scaledLineWidthEmu(9525, s), 'solid', 'none', 'sm', 'none', 'sm'),
        i + 1,
        'interface line',
      ),
    );
    const d = scalePt(LOLLIPOP_D, s);
    parts.push(boxShape(nextId(), scalePt(c.x - LOLLIPOP_D / 2 + dx, s), scalePt(c.y - LOLLIPOP_D / 2 + dy, s), d, d, [''], { fill: 'FFFFFF', line: LINE_COLOR, color: '000000', prst: 'ellipse' }, MEMBER_FONT_PX, s));
    const width = estimateTextWidth(itf.label, MEMBER_FONT_PX) + 8;
    const beyond = LOLLIPOP_D / 2 + LOLLIPOP_LABEL_GAP;
    const lx = c.x + ux * (beyond + width / 2);
    const ly = c.y + uy * (beyond + 10);
    parts.push(
      names.name(
        textBoxLines(nextId(), scalePt(lx - width / 2 + dx, s), scalePt(ly - 10 + dy, s), scalePt(width, s), scalePt(20, s), [itf.label], scaledFontSizeHalfPt(MEMBER_SIZE_HALFPT, s), { align: 'ctr' }),
        i + 1,
        'interface',
      ),
    );
  }

  const ends = relationEnds(chart, placed);
  chart.relationships.forEach((rel, relIndex) => {
    const placedEnds = ends.get(relIndex);
    if (!placedEnds) return;
    const p1 = placedEnds.start;
    const p2 = placedEnds.end;
    const style = STYLE_BY_TYPE[rel.type];
    const atFrom = rel.markerEnd === 'from' || rel.markerEnd === 'both';
    const atTo = rel.markerEnd === 'to' || rel.markerEnd === 'both';
    const headMarker = atFrom ? style.marker : 'none';
    const tailMarker = atTo ? style.marker : 'none';
    parts.push(
      names.name(
        connector(
          nextId(),
          scalePt(p1.x + dx, s),
          scalePt(p1.y + dy, s),
          scalePt(p2.x + dx, s),
          scalePt(p2.y + dy, s),
          LINE_COLOR,
          scaledLineWidthEmu(9525, s),
          style.dash,
          headMarker,
          style.size,
          tailMarker,
          style.size,
        ),
        relIndex + 1,
        'relation',
      ),
    );
    if (style.hollow !== undefined) {
      // A hollow marker sits at each end that carries one, pointing at the box, over the line's last stretch.
      const size = HOLLOW_SIZE_PX[style.hollow];
      for (const [tip, other] of [...(atFrom ? [[p1, p2]] : []), ...(atTo ? [[p2, p1]] : [])] as Array<[typeof p1, typeof p1]>) {
        parts.push(
          hollowMarker(
            nextId(),
            style.hollow,
            { x: scalePt(tip.x + dx, s), y: scalePt(tip.y + dy, s) },
            { x: scalePt(other.x + dx, s), y: scalePt(other.y + dy, s) },
            scalePt(size.length, s),
            scalePt(size.width, s),
            LINE_COLOR,
            scaledLineWidthEmu(9525, s),
          ),
        );
      }
    }
    // Cardinalities just off each end, on one side of the line, clear of the end's marker.
    for (const [text, at, other, role] of [
      [rel.fromCardinality, p1, p2, 'relation start'],
      [rel.toCardinality, p2, p1, 'relation end'],
    ] as const) {
      if (text === undefined) continue;
      const length = Math.hypot(other.x - at.x, other.y - at.y) || 1;
      const ux = (other.x - at.x) / length;
      const uy = (other.y - at.y) / length;
      const cx = at.x + ux * CARDINALITY_ALONG - uy * CARDINALITY_ASIDE;
      const cy = at.y + uy * CARDINALITY_ALONG + ux * CARDINALITY_ASIDE;
      const width = estimateTextWidth(text, LABEL_FONT_PX) + 8;
      labelTexts.push(
        names.name(
          textBoxLines(
            nextId(),
            scalePt(cx + dx - width / 2, s),
            scalePt(cy + dy - 9, s),
            scalePt(width, s),
            scalePt(18, s),
            [text],
            scaledFontSizeHalfPt(LABEL_SIZE_HALFPT, s),
            { align: 'ctr' },
          ),
          relIndex + 1,
          role,
        ),
      );
    }
    if (rel.label) {
      const midX = p1.x + (p2.x - p1.x) * placedEnds.labelAt;
      const midY = p1.y + (p2.y - p1.y) * placedEnds.labelAt;
      const labelWidth = estimateTextWidth(rel.label, LABEL_FONT_PX) + 12;
      // A white background under the label, as Mermaid gives its relationship labels (`labelBkg`): without
      // it the line runs through the text, which then reads as struck through.
      parts.push(
        rect(nextId(), scalePt(midX + dx - labelWidth / 2, s), scalePt(midY + dy - LABEL_BG_H / 2, s), scalePt(labelWidth, s), scalePt(LABEL_BG_H, s), 'FFFFFF', undefined, `${rel.label} background`),
      );
      labelTexts.push(
        names.name(
          textBoxLines(
            nextId(),
            scalePt(midX + dx - labelWidth / 2, s),
            scalePt(midY + dy - 10, s),
            scalePt(labelWidth, s),
            scalePt(20, s),
            [rel.label],
            scaledFontSizeHalfPt(LABEL_SIZE_HALFPT, s),
            { align: 'ctr' },
          ),
          relIndex + 1,
          'relation label',
        ),
      );
    }
  });
  parts.push(...labelTexts);

  for (const box of chart.classes) {
    const n = centres.get(box.id)!;
    const size = sizes.get(box.id)!;
    parts.push(...classBoxShapes(nextId, names, box, size, n.x - size.width / 2 + dx, n.y - size.height / 2 + dy, s));
  }

  const content = parts.join('\n');
  const docPrId = nextId();
  return names.write(wrapDrawingCanvas(content, canvasW, canvasH, docPrId, 'Class diagram', options));
}
