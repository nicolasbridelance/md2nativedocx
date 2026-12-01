import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMermaid } from '../../src/parser/index.js';

test('parses a simple TD flowchart', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A[Start] --> B[End]');
  assert.equal(ast.direction, 'TD');
  assert.equal(ast.nodes.length, 2);
  assert.equal(ast.edges.length, 1);
  assert.equal(ast.edges[0]!.from, 'A');
  assert.equal(ast.edges[0]!.to, 'B');
  assert.equal(ast.edges[0]!.type, 'arrow');
  assert.equal(warnings.length, 0);
});

test('parses LR direction', () => {
  const { ast } = parseMermaid('flowchart LR\n  A --> B');
  assert.equal(ast.direction, 'LR');
});

test('TB is recognized as Mermaid\'s own documented alias for TD', () => {
  const { ast, warnings } = parseMermaid('graph TB\n  A --> B');
  assert.equal(ast.direction, 'TD');
  assert.equal(warnings.length, 0);
});

test('BT and RL are recognized as their own distinct directions, not folded into TD', () => {
  const bt = parseMermaid('graph BT\n  A --> B');
  assert.equal(bt.ast.direction, 'BT');
  assert.equal(bt.warnings.length, 0);
  assert.equal(bt.ast.edges.length, 1, 'the rest of the diagram must still parse');

  const rl = parseMermaid('graph RL\n  A --> B');
  assert.equal(rl.ast.direction, 'RL');
  assert.equal(rl.warnings.length, 0);
});

test('swimlane-beta is accepted as a third header keyword alongside graph/flowchart (Family A, near-zero-cost extension)', () => {
  // mermaid.js.org/syntax/swimlanes.html: swimlane-beta "carries the full
  // Flowchart feature set" — identical node/edge grammar, top-level
  // subgraphs rendered as lanes rather than nested boxes. detectDiagramType
  // already classifies this header as 'flowchart' (diagram-type.test.ts);
  // this confirms parseMermaid() itself accepts the header and treats lanes
  // as ordinary subgraphs.
  const { ast, warnings } = parseMermaid(
    'swimlane-beta LR\n  subgraph Customer[Customer]\n    A[Order] --> B[Pay]\n  end\n  subgraph Store[Store]\n    C[Ship]\n  end\n  B --> C',
  );
  assert.equal(ast.direction, 'LR');
  assert.equal(ast.subgraphs.length, 2);
  assert.deepEqual(
    ast.subgraphs.map((s) => s.title),
    ['Customer', 'Store'],
  );
  assert.equal(warnings.length, 0);

  const bare = parseMermaid('swimlane-beta\n  subgraph S[Lane]\n    A --> B\n  end');
  assert.equal(bare.ast.direction, 'TD', 'no direction defaults to TD, same as bare graph/flowchart');
});

test('parses node shapes (spec §6.1)', () => {
  const { ast } = parseMermaid(
    'graph TD\n  A[rect]\n  B(round)\n  C([stadium])\n  D{diamond}\n  E[(cylinder)]\n  F((ellipse))',
  );
  const byId = new Map(ast.nodes.map((n) => [n.id, n]));
  assert.equal(byId.get('A')!.shape, 'rect');
  assert.equal(byId.get('B')!.shape, 'roundRect');
  assert.equal(byId.get('C')!.shape, 'stadium');
  assert.equal(byId.get('D')!.shape, 'diamond');
  assert.equal(byId.get('E')!.shape, 'cylinder');
  assert.equal(byId.get('F')!.shape, 'ellipse');
});

test('parses the extended node shapes (hexagon, parallelogram, trapezoid, subroutine, doubleCircle)', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  A{{hexagon}}\n  B[/para/]\n  C[\\paraAlt\\]\n  D[/trap\\]\n  E[\\trapAlt/]\n  F[[subroutine]]\n  G(((double)))',
  );
  const byId = new Map(ast.nodes.map((n) => [n.id, n]));
  assert.equal(byId.get('A')!.shape, 'hexagon');
  assert.equal(byId.get('B')!.shape, 'parallelogram');
  assert.equal(byId.get('C')!.shape, 'parallelogramAlt');
  assert.equal(byId.get('D')!.shape, 'trapezoid');
  assert.equal(byId.get('E')!.shape, 'trapezoidAlt');
  assert.equal(byId.get('F')!.shape, 'subroutine');
  assert.equal(byId.get('G')!.shape, 'doubleCircle');
  assert.equal(byId.get('A')!.label, 'hexagon');
  assert.equal(byId.get('G')!.label, 'double');
  assert.equal(warnings.length, 0);
});

test('parses the generic @{shape: ...} syntax on a standalone node declaration (spec §6.1 addendum, v11.3+)', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A@{ shape: hourglass, label: "Wait" }');
  assert.equal(ast.nodes.length, 1);
  assert.equal(ast.nodes[0]!.shape, 'hourglass');
  assert.equal(ast.nodes[0]!.label, 'Wait');
  assert.equal(warnings.length, 0);
});

test('@{shape: ...} label defaults to the node id when omitted', () => {
  const { ast } = parseMermaid('graph TD\n  A@{ shape: doc }');
  assert.equal(ast.nodes[0]!.shape, 'document');
  assert.equal(ast.nodes[0]!.label, 'A');
});

test('@{shape: ...} works at an edge endpoint and aliases resolve to the right internal shape', () => {
  const { ast } = parseMermaid(
    'graph TD\n  A@{ shape: das } --> B@{ shape: manual-input, label: "Enter value" }',
  );
  const byId = new Map(ast.nodes.map((n) => [n.id, n]));
  assert.equal(byId.get('A')!.shape, 'horizontalCylinder');
  assert.equal(byId.get('B')!.shape, 'manualInput');
  assert.equal(byId.get('B')!.label, 'Enter value');
});

test('@{shape: ...} aliases that map onto an existing bracket-syntax shape resolve identically', () => {
  const { ast } = parseMermaid(
    'graph TD\n  A@{shape: rounded}\n  B@{shape: decision}\n  C@{shape: cyl}\n  D@{shape: subproc}',
  );
  const byId = new Map(ast.nodes.map((n) => [n.id, n]));
  assert.equal(byId.get('A')!.shape, 'roundRect');
  assert.equal(byId.get('B')!.shape, 'diamond');
  assert.equal(byId.get('C')!.shape, 'cylinder');
  assert.equal(byId.get('D')!.shape, 'subroutine');
});

test('a quoted @{...} label containing a comma is not fragmented by the property scanner', () => {
  const { ast } = parseMermaid('graph TD\n  A@{ shape: card, label: "Hello, World" }');
  assert.equal(ast.nodes[0]!.label, 'Hello, World');
});

test('an unrecognized @{shape: ...} name degrades to rect instead of losing the node (spec §10)', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A@{ shape: totally-made-up, label: "Still here" }');
  assert.equal(ast.nodes.length, 1);
  assert.equal(ast.nodes[0]!.shape, 'rect');
  assert.equal(ast.nodes[0]!.label, 'Still here');
  assert.equal(warnings.length, 0);
});

test('parses the asymmetric/flag shape (id>Text])', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A>Flag text]-->B');
  assert.equal(ast.nodes.length, 2);
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.equal(a.shape, 'asymmetric');
  assert.equal(a.label, 'Flag text');
  assert.equal(warnings.length, 0);
});

test('parses edge types (spec §6.2)', () => {
  const { ast } = parseMermaid('graph TD\n  A --> B\n  C -.-> D\n  E ==> F\n  G --- H');
  const types = ast.edges.map((e) => e.type);
  assert.deepEqual(types, ['arrow', 'dotted', 'thick', 'line']);
});

test('parses edge labels', () => {
  const { ast } = parseMermaid('graph TD\n  A -->|yes| B');
  assert.equal(ast.edges[0]!.label, 'yes');
});

test('parses the extended edge types (multidirectional heads and invisible links, spec §6.2)', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  A -.- B\n  C === D\n  E <--> F\n  G --o H\n  I --x J\n  K o--o L\n  M x--x N\n  O ~~~ P',
  );
  const types = ast.edges.map((e) => e.type);
  assert.deepEqual(types, [
    'dottedLine',
    'thickLine',
    'bidirectional',
    'circle',
    'cross',
    'circleBoth',
    'crossBoth',
    'invisible',
  ]);
  assert.equal(ast.nodes.length, 16);
  assert.equal(warnings.length, 0);
});

test('parses length-modified edges (extra dashes/dots/equals extend the link, spec §6.2 "extra length")', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  A---->B\n  C-----D\n  E====>F\n  G=====H\n  I-..->J\n  K-...-L',
  );
  const types = ast.edges.map((e) => e.type);
  assert.deepEqual(types, ['arrow', 'line', 'thick', 'thickLine', 'dotted', 'dottedLine']);
  assert.equal(warnings.length, 0);
});

test('a mid-chain-label edge is not swallowed by the length-modifier regexes (2-dash/2-equals opener)', () => {
  const { ast } = parseMermaid('graph TD\n  A-- Yes -->B\n  C== Big ==>D\n  E-. Maybe .->F');
  assert.deepEqual(
    ast.edges.map((e) => [e.type, e.label]),
    [
      ['arrow', 'Yes'],
      ['thick', 'Big'],
      ['dotted', 'Maybe'],
    ],
  );
});

test('an undocumented extra-length circle/cross head (e.g. ----o) fails safely rather than creating a spurious node', () => {
  // Mermaid's own docs only extend "extra length" to line/arrow/thick/dotted
  // (verified against flowchart.md), not --o/--x — this must still degrade
  // the same way the whole construct always has (whole line rejected), not
  // regress into parsing a fragment of the operator as a bogus node id.
  const { ast, warnings } = parseMermaid('graph TD\n  A----o B');
  assert.equal(ast.nodes.length, 0);
  assert.equal(ast.edges.length, 0);
  assert.ok(warnings.some((w) => w.includes('Unsupported line ignored')));
});

test('does not mistake dashes inside a bracketed label for an edge operator', () => {
  // Regression: the edge-operator scanner must only match outside bracket
  // nesting, or a label like "Step 1 --- Step 2" would fragment the node.
  const { ast, warnings } = parseMermaid('graph TD\n  A[Step 1 --- Step 2]');
  assert.equal(ast.nodes.length, 1);
  assert.equal(ast.nodes[0]!.label, 'Step 1 --- Step 2');
  assert.equal(ast.edges.length, 0);
  assert.equal(warnings.length, 0);
});

test('parses a same-line edge chain (A --> B --> C)', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A --> B --> C --> D');
  assert.equal(ast.nodes.length, 4);
  assert.equal(ast.edges.length, 3);
  assert.deepEqual(
    ast.edges.map((e) => [e.from, e.to]),
    [
      ['A', 'B'],
      ['B', 'C'],
      ['C', 'D'],
    ],
  );
  assert.equal(warnings.length, 0);
});

test('parses fan-out with & (A --> B & C)', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A --> B & C');
  assert.equal(ast.nodes.length, 3);
  assert.deepEqual(
    ast.edges.map((e) => [e.from, e.to]),
    [
      ['A', 'B'],
      ['A', 'C'],
    ],
  );
  assert.equal(warnings.length, 0);
});

test('parses fan-in with & (A & B --> C)', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A & B --> C');
  assert.equal(ast.nodes.length, 3);
  assert.deepEqual(
    ast.edges.map((e) => [e.from, e.to]),
    [
      ['A', 'C'],
      ['B', 'C'],
    ],
  );
  assert.equal(warnings.length, 0);
});

test('parses a chained edge with a label mid-chain (A -->|x| B --> C)', () => {
  const { ast } = parseMermaid('graph TD\n  A -->|x| B --> C');
  assert.equal(ast.edges.length, 2);
  assert.equal(ast.edges[0]!.label, 'x');
  assert.equal(ast.edges[1]!.label, null);
});

test('parses a mid-chain label (A-- text -->B), the Mermaid-recommended alternative to |label|', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A-- Yes -->B');
  assert.equal(ast.edges.length, 1);
  assert.equal(ast.edges[0]!.type, 'arrow');
  assert.equal(ast.edges[0]!.label, 'Yes');
  assert.equal(warnings.length, 0);
});

test('parses mid-chain labels across all supported edge families (dotted, thick, line, circle, cross)', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  A-. hi .->B\n  C== hi ==>D\n  E-- hi ---F\n  G-- hi --oH\n  I-- hi --xJ',
  );
  assert.deepEqual(
    ast.edges.map((e) => [e.type, e.label]),
    [
      ['dotted', 'hi'],
      ['thick', 'hi'],
      ['line', 'hi'],
      ['circle', 'hi'],
      ['cross', 'hi'],
    ],
  );
  assert.equal(warnings.length, 0);
});

test('a mid-chain label accepts a longer closing marker, as Mermaid does (B -- No ----> E, official example)', () => {
  const { ast, warnings } = parseMermaid(
    'flowchart TD\n  B -- No ----> E[End]\n  C -- a ---- D\n  F == b ====> G\n  H -. c ..-> I\n  J -- d ----o K',
  );
  assert.deepEqual(
    ast.edges.map((e) => [e.from, e.to, e.type, e.label]),
    [
      ['B', 'E', 'arrow', 'No'],
      ['C', 'D', 'line', 'a'],
      ['F', 'G', 'thick', 'b'],
      ['H', 'I', 'dotted', 'c'],
      ['J', 'K', 'circle', 'd'],
    ],
  );
  assert.deepEqual(ast.nodes.map((n) => n.id), ['B', 'E', 'C', 'D', 'F', 'G', 'H', 'I', 'J', 'K']);
  assert.equal(ast.nodes.find((n) => n.id === 'E')!.label, 'End');
  assert.equal(warnings.length, 0);
});

test('mid-chain labels work in a same-line chain and are independent per segment', () => {
  const { ast } = parseMermaid('graph TD\n  A-- Yes -->B-- No -->C');
  assert.equal(ast.edges.length, 2);
  assert.deepEqual(
    ast.edges.map((e) => [e.from, e.to, e.label]),
    [
      ['A', 'B', 'Yes'],
      ['B', 'C', 'No'],
    ],
  );
});

test('a mid-label open marker with no closing marker on the line is reported, not silently mis-parsed', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A-- dangling text');
  assert.equal(ast.edges.length, 0);
  assert.equal(ast.nodes.length, 0);
  assert.ok(warnings.some((w) => w.includes('Unsupported line ignored')));
});

test('parses subgraphs', () => {
  const { ast } = parseMermaid('graph TD\n  subgraph S1[Group]\n    A --> B\n  end');
  assert.equal(ast.subgraphs.length, 1);
  assert.equal(ast.subgraphs[0]!.id, 'S1');
  assert.equal(ast.subgraphs[0]!.title, 'Group');
  assert.deepEqual(ast.subgraphs[0]!.nodeIds, ['A', 'B']);
});

test('ignores comments', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  %% a comment\n  A --> B');
  assert.equal(ast.nodes.length, 2);
  assert.equal(warnings.length, 0);
});

test('drops an interactive `click` on purpose, with a warning, and keeps going', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A --> B\n  click A "https://example.com"');
  assert.equal(ast.nodes.length, 2);
  assert.ok(warnings.some((w) => w.includes('never links outside itself')));
});

test('parses classDef fill and applies it inline (spec §6.3)', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  classDef crit fill:#FF0000\n  A[Start]:::crit --> B[End]',
  );
  assert.equal(warnings.length, 0);
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.equal(a.fill, 'FF0000');
  const b = ast.nodes.find((n) => n.id === 'B')!;
  assert.equal(b.fill, undefined);
});

test('parses classDef fill and applies it via class statement', () => {
  const { ast } = parseMermaid(
    'graph TD\n  classDef crit fill:#00FF00\n  A[Start] --> B[End]\n  class A crit',
  );
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.equal(a.fill, '00FF00');
});

test('class/::: resolves even when the class statement comes before its classDef', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  class A crit\n  A[Start] --> B[End]\n  classDef crit fill:#FF0000',
  );
  assert.equal(warnings.length, 0);
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.equal(a.fill, 'FF0000');
});

test('::: shorthand also resolves when the classDef comes later, at an edge endpoint and standalone', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  A[Start]:::crit --> B[End]\n  C:::warn\n  classDef crit fill:#FF0000\n  classDef warn fill:#00FF00',
  );
  assert.equal(warnings.length, 0);
  assert.equal(ast.nodes.find((n) => n.id === 'A')!.fill, 'FF0000');
  assert.equal(ast.nodes.find((n) => n.id === 'C')!.fill, '00FF00');
});

test('a class name still undefined after the whole document is parsed still warns (deferred, not swallowed)', () => {
  const { warnings } = parseMermaid('graph TD\n  class A neverDefined\n  A --> B');
  assert.ok(warnings.some((w) => w.includes('classDef "neverDefined" referenced but not defined.')));
});

test('classDef no longer requires fill: to be first or the only property (spec §6.3)', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  classDef crit stroke:#333333,fill:#FF0000\n  A[Start]:::crit --> B[End]',
  );
  assert.equal(warnings.length, 0);
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.equal(a.fill, 'FF0000');
  assert.equal(a.stroke, '333333');
});

test('a single classDef can be shared by multiple class names (spec §6.3)', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  classDef alert,warn fill:#FF0000\n  A --> B\n  class A alert\n  class B warn',
  );
  assert.equal(warnings.length, 0);
  assert.equal(ast.nodes.find((n) => n.id === 'A')!.fill, 'FF0000');
  assert.equal(ast.nodes.find((n) => n.id === 'B')!.fill, 'FF0000');
});

test('parses a direct style statement without a classDef (spec §6.3)', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A --> B\n  style A fill:#ABCDEF,stroke:#123456');
  assert.equal(warnings.length, 0);
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.equal(a.fill, 'ABCDEF');
  assert.equal(a.stroke, '123456');
});

test('a style statement targeting a node declared later in the source still applies (deferred, like class)', () => {
  const { ast } = parseMermaid('graph TD\n  style A fill:#ABCDEF\n  A --> B');
  assert.equal(ast.nodes.find((n) => n.id === 'A')!.fill, 'ABCDEF');
});

test('styles are layered as Mermaid layers them: classDef default, then each class in order, then style', () => {
  const { ast, warnings } = parseMermaid(
    [
      'flowchart LR',
      '  style A stroke:#111111',
      '  A:::warm --> B',
      '  B --> C',
      '  class A cool',
      '  classDef default fill:#EEEEEE,stroke:#999999,color:#222222',
      '  classDef warm fill:#FF8800',
      '  classDef cool fill:#0088FF,stroke:#0000FF',
    ].join('\n'),
  );
  assert.deepEqual(warnings, []);
  const byId = new Map(ast.nodes.map((n) => [n.id, n]));
  // Every node gets the default class.
  assert.deepEqual([byId.get('C')!.fill, byId.get('C')!.stroke, byId.get('C')!.textColor], ['EEEEEE', '999999', '222222']);
  // A: default, then warm, then cool (assigned later), then `style`, although `style` came first.
  const a = byId.get('A')!;
  assert.deepEqual([a.fill, a.stroke, a.textColor], ['0088FF', '111111', '222222']);
});

test('an undefined class is warned once, however often it is assigned', () => {
  const { warnings } = parseMermaid('graph TD\n  A:::nope --> B:::nope\n  class C nope');
  assert.deepEqual(
    warnings.filter((w) => w.includes('referenced but not defined')),
    ['classDef "nope" referenced but not defined.'],
  );
});

test('expands a 3-digit hex shorthand color to 6 digits', () => {
  const { ast } = parseMermaid('graph TD\n  A --> B\n  style A fill:#f9c');
  assert.equal(ast.nodes.find((n) => n.id === 'A')!.fill, 'FF99CC');
});

test('parses linkStyle by index (spec §6.3)', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  A --> B\n  B --> C\n  linkStyle 1 stroke:#FF0000,stroke-width:4px',
  );
  assert.equal(warnings.length, 0);
  assert.equal(ast.edges[0]!.stroke, undefined);
  assert.equal(ast.edges[1]!.stroke, 'FF0000');
  assert.equal(ast.edges[1]!.strokeWidth, 4);
});

test('parses linkStyle default, applying to every edge', () => {
  const { ast } = parseMermaid('graph TD\n  A --> B\n  B --> C\n  linkStyle default stroke:#00FF00');
  assert.equal(ast.edges[0]!.stroke, '00FF00');
  assert.equal(ast.edges[1]!.stroke, '00FF00');
});

test('parses linkStyle with a comma-separated index list', () => {
  const { ast } = parseMermaid(
    'graph TD\n  A --> B\n  B --> C\n  C --> D\n  linkStyle 0,2 stroke:#0000FF',
  );
  assert.equal(ast.edges[0]!.stroke, '0000FF');
  assert.equal(ast.edges[1]!.stroke, undefined);
  assert.equal(ast.edges[2]!.stroke, '0000FF');
});

test('an out-of-range linkStyle index is silently skipped rather than crashing', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A --> B\n  linkStyle 5 stroke:#FF0000');
  assert.equal(ast.edges[0]!.stroke, undefined);
  assert.equal(warnings.length, 0);
});

test('a CSS colour name is read as its hex value; an unknown word is dropped, not applied as a bogus hex', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  A --> B\n  style A fill:red\n  style B fill:reddish');
  assert.equal(ast.nodes.find((n) => n.id === 'A')!.fill, 'FF0000');
  assert.equal(ast.nodes.find((n) => n.id === 'B')!.fill, undefined);
  assert.equal(warnings.length, 0);
});

test('warns when a class references an undefined classDef', () => {
  const { warnings } = parseMermaid('graph TD\n  A[Start]:::missing --> B[End]');
  assert.ok(warnings.some((w) => w.includes('not defined')));
});

test('the ::: class shorthand applies on a standalone node declaration, not just at an edge endpoint', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  classDef crit fill:#f00\n  A[Start]:::crit\n  A --> B',
  );
  assert.equal(ast.nodes.find((n) => n.id === 'A')!.fill, 'FF0000');
  assert.equal(warnings.length, 0);
});

test('bare (bracket-less) standalone id:::class also applies', () => {
  const { ast } = parseMermaid('graph TD\n  classDef crit fill:#f00\n  A:::crit\n  A --> B');
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.equal(a.fill, 'FF0000');
  assert.equal(a.label, 'A');
});

test('strips surrounding double quotes from a node label (Mermaid\'s recommended Unicode syntax)', () => {
  const { ast } = parseMermaid('graph TD\n  A["Hello, World"] --> B[Plain]');
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.equal(a.label, 'Hello, World');
  const b = ast.nodes.find((n) => n.id === 'B')!;
  assert.equal(b.label, 'Plain');
});

test('strips quotes from a quoted node label at an edge endpoint reference', () => {
  const { ast } = parseMermaid('graph TD\n  A --> B["Quoted"]');
  const b = ast.nodes.find((n) => n.id === 'B')!;
  assert.equal(b.label, 'Quoted');
});

test('strips surrounding double quotes from an edge label', () => {
  const { ast } = parseMermaid('graph TD\n  A -->|"Yes"| B');
  assert.equal(ast.edges[0]!.label, 'Yes');
});

test('does not strip an internal, non-surrounding quote', () => {
  const { ast } = parseMermaid('graph TD\n  A[He said "hi"]');
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.equal(a.label, 'He said "hi"');
});

test('<br/> (and variants) in a label becomes a space rather than leaking the raw tag', () => {
  const { ast } = parseMermaid('graph TD\n  A["Line1<br/>Line2"]\n  B["Line1<br>Line2"]\n  C["Line1<br />Line2"]');
  const byId = new Map(ast.nodes.map((n) => [n.id, n.label]));
  assert.equal(byId.get('A'), 'Line1 Line2');
  assert.equal(byId.get('B'), 'Line1 Line2');
  assert.equal(byId.get('C'), 'Line1 Line2');
});

test('Mermaid entity codes are decoded (numeric and the documented named ones)', () => {
  const { ast } = parseMermaid('graph TD\n  A["I #9829; Mermaid"]\n  B["#quot;quoted#quot;"]');
  const byId = new Map(ast.nodes.map((n) => [n.id, n.label]));
  assert.equal(byId.get('A'), 'I ♥ Mermaid');
  assert.equal(byId.get('B'), '"quoted"');
});

test('any HTML 4 named entity is decoded (#infin;, #rarr;); an out-of-range code no longer throws', () => {
  // `#99999999;` made String.fromCodePoint throw a RangeError out of renderDiagram (untrusted input).
  const { ast } = parseMermaid('graph TD\n  A["a #rarr; b #infin; #foo; #99999999;"]');
  assert.equal(ast.nodes[0]!.label, 'a → b ∞ #foo; #99999999;');
});

test('a backtick-delimited Markdown string has its delimiters and emphasis markers stripped, not shown literally', () => {
  const { ast } = parseMermaid('graph TD\n  A["`**bold** and _italic_`"]');
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.equal(a.label, 'bold and italic');
});

test('<br/> also produces a real break token in labelRuns, not just a flattened space', () => {
  const { ast } = parseMermaid('graph TD\n  A["Line1<br/>Line2"]');
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.deepEqual(a.labelRuns, [{ text: 'Line1' }, { break: true }, { text: 'Line2' }]);
});

test('a Markdown string\'s bold/italic spans become real LabelRun tokens, not just stripped plain text', () => {
  const { ast } = parseMermaid('graph TD\n  A["`**bold** and _italic_ and plain`"]');
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.deepEqual(a.labelRuns, [
    { text: 'bold', bold: true },
    { text: ' and ' },
    { text: 'italic', italic: true },
    { text: ' and plain' },
  ]);
});

test('emphasis markers are only interpreted inside a backtick Markdown string — a literal ** in an ordinary label stays literal', () => {
  const { ast } = parseMermaid('graph TD\n  A[No **markup** here]');
  const a = ast.nodes.find((n) => n.id === 'A')!;
  assert.equal(a.label, 'No **markup** here');
  assert.deepEqual(a.labelRuns, [{ text: 'No **markup** here' }]);
});

test('an edge label also gets structured labelRuns alongside its flattened plain label', () => {
  const { ast } = parseMermaid('graph TD\n  A -->|"`**Yes**`"| B');
  assert.equal(ast.edges[0]!.label, 'Yes');
  assert.deepEqual(ast.edges[0]!.labelRuns, [{ text: 'Yes', bold: true }]);
});

test('an edge with no label has null labelRuns, mirroring its null label', () => {
  const { ast } = parseMermaid('graph TD\n  A --> B');
  assert.equal(ast.edges[0]!.label, null);
  assert.equal(ast.edges[0]!.labelRuns, null);
});

test('warns on unclosed subgraph', () => {
  const { warnings } = parseMermaid('graph TD\n  subgraph S1\n    A --> B');
  assert.ok(warnings.some((w) => w.includes('Unclosed')));
});

test('a link to a subgraph keeps the subgraph as its end, never as a node', () => {
  // Mermaid draws `U1 --> Y2` between the two subgraphs' borders. The subgraph id must not also be a
  // node, or Dagre crashes (an id cannot be both a node and a cluster).
  const { ast, warnings } = parseMermaid(
    'graph TD\n  subgraph U1\n    A --> B\n  end\n  subgraph Y2\n    C --> D\n  end\n  U1 --> Y2\n  X --> U1',
  );
  const nodeIds = ast.nodes.map((n) => n.id);
  assert.ok(!nodeIds.includes('U1'), 'U1 must not be a node');
  assert.ok(!nodeIds.includes('Y2'), 'Y2 must not be a node');
  assert.deepEqual(
    ast.edges.map((e) => `${e.from}->${e.to}`),
    ['A->B', 'C->D', 'U1->Y2', 'X->U1'],
  );
  assert.deepEqual(warnings, []);
});

test('a link between nested subgraphs does not make them members of their parent', () => {
  const { ast, warnings } = parseMermaid(
    'flowchart LR\n  subgraph TOP\n    subgraph B1\n      i1 --> f1\n    end\n    subgraph B2\n      i2 --> f2\n    end\n    B1 --> B2\n  end\n  A --> TOP --> B',
  );
  const top = ast.subgraphs.find((s) => s.id === 'TOP')!;
  assert.deepEqual(top.nodeIds, []);
  assert.deepEqual(top.subgraphIds, ['B1', 'B2']);
  assert.ok(ast.edges.some((e) => e.from === 'B1' && e.to === 'B2'));
  assert.deepEqual(warnings, []);
});

test('a link between a subgraph and its own contents is dropped with a warning', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  subgraph S\n    A --> B\n    subgraph T\n      C\n    end\n  end\n  S --> A\n  T --> S\n  S --> S',
  );
  assert.deepEqual(ast.edges.map((e) => `${e.from}->${e.to}`), ['A->B']);
  assert.equal(warnings.filter((w) => w.includes('to something inside it')).length, 3);
});

test('a link to a subgraph with no node is dropped with a warning', () => {
  const { ast, warnings } = parseMermaid('graph TD\n  subgraph E\n  end\n  A --> E');
  assert.equal(ast.edges.length, 0);
  assert.ok(warnings.some((w) => w.includes('holds no node')));
});

test('a node declared under a subgraph id is warned about; a collapsed view is not', () => {
  const { ast, warnings } = parseMermaid(
    'graph TD\n  S[Shown?]\n  subgraph S\n    A\n  end\n  subgraph one\n    B\n  end\n  one@{ view: collapsed }',
  );
  assert.deepEqual(ast.nodes.map((n) => n.id).sort(), ['A', 'B']);
  assert.ok(warnings.some((w) => w.includes('"S" was also declared as a node')));
  assert.ok(!warnings.some((w) => w.includes('"one"')));
});

test('records nested subgraph relationships in subgraphIds', () => {
  const { ast } = parseMermaid(
    'graph TD\n  subgraph Outer[Out]\n    A --> B\n    subgraph Inner[In]\n      C --> D\n    end\n    B --> C\n  end',
  );
  const outer = ast.subgraphs.find((s) => s.id === 'Outer')!;
  const inner = ast.subgraphs.find((s) => s.id === 'Inner')!;
  assert.deepEqual(outer.subgraphIds, ['Inner']);
  assert.deepEqual(inner.subgraphIds, []);
});

test('a subgraph\'s own nested direction statement is parsed into Subgraph.direction, not silently dropped', () => {
  // Regression (rich-text runs follow-up, punch list item 4, 2026-09-04):
  // `direction LR` inside a subgraph used to fall through to the generic
  // "Unsupported line ignored" warning. It's now recognized (though still
  // not applied to layout — see types.ts's Subgraph.direction doc comment).
  const { ast, warnings } = parseMermaid('graph TD\n  subgraph S1\n    direction LR\n    A --> B\n  end');
  const sg = ast.subgraphs.find((s) => s.id === 'S1')!;
  assert.equal(sg.direction, 'LR');
  assert.ok(!warnings.some((w) => w.includes('Unsupported line ignored')));
  assert.ok(!warnings.some((w) => w.includes('not yet applied')));
});

test('a subgraph direction of TB normalizes to TD, same alias as the top-level header', () => {
  const { ast } = parseMermaid('graph TD\n  subgraph S1\n    direction TB\n    A --> B\n  end');
  assert.equal(ast.subgraphs.find((s) => s.id === 'S1')!.direction, 'TD');
});

test('a subgraph with no direction statement leaves Subgraph.direction undefined', () => {
  const { ast } = parseMermaid('graph TD\n  subgraph S1\n    A --> B\n  end');
  assert.equal(ast.subgraphs.find((s) => s.id === 'S1')!.direction, undefined);
});

test('nested subgraphs can each declare their own independent direction', () => {
  const { ast } = parseMermaid(
    'graph TD\n  subgraph Outer\n    direction RL\n    A --> B\n    subgraph Inner\n      direction BT\n      C --> D\n    end\n  end',
  );
  assert.equal(ast.subgraphs.find((s) => s.id === 'Outer')!.direction, 'RL');
  assert.equal(ast.subgraphs.find((s) => s.id === 'Inner')!.direction, 'BT');
});

test('a bare "direction LR" outside any subgraph is not valid syntax and still warns generically', () => {
  const { warnings } = parseMermaid('graph TD\n  direction LR\n  A --> B');
  assert.ok(warnings.some((w) => w.includes('Unsupported line ignored: direction LR')));
});

test('a node kept by a nested subgraph is not moved to the enclosing one that mentions it later', () => {
  // Regression: `B --> C` here runs AFTER Inner's `end`, back inside Outer.
  // Inner closed first and keeps C, as in Mermaid; Outer must not take it
  // just because a later line mentions it from an outer scope.
  const { ast } = parseMermaid(
    'graph TD\n  subgraph Outer[Out]\n    A --> B\n    subgraph Inner[In]\n      C --> D\n    end\n    B --> C\n  end',
  );
  const outer = ast.subgraphs.find((s) => s.id === 'Outer')!;
  const inner = ast.subgraphs.find((s) => s.id === 'Inner')!;
  assert.deepEqual(outer.nodeIds, ['A', 'B']);
  assert.deepEqual(inner.nodeIds, ['C', 'D']);
});

test('a subgraph keeps a node it mentions even when the node was first seen outside it (Mermaid official example)', () => {
  // flowchart#98 of Mermaid's docs: c1 and a2 appear in a top-level link first. Mermaid puts each node in
  // the subgraph that mentions it; drawing a2 outside `one` was a silent difference found by the
  // differential against Mermaid (tools/mermaid-differential/).
  const { ast } = parseMermaid(
    'flowchart TB\n  c1-->a2\n  subgraph one\n  a1-->a2\n  end\n  subgraph two\n  b1-->b2\n  end\n  subgraph three\n  c1-->c2\n  end',
  );
  assert.deepEqual(
    ast.subgraphs.map((s) => [s.id, s.nodeIds]),
    [
      ['one', ['a1', 'a2']],
      ['two', ['b1', 'b2']],
      ['three', ['c1', 'c2']],
    ],
  );
});

test('a subgraph title is read like a node label: Markdown string, #name; entity, <br> (Mermaid official example)', () => {
  // flowchart#104 of Mermaid's docs: the title was drawn as "`**Two**`", syntax included.
  const { ast } = parseMermaid('flowchart LR\n  subgraph "`**Two**`"\n  c --> d\n  end\n  subgraph S["A #59; B<br>C"]\n  x\n  end');
  assert.deepEqual(ast.subgraphs.map((s) => [s.id, s.title]), [
    ['**Two**', 'Two'],
    ['S', 'A ; B C'],
  ]);
});

test('of two sibling subgraphs mentioning the same node, the first one to close keeps it', () => {
  const { ast } = parseMermaid('flowchart TB\n  subgraph S1\n  A --> B\n  end\n  subgraph S2\n  B --> C\n  end');
  assert.deepEqual(ast.subgraphs.map((s) => [s.id, s.nodeIds]), [
    ['S1', ['A', 'B']],
    ['S2', ['C']],
  ]);
});

test('an unclosed subgraph still settles its members (and warns)', () => {
  const { ast, warnings } = parseMermaid('flowchart TB\n  A --> B\n  subgraph S\n  B --> C');
  assert.deepEqual(ast.subgraphs[0]!.nodeIds, ['B', 'C']);
  assert.ok(warnings.includes('Unclosed `subgraph` block.'));
});

test('joins a node label that wraps across a raw newline instead of dropping the statement', () => {
  // Regression (medium-realistic.mmd, 2026-09-04): Mermaid treats a literal
  // newline inside `{}`/`[]`/`()` as part of the label. A line-based parser
  // that doesn't merge the continuation sees two broken statements, warns on
  // both, and drops the edge — disconnecting the diagram.
  const { ast, warnings } = parseMermaid(
    'graph TD\n  Lire --> Valider{Config\n valide?}:::gate\n  Valider -->|oui| Next',
  );
  const valider = ast.nodes.find((n) => n.id === 'Valider');
  assert.ok(valider, 'Valider node must exist');
  assert.equal(valider!.label, 'Config valide?');
  assert.equal(valider!.shape, 'diamond');
  assert.equal(ast.edges.length, 2);
  assert.ok(ast.edges.some((e) => e.from === 'Lire' && e.to === 'Valider'));
  assert.ok(ast.edges.some((e) => e.from === 'Valider' && e.to === 'Next'));
  assert.ok(!warnings.some((w) => w.includes('Unsupported line ignored')));
});

// Silent degradations found by the agent benchmark (2026-11): both sources are rejected by Mermaid, and
// the CLI used to write a plausible-looking but wrong drawing with exit code 0 and no warning.

test('a bracket never closed does not swallow the rest of the diagram, and says so', () => {
  const { ast, warnings } = parseMermaid(
    'flowchart LR\n  A[Receive ticket --> B[Assign crew]\n  B --> C[Confirm pickup]',
  );
  // Before: one node labelled "Receive ticket --> B[Assign crew] B --> C[Confirm pickup", no edge.
  assert.deepEqual(
    ast.nodes.map((n) => [n.id, n.label]),
    [['B', 'B'], ['C', 'Confirm pickup']],
  );
  assert.deepEqual(ast.edges.map((e) => [e.from, e.to]), [['B', 'C']]);
  assert.deepEqual(warnings, [
    'Unsupported line ignored (unclosed bracket or quote): A[Receive ticket --> B[Assign crew]',
  ]);
});

test('a bracket never closed on the last line is still reported', () => {
  const { ast, warnings } = parseMermaid('flowchart LR\n  A --> B\n  C[Confirm pickup');
  assert.deepEqual(ast.edges.map((e) => [e.from, e.to]), [['A', 'B']]);
  assert.deepEqual(warnings, ['Unsupported line ignored (unclosed bracket or quote): C[Confirm pickup']);
});

test('`->` between two nodes is reported, not read as one node spanning both labels', () => {
  const { ast, warnings } = parseMermaid(
    'flowchart LR\n  A[Receive ticket] -> B[Assign crew]\n  B --> C[Confirm pickup]',
  );
  // Before: node A labelled "Receive ticket] -> B[Assign crew".
  assert.ok(!ast.nodes.some((n) => n.label.includes(']')));
  assert.deepEqual(ast.edges.map((e) => [e.from, e.to]), [['B', 'C']]);
  assert.deepEqual(warnings, [
    'Unsupported line ignored (`->` is not a link, use `-->`): A[Receive ticket] -> B[Assign crew]',
  ]);
});

test('two bracketed texts on one node are not merged into a single label', () => {
  const { ast, warnings } = parseMermaid('flowchart LR\n  A[a] b [c]\n  A --> D[d] x [e]');
  assert.equal(ast.nodes.length, 0);
  assert.equal(ast.edges.length, 0);
  assert.deepEqual(warnings, ['Unsupported line ignored: A[a] b [c]', 'Unsupported line ignored: A --> D[d] x [e]']);
});

test('labels that stay readable keep reading as before', () => {
  const { ast, warnings } = parseMermaid(
    [
      'flowchart LR',
      '  A["a] x [b"] --> B[f(x) = 1)]', // quoted brackets; another bracket kind inside []
      '  C[line one', // a label wrapped across lines, closed later
      '  line two] --> D(["x -> y"])',
      '  E["a \\" b"] --> F', // a stray \" leaves the quote count odd, read alone as before
    ].join('\n'),
  );
  assert.deepEqual(
    ast.nodes.map((n) => [n.id, n.label]),
    [['A', 'a] x [b'], ['B', 'f(x) = 1)'], ['C', 'line one line two'], ['D', 'x -> y'], ['E', 'a \\" b'], ['F', 'F']],
  );
  assert.equal(ast.edges.length, 3);
  assert.deepEqual(warnings, []);
});

test('the unclosed-line warning carries the line as text, markup and all', () => {
  // Rule #2: warnings end up in the document's notes and the CLI log; the parser hands the raw line on,
  // escaping is the writer's job (covered by the CLI tests). Here: the line is not altered or truncated.
  const line = 'A["<b>&amp;</b>" --> B';
  const { warnings } = parseMermaid(`flowchart LR\n  ${line}`);
  assert.deepEqual(warnings, [`Unsupported line ignored (unclosed bracket or quote): ${line}`]);
});

// The cases below come from a sample of real-world diagrams (2026-11-30) that the official examples never
// exercised; each lost a whole line before.
test('reads a link label written after a space', () => {
  const { ast, warnings } = parseMermaid('flowchart TD\n  A --> |yes| B\n  B -.-> |"no way"| C');
  assert.deepEqual(ast.edges.map((e) => [e.from, e.to, e.label]), [['A', 'B', 'yes'], ['B', 'C', 'no way']]);
  assert.deepEqual(warnings, []);
});

test('reads node ids beyond ASCII, with punctuation that starts no link', () => {
  const { ast, warnings } = parseMermaid(
    "flowchart LR\n  Rôles --> S'inscrire\n  web.1-a --> cache*\n  prep-->embed&save(Save)-->db\n  fa:fa-check-->fa:fa-coffee:::hot\n  style Rôles fill:#ff0000\n  class web.1-a hot\n  classDef hot fill:#00ff00",
  );
  assert.deepEqual(
    ast.nodes.map((n) => n.id),
    ['Rôles', "S'inscrire", 'web.1-a', 'cache*', 'prep', 'embed&save', 'db', 'fa:fa-check', 'fa:fa-coffee'],
  );
  assert.equal(ast.nodes[0]!.fill?.toLowerCase(), 'ff0000');
  assert.equal(ast.nodes[2]!.fill?.toLowerCase(), '00ff00');
  assert.deepEqual(warnings, []);
});

test('still splits `&` lists, and still refuses `->`', () => {
  assert.equal(parseMermaid('flowchart TD\n  A & B --> C&D').ast.nodes.length, 3);
  assert.equal(parseMermaid('flowchart TD\n  A[x]&B[y] --> C').ast.edges.length, 2);
  assert.match(parseMermaid('flowchart TD\n  A->B').warnings[0]!, /`->` is not a link/);
});

test('keeps links with a head at both ends, with their line style', () => {
  const plain = parseMermaid('flowchart LR\n  A <-- "reads" --> B\n  B <--> |writes| C');
  assert.deepEqual(plain.ast.edges.map((e) => [e.type, e.label]), [['bidirectional', 'reads'], ['bidirectional', 'writes']]);
  assert.deepEqual(plain.warnings, []);
  const styled = parseMermaid(
    'flowchart LR\n  A <-.-> B\n  B <==>|x| C\n  C <== "y" ==> D\n  D o-.-o E\n  E <.-> F\n  F o==o G\n  G x-.-x H\n  H x==x I\n  I <-. z .-> J',
  );
  assert.deepEqual(styled.ast.edges.map((e) => e.type), [
    'dottedBidirectional', 'thickBidirectional', 'thickBidirectional', 'dottedCircleBoth', 'dottedBidirectional',
    'thickCircleBoth', 'dottedCrossBoth', 'thickCrossBoth', 'dottedBidirectional',
  ]);
  assert.deepEqual(styled.warnings, []);
});

test('reads `@{ … }` after a bracketed label, and draws nothing for accessibility statements', () => {
  const { ast, warnings } = parseMermaid('flowchart TD\n  accTitle: A drawing\n  accDescr { Two\n  lines }\n  A[New idea]@{ shape: circle } --> B');
  assert.deepEqual(ast.nodes.map((n) => [n.id, n.label]), [['A', 'New idea'], ['B', 'B']]);
  assert.equal(ast.nodes[0]!.shape, parseMermaid('flowchart TD\n  A((New idea))').ast.nodes[0]!.shape);
  assert.deepEqual(warnings, []);
});

test('a literal \\n in a node or link label breaks the line, as Mermaid draws it; HTML tags are not shown', () => {
  const { ast } = parseMermaid('flowchart TD\n  A["one\\ntwo"] -->|"x\\ny"| B(<b>bold</b> <code>c</code>)\n  C@{ label: "p\\nq" }');
  const brk = { break: true };
  assert.deepEqual(ast.nodes.find((n) => n.id === 'A')!.labelRuns, [{ text: 'one' }, brk, { text: 'two' }]);
  assert.deepEqual(ast.edges[0]!.labelRuns, [{ text: 'x' }, brk, { text: 'y' }]);
  assert.deepEqual(ast.nodes.find((n) => n.id === 'B')!.labelRuns, [{ text: 'bold', bold: true }, { text: ' c' }]);
  assert.equal(ast.nodes.find((n) => n.id === 'C')!.label, 'p q');
});
