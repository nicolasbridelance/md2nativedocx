import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseMermaid } from '../../src/parser/index.js';
import { layout, boundingBox, SUBGRAPH_TITLE_HEIGHT, NODE_WIDTH, NODE_HEIGHT } from '../../src/layout/layout.js';

const here = dirname(fileURLToPath(import.meta.url));

test('produces a box for every node', () => {
  const { ast } = parseMermaid('graph TD\n  A --> B\n  B --> C');
  const result = layout(ast);
  assert.equal(Object.keys(result.nodes).length, 3);
  for (const id of ['A', 'B', 'C']) {
    assert.ok(result.nodes[id]!.width > 0);
    assert.ok(result.nodes[id]!.height > 0);
  }
});

test('normalizes so top-left is at (0,0)', () => {
  const { ast } = parseMermaid('graph TD\n  A --> B\n  B --> C');
  const result = layout(ast);
  const minX = Math.min(...Object.values(result.nodes).map((b) => b.x));
  const minY = Math.min(...Object.values(result.nodes).map((b) => b.y));
  assert.equal(minX, 0);
  assert.equal(minY, 0);
});

test('stacks ranks vertically for TD', () => {
  const { ast } = parseMermaid('graph TD\n  A --> B\n  B --> C');
  const result = layout(ast);
  // A is rank 0, B rank 1, C rank 2 -> increasing y.
  assert.ok(result.nodes['B']!.y > result.nodes['A']!.y);
  assert.ok(result.nodes['C']!.y > result.nodes['B']!.y);
});

test('respects LR direction', () => {
  const { ast } = parseMermaid('graph LR\n  A --> B\n  B --> C');
  const result = layout(ast);
  assert.ok(result.nodes['B']!.x > result.nodes['A']!.x);
  assert.ok(result.nodes['C']!.x > result.nodes['B']!.x);
});

test('respects BT direction (bottom-to-top: source ranks below target)', () => {
  const { ast } = parseMermaid('graph BT\n  A --> B\n  B --> C');
  const result = layout(ast);
  assert.ok(result.nodes['B']!.y < result.nodes['A']!.y);
  assert.ok(result.nodes['C']!.y < result.nodes['B']!.y);
});

test('respects RL direction (right-to-left: source ranks right of target)', () => {
  const { ast } = parseMermaid('graph RL\n  A --> B\n  B --> C');
  const result = layout(ast);
  assert.ok(result.nodes['B']!.x < result.nodes['A']!.x);
  assert.ok(result.nodes['C']!.x < result.nodes['B']!.x);
});

test('boundingBox covers all nodes', () => {
  const { ast } = parseMermaid('graph TD\n  A --> B\n  B --> C');
  const result = layout(ast);
  const bb = boundingBox(result.nodes);
  for (const b of Object.values(result.nodes)) {
    assert.ok(b.x >= bb.x);
    assert.ok(b.y >= bb.y);
    assert.ok(b.x + b.width <= bb.x + bb.width);
    assert.ok(b.y + b.height <= bb.y + bb.height);
  }
});

test('handles a cycle without hanging', () => {
  const { ast } = parseMermaid('graph TD\n  A --> B\n  B --> A');
  const result = layout(ast);
  assert.equal(Object.keys(result.nodes).length, 2);
});

test('computes subgraph container boxes', () => {
  const { ast } = parseMermaid('graph TD\n  subgraph S1[Group]\n    A --> B\n  end');
  const result = layout(ast);
  assert.ok(result.subgraphs['S1']);
  assert.ok(result.subgraphs['S1']!.width > 0);
  assert.ok(result.subgraphs['S1']!.height > 0);
});

test('throws for the reserved graphviz engine', () => {
  const { ast } = parseMermaid('graph TD\n  A --> B');
  assert.throws(() => layout(ast, { engine: 'graphviz' }), /not implemented/);
});

test('reserves title-bar space so a subgraph does not overlap its first node', () => {
  const { ast } = parseMermaid('graph TD\n  subgraph S1[Group]\n    A --> B\n  end');
  const result = layout(ast);
  // The subgraph box starts where its title renders; the first contained node
  // must start at least one title-height below that, or the title (drawn by
  // the translator at the box's own top) overlaps the node.
  assert.ok(
    result.nodes['A']!.y >= result.subgraphs['S1']!.y + SUBGRAPH_TITLE_HEIGHT,
    `node A (y=${result.nodes['A']!.y}) overlaps S1's title (box y=${result.subgraphs['S1']!.y})`,
  );
});

test('nested subgraphs each reserve their own title space, cumulatively', () => {
  const { ast } = parseMermaid(
    'graph TD\n  subgraph Outer[Out]\n    A --> B\n    subgraph Inner[In]\n      C --> D\n    end\n    B --> C\n  end',
  );
  const result = layout(ast);
  assert.deepEqual(ast.subgraphs.find((s) => s.id === 'Outer')!.subgraphIds, ['Inner']);
  assert.deepEqual(ast.subgraphs.find((s) => s.id === 'Outer')!.nodeIds, ['A', 'B']);
  // A is only under Outer's title (1 reservation).
  assert.ok(result.nodes['A']!.y >= result.subgraphs['Outer']!.y + SUBGRAPH_TITLE_HEIGHT);
  // C is under both Outer's and Inner's titles (2 reservations) — Inner's own
  // box must itself have been pushed down by Outer's title too.
  assert.ok(result.subgraphs['Inner']!.y >= result.subgraphs['Outer']!.y + SUBGRAPH_TITLE_HEIGHT);
  assert.ok(result.nodes['C']!.y >= result.subgraphs['Inner']!.y + SUBGRAPH_TITLE_HEIGHT);
});

test('exposes a route per edge, parallel to flowchart.edges', () => {
  const { ast } = parseMermaid('graph TD\n  A --> B\n  B --> C');
  const result = layout(ast);
  assert.equal(result.edges.length, ast.edges.length);
  for (const points of result.edges) {
    assert.ok(points.length >= 2, 'every edge route has at least a start and an end point');
  }
});

test('an edge skipping a rank gets extra route points; an adjacent-rank edge does not', () => {
  // B has two outgoing edges: one to the next rank (C), one skipping over
  // C's rank to D — mirrors the classic decision-diamond `oui`/`non` shape.
  const { ast } = parseMermaid('graph TD\n  A --> B\n  B --> C\n  B --> D\n  C --> D');
  const result = layout(ast);
  const byEndpoints = new Map(
    ast.edges.map((e, i) => [`${e.from}->${e.to}`, result.edges[i]!]),
  );
  assert.ok(byEndpoints.get('B->C')!.length <= 3, 'adjacent-rank edge should not need routing');
  assert.ok(byEndpoints.get('B->D')!.length > 3, 'rank-skipping edge should carry routing waypoints');
});

test('subgraph boxes never go negative even when the cluster margin extends past its nodes', () => {
  // Regression: computing the normalization offset from node boxes alone
  // (matching the layout module's pre-refactor behaviour) leaves a subgraph
  // at a negative x/y whenever Dagre's cluster margin makes its box extend
  // further left/up than any contained node — which breaks rendering
  // entirely (verified empirically: LibreOffice renders nothing at all for a
  // drawing with a negative-origin child).
  const { ast } = parseMermaid(
    'graph TD\n  subgraph Outer[Out]\n    A --> B\n    subgraph Inner[In]\n      C --> D\n    end\n    B --> C\n  end\n  D --> E',
  );
  const result = layout(ast);
  for (const [id, box] of Object.entries(result.subgraphs)) {
    assert.ok(box.x >= 0, `subgraph ${id} has negative x=${box.x}`);
    assert.ok(box.y >= 0, `subgraph ${id} has negative y=${box.y}`);
  }
  for (const [id, box] of Object.entries(result.nodes)) {
    assert.ok(box.x >= 0, `node ${id} has negative x=${box.x}`);
    assert.ok(box.y >= 0, `node ${id} has negative y=${box.y}`);
  }
});

test('edge routes never go negative either — same normalization-origin bug the subgraph case above already hit once', () => {
  // Self-loop audit (2026-09-04, punch list item 5): a self-loop's route
  // bulges past its own node's box by construction (ooxml-translator.ts's
  // connectorGeometry doc comment). Every case exercised so far bulges
  // toward positive x/y, but boundsOrigin() now folds edge points into the
  // same normalization offset as nodes/subgraphs regardless, so a route
  // that ever bulged the other way couldn't produce an un-accounted-for
  // negative coordinate — the same total-rendering-failure mode the
  // subgraph-only version of this bug already caused once (see the
  // previous test's comment).
  const result = layout(parseMermaid('graph TD\n  A --> A\n  A --> B').ast);
  for (const points of result.edges) {
    for (const point of points) {
      assert.ok(point.x >= 0, `edge point has negative x=${point.x}`);
      assert.ok(point.y >= 0, `edge point has negative y=${point.y}`);
    }
  }
});

// --- Text-driven node sizing (found 2026-09-02: every node used to get the
// same fixed NODE_WIDTHxNODE_HEIGHT box regardless of its label — short
// labels sat lost in an oversized box, long ones wrapped badly, and a
// diamond's much smaller usable interior routinely clipped/corrupted its own
// label). ---

test('a node box grows with its label instead of staying a fixed size', () => {
  const { ast } = parseMermaid('graph TD\n  A[A] --> B[Demande soumise]');
  const result = layout(ast);
  assert.ok(
    result.nodes['B']!.width > result.nodes['A']!.width,
    `"Demande soumise" (${result.nodes['B']!.width}px) should be wider than "A" (${result.nodes['A']!.width}px)`,
  );
});

test('a very short label still gets at least the minimum node size', () => {
  const { ast } = parseMermaid('graph TD\n  A[A] --> B[B]');
  const result = layout(ast);
  assert.ok(result.nodes['A']!.width >= NODE_WIDTH);
  assert.ok(result.nodes['A']!.height >= NODE_HEIGHT);
});

test('a long label wraps to a taller box rather than growing arbitrarily wide', () => {
  const { ast } = parseMermaid(
    'graph TD\n  A[A] --> B[Ceci est un libellé nettement plus long que ce qui tient sur une seule ligne]',
  );
  const result = layout(ast);
  // Should have wrapped (height grew past a single line) rather than
  // stretching indefinitely wide.
  assert.ok(result.nodes['B']!.height > NODE_HEIGHT, 'expected the label to wrap to more than one line');
  assert.ok(result.nodes['B']!.width < 400, `box grew implausibly wide (${result.nodes['B']!.width}px) instead of wrapping`);
});

test('a <br/>-forced line break grows the box height, same as an auto-wrapped line', () => {
  // Regression (rich-text runs follow-up, 2026-09-04): <br/> used to flatten
  // to a space (normalizeLabelText), so a 2-line label never reserved height
  // for its second line. labelRuns (types.ts) now carries a real break
  // token, and nodeDimensions sums each forced line's own wrap estimate.
  const oneLine = layout(parseMermaid('graph TD\n  A[A] --> B[Line1 Line2]').ast);
  const twoLines = layout(parseMermaid('graph TD\n  A[A] --> B["Line1<br/>Line2"]').ast);
  assert.ok(
    twoLines.nodes['B']!.height > oneLine.nodes['B']!.height,
    `a forced break (${twoLines.nodes['B']!.height}px) should reserve more height than the same words on one line (${oneLine.nodes['B']!.height}px)`,
  );
});

test('a diamond gets a bigger box than a rectangle with the same label', () => {
  const rect = layout(parseMermaid('graph TD\n  A[A] --> B[Validée]').ast);
  const diamond = layout(parseMermaid('graph TD\n  A[A] --> B{Validée}').ast);
  assert.ok(
    diamond.nodes['B']!.width > rect.nodes['B']!.width,
    'a decision diamond needs a visibly bigger box than a rectangle to fit the same text without clipping it',
  );
  assert.ok(diamond.nodes['B']!.height > rect.nodes['B']!.height);
});

test('explicit nodeWidth/nodeHeight still forces a fixed size for every node (escape hatch)', () => {
  const { ast } = parseMermaid('graph TD\n  A[A] --> B[A much, much longer label than A]');
  const result = layout(ast, { nodeWidth: 120, nodeHeight: 60 });
  assert.equal(result.nodes['A']!.width, 120);
  assert.equal(result.nodes['B']!.width, 120, 'the override should apply uniformly, ignoring label length');
  assert.equal(result.nodes['A']!.height, 60);
  assert.equal(result.nodes['B']!.height, 60);
});

test('a normal diagram has no layout warnings', () => {
  const { ast } = parseMermaid('graph TD\n  A[A] --> B[B]');
  const result = layout(ast);
  assert.deepEqual(result.warnings, []);
});

test('a graph combining many subgraph clusters with cycles among their members does not crash Dagre, and reports the degradation instead of throwing', () => {
  // Regression test for a real, unfixed Dagre bug (dagre is unmaintained
  // upstream): its `order` phase throws `Cannot set properties of
  // undefined (setting 'order')` on some large graphs that combine many
  // compound clusters (subgraphs) with cycles among their members. Found
  // empirically (2026-09-04) via this exact corpus fixture -- 169
  // nodes/295 edges/36 subgraphs -- which crashed `npm test` outright
  // before `layout()` grew a clusters-off retry. Isolating a small
  // synthetic repro wasn't practical (a simple chain-of-clusters-plus-one-
  // cycle up to 40 clusters never reproduced it -- the real fixture's
  // irregular cross-links and nesting are what triggers Dagre's bug), so
  // this test reuses the one fixture known to trigger it rather than the
  // corpus/ directory's normal purpose (external real-world syntax
  // coverage, see test-corpus/README.md).
  const fixturePath = join(here, '..', '..', '..', '..', '..', 'test-corpus', 'corpus', 'source', 'medium3.mmd');
  const parsed = parseMermaid(readFileSync(fixturePath, 'utf8')).ast;
  assert.ok(parsed.subgraphs.length > 1, 'fixture should still declare multiple subgraphs');
  // The graph Dagre crashed on had no link to a subgraph: the parser dropped them then. Keeping the
  // fixture's one such link (`Y01 --> BLFWIP_HTZ`, 2026-11-20) changes the ranking enough that Dagre
  // no longer crashes on it, so the link is taken out again to keep reaching the retry path.
  const subgraphIds = new Set(parsed.subgraphs.map((s) => s.id));
  const ast = { ...parsed, edges: parsed.edges.filter((e) => !subgraphIds.has(e.from) && !subgraphIds.has(e.to)) };

  const result = layout(ast);
  assert.equal(Object.keys(result.nodes).length, ast.nodes.length, 'every node should still get a position');
  assert.ok(
    result.warnings.some((w) => w.includes('subgraph containers failed')),
    `expected a warning about the clusters-off retry, got: ${JSON.stringify(result.warnings)}`,
  );
});

test('a subgraph listing its own id as a member does not make Dagre throw a parent cycle', () => {
  // The parser drops node `S` (it names the subgraph) but keeps it in the member list; with one key
  // space for nodes and subgraphs, layout() then set S as its own parent. Found by the ODF fuzz property.
  const { ast } = parseMermaid('graph TD\n  subgraph S\n    S --> A\n  end');
  const result = layout(ast);
  assert.ok(result.nodes['A']);
  assert.ok(result.subgraphs['S']);
});

test('subgraph direction LR inside a TD flowchart lays its members out left to right', () => {
  const { ast } = parseMermaid(
    'graph TD\n  X --> Y\n  subgraph S\n    direction LR\n    A --> B --> C\n  end',
  );
  const r = layout(ast);
  assert.ok(r.nodes.A!.x < r.nodes.B!.x && r.nodes.B!.x < r.nodes.C!.x, 'A, B, C run left to right');
  assert.equal(r.nodes.A!.y, r.nodes.B!.y);
  const box = r.subgraphs.S!;
  for (const id of ['A', 'B', 'C']) {
    const n = r.nodes[id]!;
    assert.ok(n.x >= box.x && n.x + n.width <= box.x + box.width, `${id} inside S horizontally`);
    assert.ok(n.y >= box.y + SUBGRAPH_TITLE_HEIGHT && n.y + n.height <= box.y + box.height, `${id} inside S vertically`);
  }
  assert.equal(r.edges.length, ast.edges.length);
  assert.ok(r.edges.every((e) => e.length >= 2), 'every edge keeps a route');
  assert.deepEqual(r.warnings, []);
  assert.equal(Math.min(...Object.values(r.nodes).map((n) => n.x)), 0);
});

test('subgraph direction is ignored with a warning when a node inside is linked from outside (as Mermaid)', () => {
  const { ast } = parseMermaid('graph TD\n  X --> A\n  subgraph S\n    direction LR\n    A --> B\n  end');
  const r = layout(ast);
  assert.ok(r.nodes.A!.y < r.nodes.B!.y, 'still top-down');
  assert.ok(r.warnings.some((w) => w.includes('"S"') && w.includes('ignored')));
});

test('nested subgraph directions and sibling isolated subgraphs keep every node and edge', () => {
  const src =
    'graph LR\n  subgraph P\n    direction TB\n    a --> b\n    subgraph Q\n      direction LR\n      c --> d\n    end\n  end\n  subgraph R\n    direction TB\n    e --> f\n  end\n  g --> h';
  const { ast } = parseMermaid(src);
  const r = layout(ast);
  for (const n of ast.nodes) assert.ok(r.nodes[n.id], `box for ${n.id}`);
  for (const id of ['P', 'Q', 'R']) assert.ok(r.subgraphs[id], `box for ${id}`);
  assert.ok(r.nodes.a!.y < r.nodes.b!.y, 'P is top-down');
  assert.ok(r.nodes.c!.x < r.nodes.d!.x, 'Q is left to right again');
  assert.ok(r.nodes.e!.y < r.nodes.f!.y, 'R is top-down');
  assert.equal(r.edges.length, ast.edges.length);
  assert.ok(r.edges.every((e) => e.length >= 2));
  // Q sits inside P.
  const p = r.subgraphs.P!;
  const q = r.subgraphs.Q!;
  assert.ok(q.x >= p.x && q.y >= p.y && q.x + q.width <= p.x + p.width && q.y + q.height <= p.y + p.height);
});

test('a subgraph direction equal to its flowchart changes nothing', () => {
  const plain = layout(parseMermaid('graph TD\n  subgraph S\n    A --> B\n  end').ast);
  const same = layout(parseMermaid('graph TD\n  subgraph S\n    direction TB\n    A --> B\n  end').ast);
  assert.deepEqual(same, plain);
});

test('a subgraph listed before the subgraph it contains still encloses it (nesting regression, found in Word)', () => {
  for (const src of [
    'graph TD\n  subgraph Ext\n    subgraph Int\n      x --> y\n    end\n  end',
    'graph TD\n  subgraph Ext\n    z\n    subgraph Int\n      x --> y\n    end\n  end',
    'graph TD\n  subgraph L1\n    subgraph L2\n      subgraph L3\n        a --> b\n      end\n    end\n  end',
  ]) {
    const { ast } = parseMermaid(src);
    const r = layout(ast);
    for (const sg of ast.subgraphs) {
      const outer = r.subgraphs[sg.id]!;
      assert.ok(outer.width > 0, `${sg.id} has a width`);
      for (const childId of sg.subgraphIds) {
        const c = r.subgraphs[childId]!;
        assert.ok(
          c.x >= outer.x && c.y >= outer.y && c.x + c.width <= outer.x + outer.width && c.y + c.height <= outer.y + outer.height,
          `${childId} inside ${sg.id}`,
        );
      }
    }
  }
});

test('a link from a subgraph ranks its target after the whole subgraph, not after its first node', () => {
  // Mermaid lays out a subgraph a link ends at as one block (flowchart#103 of its docs).
  const { ast } = parseMermaid('flowchart TD\n  Start --> one\n  subgraph one\n    A --> B --> C\n  end\n  one --> End');
  const r = layout(ast);
  const box = r.subgraphs['one']!;
  assert.ok(r.nodes.Start!.y + r.nodes.Start!.height <= box.y, 'Start sits above the subgraph');
  assert.ok(r.nodes.End!.y >= box.y + box.height, 'End sits below the subgraph');
  assert.ok(r.edges.every((points) => points.length > 0), 'every link gets a route');
  assert.deepEqual(r.warnings, []);
});

test('a subgraph keeps its own direction when only links to the subgraph itself reach it (as Mermaid)', () => {
  const { ast } = parseMermaid('flowchart LR\n  subgraph S\n    direction TB\n    A --> B\n  end\n  X --> S');
  const r = layout(ast);
  assert.ok(r.nodes.A!.y < r.nodes.B!.y && r.nodes.A!.x === r.nodes.B!.x, 'A above B: the subgraph runs top to bottom');
  assert.deepEqual(r.warnings, []);
});

test('a link to a subgraph that cannot be laid out as one block ranks against its first node', () => {
  // `B --> Y` crosses S's border, so S is laid out with the rest, as in Mermaid.
  const { ast } = parseMermaid('flowchart TD\n  X --> S\n  subgraph S\n    A --> B\n  end\n  B --> Y');
  const r = layout(ast);
  assert.ok(r.subgraphs['S']);
  assert.ok(r.nodes.X!.y + r.nodes.X!.height <= r.subgraphs['S']!.y);
  assert.ok(r.edges.every((points) => points.length > 0));
});

test('nodeSizes: a node takes the box it is given, inside a subgraph laid out on its own too', () => {
  const { ast } = parseMermaid('flowchart TD\n  subgraph S\n    direction LR\n    A --> B\n  end\n  C --> S');
  const nodeSizes = new Map([
    ['A', { width: 210, height: 95 }],
    ['C', { width: 33, height: 44 }],
  ]);
  const result = layout(ast, { nodeSizes });
  assert.deepEqual([result.nodes['A']?.width, result.nodes['A']?.height], [210, 95]);
  assert.deepEqual([result.nodes['C']?.width, result.nodes['C']?.height], [33, 44]);
  // A node absent from the map keeps its label-driven size.
  assert.deepEqual([result.nodes['B']?.width, result.nodes['B']?.height], [layout(ast).nodes['B']?.width, layout(ast).nodes['B']?.height]);
});

test("round shapes, single braces and delay are sized for their Word preset's text area, not as rectangles", () => {
  // Word keeps the text of an ellipse in its inscribed rectangle, of a single brace on its open side (about a
  // third of the width), of a delay short of its curve: sized as rectangles, these lost text (2026-11-30).
  const label = '用户提交订单后系统自动校验库存';
  const box = (shape: string): { width: number; height: number } => {
    const { ast } = parseMermaid(`flowchart LR\n  A@{ shape: ${shape}, label: "${label}" }`);
    return layout(ast).nodes['A']!;
  };
  const rect = box('rect');
  for (const shape of ['circle', 'dbl-circ']) {
    assert.ok(box(shape).width > rect.width * 1.15 && box(shape).height > rect.height, shape);
  }
  assert.ok(box('delay').width > rect.width && box('delay').height > rect.height, 'delay');
  assert.ok(box('brace').width > rect.width * 2.5, 'brace');
  assert.ok(box('brace-r').width > rect.width * 2.5, 'brace-r');
});

test('a lightning bolt is drawn without its label, at Mermaid’s fixed size, with a warning when one was written', () => {
  const { ast, warnings } = parseMermaid('flowchart LR\n  A@{ shape: com-link, label: "Radio uplink" } --> B@{ shape: lightning-bolt }');
  assert.deepEqual(ast.nodes.map((n) => n.label), ['', '']);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0]!, /Lightning bolt "A": its label "Radio uplink" is not drawn, as in Mermaid/);
  const boxes = layout(ast).nodes;
  assert.deepEqual(['A', 'B'].map((id) => [boxes[id]!.width, boxes[id]!.height]), [[35, 70], [35, 70]]);
});
