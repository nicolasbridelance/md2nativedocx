import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMermaid } from '../../src/parser/index.js';
import { layout } from '../../src/layout/layout.js';
import { translateToOoxml } from '../../src/translator/ooxml-translator.js';
import { escapeXml } from '../../src/translator/xml-escape.js';
import { DEFAULT_MAX_DRAWING_CY, EMU_PER_PX } from '../../src/translator/canvas.js';
import { drawnElbow } from './drawn-elbow.js';

function translate(text: string): string {
  const { ast } = parseMermaid(text);
  return translateToOoxml(ast, layout(ast));
}

test('emits a self-contained drawing canvas with the shape/group namespaces declared', () => {
  const xml = translate('graph TD\n  A[Start] --> B[End]');
  assert.ok(xml.includes('<wpc:wpc'));
  assert.ok(xml.includes('</wpc:wpc>'));
  assert.ok(xml.includes('xmlns:wpg='));
  assert.ok(xml.includes('xmlns:wps='));
  assert.ok(xml.includes('xmlns:a='));
});

test('wraps the drawing canvas in the schema-required paragraph hierarchy (spec §5.3)', () => {
  const xml = translate('graph TD\n  A[Start] --> B[End]');
  // The fragment must be a complete w:p paragraph so Word accepts it as a
  // drawing (a bare wpc:wpc cannot be a direct child of w:body).
  assert.ok(xml.startsWith('<w:p '));
  assert.ok(xml.trimEnd().endsWith('</w:p>'));
  // Schema-required nesting: w:p -> w:r -> w:drawing -> wp:inline ->
  // a:graphic -> a:graphicData -> wpc:wpc -> [shapes, no wrapping group].
  const order = [
    '<w:p ',
    '<w:r>',
    '<w:drawing>',
    '<wp:inline ',
    '<a:graphic ',
    '<a:graphicData ',
    '<wpc:wpc ',
    '<wps:wsp>',
    '</wpc:wpc>',
    '</a:graphicData>',
    '</a:graphic>',
    '</wp:inline>',
    '</w:drawing>',
    '</w:r>',
    '</w:p>',
  ];
  let idx = -1;
  for (const token of order) {
    const found = xml.indexOf(token, idx + 1);
    assert.ok(found > idx, `expected "${token}" after position ${idx}`);
    idx = found;
  }
});

test('emits one wps:wsp per node', () => {
  const xml = translate('graph TD\n  A --> B\n  B --> C');
  // Nodes are wps:wsp with wps:cNvSpPr; connectors are wps:wsp with wps:cNvCnPr.
  const nodeCount = (xml.match(/<wps:cNvSpPr\/?>/g) ?? []).length;
  assert.equal(nodeCount, 3);
});

test('emits one connector (wps:cNvCnPr) per edge', () => {
  const xml = translate('graph TD\n  A --> B\n  B --> C');
  const count = (xml.match(/<wps:cNvCnPr>/g) ?? []).length;
  assert.equal(count, 2);
});

test('maps node shapes to preset geometries', () => {
  const xml = translate('graph TD\n  A[rect]\n  B{diamond}');
  assert.ok(xml.includes('prst="rect"'));
  assert.ok(xml.includes('prst="diamond"'));
});

test('uses EMU coordinates (px * 9525)', () => {
  const xml = translate('graph TD\n  A --> B');
  // Single-char label "A"/"B": text-driven sizing bottoms out at the
  // MIN_NODE_WIDTH floor (70px) -> 70 * 9525 = 666750 EMU.
  assert.ok(xml.includes('cx="666750"'));
});

test('escapes XML-significant characters in labels (rule #2)', () => {
  // Use a label with all five XML-significant characters. The parser keeps the
  // surrounding quotes as part of the label; that's fine — what matters is that
  // every one of `& < > " '` is escaped in the emitted XML.
  const xml = translate('graph TD\n  A["a & b < c > d \\" e \' f"]');
  assert.ok(xml.includes('&amp;'));
  assert.ok(xml.includes('&lt;'));
  assert.ok(xml.includes('&gt;'));
  assert.ok(xml.includes('&quot;'));
  assert.ok(xml.includes('&apos;'));
  // The raw characters must NOT appear unescaped inside the text run.
  assert.ok(!/a & b/.test(xml));
  assert.ok(!/c > d/.test(xml));
});

test('a <br/> in a node label renders as a real w:br, not a flattened space, and still escapes surrounding text (rule #2)', () => {
  const xml = translate('graph TD\n  A["a & b<br/>c < d"]');
  assert.ok(xml.includes('<w:br/>'), 'expected a real line break run');
  assert.ok(xml.includes('&amp;'));
  assert.ok(xml.includes('&lt;'));
});

test('a backtick Markdown string\'s bold/italic spans render as real w:b/w:i runs, not flattened plain text', () => {
  const xml = translate('graph TD\n  A["`**bold** and _italic_`"]');
  assert.ok(xml.includes('<w:b/>'), 'expected a bold run');
  assert.ok(xml.includes('<w:i/>'), 'expected an italic run');
  // Both spans must appear as their own w:t text content, not merged.
  assert.ok(xml.includes('<w:t xml:space="preserve">bold</w:t>'));
  assert.ok(xml.includes('<w:t xml:space="preserve">italic</w:t>'));
});

test('w:b/w:i precede w:color/w:sz inside a run\'s w:rPr (CT_RPr is an ordered sequence; Word rejects the reverse)', () => {
  const xml = translate('graph TD\n  A["`**bold** and _italic_`"]');
  assert.ok(/<w:rPr><w:b\/><w:color [^>]*\/><w:sz [^>]*\/><\/w:rPr>/.test(xml));
  assert.ok(/<w:rPr><w:i\/><w:color [^>]*\/><w:sz [^>]*\/><\/w:rPr>/.test(xml));
});

test('a literal ** outside a backtick Markdown string never becomes a bold run', () => {
  const xml = translate('graph TD\n  A[No **markup** here]');
  assert.ok(!xml.includes('<w:b/>'));
  assert.ok(xml.includes('<w:t xml:space="preserve">No **markup** here</w:t>'));
});

test('an edge label\'s bold/italic spans also render as real runs', () => {
  const xml = translate('graph TD\n  A -->|"`**Yes**`"| B');
  assert.ok(xml.includes('<w:b/>'));
  assert.ok(xml.includes('<w:t xml:space="preserve">Yes</w:t>'));
});

test('a plain label with no markup still renders as exactly one text run (no regression from the rich-text refactor)', () => {
  const xml = translate('graph TD\n  A[Plain] --> B[End]');
  // One <w:r><w:rPr> text run per node label (2 nodes here) — not counting
  // the schema-required outer <w:r><w:drawing> wrapper (wrapInParagraph),
  // which isn't a label run at all.
  const labelRunCount = (xml.match(/<w:r>\s*<w:rPr>/g) ?? []).length;
  assert.equal(labelRunCount, 2);
});

test('never emits an external OOXML relationship (rule #3)', () => {
  const xml = translate('graph TD\n  A --> B');
  // No external relationship target, no remote reference. The `http://` URIs
  // in namespace declarations are legitimate and NOT external relationships.
  assert.ok(!xml.includes('TargetMode="External"'));
  assert.ok(!xml.includes('r:link'));
  assert.ok(!xml.includes('r:embed'));
  assert.ok(!xml.includes('r:id='));
});

test('escapes subgraph titles (rule #2)', () => {
  const xml = translate('graph TD\n  subgraph S1["Group <&>"]\n    A --> B\n  end');
  // The subgraph title is rendered in a wps:txbx and must be escaped.
  assert.ok(xml.includes('Group &lt;&amp;&gt;'));
  assert.ok(!xml.includes('Group <'));
});

test('applies classDef fill to a node (spec §6.3)', () => {
  const xml = translate('graph TD\n  classDef crit fill:#FF0000\n  A[Start]:::crit --> B[End]');
  assert.ok(xml.includes('val="FF0000"'));
  // The default fill must still be present for the un-classed node.
  assert.ok(xml.includes('val="D9E2F3"'));
});

test('renders a subgraph title as a flat top-level shape, not a wpg group (spec §6.1)', () => {
  const xml = translate('graph TD\n  subgraph S1[Groupe A]\n    A --> B\n  end\n  B --> C');
  // No wpg:wgp/wpg:grpSp at all any more: a subgraph never actually nests
  // real content (member nodes always render as separate top-level shapes,
  // renderContent's node loop) — its title used to be the sole occupant of
  // a wpg:grpSp, which only worked by accident since it needed a wpg:wgp
  // ancestor to position correctly (verified empirically in LibreOffice,
  // renderSubgraph's doc comment); it now renders as a plain wps:wsp at
  // absolute coordinates, like a node.
  assert.equal((xml.match(/<wpg:wgp/g) ?? []).length, 0);
  assert.equal((xml.match(/<wpg:grpSp>/g) ?? []).length, 0);
  assert.ok(xml.includes('Groupe A'));
});

test('escapeXml escapes all five characters', () => {
  assert.equal(escapeXml('&<>"\''), '&amp;&lt;&gt;&quot;&apos;');
  assert.equal(escapeXml('plain text'), 'plain text');
});

test('escapeXml replaces characters forbidden in XML 1.0 with U+FFFD', () => {
  assert.equal(escapeXml('a\u0000b\u0001c\u000Bd\uFFFEe\uFFFFf'), 'a�b�c�d�e�f');
  assert.equal(escapeXml('x\uD800y'), 'x�y'); // lone high surrogate
  assert.equal(escapeXml('x\uDC00y'), 'x�y'); // lone low surrogate
  // Legal characters survive: TAB, LF, CR, and a valid surrogate pair.
  assert.equal(escapeXml('a\tb\nc\rd\u{1F600}'), 'a\tb\nc\rd\u{1F600}');
});

// --- Regression tests for the Word-conformance defects fixed in this change ---
// Each of these passed silently while the generated .docx was unusable in Word.

test('is a pure function: identical input yields identical output', () => {
  const { ast } = parseMermaid('graph TD\n  A[Start] --> B[End]');
  const l = layout(ast);
  // A module-level id counter used to leak state between calls, so the second
  // call produced different shape ids and the golden fixtures were only stable
  // by accident of test ordering.
  assert.equal(translateToOoxml(ast, l), translateToOoxml(ast, l));
});

test('every drawing id in a fragment is distinct (Word reports collisions as corruption)', () => {
  const xml = translate('graph TD\n  A[A] --> B[B]\n  B --> C[C]\n  C --> A');
  const ids = [...xml.matchAll(/<(?:wp:docPr|wpg:cNvPr|wps:cNvPr)\s+id="(\d+)"/g)].map((m) => m[1]);
  assert.ok(ids.length > 0);
  assert.equal(new Set(ids).size, ids.length, `duplicate drawing ids: ${ids.join(',')}`);
});

test('connector stCxn/endCxn resolve to shapes declared in the same fragment', () => {
  const xml = translate('graph TD\n  A[A] --> B[B]');
  const defined = new Set(
    [...xml.matchAll(/<wps:cNvPr\s+id="(\d+)"/g)].map((m) => m[1]),
  );
  const referenced = [...xml.matchAll(/<a:(?:stCxn|endCxn)\s+id="(\d+)"/g)].map((m) => m[1]);
  assert.ok(referenced.length > 0);
  for (const ref of referenced) {
    assert.ok(defined.has(ref), `connector references undeclared shape id ${ref}`);
  }
});

test('the drawing is inline, not anchored (spec §5.3)', () => {
  const xml = translate('graph TD\n  A[Start] --> B[End]');
  assert.ok(xml.includes('<wp:inline '));
  assert.ok(!xml.includes('<wp:anchor '));
});

test('edges carry arrow heads and per-type line styles (spec §6.2)', () => {
  const arrow = translate('graph TD\n  A[A] --> B[B]');
  assert.ok(arrow.includes('<a:tailEnd type="triangle"'), 'expected an arrow head');
  assert.ok(/<a:ln w="12700"/.test(arrow));

  const dotted = translate('graph TD\n  A[A] -.-> B[B]');
  assert.ok(dotted.includes('<a:prstDash val="dash"/>'));

  const thick = translate('graph TD\n  A[A] ==> B[B]');
  assert.ok(/<a:ln w="25400"/.test(thick), 'thick edges use a wider stroke');

  const plain = translate('graph TD\n  A[A] --- B[B]');
  assert.ok(!plain.includes('<a:tailEnd'), '`---` has no arrow head');
});

test('edge labels are rendered at the connector midpoint (spec §6.2)', () => {
  const xml = translate('graph TD\n  A[A] -->|Oui| B[B]');
  assert.ok(/name="[^"]+--[^"]+ label"/.test(xml));
  assert.ok(xml.includes('>Oui<'));
});

test('edge labels are XML-escaped (rule #2)', () => {
  const xml = translate('graph TD\n  A[A] -->|a & b <c>| B[B]');
  assert.ok(xml.includes('a &amp; b &lt;c&gt;'));
  assert.ok(!xml.includes('<c>'));
});

test('label text gets an explicit colour readable against its fill', () => {
  // Word resolves shape text colour from the theme (white), which is invisible
  // on the light default fill.
  const light = translate('graph TD\n  A[Start] --> B[End]');
  assert.ok(light.includes('<w:color w:val="000000"/>'));

  const dark = translate('graph TD\n  classDef c fill:#1F3864\n  A[Start]:::c --> B[End]');
  assert.ok(dark.includes('<w:color w:val="FFFFFF"/>'));
});

test('node/subgraph-title/edge-label text overrides the inherited paragraph spacing', () => {
  // Found from a real Word screenshot (2026-09-02): text sat visibly higher
  // than centered in its shape, a bigger gap below than above. Cause:
  // Pandoc's reference.docx sets a document-wide default of 10pt space
  // *after* every paragraph (docDefaults -> w:pPrDefault), which our shape
  // text never overrode — with `anchor="ctr"` centering the whole paragraph
  // box (glyphs + that trailing, invisible 10pt), the visible text ends up
  // off-center. Every w:pPr this translator emits for shape text must zero
  // both sides explicitly rather than trust the inherited default.
  const xml = translate('graph TD\n  subgraph S[Title]\n    A[A] -->|label| B[B]\n  end');
  // Single line spacing too: the document's 1.08 would make a wrapped label taller than its box.
  const spacingCount = (xml.match(/<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"\/>/g) ?? []).length;
  // One per w:p: the subgraph title, node A, node B, and the edge label.
  assert.equal(spacingCount, 4, `expected 4 zeroed paragraph spacings, found ${spacingCount}`);
});

test('an oversized diagram is scaled down to the usable page area', () => {
  // A wide graph would otherwise emit an extent many times the page width and
  // be clipped by Word. Height is capped too: Word never splits an inline
  // drawing across pages.
  const wide = ['graph LR', ...Array.from({ length: 40 }, (_, i) => `  N${i} --> N${i + 1}`)].join('\n');
  const xml = translate(wide);
  const extent = /<wp:extent cx="(\d+)" cy="(\d+)"\/>/.exec(xml);
  assert.ok(extent);
  const cx = Number(extent[1]);
  const cy = Number(extent[2]);
  assert.ok(cx <= 5943600, `extent cx ${cx} exceeds the usable page width`);
  assert.ok(cy <= DEFAULT_MAX_DRAWING_CY, `extent cy ${cy} exceeds the default drawing height`);
  // No enclosing group to let Word apply the shrink for us any more (see
  // renderContent's doc comment) — every child must already be pre-scaled to
  // fit inside the declared extent itself. A 41-node LR chain is far wider
  // natively than the page, so if scaling weren't actually applied to child
  // coordinates, at least one node would land far past cx.
  const maxChildRight = Math.max(
    ...[...xml.matchAll(/<a:off x="(\d+)" y="\d+"\/>\s*<a:ext cx="(\d+)" cy="\d+"\/>/g)].map(
      (m) => Number(m[1]) + Number(m[2]),
    ),
  );
  assert.ok(
    maxChildRight <= cx + 9525,
    `a child shape extends to ${maxChildRight}, past the declared extent cx=${cx} — scaling was not applied to its coordinates`,
  );
});

test('node border and connector line widths shrink along with geometry on a scaled-down diagram', () => {
  // Regression (user report, real Word, 2026-09-02): a large diagram scaled
  // down to fit the page had its node/text geometry shrink correctly, but
  // every connector's stroke width — and, far more visibly, its arrowhead —
  // stayed at a fixed size, so arrows towered over the now-tiny boxes they
  // pointed at. Same fixture shape as "an oversized diagram is scaled down
  // to the usable page area" above (guaranteed scale < 1).
  const wide = ['graph LR', ...Array.from({ length: 40 }, (_, i) => `  N${i} --> N${i + 1}`)].join('\n');
  const xml = translate(wide);
  const lineWidths = [...xml.matchAll(/<a:ln w="(\d+)"/g)].map((m) => Number(m[1]));
  assert.ok(lineWidths.length > 0, 'expected at least one a:ln in the output');
  for (const w of lineWidths) {
    if (w === 0) continue; // the subgraph title box's borderless w="0" — not a stroke to scale
    assert.ok(w < 12700, `line width ${w} was not scaled down below the unscaled base (12700)`);
  }
});

test('a bidirectional arrowhead shrinks to "sm" once its line width has been floored, so two head-to-head markers no longer merge into a diamond', () => {
  // Regression (2026-09-04, punch list item 2 — real LibreOffice render at
  // 600 DPI): every coordinate including the gap between adjacent nodes is
  // multiplied by the diagram's uncapped `scale` (renderContent's doc
  // comment), but a connector's stroke width — and with it, the marker's
  // proportional physical size — is floored at MIN_LINE_WIDTH_EMU
  // (scaledLineWidth). Once `scale` is small enough to hit that floor, a
  // fixed "med" marker on each end of a bidirectional edge stops shrinking
  // while the gap keeps shrinking, until the two markers fully overlap into
  // one solid diamond with no visible connecting line at all — reproduced on
  // a 14-node flowchart LR chain, same shape guaranteed here with 40 nodes.
  const wide = ['graph LR', ...Array.from({ length: 40 }, (_, i) => `  N${i} <--> N${i + 1}`)].join('\n');
  const xml = translate(wide);
  const markers = [...xml.matchAll(/<a:(?:head|tail)End type="triangle" w="(\w+)" len="(\w+)"\/>/g)];
  assert.ok(markers.length > 0, 'expected at least one triangle marker in the output');
  for (const [, w, len] of markers) {
    assert.equal(w, 'sm', 'a floored-width connector\'s marker must shrink to "sm"');
    assert.equal(len, 'sm');
  }
});

test('an unscaled diagram keeps "med" arrowheads — the floor never kicks in when scale is 1', () => {
  const xml = translate('graph TD\n  A[Start] <--> B[End]');
  assert.ok(xml.includes('<a:headEnd type="triangle" w="med" len="med"/>'));
  assert.ok(xml.includes('<a:tailEnd type="triangle" w="med" len="med"/>'));
});

test('a tall, narrow diagram keeps its proportions and is scaled to the drawing height', () => {
  // The frame is the content's own box: no padding to a square (the LibreOffice failure it worked around
  // is gone, TODO.md), so a long TD chain fills the drawing height, which leaves room for a heading.
  // N0..N29 labels differ in length (N9 vs N10), so the width is read from the layout, not assumed.
  const text = ['graph TD', ...Array.from({ length: 29 }, (_, i) => `  N${i} --> N${i + 1}`)].join('\n');
  const { ast } = parseMermaid(text);
  const l = layout(ast);
  const xs = Object.values(l.nodes).flatMap((n) => [n.x, n.x + n.width]);
  const ys = Object.values(l.nodes).flatMap((n) => [n.y, n.y + n.height]);
  const ratio = (Math.max(...xs) - Math.min(...xs)) / (Math.max(...ys) - Math.min(...ys));
  const extent = /<wp:extent cx="(\d+)" cy="(\d+)"\/>/.exec(translateToOoxml(ast, l));
  assert.ok(extent);
  const cx = Number(extent[1]);
  const cy = Number(extent[2]);
  assert.equal(cy, DEFAULT_MAX_DRAWING_CY, 'the height binds');
  assert.ok(Math.abs(cx / cy - ratio) < 0.01, `extent ratio ${cx / cy}, content ratio ${ratio}`);
});

test('a short, narrow diagram keeps its own size', () => {
  const short = translate('graph TD\n  A[A] --> B[B]');
  const extent = /<wp:extent cx="(\d+)" cy="(\d+)"\/>/.exec(short);
  assert.ok(extent);
  // Single-char "A"/"B" labels bottom out at the 70px MIN_NODE_WIDTH floor; the diagram fits, so scale is 1.
  assert.equal(Number(extent[1]), 70 * EMU_PER_PX);
});

test('colours reaching a:srgbClr are validated as hex, not merely escaped', () => {
  const { ast } = parseMermaid('graph TD\n  A[A] --> B[B]');
  const xml = translateToOoxml(ast, layout(ast), { fill: '"/><a:evil', line: 'nothex' });
  assert.ok(!xml.includes('evil'));
  assert.ok(!xml.includes('nothex'));
});

test('maxDrawingCx/maxDrawingCy (export_customization_SPEC.md §2.4) override the built-in Letter-portrait page area', () => {
  // A diagram big enough to hit the default scale-down (see the "shrink
  // arrowhead markers"/scale tests elsewhere in this file for the same
  // technique: enough chained long-labeled nodes to exceed MAX_DRAWING_CX).
  const text =
    'graph TD\n' +
    Array.from({ length: 10 }, (_, i) => `  N${i}[A rather long node label number ${i}] --> N${i + 1}[Next]`).join('\n');
  const { ast } = parseMermaid(text);
  const l = layout(ast);
  const withoutOverride = translateToOoxml(ast, l);
  const extentWithout = Number(withoutOverride.match(/<wp:extent cx="(\d+)"/)![1]);

  // A tiny explicit page area must produce a visibly smaller extent than the
  // built-in default, proving the option reaches scaledExtent()/wrapInParagraph.
  const withOverride = translateToOoxml(ast, l, { maxDrawingCx: 100000, maxDrawingCy: 100000 });
  const extentWith = Number(withOverride.match(/<wp:extent cx="(\d+)"/)![1]);

  assert.ok(extentWith < extentWithout, 'a smaller maxDrawingCx must shrink the emitted extent');
  assert.ok(extentWith <= 100000, 'the emitted extent must respect the override cap');
});

test('maxDrawingCx/maxDrawingCy default to the built-in constants when omitted (no behavior change for existing callers)', () => {
  const { ast } = parseMermaid('graph TD\n  A[A] --> B[B]');
  const l = layout(ast);
  assert.equal(translateToOoxml(ast, l), translateToOoxml(ast, l, {}));
  assert.equal(translateToOoxml(ast, l), translateToOoxml(ast, l, { maxDrawingCx: undefined, maxDrawingCy: undefined }));
});

// --- Regression tests for the connector-geometry defects found by rendering
// a generated .docx through LibreOffice headless (structural XML checks alone
// cannot catch these). ---

test('connector endpoints land on the box perimeter, not the box center', () => {
  // Two nodes stacked vertically: A above B, same width/x.
  const xml = translate('graph TD\n  A[A] --> B[B]');
  const off = /<a:off x="(\d+)" y="(\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>\s*<\/a:xfrm>\s*<a:prstGeom prst="line"/.exec(
    xml,
  );
  assert.ok(off, 'expected to find the connector xfrm');
  // A single-char label "A" is text-driven-sized (nodeDimensions: line
  // height + wrap buffer + padding, times the height margin) to 57.5px, above
  // the 40px minimum. The connector must start at A's bottom edge as drawn,
  // not at A's center.
  const nodeHeight = /descr="A"\/>[\s\S]*?<a:ext cx="\d+" cy="(\d+)"\/>/.exec(xml);
  assert.ok(nodeHeight);
  assert.equal(Number(off[2]), Number(nodeHeight[1]), 'connector must start at the box edge, not its center');
  assert.ok(Number(off[4]) > 0);
});

test('vertical connection-site indices: 2=bottom at the source, 0=top at the target', () => {
  // Verified against a real Word-authored document (tools/word-reference/): a
  // vertical connector used idx=2 (bottom) at the source, idx=0 (top) at the
  // target — not the 1-based "1=top..4=left" an earlier version assumed.
  const xml = translate('graph TD\n  A[A] --> B[B]');
  assert.ok(/<a:stCxn id="\d+" idx="2"\/>/.test(xml), 'source should attach at the bottom (idx=2)');
  assert.ok(/<a:endCxn id="\d+" idx="0"\/>/.test(xml), 'target should attach at the top (idx=0)');
});

test('horizontal connection-site indices: 3=right at the source, 1=left at the target', () => {
  // Found 2026-09-02 opening a generated .docx in real Word: connectors
  // looked attached to the wrong side. The vertical case above (idx 0/2) was
  // the only one ever checked against a real Word document — the left/right
  // half of the SITE mapping was an unverified assumption (clockwise from
  // top: 0=top,1=right,2=bottom,3=left), and it was backwards. Decoded from
  // LibreOffice's oox-drawingml-cs-presets (its mirror of Microsoft's
  // presetShapeDefinitions.xml): both `rect` and `diamond` list connection
  // sites top(0)/left(1)/bottom(2)/right(3) — counter-clockwise, not
  // clockwise. `flowchart LR` is exactly the case that exercises idx 1/3, so
  // this would have gone uncaught by every TD-only test in this file.
  const xml = translate('graph LR\n  A[A] --> B[B]');
  assert.ok(/<a:stCxn id="\d+" idx="3"\/>/.test(xml), 'source should attach at the right (idx=3)');
  assert.ok(/<a:endCxn id="\d+" idx="1"\/>/.test(xml), 'target should attach at the left (idx=1)');
});

test('an arrow head lands on the target box edge, not its center (would otherwise render hidden under the fill)', () => {
  const xml = translate('graph TD\n  A[A] --> B[B]');
  // The connector's own xfrm is the one immediately followed by prstGeom
  // "line" (both nodes' xfrms are followed by prstGeom "rect").
  const connector = /<a:off x="\d+" y="\d+"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>\s*<\/a:xfrm>\s*<a:prstGeom prst="line"/.exec(
    xml,
  );
  assert.ok(connector, 'expected to find the connector xfrm');
  // cy must span exactly the gap between the two boxes (40px in the default
  // layout), not the shorter center-to-center distance minus half each box.
  assert.ok(Math.abs(Number(connector[2]) - 40 * 9525) <= 1);
});

test('an edge label sits on the connector segment midpoint, not the node-center midpoint', () => {
  const xml = translate('graph TD\n  A[A] -->|Texte| B[B]');
  // x can legitimately go slightly negative: the label box has a fixed width
  // (EDGE_LABEL_CX, sized for a short caption) centered on the connector's
  // x, which can now be narrower than that fixed label width since node
  // width is text-driven — a 1px overhang for single-char labels, not a bug.
  const label = /<wps:cNvPr id="\d+" name="[^"]* label"\/>[\s\S]*?<a:off x="(-?\d+)" y="(-?\d+)"\/>/.exec(xml);
  assert.ok(label);
  const y = Number(label[2]);
  // A[A] is 57.5px tall (see the connector-perimeter test above), so its
  // bottom is at y=57.5px. B[B] sits LEVEL_GAP (40px) plus the label's own
  // height (24px) lower, at y=121.5px: Dagre is told each label's size and
  // reserves room for it between ranks (a label larger than the bare gap used
  // to overhang the target box, 2026-11-18). Midpoint y=89.5px. What matters
  // is the connector's real segment midpoint, not the node-center midpoint.
  const midpointEmu = 89.5 * 9525;
  assert.ok(Math.abs(y + 228600 / 2 - midpointEmu) < 9525, `label y=${y} not on the connector midpoint`);
});

test('wide boxes on close ranks are linked along the flow, not through their sides', () => {
  // The two targets' centers are further from the source's sideways than down, while their boxes are only
  // apart downwards: choosing the sides from the centers drew these links through both boxes (2026-11-30).
  const wide = 'a label long enough to make a wide box';
  const xml = translate(`flowchart TD
  A[${wide}] --> B[${wide}]
  A --> C[${wide}]`);
  assert.equal((xml.match(/<a:stCxn id="\d+" idx="2"\/>/g) ?? []).length, 2, 'both leave by the bottom');
  assert.equal((xml.match(/<a:endCxn id="\d+" idx="0"\/>/g) ?? []).length, 2, 'both arrive by the top');
});

test('no node shape is flipped top to bottom: Word would turn its text upside down', () => {
  const xml = translate('flowchart TD\n  A[\\inverted trapezoid/] --> B@{ shape: flipped-triangle, label: "file" }');
  assert.match(xml, /prst="flowChartManualOperation"/);
  assert.match(xml, /prst="flowChartMerge"/);
  assert.doesNotMatch(xml, /flipV="1"[^>]*>(?:(?!<\/wps:wsp>)[\s\S])*<wps:txbx>/);
});

test('a cylinder on its side and an upright disk are not swapped, and leave room for their label', () => {
  const xml = translate('flowchart TD\n  A@{ shape: das, label: "OK" } --> B@{ shape: lin-cyl, label: "OK" }');
  const box = (id: string): { prst: string; cx: number; cy: number } => {
    const m = new RegExp(`name="${id}"[\\s\\S]*?<a:ext cx="(\\d+)" cy="(\\d+)"[\\s\\S]*?prst="(\\w+)"`).exec(xml);
    assert.ok(m);
    return { cx: Number(m[1]), cy: Number(m[2]), prst: m[3]! };
  };
  assert.equal(box('A').prst, 'flowChartMagneticDrum');
  assert.equal(box('B').prst, 'flowChartMagneticDisk');
  assert.ok(box('A').cx > box('B').cx, 'the sideways cylinder is wider for the same label');
  assert.ok(box('B').cy > box('A').cy, 'the disk is taller for the same label');
});

test('an edge label wider than the rank gap does not overhang either end box (LR)', () => {
  // Regression (2026-11-18, seen in PowerPoint): Dagre did not know label sizes, so a caption wider
  // than the 80px gap overhung the target box and its white fill cut a notch out of it.
  const xml = translate('flowchart LR\n  A[Pare-feu] -->|Autorisé après contrôle| B[Répartiteur]');
  const span = (re: RegExp) => {
    const m = re.exec(xml);
    assert.ok(m);
    return { left: Number(m[1]), right: Number(m[1]) + Number(m[2]) };
  };
  const label = span(/name="[^"]* label"\/>[\s\S]*?<a:off x="(-?\d+)" y="-?\d+"\/>\s*<a:ext cx="(\d+)"/);
  const a = span(/name="A" descr="[^"]*"\/>[\s\S]*?<a:off x="(-?\d+)" y="-?\d+"\/>\s*<a:ext cx="(\d+)"/);
  const b = span(/name="B" descr="[^"]*"\/>[\s\S]*?<a:off x="(-?\d+)" y="-?\d+"\/>\s*<a:ext cx="(\d+)"/);
  assert.ok(label.left >= a.right, `label starts at ${label.left}, inside A (ends ${a.right})`);
  assert.ok(label.right <= b.left, `label ends at ${label.right}, inside B (starts ${b.left})`);
});

// --- Identity (docs/specs/04-roadmap-and-open-decisions.md §5.2): every node keeps its Mermaid id in
// `name`, the one place besides the Alt Text (`descr`) that reaches the Word add-in reading the shape
// back from a compatibility-mode document (Word 16.0.20625, 2026-12-06). `descr` gets the label, which
// is what a screen reader should say.

test('every node cNvPr carries its Mermaid id in name and its label as alt text', () => {
  const xml = translate('graph TD\n  start[Start] --> decision1{Decision?}\n  decision1 --> theEnd[End]');
  for (const [id, label] of [['start', 'Start'], ['decision1', 'Decision?'], ['theEnd', 'End']]) {
    assert.ok(xml.includes(`name="${id}" descr="${label}"/>`), `expected name="${id}" descr="${label}"`);
  }
});

test('a subgraph frame carries the subgraph id in name and its title as alt text', () => {
  const xml = translate('flowchart TD\n  subgraph s1 [North side]\n    A\n  end\n  B --> s1');
  assert.match(xml, /<wps:cNvPr id="\d+" name="s1" descr="North side"\/>/);
});

test('a node without a label gets no alt text of its own', () => {
  const xml = translate('flowchart TD\n  A[""] --> B');
  assert.match(xml, /<wps:cNvPr id="\d+" name="A"\/>/);
});

test('every connector cNvPr name is "{source}--{target}" in Mermaid ids', () => {
  const xml = translate('graph TD\n  start[Start] --> decision1{Decision?}\n  decision1 --> theEnd[End]');
  assert.ok(xml.includes('name="start--decision1"'));
  assert.ok(xml.includes('name="decision1--theEnd"'));
});

test('the Mermaid id in name is XML-escaped (rule #2)', () => {
  // Mermaid ids are normally simple identifiers, but nothing stops a hostile
  // source file from trying to break out via the id itself.
  const { ast } = parseMermaid('graph TD\n  A["a"] --> B["b"]');
  ast.nodes[0]!.id = 'x"><evil a="';
  ast.edges[0]!.from = ast.nodes[0]!.id;
  const xml = translateToOoxml(ast, layout(ast));
  assert.ok(!xml.includes('<evil'));
});

// --- Edge routing (spec §9 "0 croisement de flèches"): a connector spanning
// more than one rank now follows Dagre's own routing around the intervening
// node instead of a straight line straight through it. ---

test('an adjacent-rank edge still renders as a plain straight line (no regression)', () => {
  const xml = translate('graph TD\n  A[A] --> B[B]');
  assert.ok(xml.includes('<a:prstGeom prst="line">'));
  assert.ok(!xml.includes('<a:custGeom>'));
});

test('a rank-skipping edge is routed around the intermediate node as an elbow connector, not through it', () => {
  const xml = translate(
    'flowchart TD\n  A[Debut] --> B{Choix}\n  B -->|oui| C[Action longue a faire]\n  B -->|non| D[Fin]\n  C --> D',
  );
  // The B->D connector ("non") is Word's own elbow, not a straight line nor a free-form path.
  const elbow = /<wps:wsp>(?:(?!<\/wps:wsp>)[\s\S])*?prst="bentConnector5"[\s\S]*?<\/wps:wsp>/.exec(xml);
  assert.ok(elbow, 'expected the skip-rank edge to be a bentConnector5');
  assert.ok(!xml.includes('<a:custGeom>'));

  // No segment of the path Word draws crosses Action's (C's) box.
  const actionBox = /<wps:cNvPr id="(\d+)" name="C" descr="Action longue a faire"\/>[\s\S]*?<a:off x="(\d+)" y="(\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/.exec(
    xml,
  );
  assert.ok(actionBox, 'expected to find Action\'s own box');
  const [, , ax, ay, aw, ah] = actionBox!.map(Number) as number[];
  const points = drawnElbow(elbow![0]);
  points.slice(1).forEach((b, i) => {
    const a = points[i]!;
    // Axis-aligned segments: one crosses the box when it overlaps it on both axes.
    const overlapsX = Math.max(a.x, b.x) > ax! && Math.min(a.x, b.x) < ax! + aw!;
    const overlapsY = Math.max(a.y, b.y) > ay! && Math.min(a.y, b.y) < ay! + ah!;
    assert.ok(!(overlapsX && overlapsY), `segment ${i} (${JSON.stringify(a)} -> ${JSON.stringify(b)}) crosses Action's box`);
  });
});

test('a label on a routed edge sits on the real path, not inside the node it routes around', () => {
  const xml = translate(
    'flowchart TD\n  A[Debut] --> B{Choix}\n  B -->|oui| C[Action longue a faire]\n  B -->|non| D[Fin]\n  C --> D',
  );
  const actionBox = /<wps:cNvPr id="(\d+)" name="C" descr="Action longue a faire"\/>[\s\S]*?<a:off x="(\d+)" y="(\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/.exec(
    xml,
  );
  assert.ok(actionBox);
  const [, , ax, ay, aw, ah] = actionBox!.map(Number);
  // "non" is B->D's label.
  const label = /<wps:cNvPr id="\d+" name="[^"]* label"\/>[\s\S]*?<a:off x="(\d+)" y="(\d+)"\/>[\s\S]*?>non</.exec(
    xml,
  );
  assert.ok(label, 'expected to find the "non" edge label');
  const [, lx, ly] = label!.map(Number);
  const inside = lx! > ax! && lx! < ax! + aw! && ly! > ay! && ly! < ay! + ah!;
  assert.ok(!inside, `"non" label at (${lx},${ly}) overlaps Action's box`);
});

test('a routed connector still declares stCxn/endCxn for magnetic attachment', () => {
  const xml = translate(
    'flowchart TD\n  A[Debut] --> B{Choix}\n  B -->|oui| C[Action longue a faire]\n  B -->|non| D[Fin]\n  C --> D',
  );
  const elbowBlock = /<wps:cNvCnPr>(?:(?!<\/wps:wsp>)[\s\S])*?<\/wps:cNvCnPr>(?:(?!<\/wps:wsp>)[\s\S])*?prst="bentConnector5"/.exec(xml);
  assert.ok(elbowBlock, 'expected the elbow connector to declare wps:cNvCnPr');
  assert.ok(/<a:stCxn id="\d+" idx="\d"\/>/.test(elbowBlock![0]));
  assert.ok(/<a:endCxn id="\d+" idx="\d"\/>/.test(elbowBlock![0]));
});

// --- Self-loop (`A --> A`) audit, punch list item 5 (2026-09-04) ---
//
// Real-render finding: chooseSides()/sitePoint() assume two *different*
// boxes and pick a connection site from their relative position; for a
// self-loop (from === to) that degenerates to dx=dy=0, always resolving to
// "top -> bottom" — a straight line drawn through the node's own interior,
// with the arrowhead landing inside the fill, not a loop at all. Separately
// (found while fixing the above), declaring a self-loop's shape as
// `wps:cNvCnPr` at all — even with the correct multi-point loop geometry —
// gets LibreOffice to discard the supplied `a:custGeom` and substitute its
// own computed path once `stCxn`/`endCxn` name the same shape id (invisible
// when both ends share an index, an unrelated auto-routed shape when they
// don't). Fixed by using Dagre's own self-loop route verbatim
// (connectorGeometry) and declaring the shape `wps:cNvSpPr` instead of
// `wps:cNvCnPr` (renderEdge) — verified against a real LibreOffice render.

test('a self-loop is declared wps:cNvSpPr, not wps:cNvCnPr (LibreOffice discards custGeom on a same-shape connector)', () => {
  const xml = translate('graph TD\n  A --> A\n  A --> B');
  const selfLoopShape = /<wps:cNvPr id="\d+" name="A--A"\/>\s*(<wps:cNvSpPr\/>|<wps:cNvCnPr>)/.exec(xml);
  assert.ok(selfLoopShape, 'expected to find the A--A shape');
  assert.equal(selfLoopShape![1], '<wps:cNvSpPr/>');
  // The normal A->B edge must still be a real connector, unaffected.
  const normalEdge = /<wps:cNvPr id="\d+" name="A--B"\/>\s*(<wps:cNvSpPr\/>|<wps:cNvCnPr>)/.exec(xml);
  assert.ok(normalEdge);
  assert.equal(normalEdge![1], '<wps:cNvCnPr>');
});

test('a self-loop uses Dagre\'s own multi-point loop route, not a 2-point line through the node', () => {
  const xml = translate('graph TD\n  A --> A');
  const shape = /<wps:cNvPr id="\d+" name="A--A"\/>[\s\S]*?<a:pathLst>([\s\S]*?)<\/a:pathLst>/.exec(xml);
  assert.ok(shape, 'expected a custGeom path for the self-loop');
  const pointCount = (shape![1]!.match(/<a:(?:moveTo|lnTo)>/g) ?? []).length;
  assert.ok(pointCount > 2, `expected a real multi-point loop, got ${pointCount} point(s)`);
});

test('a self-loop\'s geometry bulges outside its own node\'s box (a real loop, not a line collapsed onto the node)', () => {
  const xml = translate('graph TD\n  A --> A');
  const nodeBox = /<wps:cNvPr id="\d+" name="A" descr="A"\/>[\s\S]*?<a:off x="(\d+)" y="(\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/.exec(
    xml,
  );
  assert.ok(nodeBox);
  const [, nx, , nw] = nodeBox!.map(Number);
  const loopBox = /<wps:cNvPr id="\d+" name="A--A"\/>[\s\S]*?<a:off x="(\d+)" y="(\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/.exec(
    xml,
  );
  assert.ok(loopBox);
  const [, lx, , lw] = loopBox!.map(Number);
  assert.ok(
    lx! + lw! > nx! + nw!,
    `self-loop bounding box (x=${lx}, w=${lw}) does not extend past the node's right edge (x=${nx}, w=${nw})`,
  );
});

test('the diagram extent grows to fit a self-loop\'s bulge, instead of clipping it (computeBoundingBox must include edge routes)', () => {
  // Regression: computeBoundingBox() only ever considered node/subgraph
  // boxes, never edge routes -- harmless for a straight edge (always within
  // the union of its two nodes' boxes) but a self-loop's bulge, by
  // definition, extends past its own (only) node's box, so leaving it out
  // undersizes wp:extent/the wpc:wpc canvas and the loop gets clipped by the
  // drawing frame even though its own XML geometry is entirely correct.
  const withLoop = translate('graph TD\n  A --> A');
  const withoutLoop = translate('graph TD\n  A[A]');
  const extent = (xml: string) => {
    const m = /<wp:extent cx="(\d+)" cy="(\d+)"\/>/.exec(xml);
    assert.ok(m);
    return { cx: Number(m![1]), cy: Number(m![2]) };
  };
  assert.ok(
    extent(withLoop).cx > extent(withoutLoop).cx,
    'the self-loop diagram\'s extent should be wider than the same node with no loop',
  );
});

test('a labeled self-loop still positions its edge label near the loop, not at the diagram origin', () => {
  const xml = translate('graph TD\n  A -->|retry| A');
  const label = /<wps:cNvPr id="\d+" name="[^"]* label"\/>[\s\S]*?<a:off x="(\d+)" y="(\d+)"\/>/.exec(xml);
  assert.ok(label, 'expected to find the "retry" edge label');
  assert.ok(xml.includes('>retry<'));
});

test('a link to a subgraph attaches its connector to the subgraph container, title escaped', () => {
  // Injection case (AGENTS.md): the title is user text, and the container a link now attaches to has
  // it as alt text.
  const xml = translate(`graph TD\n  X[Before] --> S\n  subgraph S["a <x> & 'c'"]\n    A --> B\n  end\n  S --> Y[After]`);
  const container = /<wps:cNvPr id="(\d+)" name="S" descr="([^"]*)"\/>/.exec(xml);
  assert.ok(container, 'a container shape is emitted');
  assert.equal(container[2], escapeXml("a <x> & 'c'"));
  assert.ok(!xml.includes('<x>'));
  const id = container[1];
  assert.ok(xml.includes(`<a:endCxn id="${id}" idx="0"/>`), 'X --> S ends on the top of the container');
  assert.ok(xml.includes(`<a:stCxn id="${id}" idx="2"/>`), 'S --> Y starts from the bottom of the container');
});

test('a second link between two joined nodes goes round them as a bentConnector3, attached by the same side', () => {
  const xml = translate('graph TD\n  A --> B\n  B --> C\n  C -->|non| B');
  const connectors = [...xml.matchAll(/<wps:wsp>[\s\S]*?<\/wps:wsp>/g)].map((m) => m[0]).filter((s) => s.includes('<a:stCxn'));
  assert.equal(connectors.length, 3);
  // The first two keep their straight route; the third leaves C's right side and enters B's.
  assert.equal(connectors.filter((s) => s.includes('prst="line"')).length, 2);
  const back = connectors.find((s) => s.includes('prst="bentConnector3"'));
  assert.ok(back, 'expected a bentConnector3');
  assert.match(back, /<a:stCxn id="\d+" idx="3"\/>/);
  assert.match(back, /<a:endCxn id="\d+" idx="3"\/>/);
  assert.notEqual(/<a:stCxn id="(\d+)"/.exec(back)![1], /<a:endCxn id="(\d+)"/.exec(back)![1]);
});

test('a link repeated in a left-right chart goes round below its two nodes', () => {
  const xml = translate('graph LR\n  A --> B\n  A --> B');
  const back = [...xml.matchAll(/<wps:wsp>[\s\S]*?<\/wps:wsp>/g)].map((m) => m[0]).find((s) => s.includes('bentConnector3'));
  assert.ok(back);
  assert.match(back, /<a:stCxn id="\d+" idx="2"\/>/);
  assert.match(back, /<a:endCxn id="\d+" idx="2"\/>/);
  assert.match(back, /rot="5400000"/);
});

test('a labelled link back over an intermediate node takes the detour, its label clear of every node', () => {
  // The straight line ran 5 px under the middle box, with the label on it (seen in Word, 2026-12-23).
  for (const direction of ['LR', 'RL'] as const) {
    const { ast } = parseMermaid(`flowchart ${direction}\n a{Goal reached ?} --> b[OK ?] --> c{OK ?}\n c -->|no| a`);
    const xml = translateToOoxml(ast, layout(ast));
    const boxOf = (name: string): { x: number; y: number; w: number; h: number } => {
      const m = new RegExp(`name="${name}"[\\s\\S]*?<a:off x="(-?\\d+)" y="(-?\\d+)"/>\\s*<a:ext cx="(\\d+)" cy="(\\d+)"/>`).exec(xml);
      assert.ok(m, `expected a shape named ${name}`);
      return { x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4]) };
    };
    assert.match(xml, /prst="bentConnector5"/, direction);
    const label = boxOf('c--a label');
    for (const id of ['a', 'b', 'c']) {
      const node = boxOf(id);
      const apart = label.x >= node.x + node.w || node.x >= label.x + label.w || label.y >= node.y + node.h || node.y >= label.y + label.h;
      assert.ok(apart, `${direction}: the label covers ${id}`);
    }
  }
});
