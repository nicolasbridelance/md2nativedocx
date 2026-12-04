/**
 * SmartArt generator for the `chain` topology (`docs/specs/FUTURE_mmd2smartart_SPEC.md`
 * §7 step 4; classification comes from {@link classifyTopology} in
 * `./classify.ts`, not repeated here).
 *
 * Produces all four OOXML diagram parts a `chain` SmartArt needs:
 * `data`, `layout`, `colors`, `style` (quickStyle). All four are original —
 * none of them are copied from, or byte-derived from, any real Word-emitted
 * file. This is a deliberate, verified constraint, not an implementation
 * shortcut: `docs/adr/0004-smartart-feasibility-spike.md` ("Round 5") shows
 * that reusing Word's own built-in `hierarchy1` algorithm would mean
 * redistributing Microsoft's proprietary algorithm XML in this CC0 public
 * repo — a licensing risk the maintainer explicitly declined — and that a
 * fully self-authored algorithm renders identically in both Word and
 * LibreOffice, provided all four parts below are present together. Omitting
 * any one of them (particularly `colors`/`style`) reproduces the "text
 * renders, no shapes" degradation documented in that same spike.
 *
 * The `layout`/`colors`/`style` XML are constants: they encode the
 * *algorithm*, which does not depend on any particular Mermaid diagram.
 * Only `data` is generated per-diagram, from the chain's ordered node list.
 */

import type { Flowchart, FlowNode } from '../types.js';
import { validateHexColor } from '../translator/xml-escape.js';
import { buildColorsXml, buildStyleXml, type SmartArtStyle } from './styles.js';
import { DRAWING_EXT_LST_XML, buildDiagramDrawingXml, chainShapes } from './drawing.js';
import type { SmartArtGenerateOptions } from './generate-options.js';
import { nodeGeom, presSpPrXml } from './node-shape.js';
import { boxText, pointTextXml, textLines } from './text.js';

/** The four OOXML diagram parts a `chain` SmartArt diagram needs. */
export interface SmartArtChainOutput {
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

/** `layoutDef` URN for the horizontal (Mermaid `LR`) chain variant. */
export const CHAIN_LAYOUT_URN = 'urn:md2nativedocx/smartart-layout/chain1';
/** `layoutDef` URN for the vertical (Mermaid `TD`) chain variant (§ below). */
export const CHAIN_LAYOUT_TD_URN = 'urn:md2nativedocx/smartart-layout/chain1-td';
/** `layoutDef` URN for the bottom-to-top (Mermaid `BT`) chain variant (§ below). */
export const CHAIN_LAYOUT_BT_URN = 'urn:md2nativedocx/smartart-layout/chain1-bt';
/** `layoutDef` URN for the right-to-left (Mermaid `RL`) chain variant (§ below). */
export const CHAIN_LAYOUT_RL_URN = 'urn:md2nativedocx/smartart-layout/chain1-rl';

/**
 * Original `dgm:layoutDef` for a horizontal chain of boxes (`lin` algorithm,
 * one `Main` box per node via `forEach axis="ch"`, one `sibTrans` connector
 * between consecutive items via a nested `forEach axis="followSib"` — round
 * 4 dropped an earlier `composite` wrapper around `Main`, see below).
 * Transcribed from Microsoft's own publicly documented "Basic Block List"
 * tutorial example ("Creating Custom SmartArt Layouts with Office Open XML",
 * learn.microsoft.com/en-us/previous-versions/office/developer/office-2010/gg583880),
 * not from any real Word-emitted diagram — see ADR 0004 "Round 5" for the
 * verification history (`custom-chain1.docx`, confirmed rendering correctly
 * in real Word).
 *
 * The `sibTrans` node uses the public `dgm:alg type="conn"` connector
 * algorithm, `begPts`/`endPts` left as `"auto"` (Word picks the routing) and
 * a `<dgm:shape type="conn"/>` — the special shape-type identifier that
 * tells Word to draw the algorithm's own connector geometry, not a named
 * `prstGeom`. This tutorial's own Basic Block List example has no
 * connectors at all (the gap the maintainer reported after testing the real
 * Word render, 2026-09-05).
 *
 * A first attempt (round 1, `docs/adr/spikes/spike-smartart-connectors/
 * round1-chain-conn/`) reconstructed the `conn` algorithm from Microsoft's
 * public parameter reference alone (`dim="1D"`, explicit `midR`/`midL`
 * points, `begSty`/`endSty`) — schema-valid, but confirmed by the
 * maintainer to render **no visible connector in real Word either**,
 * ruling out "LibreOffice-only limitation" and pointing at an actual
 * wiring defect, the same failure mode ADR 0004 hit reconstructing
 * `hierarchy1` from a tutorial rather than a real sample. Round 2 studied
 * the *structure* (never the content) of a real Word-authored "Processus"
 * SmartArt the maintainer built by hand (`handmade_samples/
 * processus_simple.docx`, real `process1` layout) and found two concrete
 * gaps: the shape needs `type="conn"` (round 1 left it empty,
 * `<dgm:shape/>`), and `begPts`/`endPts` should just be `"auto"` — Word's
 * own layout doesn't hardcode edge points, `dim`, or arrow style at all,
 * relying on `conn`'s own documented defaults (`dim="2D"`, `begSty="noArr"`,
 * `endSty="arr"`). This also means the connector no longer needs a
 * direction-specific point substitution in the TD/BT/RL variants below —
 * `"auto"` routes correctly regardless of the `lin` direction. Confirmed by
 * the maintainer to still render no connector in real Word (round 2,
 * `docs/adr/spikes/spike-smartart-connectors/round2-chain-conn-real-structure/`).
 *
 * Round 3 found the remaining gap: the real layout's `sibTransForEach` is
 * nested **inside** `nodesForEach`, as a sibling of the `node` layoutNode
 * within each iteration — not a separate top-level `forEach` after it, as
 * rounds 1-2 had it. `conn`'s `begPts`/`endPts="auto"` most likely needs
 * that per-iteration scope to resolve "the node this transition follows"
 * against, unlike the plain `sp` spacer this same separate-loop shape
 * previously held (which needs no such relational context, and did render
 * correctly — the pre-connector spacing was never broken). Also added the
 * `sibTrans` layoutNode's own `connDist`/`begPad`/`endPad` constraints
 * (present in the real layout, absent from rounds 1-2) and an empty
 * `r:blip` on its shape, matching the real layout's shape element exactly
 * bar its actual relationship content. First round to render *something*
 * (LibreOffice, round 3), but a squeezed sliver rather than a clean
 * chevron.
 *
 * Round 4: the maintainer opened round 3's own output in real Word and
 * used Word's "Change Layout" gallery to switch it to the real "Processus"
 * (`process1`) layout in place — which regenerates the *data* file's
 * transition points for that real layout while keeping our text and our
 * `colorsDef`/`styleDef` (`docs/adr/spikes/spike-smartart-connectors/
 * round3-chain-conn-nested-foreach/chain-conn_to_processus_simple.docx`).
 * That real-Word-regenerated data file matches our own data shape almost
 * exactly (same `doc`/node/`parTrans`/`sibTrans` pattern) and renders a
 * clean chevron in both Word and LibreOffice — strong indirect evidence our
 * *data* wiring was never the problem. Comparing the real layout's root
 * constraints against ours found the likely remaining cause: the real
 * layout gives `sibTrans` `fact="0.4"` of the node's width (and has no
 * separate `sp` spacing constraint at all, since the connector *is* the
 * spacing); this layout had both a redundant `sp` constraint and a
 * `sibTrans` width of only `fact="0.1"` — four times narrower, plausibly
 * why round 3's shape came out as a squeezed sliver rather than a chevron.
 * Removed the redundant `sp` constraint, raised `sibTrans` to `fact="0.4"`,
 * and matched the real layout's local `h`/`connDist`/`begPad`/`endPad`
 * values on the `sibTrans` layoutNode itself.
 *
 * That width fix rendered a *correct* chevron for the second connector
 * (B→C) under LibreOffice but left the first (A→B) a torn/jagged sliver —
 * same data shape, same layout XML, different result, which pointed at a
 * geometry-solver inconsistency tied to something structural rather than a
 * missing constraint. The one structural difference left between this
 * layout and the real "Processus" one: this layout wraps each box in a
 * `composite` layoutNode (`alg type="composite"`, an aspect-ratio param)
 * with `Main` nested inside it, so `sibTrans`'s "auto"-resolved neighbor was
 * an empty composite *container*, not the actual shape — the real layout
 * has no such wrapper, `sibTrans` sits directly next to `node` (this
 * module's `Main`). Removed the `composite` wrapper entirely: `Main` is now
 * a direct child of `nodesForEach`, its own `h` set via `refType="w"
 * fact="0.6"` in its own `constrLst` (replacing the wrapper's `ar="1.6667"`
 * param with the same ~1.67:1 ratio, applied the way the real layout
 * applies it — directly on the shape, not a wrapping container) — matching
 * the real "Processus" sample's flat `node`/`sibTrans` structure exactly,
 * not just its parameters. Not yet confirmed in real Word.
 */
export const CHAIN_LAYOUT_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  `<dgm:layoutDef xmlns:dgm="${DGM_NS}" xmlns:a="${A_NS}" uniqueId="${CHAIN_LAYOUT_URN}">` +
  '<dgm:title val=""/><dgm:desc val=""/>' +
  '<dgm:catLst><dgm:cat type="list" pri="1"/></dgm:catLst>' +
  '<dgm:sampData useDef="1"><dgm:dataModel><dgm:ptLst/><dgm:bg/><dgm:whole/></dgm:dataModel></dgm:sampData>' +
  '<dgm:styleData useDef="1"><dgm:dataModel><dgm:ptLst/><dgm:bg/><dgm:whole/></dgm:dataModel></dgm:styleData>' +
  '<dgm:clrData useDef="1"><dgm:dataModel><dgm:ptLst/><dgm:bg/><dgm:whole/></dgm:dataModel></dgm:clrData>' +
  '<dgm:layoutNode name="root">' +
  '<dgm:alg type="lin"/><dgm:shape/>' +
  '<dgm:constrLst>' +
  '<dgm:constr op="equ" type="primFontSz" for="des" ptType="node" val="20"/>' +
  '<dgm:constr type="w" for="ch" forName="Main" refType="w"/>' +
  '<dgm:constr op="equ" type="h" for="ch" forName="Main"/>' +
  '<dgm:constr op="equ" type="w" for="ch" forName="sibTrans" refType="w" refFor="ch" refForName="Main" fact="0.4"/>' +
  '<dgm:constr op="equ" type="h" for="ch" forName="sibTrans"/>' +
  '</dgm:constrLst>' +
  '<dgm:forEach name="nodesForEach" axis="ch" ptType="node">' +
  '<dgm:layoutNode name="Main" styleLbl="node1">' +
  '<dgm:alg type="tx"/>' +
  '<dgm:shape type="roundRect"/>' +
  '<dgm:presOf axis="self" ptType="node" st="1" cnt="0"/>' +
  '<dgm:constrLst>' +
  '<dgm:constr type="h" refType="w" fact="0.6"/>' +
  '<dgm:constr type="lMarg" refType="primFontSz" fact="0.15"/>' +
  '<dgm:constr type="rMarg" refType="primFontSz" fact="0.15"/>' +
  '<dgm:constr type="tMarg" refType="primFontSz" fact="0.15"/>' +
  '<dgm:constr type="bMarg" refType="primFontSz" fact="0.15"/>' +
  '</dgm:constrLst>' +
  '<dgm:ruleLst><dgm:rule type="primFontSz" val="5"/></dgm:ruleLst>' +
  '</dgm:layoutNode>' +
  '<dgm:forEach name="sibTransForEach" axis="followSib" ptType="sibTrans" cnt="1">' +
  '<dgm:layoutNode name="sibTrans" styleLbl="sibTrans2D1">' +
  '<dgm:alg type="conn">' +
  '<dgm:param type="begPts" val="auto"/>' +
  '<dgm:param type="endPts" val="auto"/>' +
  '</dgm:alg>' +
  '<dgm:shape xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" type="conn" r:blip=""/>' +
  '<dgm:presOf axis="self"/>' +
  '<dgm:constrLst>' +
  '<dgm:constr type="h" refType="w" fact="0.62"/>' +
  '<dgm:constr type="connDist"/>' +
  '<dgm:constr type="begPad" refType="connDist" fact="0.25"/>' +
  '<dgm:constr type="endPad" refType="connDist" fact="0.22"/>' +
  '</dgm:constrLst>' +
  '</dgm:layoutNode>' +
  '</dgm:forEach>' +
  '</dgm:forEach>' +
  '</dgm:layoutNode>' +
  '</dgm:layoutDef>';

/**
 * The vertical (Mermaid `TD`) variant of {@link CHAIN_LAYOUT_XML}: identical
 * except for its `uniqueId` and a `<dgm:param type="linDir" val="fromT"/>` on
 * the root `lin` algorithm, which switches its stacking axis from
 * left-to-right (the format's own default) to top-to-bottom. Derived by
 * string substitution rather than duplicated by hand, so the two variants
 * can never drift apart on anything but direction. Verified this session by
 * rendering the substituted XML under headless LibreOffice — three boxes
 * stacked vertically, spacing/styling otherwise identical to the horizontal
 * variant.
 *
 * Before this, neither `chain.ts` nor `tree.ts` (below) read
 * `flowchart.direction` at all — every chain rendered horizontally
 * regardless of the Mermaid source's `TD`/`LR`, a gap first written up in
 * `docs/markdown-mermaid-compliance-table.md`.
 */
export const CHAIN_LAYOUT_XML_TD = CHAIN_LAYOUT_XML.replace(
  `uniqueId="${CHAIN_LAYOUT_URN}"`,
  `uniqueId="${CHAIN_LAYOUT_TD_URN}"`
).replace('<dgm:alg type="lin"/>', '<dgm:alg type="lin"><dgm:param type="linDir" val="fromT"/></dgm:alg>');

/**
 * The bottom-to-top (Mermaid `BT`) variant: same vertical stacking as
 * {@link CHAIN_LAYOUT_XML_TD}, `linDir="fromB"` instead of `"fromT"` — the
 * `lin` algorithm's four documented directions are `fromL` (the format's own
 * default, used by {@link CHAIN_LAYOUT_XML}), `fromR`, `fromT`, `fromB`
 * (ECMA-376 §5.9). Derived by substitution from the `TD` variant rather than
 * `CHAIN_LAYOUT_XML` directly, so it only ever differs from `TD` by this one
 * parameter.
 */
export const CHAIN_LAYOUT_XML_BT = CHAIN_LAYOUT_XML_TD.replace(
  `uniqueId="${CHAIN_LAYOUT_TD_URN}"`,
  `uniqueId="${CHAIN_LAYOUT_BT_URN}"`
).replace('val="fromT"', 'val="fromB"');

/**
 * The right-to-left (Mermaid `RL`) variant: same horizontal stacking as
 * {@link CHAIN_LAYOUT_XML}, `linDir="fromR"` instead of the format's implicit
 * `fromL` default.
 */
export const CHAIN_LAYOUT_XML_RL = CHAIN_LAYOUT_XML.replace(
  `uniqueId="${CHAIN_LAYOUT_URN}"`,
  `uniqueId="${CHAIN_LAYOUT_RL_URN}"`
).replace('<dgm:alg type="lin"/>', '<dgm:alg type="lin"><dgm:param type="linDir" val="fromR"/></dgm:alg>');

/**
 * Original `dgm:colorsDef` — `node0`/`node1` (used by {@link CHAIN_LAYOUT_XML}'s
 * `Main` layoutNode) with plain solid fills, plus `sibTrans` (used by its
 * connector layoutNode) with the same solid `fillClrLst` — the `conn`
 * algorithm defaults to `dim="2D"` (a filled chevron-style shape, not a
 * thin line), confirmed by studying a real Word-authored "Processus"
 * SmartArt's `layout1.xml` (`handmade_samples/processus_simple.docx`,
 * structure only, see {@link CHAIN_LAYOUT_XML}'s doc comment).
 * Written directly from the public ECMA-376/Open-XML-SDK schema
 * (`ColorsDefinition`/`ColorTransformStyleLabel` classes), not extracted
 * from any real Word document — verified in `custom-chain1-ownercolors.docx`
 * (ADR 0004 "Round 5").
 */
export const CHAIN_COLORS_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  `<dgm:colorsDef xmlns:dgm="${DGM_NS}" xmlns:a="${A_NS}" uniqueId="urn:md2nativedocx/smartart-colors/chain1" minVer="12.0">` +
  '<dgm:title val=""/><dgm:desc val=""/>' +
  '<dgm:catLst><dgm:cat type="mainScheme" pri="1"/></dgm:catLst>' +
  '<dgm:styleLbl name="node0">' +
  '<dgm:fillClrLst><a:schemeClr val="accent1"/></dgm:fillClrLst>' +
  '<dgm:linClrLst><a:schemeClr val="accent1"><a:shade val="75000"/></a:schemeClr></dgm:linClrLst>' +
  '<dgm:effectClrLst/><dgm:txLinClrLst/>' +
  '<dgm:txFillClrLst><a:schemeClr val="bg1"/></dgm:txFillClrLst>' +
  '<dgm:txEffectClrLst/>' +
  '</dgm:styleLbl>' +
  '<dgm:styleLbl name="node1">' +
  '<dgm:fillClrLst><a:schemeClr val="accent1"/></dgm:fillClrLst>' +
  '<dgm:linClrLst><a:schemeClr val="accent1"><a:shade val="75000"/></a:schemeClr></dgm:linClrLst>' +
  '<dgm:effectClrLst/><dgm:txLinClrLst/>' +
  '<dgm:txFillClrLst><a:schemeClr val="bg1"/></dgm:txFillClrLst>' +
  '<dgm:txEffectClrLst/>' +
  '</dgm:styleLbl>' +
  '<dgm:styleLbl name="sibTrans2D1">' +
  '<dgm:fillClrLst><a:schemeClr val="accent1"><a:shade val="75000"/></a:schemeClr></dgm:fillClrLst>' +
  '<dgm:linClrLst/>' +
  '<dgm:effectClrLst/><dgm:txLinClrLst/><dgm:txFillClrLst/><dgm:txEffectClrLst/>' +
  '</dgm:styleLbl>' +
  '</dgm:colorsDef>';

/**
 * Original `dgm:styleDef` — `node0`/`node1`, each a plain
 * `lnRef`/`fillRef`/`effectRef`/`fontRef` reference into the host document's
 * theme (the same reference-based style vocabulary `ooxml-translator.ts`
 * already uses for `wps:style` in the `.docx` shape translator), plus
 * `sibTrans` for the connector arrow: `fillRef idx="1"` (visible solid
 * fill — the connector is a filled 2D shape, see {@link CHAIN_COLORS_XML}'s
 * doc comment) and `lnRef idx="0"` (no border, same as `node0`/`node1`).
 * Verified in `custom-chain1-ownerstyle.docx` (ADR 0004 "Round 5") — renders
 * identically to Word's own `quickStyle1.xml`.
 */
export const CHAIN_STYLE_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  `<dgm:styleDef xmlns:dgm="${DGM_NS}" xmlns:a="${A_NS}" uniqueId="urn:md2nativedocx/smartart-quickstyle/chain1" minVer="12.0">` +
  '<dgm:title val=""/><dgm:desc val=""/>' +
  '<dgm:catLst><dgm:cat type="simple" pri="1"/></dgm:catLst>' +
  '<dgm:styleLbl name="node0">' +
  '<dgm:style>' +
  '<a:lnRef idx="0"><a:schemeClr val="accent1"/></a:lnRef>' +
  '<a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef>' +
  '<a:effectRef idx="0"><a:schemeClr val="accent1"/></a:effectRef>' +
  '<a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef>' +
  '</dgm:style>' +
  '</dgm:styleLbl>' +
  '<dgm:styleLbl name="node1">' +
  '<dgm:style>' +
  '<a:lnRef idx="0"><a:schemeClr val="accent1"/></a:lnRef>' +
  '<a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef>' +
  '<a:effectRef idx="0"><a:schemeClr val="accent1"/></a:effectRef>' +
  '<a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef>' +
  '</dgm:style>' +
  '</dgm:styleLbl>' +
  '<dgm:styleLbl name="sibTrans2D1">' +
  '<dgm:style>' +
  '<a:lnRef idx="0"><a:schemeClr val="accent1"/></a:lnRef>' +
  '<a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef>' +
  '<a:effectRef idx="0"><a:schemeClr val="accent1"/></a:effectRef>' +
  '<a:fontRef idx="minor"><a:schemeClr val="tx1"/></a:fontRef>' +
  '</dgm:style>' +
  '</dgm:styleLbl>' +
  '</dgm:styleDef>';

/**
 * Order a `chain`-classified flowchart's nodes from start to end, by
 * following `from -> to` edges starting at the node with no incoming edge.
 * Assumes the flowchart has already been confirmed `chain`-eligible by
 * {@link classifyTopology} in `./classify.ts` (every node in-degree/out-degree
 * <= 1, connected, exactly one node with in-degree 0) — this function does
 * not re-validate that, it would misorder or drop nodes silently on a
 * flowchart that doesn't actually satisfy it.
 */
function orderedChainNodes(flowchart: Flowchart): FlowNode[] {
  const byId = new Map(flowchart.nodes.map((n) => [n.id, n]));
  const nextId = new Map(flowchart.edges.map((e) => [e.from, e.to]));
  const hasIncoming = new Set(flowchart.edges.map((e) => e.to));

  const startNode = flowchart.nodes.find((n) => !hasIncoming.has(n.id));
  if (!startNode) {
    throw new Error(
      'orderedChainNodes: no node with in-degree 0 -- flowchart is not a valid chain'
    );
  }

  const ordered: FlowNode[] = [];
  let currentId: string | undefined = startNode.id;
  while (currentId !== undefined) {
    const node = byId.get(currentId);
    if (!node) break;
    ordered.push(node);
    currentId = nextId.get(currentId);
  }
  return ordered;
}

/**
 * Map each node id to the label of the (single, since `chain` guarantees
 * in-degree <= 1) edge that leads into it, if that edge has one. Used to
 * apply the spec §5.2 convention below — an edge label has no native
 * SmartArt connector to sit on, so it's folded into the destination node's
 * own text instead.
 */
function incomingLabelByNodeId(flowchart: Flowchart): Map<string, string> {
  const labels = new Map<string, string>();
  for (const edge of flowchart.edges) {
    if (edge.label) labels.set(edge.to, edge.label);
  }
  return labels;
}

/**
 * Build the `dgm:dataModel` for a chain of `nodes`, including the hand-built
 * `presOf`/`presParOf` presentation mirror {@link CHAIN_LAYOUT_XML}'s own
 * `root`/`Main` layoutNodes need to render under LibreOffice
 * (ADR 0004 "Round 5" — Word alone can resolve this dynamically via
 * `forEach`, but LibreOffice does not execute `forEach`/`presOf` and only
 * displays whatever presentation mirror is already present in the data).
 *
 * modelIds are synthetic sequential integers (content nodes `"0"`, `"1"`,
 * `"2"`... continued by presentation points and connections) rather than
 * derived from the Mermaid node ids — simpler to keep XML-attribute-safe.
 * Must be numeric (or a GUID): `ST_ModelId` (ECMA-376 §21.4) rejects an
 * arbitrary string like the `"p-root"`/`"c1"`/`"po0"` scheme this module
 * used before — a real schema violation (found with the Open XML SDK's
 * `OpenXmlValidator`, the validator real Word enforces strictly) that this
 * project's own tooling never caught: not well-formedness (still valid
 * XML), not LibreOffice (renders it anyway, no schema validation at all).
 * This — not any missing `dsp:drawing` fallback — was the actual cause of
 * TODO.md's "Incident SmartArt 'cycle' cassé en Word réel" (ADR 0006).
 * ADR 0004 "Round 3"'s finding that "modelId format has no effect on
 * rendering" was only ever verified under LibreOffice. Node text is the
 * only user-controlled content and is XML-escaped (rule #2).
 *
 * Includes a `presOf` connector from the `doc` point itself to `p-root` (in
 * addition to the per-node `presOf`s onto each `p-main*`) even though the
 * doc point carries no text: LibreOffice renders a fully blank diagram
 * (correct XML shape, zero visible output) without it, discovered by
 * rendering this function's own output under headless LibreOffice rather
 * than only asserting on the XML string, which had been this module's only
 * verification up to that point.
 *
 * Two more things folded in here, both verified by rendering the actual
 * output under headless LibreOffice rather than by XML-structure tests
 * alone (session that built `docs/markdown-mermaid-compliance-table.md`):
 *  - `edge.label` (spec §5.2 convention): prefixed as `"label : "` onto the
 *    destination node's own text, since SmartArt has no connector text box
 *    and we don't control connector geometry to place a floating one.
 *  - `node.fill` (from `classDef`): written as an `a:solidFill` on the
 *    **content** point's own `dgm:spPr` — confirmed this session to render
 *    correctly under LibreOffice, unlike the identical override attempted on
 *    a *presentation* point in ADR 0004 "Round 5" ("no visual effect"). A
 *    matching `a:prstGeom` shape override on this same content-point `spPr`
 *    was tested the same way and confirmed **not** to render (stays
 *    `roundRect` regardless) — not attempted here for that reason.
 *
 * One `sibTrans`-typed content point per gap between consecutive nodes (N-1
 * for N nodes, none after the last one — matches {@link CHAIN_LAYOUT_XML}'s
 * `axis="followSib"` forEach literally: only a node with a *following*
 * sibling has a transition), each mirrored into its own presentation point
 * exactly like a node's `Main` mirror above.
 *
 * Each `sibTrans` point is paired with its own `parTrans` point (unused by
 * this layout, which has no hierarchy to speak of, but still required —
 * round 1 of this connector's implementation
 * (`docs/adr/spikes/spike-smartart-connectors/round1-chain-conn/`) wired
 * `sibTransId` alone and rendered no connector in real Word either;
 * studying a real Word-authored "Processus" SmartArt's data file
 * (`handmade_samples/processus_simple.docx`, structure only, never its
 * content) showed every `sibTransId`-bearing `parOf` cxn also carries a
 * `parTransId`, always in that pair) — both set as attributes on the
 * preceding node's own `parOf` cxn, the association mechanism a real
 * Word-authored data file uses to tell the layout which transition point
 * belongs to which edge.
 */
function buildChainDataXml(
  flowchart: Flowchart,
  nodes: FlowNode[],
  layoutUrn: string,
  withDrawing: boolean,
  style: SmartArtStyle,
  aspect: number,
  drawingScale = 1,
): { xml: string; drawingXml?: string } {
  const docId = '0';
  const nodeIds = nodes.map((_, i) => String(i + 1));
  const incomingLabel = incomingLabelByNodeId(flowchart);

  let nextModelId = nodes.length + 1;
  const newModelId = () => String(nextModelId++);
  const pRootId = newModelId();
  const pMainIds = new Map(nodeIds.map((id) => [id, newModelId()]));
  // One transition per gap between consecutive nodes -- none after the last.
  const sibTransIds = nodeIds.slice(0, -1).map(() => newModelId());
  const parTransIds = sibTransIds.map(() => newModelId());
  const pSibTransIds = sibTransIds.map(() => newModelId());

  // Interleaved per node (text, then its own parTrans/sibTrans pair if it
  // has a following sibling) rather than grouped by kind -- matches the
  // physical ptLst order of a real Word-authored data file
  // (`handmade_samples/processus_simple.docx`) exactly, in case Word's
  // engine relies on document order for anything beyond the cxnLst graph.
  const contentPts = nodes
    .map((node, i) => {
      const label = incomingLabel.get(node.id);
      const text = boxText(node, label);
      const fill = validateHexColor(node.fill, '');
      const spPr = fill
        ? `<dgm:spPr><a:solidFill><a:srgbClr val="${fill}"/></a:solidFill></dgm:spPr>`
        : '<dgm:spPr/>';
      const nodePt =
        `<dgm:pt modelId="${nodeIds[i]}"><dgm:prSet phldrT="[Texte]"/>${spPr}${pointTextXml(text, fill)}</dgm:pt>`;
      const parTransId = parTransIds[i];
      const sibTransId = sibTransIds[i];
      const transPts =
        parTransId && sibTransId
          ? `<dgm:pt modelId="${parTransId}" type="parTrans"><dgm:prSet/></dgm:pt>` +
            `<dgm:pt modelId="${sibTransId}" type="sibTrans"><dgm:prSet/></dgm:pt>`
          : '';
      return nodePt + transPts;
    })
    .join('');

  const presPts =
    `<dgm:pt modelId="${pRootId}" type="pres"><dgm:prSet presAssocID="${docId}" presName="root" presStyleCnt="0"/><dgm:spPr/></dgm:pt>` +
    nodeIds
      .map(
        (id, i) =>
          `<dgm:pt modelId="${pMainIds.get(id)}" type="pres"><dgm:prSet presAssocID="${id}" presName="Main" presStyleLbl="node1" presStyleIdx="${i}" presStyleCnt="${nodeIds.length}"/>${presSpPrXml(nodeGeom(nodes[i] as FlowNode))}</dgm:pt>`
      )
      .join('') +
    sibTransIds
      .map(
        (id, i) =>
          `<dgm:pt modelId="${pSibTransIds[i]}" type="pres"><dgm:prSet presAssocID="${id}" presName="sibTrans" presStyleLbl="sibTrans2D1" presStyleIdx="${i}" presStyleCnt="${sibTransIds.length}"/><dgm:spPr/></dgm:pt>`
      )
      .join('');

  const parOfCxns = nodeIds
    .map((id, i) => {
      const sibTransId = sibTransIds[i];
      const transAttrs = sibTransId ? ` parTransId="${parTransIds[i]}" sibTransId="${sibTransId}"` : '';
      return `<dgm:cxn modelId="${newModelId()}" type="parOf" srcId="${docId}" destId="${id}" srcOrd="${i}" destOrd="0"${transAttrs}/>`;
    })
    .join('');

  const presOfCxns =
    `<dgm:cxn modelId="${newModelId()}" type="presOf" srcId="${docId}" destId="${pRootId}" srcOrd="0" destOrd="0" presId="${layoutUrn}"/>` +
    nodeIds
      .map(
        (id) =>
          `<dgm:cxn modelId="${newModelId()}" type="presOf" srcId="${id}" destId="${pMainIds.get(id)}" srcOrd="0" destOrd="0" presId="${layoutUrn}"/>`
      )
      .join('') +
    sibTransIds
      .map((id, i) => `<dgm:cxn modelId="${newModelId()}" type="presOf" srcId="${id}" destId="${pSibTransIds[i]}" srcOrd="0" destOrd="0" presId="${layoutUrn}"/>`)
      .join('');

  // Interleaved so the presentation tree's child order matches the visual
  // order (Main, transition, Main, transition, ...) -- root's own presParOf
  // srcOrd is a single sequence across every kind of child, not per-kind.
  // All direct children of root's own presentation point (no intermediate
  // "composite" layer), matching the real Word "Processus" sample's flat
  // node/sibTrans structure exactly (round 4).
  let presParOfOrd = 0;
  const presParOfCxns = nodeIds
    .map((id, i) => {
      const main = `<dgm:cxn modelId="${newModelId()}" type="presParOf" srcId="${pRootId}" destId="${pMainIds.get(id)}" srcOrd="${presParOfOrd++}" destOrd="0" presId="${layoutUrn}"/>`;
      const transition =
        i < sibTransIds.length
          ? `<dgm:cxn modelId="${newModelId()}" type="presParOf" srcId="${pRootId}" destId="${pSibTransIds[i]}" srcOrd="${presParOfOrd++}" destOrd="0" presId="${layoutUrn}"/>`
          : '';
      return main + transition;
    })
    .join('');

  const xml = (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    `<dgm:dataModel xmlns:dgm="${DGM_NS}" xmlns:a="${A_NS}">` +
    `<dgm:ptLst><dgm:pt modelId="${docId}" type="doc"><dgm:prSet ` +
    `loTypeId="${layoutUrn}" loCatId="list" ` +
    'qsTypeId="urn:md2nativedocx/smartart-quickstyle/chain1" qsCatId="simple" ' +
    'csTypeId="urn:md2nativedocx/smartart-colors/chain1" csCatId="accent1"/></dgm:pt>' +
    contentPts +
    presPts +
    `</dgm:ptLst><dgm:cxnLst>${parOfCxns}${presOfCxns}${presParOfCxns}</dgm:cxnLst>` +
    `<dgm:bg/><dgm:whole/>${withDrawing ? DRAWING_EXT_LST_XML : ''}</dgm:dataModel>`
  );
  if (!withDrawing) return { xml };
  const drawingXml = buildDiagramDrawingXml(
    chainShapes(
      flowchart.direction,
      nodes.map((node, i) => {
        const label = incomingLabel.get(node.id);
        const fill = validateHexColor(node.fill, '');
        return {
          id: pMainIds.get(nodeIds[i] as string) as string,
          text: boxText(node, label),
          ...(nodeGeom(node) ? { geom: nodeGeom(node) } : {}),
          ...(fill ? { fill } : {}),
        };
      }),
      pSibTransIds,
      style,
      aspect,
    ),
    style,
    drawingScale,
  );
  return { xml, drawingXml };
}

/** Box height / width of every chain layout above. */
const CHAIN_BOX_ASPECT = 0.6;

/**
 * Box height / width for `nodes`: the layouts' 0.6, or taller when a box holds three or more lines (a
 * `<br/>` label, a timeline period and its events) — 0.3 per line, at most 1.6.
 */
function chainBoxAspect(flowchart: Flowchart, nodes: FlowNode[]): number {
  const incoming = incomingLabelByNodeId(flowchart);
  const lines = Math.max(1, ...nodes.map((n) => textLines(boxText(n, incoming.get(n.id))).length));
  return lines < 3 ? CHAIN_BOX_ASPECT : Math.min(1.6, Math.round(lines * 3) / 10);
}

/**
 * A chain layout with taller boxes: only the box `h`/`w` constraint changes, under its own `uniqueId`
 * (`…-h120` for 1.2) since a document keeps one definition per layout id.
 */
function tallChainLayout(base: { layoutXml: string; layoutUrn: string }, aspect: number): { layoutXml: string; layoutUrn: string } {
  const layoutUrn = `${base.layoutUrn}-h${Math.round(aspect * 100)}`;
  const layoutXml = base.layoutXml
    .replace(`uniqueId="${base.layoutUrn}"`, `uniqueId="${layoutUrn}"`)
    .replace(`<dgm:constr type="h" refType="w" fact="${CHAIN_BOX_ASPECT}"/>`, `<dgm:constr type="h" refType="w" fact="${aspect}"/>`);
  return { layoutXml, layoutUrn };
}

/** Maps `flowchart.direction` to the matching layout XML/URN pair. */
const CHAIN_LAYOUT_BY_DIRECTION: Record<Flowchart['direction'], { layoutXml: string; layoutUrn: string }> = {
  LR: { layoutXml: CHAIN_LAYOUT_XML, layoutUrn: CHAIN_LAYOUT_URN },
  TD: { layoutXml: CHAIN_LAYOUT_XML_TD, layoutUrn: CHAIN_LAYOUT_TD_URN },
  BT: { layoutXml: CHAIN_LAYOUT_XML_BT, layoutUrn: CHAIN_LAYOUT_BT_URN },
  RL: { layoutXml: CHAIN_LAYOUT_XML_RL, layoutUrn: CHAIN_LAYOUT_RL_URN },
};

/**
 * Generate a `chain` SmartArt's four diagram parts for `flowchart`.
 *
 * `flowchart` must already have been classified `chain` by
 * {@link classifyTopology} (`./classify.ts`) — this function does not
 * re-run that check, and produces undefined results (or throws, via
 * {@link orderedChainNodes}) on a flowchart that isn't actually a simple
 * path.
 *
 * Picks one of the four layout variants ({@link CHAIN_LAYOUT_XML} for `LR`,
 * {@link CHAIN_LAYOUT_XML_TD} for `TD`, {@link CHAIN_LAYOUT_XML_BT} for `BT`,
 * {@link CHAIN_LAYOUT_XML_RL} for `RL`) from `flowchart.direction` — before
 * this, the generator always emitted the horizontal layout, regardless of
 * the Mermaid source's own direction (see
 * `docs/markdown-mermaid-compliance-table.md`).
 */
export function generateChain(flowchart: Flowchart, options: SmartArtGenerateOptions = {}): SmartArtChainOutput {
  const style: SmartArtStyle = options.style ?? 'simple';
  const nodes = orderedChainNodes(flowchart);
  const aspect = chainBoxAspect(flowchart, nodes);
  const base = CHAIN_LAYOUT_BY_DIRECTION[flowchart.direction];
  const { layoutXml, layoutUrn } = aspect === CHAIN_BOX_ASPECT ? base : tallChainLayout(base, aspect);
  const data = buildChainDataXml(flowchart, nodes, layoutUrn, options.drawing === true, style, aspect, options.drawingScale);
  return {
    dataXml: data.xml,
    layoutXml,
    colorsXml:
      style === 'simple'
        ? CHAIN_COLORS_XML
        : buildColorsXml(style, 'urn:md2nativedocx/smartart-colors/chain1', ['node0','node1','sibTrans2D1']),
    styleXml:
      style === 'simple'
        ? CHAIN_STYLE_XML
        : buildStyleXml(style, 'urn:md2nativedocx/smartart-quickstyle/chain1', ['node0','node1','sibTrans2D1']),
    ...(data.drawingXml !== undefined ? { drawingXml: data.drawingXml } : {}),
  };
}
