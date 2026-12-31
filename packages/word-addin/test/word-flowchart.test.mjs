import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderDiagram } from '@md2nativedocx/core';
import { parseMermaid } from '@md2nativedocx/core/internals';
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
  // No connector attached at both ends.
  assert.equal(mermaidFromCanvas(fragment.replace(/<a:endCxn [^>]*\/>/, ''), new Map()), null);
  // A picture in the canvas.
  assert.equal(mermaidFromCanvas(fragment.replace('</wpc:wpc>', '<wps:wsp><pic:pic/></wps:wsp></wpc:wpc>'), new Map()), null);
  // Shapes but no connector.
  assert.equal(mermaidFromCanvas(renderDiagram('flowchart LR\n  A\n  B', { smartArt: false }).fragment, new Map()), null);
});

/** `source` drawn by the core, with the shapes `names` deleted as Word deletes them: connectors keep their other end. */
function withoutShapes(source, ...names) {
  let { fragment } = renderDiagram(source, { smartArt: false });
  for (const name of names) {
    const found = [...fragment.matchAll(/<wps:wsp>[\s\S]*?<\/wps:wsp>/g)].filter(([xml]) => xml.includes(` name="${name}"`));
    assert.equal(found.length, 1, name);
    const id = /<wps:cNvPr id="(\d+)"/.exec(found[0][0])[1];
    fragment = fragment.replace(found[0][0], '').replace(new RegExp(`<a:(?:st|end)Cxn id="${id}"[^>]*/>`, 'g'), '');
  }
  const report = { looseEnds: 0 };
  return { back: mermaidFromCanvas(fragment, new Map(), report), ...report };
}

const ORDER = 'flowchart LR\n  order --> check\n  check -->|yes| pack\n  check --> wait\n  wait -->|late| stop\n  pack --> ship';

test('a box deleted in Word: the flowchart comes back without it, its free arrows counted', () => {
  const { back, looseEnds } = withoutShapes(ORDER, 'pack');
  assert.equal(looseEnds, 2);
  assert.deepEqual(meaning(back).edges, ['check arrow  wait', 'order arrow  check', 'wait arrow late stop']);
  assert.ok(!meaning(back).nodes.some((n) => n.startsWith('pack')));
});

test('an arrow deleted in Word: its label goes, counted, and never to the arrow before it', () => {
  const { back, looseEnds } = withoutShapes(ORDER, 'wait--stop');
  assert.equal(looseEnds, 1);
  assert.deepEqual(meaning(back).edges, ['check arrow  wait', 'check arrow yes pack', 'order arrow  check', 'pack arrow  ship']);
  // An arrow deleted with its label leaves nothing behind.
  assert.equal(withoutShapes(ORDER, 'wait--stop', 'wait--stop label').looseEnds, 0);
});

test('two arrows between the same boxes: a label stays with its own when the other is deleted', () => {
  const source = 'flowchart TD\n  A --> B\n  A -->|second| B';
  assertRoundTrip(source);
  const kept = withoutShapes(source, 'A--B');
  assert.deepEqual([meaning(kept.back).edges, kept.looseEnds], [['A arrow second B'], 0]);
  const lost = withoutShapes(source, 'A--B (2)');
  assert.deepEqual([meaning(lost.back).edges, lost.looseEnds], [['A arrow  B'], 1]);
});

test('a loop follows its box by name when the box was moved, and goes with it when deleted', () => {
  const source = 'flowchart TD\n  A --> B\n  B -->|retry| B\n  A --> C';
  const { fragment } = renderDiagram(source, { smartArt: false });
  const moved = fragment.replace(/(name="B"[\s\S]*?<a:off x=")(\d+)/, (_, head, x) => head + (Number(x) + 5_000_000));
  assert.notEqual(moved, fragment);
  assert.deepEqual(meaning(mermaidFromCanvas(moved, new Map())).edges, meaning(source).edges);
  const { back, looseEnds } = withoutShapes(source, 'B');
  assert.deepEqual([meaning(back).edges, looseEnds], [['A arrow  C'], 2]);
});

test('labels of documents written before they were named after their arrow still come back', () => {
  const { fragment } = renderDiagram(ORDER, { smartArt: false });
  const old = fragment.replace(/name="[^"]* label"/g, 'name="EdgeLabel"');
  assert.deepEqual(meaning(mermaidFromCanvas(old, new Map())), meaning(ORDER));
});

test('a subgraph whose boxes were all deleted keeps its title', () => {
  const { back } = withoutShapes('flowchart TD\n  subgraph S [Group]\n    X\n  end\n  A --> B', 'X');
  assert.ok(meaning(back).nodes.includes('S rect Group'), back);
});

test('in a compatibility-mode document, a deleted box leaves its connectors without a rule', () => {
  const fixture = readFileSync(new URL('fixtures/flowchart-compat-mode.xml', import.meta.url), 'utf8');
  const canvas = /<w:pict>[\s\S]*<\/w:pict>/.exec(fixture)[0].replace(/<v:rect id="pay"[\s\S]*?<\/v:rect>/, '');
  const report = { looseEnds: 0 };
  const back = mermaidFromCanvas(canvas, connectorRules(/<o:shapelayout[\s\S]*<\/o:shapelayout>/.exec(fixture)[0]), report);
  assert.deepEqual(meaning(back).edges, ['check dotted no reject', 'start arrow  check']);
  assert.equal(report.looseEnds, 2);
});

test('text from Word cannot break out of the Mermaid it is written into', () => {
  const hostile = 'a &quot;b&quot; | [c] &lt;d&gt; `e` #35; &amp;amp; end';
  const back = mermaidFromCanvas(canvasOf(shape(2, 'A', 0, hostile), shape(3, 'B', 200, 'Two'), link(4, 2, 3, 'p|&quot;q')), new Map());
  assert.ok(back);
  const { nodes, edges } = meaning(back);
  assert.deepEqual(nodes, ['A diamond a "b" | [c] <d> `e` #35; &amp; end', 'B diamond Two']);
  assert.deepEqual(edges, ['A arrow p|"q B']);
});
