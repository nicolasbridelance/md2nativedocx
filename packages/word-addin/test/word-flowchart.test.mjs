import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseMermaid, renderDiagram } from '@md2nativedocx/core';
import { connectorRules, mermaidFromCanvas } from '../../cli/src/word/word-flowchart.mjs';

/**
 * Shapes the core draws with the preset of another (core's `PRST_BY_SHAPE`), so that Word holds no trace of the
 * difference: a stadium is a rounded rectangle, a double circle a circle.
 */
const DRAWN_AS = { stadium: 'roundRect', doubleCircle: 'ellipse' };

/** What a flowchart says, as the core reads it: nodes, edges and subgraphs, sorted, and its direction. */
function meaning(source) {
  const { ast } = parseMermaid(source);
  return {
    direction: ast.direction,
    nodes: ast.nodes.map((n) => `${n.id} ${DRAWN_AS[n.shape] ?? n.shape} ${n.label}`).sort(),
    edges: ast.edges.map((e) => `${e.from} ${e.type} ${e.label ?? ''} ${e.to}`).sort(),
    subgraphs: ast.subgraphs.map((s) => `${s.id} ${s.title} [${[...s.nodeIds].sort()}]`).sort(),
  };
}

/** `source` drawn by the core as shapes (DrawingML), read back: the same flowchart. */
function assertRoundTrip(source) {
  const { fragment } = renderDiagram(source, { smartArt: false });
  const back = mermaidFromCanvas(fragment, new Map());
  assert.ok(back, `nothing read back from:\n${source}`);
  assert.deepEqual(meaning(back), meaning(source), back);
  return back;
}

/** A decision box as Word draws one by hand, with its name and text (already XML). */
const shape = (id, name, x, text) =>
  `<wps:wsp><wps:cNvPr id="${id}" name="${name}"/><wps:cNvSpPr/><wps:spPr><a:xfrm><a:off x="${x}" y="0"/><a:ext cx="100" cy="50"/></a:xfrm>` +
  '<a:prstGeom prst="flowChartDecision"><a:avLst/></a:prstGeom><a:ln w="9525"><a:solidFill><a:srgbClr val="2F528F"/></a:solidFill></a:ln></wps:spPr>' +
  `<wps:txbx><w:txbxContent><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:txbxContent></wps:txbx><wps:bodyPr/></wps:wsp>`;

/** A connector as Word draws one, attached at both ends, and a borderless text box after it when it has a label. */
const link = (id, from, to, label = '') =>
  `<wps:wsp><wps:cNvPr id="${id}" name="Straight Arrow Connector ${id}"/><wps:cNvCnPr><a:stCxn id="${from}" idx="3"/><a:endCxn id="${to}" idx="1"/></wps:cNvCnPr>` +
  '<wps:spPr><a:prstGeom prst="straightConnector1"><a:avLst/></a:prstGeom><a:ln w="9525"><a:tailEnd type="triangle"/></a:ln></wps:spPr><wps:bodyPr/></wps:wsp>' +
  (label
    ? `<wps:wsp><wps:cNvPr id="${id}0" name="Text Box ${id}0"/><wps:cNvSpPr txBox="1"/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="10" cy="10"/></a:xfrm>` +
      `<a:ln><a:noFill/></a:ln></wps:spPr><wps:txbx><w:txbxContent><w:p><w:r><w:t>${label}</w:t></w:r></w:p></w:txbxContent></wps:txbx><wps:bodyPr/></wps:wsp>`
    : '');

/** A canvas as `getOoxml()` gives it in a document out of compatibility mode. */
const canvasOf = (...pieces) => `<w:drawing><wpc:wpc><wpc:bg/><wpc:whole/>${pieces.join('')}</wpc:wpc></w:drawing>`;

test('our flowcharts come back as Mermaid that says the same: shapes, every edge kind, labels, subgraphs, loops', () => {
  const sources = [
    'flowchart LR\n  start([Start]) --> check{Valid?}\n  check -->|yes| pay[Pay & ship]\n  check -.->|no| reject[(Reject)]\n  pay ==> done((Done))',
    'flowchart TD\n  F[Fin] -.- G[Dotted]\n  G === H[Thick]\n  H <--> I[Both]\n  I --o J[Circle]\n  J --x K[Cross]\n  K o--o L[Circles]\n  L x--x M[Crosses]\n  M ~~~ N[Invisible]',
    'flowchart TD\n  subgraph L1 [Level 1]\n    A[One] --> B[Two]\n    subgraph L2 [Level 2]\n      C[Three]\n    end\n  end\n  B --> C\n  X[Before] --> L1',
    'flowchart TD\n  A[Start] --> B[Working]\n  B -->|retry| B\n  B --> C[End]',
    'flowchart BT\n  A[\\Alt\\] --> B[/Lean/] --> C{{Hex}} --> D[[Sub]] --> E>Flag] --> F[/Trap\\] --> G[\\Inv/]',
    'flowchart RL\n  A@{ shape: doc, label: "Doc" } --> B@{ shape: delay, label: "Wait" } --> C@{ shape: com-link }',
    'graph LR\n  A --> B\n  B --> C\n  C --> A',
  ];
  for (const source of sources) assertRoundTrip(source);
});

test('the Mermaid read back is the one a person would write', () => {
  assert.equal(
    assertRoundTrip('flowchart LR\n  A --> B[Second step]\n  B -->|then| C(Round)\n  style C fill:#ffdd00'),
    'flowchart LR\n  A\n  B["Second step"]\n  C("Round")\n  A --> B\n  B -->|"then"| C\n  style C fill:#ffdd00',
  );
});

test('bold, italic and line breaks of a label come back as Mermaid’s tags', () => {
  const back = assertRoundTrip('flowchart TD\n  A["Line1<br/>Line2"] -->|"`**Yes**`"| B["`**bold** and _italic_`"]');
  assert.match(back, /A\["Line1<br\/>Line2"\]/);
  assert.match(back, /B\["<b>bold<\/b> and <i>italic<\/i>"\]/);
  assert.match(back, /-->\|"<b>Yes<\/b>"\|/);
});

test('in a compatibility-mode document, Word’s VML canvas and its connector rules give the flowchart back', () => {
  const fixture = readFileSync(new URL('fixtures/flowchart-compat-mode.xml', import.meta.url), 'utf8');
  const canvas = /<w:pict>[\s\S]*<\/w:pict>/.exec(fixture)[0];
  const rules = connectorRules(/<o:shapelayout[\s\S]*<\/o:shapelayout>/.exec(fixture)[0]);
  assert.equal(
    mermaidFromCanvas(canvas, rules),
    [
      'flowchart LR',
      '  start("Start")',
      '  check{"Valid?"}',
      '  pay["Pay & ship"]',
      '  reject[("Reject")]',
      '  done(("Done"))',
      '  start --> check',
      '  check -->|"yes"| pay',
      '  check -.->|"no"| reject',
      '  pay ==> done',
    ].join('\n'),
  );
  // Without its rules, a VML connector is attached to nothing known: not a flowchart.
  assert.equal(mermaidFromCanvas(canvas, new Map()), null);
  // A shape duplicated in Word keeps its name: a rule naming it is ambiguous, so nothing is guessed.
  const twice = canvas.replace(/(<v:rect id="pay"[\s\S]*?<\/v:rect>)/, '$1$1');
  assert.equal(mermaidFromCanvas(twice, rules), null);
});

test('a name that is no free, valid Mermaid id gives way to n1, n2…; a trailing number added for uniqueness goes', () => {
  const canvas = canvasOf(
    shape(2, 'Diamond 2', 0, 'Ask'),
    shape(3, 'end', 200, 'Stop'),
    shape(4, 'x&quot;y', 400, 'Odd'),
    shape(5, 'A 12', 600, 'Again'),
    link(6, 2, 3),
    link(7, 3, 4),
    link(8, 4, 5),
  );
  assert.equal(
    mermaidFromCanvas(canvas, new Map()),
    'flowchart LR\n  Diamond{"Ask"}\n  n1{"Stop"}\n  n2{"Odd"}\n  A{"Again"}\n  Diamond --> n1\n  n1 --> n2\n  n2 --> A',
  );
});

test('other diagrams drawn as shapes, and canvases a flowchart never holds, stay drawings', () => {
  for (const source of [
    'sequenceDiagram\n  Alice->>Bob: Hi\n  Bob-->>Alice: Hello',
    'classDiagram\n  Animal <|-- Duck\n  class Duck { +swim() }',
    'stateDiagram-v2\n  [*] --> Still\n  Still --> Moving\n  Moving --> [*]',
    'erDiagram\n  CUSTOMER ||--o{ ORDER : places',
  ]) {
    const { fragment } = renderDiagram(source, { smartArt: false });
    assert.equal(mermaidFromCanvas(fragment, new Map()), null, source);
  }
  const { fragment } = renderDiagram('flowchart LR\n  A --> B', { smartArt: false });
  // A connector free at one end.
  assert.equal(mermaidFromCanvas(fragment.replace(/<a:endCxn [^>]*\/>/, ''), new Map()), null);
  // A picture in the canvas.
  assert.equal(mermaidFromCanvas(fragment.replace('</wpc:wpc>', '<wps:wsp><pic:pic/></wps:wsp></wpc:wpc>'), new Map()), null);
  // Shapes but no connector.
  assert.equal(mermaidFromCanvas(renderDiagram('flowchart LR\n  A\n  B', { smartArt: false }).fragment, new Map()), null);
});

test('text from Word cannot break out of the Mermaid it is written into', () => {
  const hostile = 'a &quot;b&quot; | [c] &lt;d&gt; `e` #35; &amp;amp; end';
  const back = mermaidFromCanvas(canvasOf(shape(2, 'A', 0, hostile), shape(3, 'B', 200, 'Two'), link(4, 2, 3, 'p|&quot;q')), new Map());
  assert.ok(back);
  const { nodes, edges } = meaning(back);
  assert.deepEqual(nodes, ['A diamond a "b" | [c] <d> `e` #35; &amp; end', 'B diamond Two']);
  assert.deepEqual(edges, ['A arrow p|"q B']);
});
