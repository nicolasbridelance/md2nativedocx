/**
 * SmartArt generator for the `tree` topology (`docs/specs/FUTURE_mmd2smartart_SPEC.md`
 * §7 step 4; classification comes from {@link classifyTopology} in
 * `./classify.ts`, not repeated here).
 *
 * Produces all four OOXML diagram parts a `tree` SmartArt needs: `data`,
 * `layout`, `colors`, `style` — same four-part recipe as `chain.ts` (ADR 0004
 * "Round 5"), all original, none copied from or derived from a real
 * Word-emitted file.
 *
 * **Scope: depth-2 trees only** (a root plus a single row of direct
 * children — `classify.ts`'s `MAX_TREE_DEPTH` is 2 for exactly this reason).
 * The fixed `layoutDef` below reserves a static height split (35% node /
 * 55% children row) at its one nesting level; naively repeating that split
 * at further nesting levels would misallocate space for any node that
 * doesn't actually have grandchildren, since the split is static rather
 * than computed from the real subtree shape the way Word's own built-in
 * `hierarchy1` is. Supporting depth > 2 needs a different, size-aware
 * scheme, not just more copy-pasted levels of the same template.
 */

import type { Flowchart, FlowNode } from '../types.js';
import { validateHexColor } from '../translator/xml-escape.js';
import { CONN_STYLE_DEF, buildColorsXml, buildStyleXml, connColorsDef, type SmartArtStyle } from './styles.js';
import { DRAWING_EXT_LST_XML, buildDiagramDrawingXml, treeShapes } from './drawing.js';
import type { SmartArtGenerateOptions } from './generate-options.js';
import { nodeGeom, presSpPrXml } from './node-shape.js';
import { boxText, pointTextXml } from './text.js';

/** The four OOXML diagram parts a `tree` SmartArt diagram needs. */
export interface SmartArtTreeOutput {
  /** `word/diagrams/data{N}.xml` — `dgm:dataModel`, generated per diagram. */
  dataXml: string;
  /** `word/diagrams/layout{N}.xml` — `dgm:layoutDef`, constant across diagrams. */
  layoutXml: string;
  /** `word/diagrams/colors{N}.xml` — `dgm:colorsDef`, constant across diagrams. */
  colorsXml: string;
  /** `word/diagrams/quickStyle{N}.xml` — `dgm:styleDef`, constant across diagrams. */
  styleXml: string;
  /** `word/diagrams/drawing{N}.xml` — pre-rendered `dsp:drawing`, only when `options.drawing` was set. */
  drawingXml?: string;
}

const DGM_NS = 'http://schemas.openxmlformats.org/drawingml/2006/diagram';
const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';

/** `layoutDef` URN for the vertical (Mermaid `TD`: root-on-top) tree variant. */
export const TREE_LAYOUT_URN = 'urn:md2nativedocx/smartart-layout/tree1';
/** `layoutDef` URN for the horizontal (Mermaid `LR`: root-on-left) tree variant. */
export const TREE_LAYOUT_LR_URN = 'urn:md2nativedocx/smartart-layout/tree1-lr';
/** `layoutDef` URN for the vertical (Mermaid `BT`: root-on-bottom) tree variant. */
export const TREE_LAYOUT_BT_URN = 'urn:md2nativedocx/smartart-layout/tree1-bt';
/** `layoutDef` URN for the horizontal (Mermaid `RL`: root-on-right) tree variant. */
export const TREE_LAYOUT_RL_URN = 'urn:md2nativedocx/smartart-layout/tree1-rl';

/**
 * Original `dgm:layoutDef` for a 2-level tree: one root box (`level1Main`,
 * styled `node1`) above a `lin`-distributed row of an arbitrary number of
 * child boxes (`level2Main`, styled `node2`). `root`/`level1` use the
 * `composite` algorithm with fixed-fraction constraints (`refType`+`fact`,
 * e.g. the child row is pinned to the bottom 55% of `level1`'s own height)
 * — the same technique real hierarchy-style SmartArt layouts use to
 * position a background/text pair, adapted to a text-box/children-row pair.
 *
 * Verified empirically by rendering this exact XML under headless
 * LibreOffice with a hand-built `presOf`/`presParOf` mirror (this session,
 * `docs/adr/spikes/spike-smartart/spike.md`): renders a root box above
 * a correctly-styled 2-box child row. Two bugs found and fixed en route,
 * both against the file that had shipped in the spike, neither ever caught
 * by the (XML-structure-only) unit test suite:
 *  1. Every `dgm:constr` here originally used a fixed `val` (e.g. `val="0.35"`)
 *     to mean "35% of the parent" — `val` is a literal number, not a
 *     fraction; every box in the diagram had a near-zero physical size,
 *     invisible in LibreOffice and reported as "no shapes" in Word. Fixed
 *     by switching to `refType="h" fact="0.35"` (relative-to-parent), the
 *     idiom actually used for proportional constraints.
 *  2. The data model needs a `presOf` connecting the `doc` point itself to
 *     the `p-root` presentation point (see `buildTreeDataXml` below) — see
 *     `chain.ts`'s identical fix for the shared root cause.
 *
 * **Third bug, found in real Word (2026-09-05), invisible to LibreOffice for
 * a structural reason, not just bad luck**: both `level1Main` (the root
 * box) and `level2Main` (each child box) originally declared
 * `<dgm:presOf axis="self" ptType="node" st="1" cnt="0"/>`. LibreOffice
 * never evaluates a layout's own `presOf`/`forEach` live — it only displays
 * whatever presentation mirror `buildTreeDataXml` hand-authored in the data
 * model (ADR 0004 "Round 5"), so this line has zero effect there. Real
 * Word, unlike LibreOffice, *can* resolve `forEach`/`presOf` dynamically —
 * and for the root, evaluated live, `axis="desOrSelf"` matches the root
 * **and every descendant** (all its children), `st="1" cnt="0"` meaning
 * "all matches from the first" — so the root's own text box additionally
 * renders every child's text as a bulleted sub-list inside itself, on top
 * of those same children already getting their own, correct `level2Main`
 * boxes below. A leaf child has no descendants, so `level2Main` looked
 * fine by comparison — the bug was root-only at this module's current
 * depth-2 scope, but the same axis would misfire on any child that gained
 * its own descendants once adaptive-depth trees exist (TODO.md). Fixed by
 * using `axis="self"` on both: "this exact node, nothing beneath it" is
 * what a single-node text box is actually supposed to mean here, whether
 * or not that node happens to have children. `chain.ts`/`cycle.ts` carry
 * the identical pre-fix line but never hit the bug in practice (their data
 * model has no real parent-child nesting among content nodes to begin
 * with) — fixed there too anyway, since `axis="self"` is the correct
 * semantic regardless, not merely the one that happens not to misfire.
 */
export const TREE_LAYOUT_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  `<dgm:layoutDef xmlns:dgm="${DGM_NS}" xmlns:a="${A_NS}" uniqueId="${TREE_LAYOUT_URN}">` +
  '<dgm:title val=""/><dgm:desc val=""/>' +
  '<dgm:catLst><dgm:cat type="hierarchy" pri="1"/></dgm:catLst>' +
  '<dgm:sampData useDef="1"><dgm:dataModel><dgm:ptLst/><dgm:bg/><dgm:whole/></dgm:dataModel></dgm:sampData>' +
  '<dgm:styleData useDef="1"><dgm:dataModel><dgm:ptLst/><dgm:bg/><dgm:whole/></dgm:dataModel></dgm:styleData>' +
  '<dgm:clrData useDef="1"><dgm:dataModel><dgm:ptLst/><dgm:bg/><dgm:whole/></dgm:dataModel></dgm:clrData>' +
  '<dgm:layoutNode name="root">' +
  '<dgm:alg type="composite"/><dgm:shape/>' +
  '<dgm:constrLst>' +
  '<dgm:constr op="equ" type="primFontSz" for="des" ptType="node" val="20"/>' +
  '<dgm:constr type="w" for="ch" forName="level1" refType="w"/>' +
  '<dgm:constr type="h" for="ch" forName="level1" refType="h"/>' +
  '<dgm:constr type="t" for="ch" forName="level1" val="0"/>' +
  '<dgm:constr type="l" for="ch" forName="level1" val="0"/>' +
  '</dgm:constrLst>' +
  '<dgm:forEach name="rootForEach" axis="ch" ptType="node" st="1" cnt="1">' +
  '<dgm:layoutNode name="level1">' +
  '<dgm:alg type="composite"/><dgm:shape/>' +
  '<dgm:constrLst>' +
  '<dgm:constr type="w" for="ch" forName="level1Main" refType="w"/>' +
  '<dgm:constr type="h" for="ch" forName="level1Main" refType="h" fact="0.35"/>' +
  '<dgm:constr type="t" for="ch" forName="level1Main" val="0"/>' +
  '<dgm:constr type="l" for="ch" forName="level1Main" val="0"/>' +
  '<dgm:constr type="w" for="ch" forName="level1Children" refType="w"/>' +
  '<dgm:constr type="h" for="ch" forName="level1Children" refType="h" fact="0.55"/>' +
  '<dgm:constr type="t" for="ch" forName="level1Children" refType="h" fact="0.45"/>' +
  '<dgm:constr type="l" for="ch" forName="level1Children" val="0"/>' +
  '</dgm:constrLst>' +
  '<dgm:layoutNode name="level1Main" styleLbl="node1">' +
  '<dgm:alg type="tx"/><dgm:shape type="roundRect"/>' +
  '<dgm:presOf axis="self" ptType="node" st="1" cnt="0"/>' +
  '<dgm:constrLst>' +
  '<dgm:constr type="lMarg" refType="primFontSz" fact="0.15"/>' +
  '<dgm:constr type="rMarg" refType="primFontSz" fact="0.15"/>' +
  '<dgm:constr type="tMarg" refType="primFontSz" fact="0.15"/>' +
  '<dgm:constr type="bMarg" refType="primFontSz" fact="0.15"/>' +
  '</dgm:constrLst>' +
  '<dgm:ruleLst><dgm:rule type="primFontSz" val="5"/></dgm:ruleLst>' +
  '</dgm:layoutNode>' +
  '<dgm:layoutNode name="level1Children">' +
  '<dgm:alg type="lin"/><dgm:shape/>' +
  '<dgm:constrLst>' +
  '<dgm:constr type="w" for="ch" forName="level2composite" refType="w"/>' +
  '<dgm:constr type="h" for="ch" forName="level2composite" refType="h"/>' +
  '<dgm:constr op="equ" type="sp" refType="w" refFor="ch" refForName="level2composite" fact="0.1"/>' +
  '</dgm:constrLst>' +
  '<dgm:forEach name="level2ForEach" axis="ch">' +
  // The elbow line from the parent box to each child box: a `conn` node on the child's `parTrans` point (the
  // shape Word's own hierarchy layouts use). Which sides it leaves/enters depends on the direction
  // (`withConnPts`); zero padding so it touches both boxes.
  '<dgm:forEach name="level2ConnForEach" axis="self" ptType="parTrans" cnt="1">' +
  '<dgm:layoutNode name="level2Conn" styleLbl="parChTrans1D2">' +
  '<dgm:alg type="conn"><dgm:param type="dim" val="1D"/><dgm:param type="endSty" val="noArr"/><dgm:param type="connRout" val="bend"/><dgm:param type="begPts" val="bCtr"/><dgm:param type="endPts" val="tCtr"/></dgm:alg>' +
  '<dgm:shape xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" type="conn" r:blip=""/>' +
  '<dgm:presOf axis="self"/>' +
  '<dgm:constrLst><dgm:constr type="w" val="1"/><dgm:constr type="h" val="1"/><dgm:constr type="begPad"/><dgm:constr type="endPad"/></dgm:constrLst>' +
  '</dgm:layoutNode>' +
  '</dgm:forEach>' +
  '<dgm:forEach name="level2NodeForEach" axis="self" ptType="node">' +
  '<dgm:layoutNode name="level2composite">' +
  '<dgm:alg type="composite"/><dgm:shape/>' +
  '<dgm:layoutNode name="level2Main" styleLbl="node2">' +
  '<dgm:alg type="tx"/><dgm:shape type="roundRect"/>' +
  '<dgm:presOf axis="self" ptType="node" st="1" cnt="0"/>' +
  '<dgm:constrLst>' +
  '<dgm:constr type="lMarg" refType="primFontSz" fact="0.15"/>' +
  '<dgm:constr type="rMarg" refType="primFontSz" fact="0.15"/>' +
  '<dgm:constr type="tMarg" refType="primFontSz" fact="0.15"/>' +
  '<dgm:constr type="bMarg" refType="primFontSz" fact="0.15"/>' +
  '</dgm:constrLst>' +
  '<dgm:ruleLst><dgm:rule type="primFontSz" val="5"/></dgm:ruleLst>' +
  '</dgm:layoutNode>' +
  '</dgm:layoutNode>' +
  '</dgm:forEach>' +
  '</dgm:forEach>' +
  '</dgm:layoutNode>' +
  '</dgm:layoutNode>' +
  '</dgm:forEach>' +
  '</dgm:layoutNode>' +
  '</dgm:layoutDef>';

/** Sides of the parent/child boxes the connector line leaves and enters, per direction. */
const TREE_CONN_PTS = /<dgm:param type="begPts" val="\w+"\/><dgm:param type="endPts" val="\w+"\/>/;
function withConnPts(layoutXml: string, beg: string, end: string): string {
  return layoutXml.replace(TREE_CONN_PTS, `<dgm:param type="begPts" val="${beg}"/><dgm:param type="endPts" val="${end}"/>`);
}

/**
 * The horizontal (Mermaid `LR`: root-on-left, children stacked in a column)
 * variant of {@link TREE_LAYOUT_XML}. Derived by string substitution, not
 * duplicated by hand (same rationale as `chain.ts`'s `CHAIN_LAYOUT_XML_TD`):
 * the vertical variant's `level1Main`/`level1Children` fractional
 * width/height/top/left constraints are swapped (top strip + bottom area ->
 * left strip + right area), and `level1Children`'s inner `lin` gets
 * `<dgm:param type="linDir" val="fromT"/>` so its row becomes a column.
 * Verified this session by rendering the substituted XML under headless
 * LibreOffice: root box on the left, three correctly-styled child boxes
 * stacked vertically on the right.
 */
export const TREE_LAYOUT_XML_LR = withConnPts(TREE_LAYOUT_XML, 'rCtr', 'lCtr').replace(
  `uniqueId="${TREE_LAYOUT_URN}"`,
  `uniqueId="${TREE_LAYOUT_LR_URN}"`
)
  .replace(
    '<dgm:constr type="w" for="ch" forName="level1Main" refType="w"/>' +
      '<dgm:constr type="h" for="ch" forName="level1Main" refType="h" fact="0.35"/>' +
      '<dgm:constr type="t" for="ch" forName="level1Main" val="0"/>' +
      '<dgm:constr type="l" for="ch" forName="level1Main" val="0"/>' +
      '<dgm:constr type="w" for="ch" forName="level1Children" refType="w"/>' +
      '<dgm:constr type="h" for="ch" forName="level1Children" refType="h" fact="0.55"/>' +
      '<dgm:constr type="t" for="ch" forName="level1Children" refType="h" fact="0.45"/>' +
      '<dgm:constr type="l" for="ch" forName="level1Children" val="0"/>',
    '<dgm:constr type="w" for="ch" forName="level1Main" refType="w" fact="0.35"/>' +
      '<dgm:constr type="h" for="ch" forName="level1Main" refType="h"/>' +
      '<dgm:constr type="t" for="ch" forName="level1Main" val="0"/>' +
      '<dgm:constr type="l" for="ch" forName="level1Main" val="0"/>' +
      '<dgm:constr type="w" for="ch" forName="level1Children" refType="w" fact="0.55"/>' +
      '<dgm:constr type="h" for="ch" forName="level1Children" refType="h"/>' +
      '<dgm:constr type="t" for="ch" forName="level1Children" val="0"/>' +
      '<dgm:constr type="l" for="ch" forName="level1Children" refType="w" fact="0.45"/>'
  )
  .replace(
    '<dgm:layoutNode name="level1Children"><dgm:alg type="lin"/><dgm:shape/>',
    '<dgm:layoutNode name="level1Children"><dgm:alg type="lin"><dgm:param type="linDir" val="fromT"/></dgm:alg><dgm:shape/>'
  );

/**
 * The bottom-to-top (Mermaid `BT`: root-on-bottom) variant of
 * {@link TREE_LAYOUT_XML}: the same top-strip/bottom-area split, with the
 * `level1Main`/`level1Children` fractional `t`/`h` constraints swapped so the
 * root sits in the bottom 35% and the children row occupies the top 55% —
 * the mirror image of the vertical axis only. `level1Children`'s inner `lin`
 * keeps the format's implicit `fromL` default (the children row is still
 * left-to-right; only which strip is on top changed), same as
 * {@link TREE_LAYOUT_XML} itself.
 */
export const TREE_LAYOUT_XML_BT = withConnPts(TREE_LAYOUT_XML, 'tCtr', 'bCtr').replace(
  `uniqueId="${TREE_LAYOUT_URN}"`,
  `uniqueId="${TREE_LAYOUT_BT_URN}"`
).replace(
  '<dgm:constr type="w" for="ch" forName="level1Main" refType="w"/>' +
    '<dgm:constr type="h" for="ch" forName="level1Main" refType="h" fact="0.35"/>' +
    '<dgm:constr type="t" for="ch" forName="level1Main" val="0"/>' +
    '<dgm:constr type="l" for="ch" forName="level1Main" val="0"/>' +
    '<dgm:constr type="w" for="ch" forName="level1Children" refType="w"/>' +
    '<dgm:constr type="h" for="ch" forName="level1Children" refType="h" fact="0.55"/>' +
    '<dgm:constr type="t" for="ch" forName="level1Children" refType="h" fact="0.45"/>' +
    '<dgm:constr type="l" for="ch" forName="level1Children" val="0"/>',
  '<dgm:constr type="w" for="ch" forName="level1Main" refType="w"/>' +
    '<dgm:constr type="h" for="ch" forName="level1Main" refType="h" fact="0.35"/>' +
    '<dgm:constr type="t" for="ch" forName="level1Main" refType="h" fact="0.65"/>' +
    '<dgm:constr type="l" for="ch" forName="level1Main" val="0"/>' +
    '<dgm:constr type="w" for="ch" forName="level1Children" refType="w"/>' +
    '<dgm:constr type="h" for="ch" forName="level1Children" refType="h" fact="0.55"/>' +
    '<dgm:constr type="t" for="ch" forName="level1Children" val="0"/>' +
    '<dgm:constr type="l" for="ch" forName="level1Children" val="0"/>'
);

/**
 * The right-to-left (Mermaid `RL`: root-on-right) variant of
 * {@link TREE_LAYOUT_XML_LR}: the same left-strip/right-area split with
 * `level1Main`/`level1Children` mirrored horizontally — root in the right
 * 35%, children column in the left 55% — derived from the `LR` variant
 * (not `TREE_LAYOUT_XML` directly) so it inherits the same `linDir="fromT"`
 * vertical child-stacking without repeating that substitution.
 */
export const TREE_LAYOUT_XML_RL = withConnPts(TREE_LAYOUT_XML_LR, 'lCtr', 'rCtr').replace(
  `uniqueId="${TREE_LAYOUT_LR_URN}"`,
  `uniqueId="${TREE_LAYOUT_RL_URN}"`
).replace(
  '<dgm:constr type="w" for="ch" forName="level1Main" refType="w" fact="0.35"/>' +
    '<dgm:constr type="h" for="ch" forName="level1Main" refType="h"/>' +
    '<dgm:constr type="t" for="ch" forName="level1Main" val="0"/>' +
    '<dgm:constr type="l" for="ch" forName="level1Main" val="0"/>' +
    '<dgm:constr type="w" for="ch" forName="level1Children" refType="w" fact="0.55"/>' +
    '<dgm:constr type="h" for="ch" forName="level1Children" refType="h"/>' +
    '<dgm:constr type="t" for="ch" forName="level1Children" val="0"/>' +
    '<dgm:constr type="l" for="ch" forName="level1Children" refType="w" fact="0.45"/>',
  '<dgm:constr type="w" for="ch" forName="level1Main" refType="w" fact="0.35"/>' +
    '<dgm:constr type="h" for="ch" forName="level1Main" refType="h"/>' +
    '<dgm:constr type="t" for="ch" forName="level1Main" val="0"/>' +
    '<dgm:constr type="l" for="ch" forName="level1Main" refType="w" fact="0.65"/>' +
    '<dgm:constr type="w" for="ch" forName="level1Children" refType="w" fact="0.55"/>' +
    '<dgm:constr type="h" for="ch" forName="level1Children" refType="h"/>' +
    '<dgm:constr type="t" for="ch" forName="level1Children" val="0"/>' +
    '<dgm:constr type="l" for="ch" forName="level1Children" val="0"/>'
);

/**
 * Original `dgm:colorsDef` — two `styleLbl`s (`node1` for the root,
 * `node2` for children), theme-linked `a:schemeClr` fills so the diagram
 * matches the host document's theme (spec §10.4) rather than imposing a
 * fixed palette. Written from the public ECMA-376/Open-XML-SDK schema, no
 * Microsoft content.
 */
export const TREE_COLORS_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  `<dgm:colorsDef xmlns:dgm="${DGM_NS}" xmlns:a="${A_NS}" uniqueId="urn:md2nativedocx/smartart-colors/tree1" minVer="12.0">` +
  '<dgm:title val=""/><dgm:desc val=""/>' +
  '<dgm:catLst><dgm:cat type="mainScheme" pri="1"/></dgm:catLst>' +
  '<dgm:styleLbl name="node1">' +
  '<dgm:fillClrLst><a:schemeClr val="accent1"/></dgm:fillClrLst>' +
  '<dgm:linClrLst><a:schemeClr val="accent1"><a:shade val="75000"/></a:schemeClr></dgm:linClrLst>' +
  '<dgm:effectClrLst/><dgm:txLinClrLst/>' +
  '<dgm:txFillClrLst><a:schemeClr val="bg1"/></dgm:txFillClrLst>' +
  '<dgm:txEffectClrLst/>' +
  '</dgm:styleLbl>' +
  '<dgm:styleLbl name="node2">' +
  '<dgm:fillClrLst><a:schemeClr val="accent2"/></dgm:fillClrLst>' +
  '<dgm:linClrLst><a:schemeClr val="accent2"><a:shade val="75000"/></a:schemeClr></dgm:linClrLst>' +
  '<dgm:effectClrLst/><dgm:txLinClrLst/>' +
  '<dgm:txFillClrLst><a:schemeClr val="bg1"/></dgm:txFillClrLst>' +
  '<dgm:txEffectClrLst/>' +
  '</dgm:styleLbl>' +
  connColorsDef('simple') +
  '</dgm:colorsDef>';

/**
 * Original `dgm:styleDef` — same two `styleLbl`s, reference-based
 * `lnRef`/`fillRef`/`effectRef`/`fontRef` styling into the host theme (the
 * same vocabulary `ooxml-translator.ts` already uses for `wps:style`, and
 * `chain.ts`'s `CHAIN_STYLE_XML` uses for `chain`).
 */
export const TREE_STYLE_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  `<dgm:styleDef xmlns:dgm="${DGM_NS}" xmlns:a="${A_NS}" uniqueId="urn:md2nativedocx/smartart-quickstyle/tree1" minVer="12.0">` +
  '<dgm:title val=""/><dgm:desc val=""/>' +
  '<dgm:catLst><dgm:cat type="simple" pri="1"/></dgm:catLst>' +
  '<dgm:styleLbl name="node1">' +
  '<dgm:style>' +
  '<a:lnRef idx="0"><a:schemeClr val="accent1"/></a:lnRef>' +
  '<a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef>' +
  '<a:effectRef idx="0"><a:schemeClr val="accent1"/></a:effectRef>' +
  '<a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef>' +
  '</dgm:style>' +
  '</dgm:styleLbl>' +
  '<dgm:styleLbl name="node2">' +
  '<dgm:style>' +
  '<a:lnRef idx="0"><a:schemeClr val="accent2"/></a:lnRef>' +
  '<a:fillRef idx="1"><a:schemeClr val="accent2"/></a:fillRef>' +
  '<a:effectRef idx="0"><a:schemeClr val="accent2"/></a:effectRef>' +
  '<a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef>' +
  '</dgm:style>' +
  '</dgm:styleLbl>' +
  CONN_STYLE_DEF +
  '</dgm:styleDef>';

/**
 * Split a `tree`-classified flowchart into its root and direct children.
 * Assumes the flowchart has already been confirmed `tree`-eligible by
 * {@link classifyTopology} (`./classify.ts`) at depth <= 2 — this function
 * does not re-validate that; a flowchart with a grandchild (depth 3) would
 * silently drop it, since only edges from the root are followed.
 */
function rootAndChildren(flowchart: Flowchart): { root: FlowNode; children: FlowNode[] } {
  const hasIncoming = new Set(flowchart.edges.map((e) => e.to));
  const root = flowchart.nodes.find((n) => !hasIncoming.has(n.id));
  if (!root) {
    throw new Error('rootAndChildren: no node with in-degree 0 -- flowchart is not a valid tree');
  }

  const byId = new Map(flowchart.nodes.map((n) => [n.id, n]));
  const childIds = flowchart.edges.filter((e) => e.from === root.id).map((e) => e.to);
  const children = childIds.map((id) => {
    const node = byId.get(id);
    if (!node) throw new Error(`rootAndChildren: edge references unknown node "${id}"`);
    return node;
  });

  return { root, children };
}

/**
 * Map each node id to the label of the (single) edge that leads into it, if
 * that edge has one. Same convention and rationale as `chain.ts`'s identical
 * helper — spec §5.2: fold an edge label into the destination node's own
 * text, since SmartArt has no connector text box.
 */
function incomingLabelByNodeId(flowchart: Flowchart): Map<string, string> {
  const labels = new Map<string, string>();
  for (const edge of flowchart.edges) {
    if (edge.label) labels.set(edge.to, edge.label);
  }
  return labels;
}

/** `<dgm:spPr/>`, or with an `a:solidFill` override when `fill` validates as hex. */
function spPrFor(fill: string | undefined): string {
  const validated = validateHexColor(fill, '');
  return validated
    ? `<dgm:spPr><a:solidFill><a:srgbClr val="${validated}"/></a:solidFill></dgm:spPr>`
    : '<dgm:spPr/>';
}

/**
 * Build the `dgm:dataModel` for a root node and its direct children,
 * including the hand-built `presOf`/`presParOf` presentation mirror
 * {@link TREE_LAYOUT_XML}'s own `root`/`level1`/`level1Main`/
 * `level1Children`/`level2composite`/`level2Main` layoutNodes need to
 * render under LibreOffice (same requirement as `chain.ts`, ADR 0004
 * "Round 5") — including the `doc`-point-to-`p-root` `presOf` that fixes
 * the blank-render bug documented on {@link TREE_LAYOUT_XML}.
 *
 * Also folds in `edge.label` (root -> child) and `node.fill` (`classDef`),
 * both verified this session by rendering the actual output under headless
 * LibreOffice — see `chain.ts`'s identical additions for the full rationale
 * (`node.fill` renders correctly as a content-point `spPr` override; a
 * matching shape override does not and is not attempted here).
 */
function buildTreeDataXml(
  flowchart: Flowchart,
  root: FlowNode,
  children: FlowNode[],
  layoutUrn: string,
  withDrawing: boolean,
  style: SmartArtStyle,
  drawingScale = 1,
): { xml: string; drawingXml?: string } {
  const docId = '0';
  const rootId = '1';
  const childIds = children.map((_, i) => String(i + 2));
  const incomingLabel = incomingLabelByNodeId(flowchart);

  // ST_ModelId (ECMA-376 §21.4) only accepts an unsigned integer or a GUID
  // -- never an arbitrary string like this module's former "p-root"/"c1"/
  // "po0"/"pp4-3" scheme. Found with the Open XML SDK's OpenXmlValidator
  // (the validator real Word enforces strictly); this, not any missing
  // dsp:drawing fallback, was the actual cause of TODO.md's "Incident
  // SmartArt 'cycle' cassé en Word réel" (ADR 0006) -- same authoring
  // pattern shared by chain.ts/cycle.ts, fixed identically in all three.
  let nextModelId = children.length + 2;
  const newModelId = () => String(nextModelId++);
  const pRootId = newModelId();
  const pLevel1Id = newModelId();
  const pLevel1MainId = newModelId();
  const pLevel1ChildrenId = newModelId();
  const pLevel2CompositeIds = new Map(childIds.map((id) => [id, newModelId()]));
  const pLevel2MainIds = new Map(childIds.map((id) => [id, newModelId()]));
  // Every parOf link (doc -> root, root -> each child) owns a parTrans/sibTrans point pair, as in a real
  // Word-authored file; each child's parTrans point is what its connector line presents (`level2Conn`).
  const parOfIds = [newModelId(), ...childIds.map(() => newModelId())];
  const parTransIds = parOfIds.map(() => newModelId());
  const sibTransIds = parOfIds.map(() => newModelId());
  const pConnIds = new Map(childIds.map((id) => [id, newModelId()]));

  const rootPt =
    `<dgm:pt modelId="${rootId}"><dgm:prSet phldrT="[Texte]"/>${spPrFor(root.fill)}${pointTextXml(boxText(root), root.fill)}</dgm:pt>`;

  const childPts = children
    .map((node, i) => {
      const label = incomingLabel.get(node.id);
      return `<dgm:pt modelId="${childIds[i]}"><dgm:prSet phldrT="[Texte]"/>${spPrFor(node.fill)}${pointTextXml(boxText(node, label), node.fill)}</dgm:pt>`;
    })
    .join('');

  const transPts = parOfIds
    .map(
      (cxnId, i) =>
        `<dgm:pt modelId="${parTransIds[i]}" type="parTrans" cxnId="${cxnId}"><dgm:prSet/><dgm:spPr/></dgm:pt>` +
        `<dgm:pt modelId="${sibTransIds[i]}" type="sibTrans" cxnId="${cxnId}"><dgm:prSet/><dgm:spPr/></dgm:pt>`
    )
    .join('');

  const presPts =
    `<dgm:pt modelId="${pRootId}" type="pres"><dgm:prSet presAssocID="${docId}" presName="root" presStyleCnt="0"/><dgm:spPr/></dgm:pt>` +
    `<dgm:pt modelId="${pLevel1Id}" type="pres"><dgm:prSet presAssocID="${rootId}" presName="level1" presStyleCnt="0"/><dgm:spPr/></dgm:pt>` +
    `<dgm:pt modelId="${pLevel1MainId}" type="pres"><dgm:prSet presAssocID="${rootId}" presName="level1Main" presStyleLbl="node1" presStyleIdx="0" presStyleCnt="1"/>${presSpPrXml(nodeGeom(root))}</dgm:pt>` +
    `<dgm:pt modelId="${pLevel1ChildrenId}" type="pres"><dgm:prSet presAssocID="${rootId}" presName="level1Children" presStyleCnt="0"/><dgm:spPr/></dgm:pt>` +
    childIds
      .map(
        (id, i) =>
          `<dgm:pt modelId="${pConnIds.get(id)}" type="pres"><dgm:prSet presAssocID="${parTransIds[i + 1]}" presName="level2Conn" presStyleLbl="parChTrans1D2" presStyleIdx="${i}" presStyleCnt="${childIds.length}"/><dgm:spPr/></dgm:pt>` +
          `<dgm:pt modelId="${pLevel2CompositeIds.get(id)}" type="pres"><dgm:prSet presAssocID="${id}" presName="level2composite" presStyleCnt="0"/><dgm:spPr/></dgm:pt>` +
          `<dgm:pt modelId="${pLevel2MainIds.get(id)}" type="pres"><dgm:prSet presAssocID="${id}" presName="level2Main" presStyleLbl="node2" presStyleIdx="${i}" presStyleCnt="${childIds.length}"/>${presSpPrXml(nodeGeom(children[i] as FlowNode))}</dgm:pt>`
      )
      .join('');

  const parOfCxns =
    `<dgm:cxn modelId="${parOfIds[0]}" type="parOf" srcId="${docId}" destId="${rootId}" srcOrd="0" destOrd="0" parTransId="${parTransIds[0]}" sibTransId="${sibTransIds[0]}"/>` +
    childIds
      .map(
        (id, i) =>
          `<dgm:cxn modelId="${parOfIds[i + 1]}" type="parOf" srcId="${rootId}" destId="${id}" srcOrd="${i}" destOrd="0" parTransId="${parTransIds[i + 1]}" sibTransId="${sibTransIds[i + 1]}"/>`
      )
      .join('');

  const presOfCxns =
    `<dgm:cxn modelId="${newModelId()}" type="presOf" srcId="${docId}" destId="${pRootId}" srcOrd="0" destOrd="0" presId="${layoutUrn}"/>` +
    `<dgm:cxn modelId="${newModelId()}" type="presOf" srcId="${rootId}" destId="${pLevel1MainId}" srcOrd="0" destOrd="0" presId="${layoutUrn}"/>` +
    childIds
      .map(
        (id) =>
          `<dgm:cxn modelId="${newModelId()}" type="presOf" srcId="${id}" destId="${pLevel2MainIds.get(id)}" srcOrd="0" destOrd="0" presId="${layoutUrn}"/>`
      )
      .join('') +
    childIds
      .map(
        (id, i) =>
          `<dgm:cxn modelId="${newModelId()}" type="presOf" srcId="${parTransIds[i + 1]}" destId="${pConnIds.get(id)}" srcOrd="0" destOrd="0" presId="${layoutUrn}"/>`
      )
      .join('');

  const presParOfCxns =
    `<dgm:cxn modelId="${newModelId()}" type="presParOf" srcId="${pRootId}" destId="${pLevel1Id}" srcOrd="0" destOrd="0" presId="${layoutUrn}"/>` +
    `<dgm:cxn modelId="${newModelId()}" type="presParOf" srcId="${pLevel1Id}" destId="${pLevel1MainId}" srcOrd="0" destOrd="0" presId="${layoutUrn}"/>` +
    `<dgm:cxn modelId="${newModelId()}" type="presParOf" srcId="${pLevel1Id}" destId="${pLevel1ChildrenId}" srcOrd="1" destOrd="0" presId="${layoutUrn}"/>` +
    childIds
      .map(
        (id, i) =>
          `<dgm:cxn modelId="${newModelId()}" type="presParOf" srcId="${pLevel1ChildrenId}" destId="${pConnIds.get(id)}" srcOrd="${2 * i}" destOrd="0" presId="${layoutUrn}"/>` +
          `<dgm:cxn modelId="${newModelId()}" type="presParOf" srcId="${pLevel1ChildrenId}" destId="${pLevel2CompositeIds.get(id)}" srcOrd="${2 * i + 1}" destOrd="0" presId="${layoutUrn}"/>` +
          `<dgm:cxn modelId="${newModelId()}" type="presParOf" srcId="${pLevel2CompositeIds.get(id)}" destId="${pLevel2MainIds.get(id)}" srcOrd="0" destOrd="0" presId="${layoutUrn}"/>`
      )
      .join('');

  const xml = (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    `<dgm:dataModel xmlns:dgm="${DGM_NS}" xmlns:a="${A_NS}">` +
    `<dgm:ptLst><dgm:pt modelId="${docId}" type="doc"><dgm:prSet ` +
    `loTypeId="${layoutUrn}" loCatId="hierarchy" ` +
    'qsTypeId="urn:md2nativedocx/smartart-quickstyle/tree1" qsCatId="simple" ' +
    'csTypeId="urn:md2nativedocx/smartart-colors/tree1" csCatId="accent1"/></dgm:pt>' +
    rootPt +
    childPts +
    transPts +
    presPts +
    `</dgm:ptLst><dgm:cxnLst>${parOfCxns}${presOfCxns}${presParOfCxns}</dgm:cxnLst>` +
    `<dgm:bg/><dgm:whole/>${withDrawing ? DRAWING_EXT_LST_XML : ''}</dgm:dataModel>`
  );
  if (!withDrawing) return { xml };
  const rootFill = validateHexColor(root.fill, '');
  const drawingXml = buildDiagramDrawingXml(
    treeShapes(
      flowchart.direction,
      { id: pLevel1MainId, text: boxText(root), ...(rootFill ? { fill: rootFill } : {}), ...(nodeGeom(root) ? { geom: nodeGeom(root) } : {}) },
      children.map((node, i) => {
        const label = incomingLabel.get(node.id);
        const fill = validateHexColor(node.fill, '');
        return {
          id: pLevel2MainIds.get(childIds[i] as string) as string,
          connId: pConnIds.get(childIds[i] as string) as string,
          text: boxText(node, label),
          ...(nodeGeom(node) ? { geom: nodeGeom(node) } : {}),
          ...(fill ? { fill } : {}),
        };
      }),
      style,
    ),
    style,
    drawingScale,
  );
  return { xml, drawingXml };
}

/** Maps `flowchart.direction` to the matching layout XML/URN pair. */
const TREE_LAYOUT_BY_DIRECTION: Record<Flowchart['direction'], { layoutXml: string; layoutUrn: string }> = {
  TD: { layoutXml: TREE_LAYOUT_XML, layoutUrn: TREE_LAYOUT_URN },
  LR: { layoutXml: TREE_LAYOUT_XML_LR, layoutUrn: TREE_LAYOUT_LR_URN },
  BT: { layoutXml: TREE_LAYOUT_XML_BT, layoutUrn: TREE_LAYOUT_BT_URN },
  RL: { layoutXml: TREE_LAYOUT_XML_RL, layoutUrn: TREE_LAYOUT_RL_URN },
};

/**
 * Generate a `tree` SmartArt's four diagram parts for `flowchart`.
 *
 * `flowchart` must already have been classified `tree` by
 * {@link classifyTopology} (`./classify.ts`) — this function does not
 * re-run that check, and produces undefined results (or throws, via
 * {@link rootAndChildren}) on a flowchart that isn't actually a depth-2 tree.
 *
 * Picks one of the four layout variants ({@link TREE_LAYOUT_XML} root-on-top
 * for `TD`, {@link TREE_LAYOUT_XML_LR} root-on-left for `LR`,
 * {@link TREE_LAYOUT_XML_BT} root-on-bottom for `BT`,
 * {@link TREE_LAYOUT_XML_RL} root-on-right for `RL`) from
 * `flowchart.direction` — before this, the generator always emitted the
 * vertical layout regardless of the Mermaid source's own direction (see
 * `docs/markdown-mermaid-compliance-table.md`).
 */
export function generateTree(flowchart: Flowchart, options: SmartArtGenerateOptions = {}): SmartArtTreeOutput {
  const style: SmartArtStyle = options.style ?? 'simple';
  const { root, children } = rootAndChildren(flowchart);
  const { layoutXml, layoutUrn } = TREE_LAYOUT_BY_DIRECTION[flowchart.direction];
  const data = buildTreeDataXml(flowchart, root, children, layoutUrn, options.drawing === true, style, options.drawingScale);
  return {
    dataXml: data.xml,
    layoutXml,
    colorsXml:
      style === 'simple'
        ? TREE_COLORS_XML
        : buildColorsXml(style, 'urn:md2nativedocx/smartart-colors/tree1', ['node1', 'node2', 'parChTrans1D2']),
    styleXml:
      style === 'simple'
        ? TREE_STYLE_XML
        : buildStyleXml(style, 'urn:md2nativedocx/smartart-quickstyle/tree1', ['node1', 'node2', 'parChTrans1D2']),
    ...(data.drawingXml !== undefined ? { drawingXml: data.drawingXml } : {}),
  };
}
