import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBlock } from '../../src/diagrams/block/parser.js';

const SAMPLE = `block-beta
  columns 3
  a["A label"] b:2 c
  d space:2
  block:grp:2
    columns 2
    e(("Round")) f{"Dia"}
  end
  g
  a --> b
  b-- "text" -->c
  c --- d
  style a fill:#f9F,stroke:#333,color:#fff`;

test('parses columns, spans, shapes, space, groups and links', () => {
  const { ast, warnings } = parseBlock(SAMPLE);
  assert.deepEqual(warnings, []);
  assert.equal(ast.root.columns, 3);
  const [a, b, c, d, space, grp, g] = ast.root.children;
  assert.equal(a?.label, 'A label');
  assert.equal(b?.span, 2);
  assert.equal(c?.id, 'c');
  assert.equal(d?.id, 'd');
  assert.equal(space?.kind, 'space');
  assert.equal(space?.span, 2);
  assert.equal(grp?.kind, 'group');
  assert.equal(grp?.columns, 2);
  assert.deepEqual(grp?.children.map((x) => [x.id, x.shape, x.label]), [['e', 'circle', 'Round'], ['f', 'diamond', 'Dia']]);
  assert.equal(g?.id, 'g');
  assert.equal(ast.links.length, 3);
  assert.equal(ast.links[1]?.label, 'text');
  assert.equal(ast.links[2]?.arrow, false);
  assert.deepEqual(a?.style, { fill: 'FF99FF', stroke: '333333', color: 'FFFFFF' });
});

test('classDef / class / ::: apply validated colors only (hex or CSS name)', () => {
  const { ast } = parseBlock('block-beta\n  a:::hot b\n  classDef hot fill:#ff0000,stroke:red,stroke-width:4px\n  class b hot');
  assert.deepEqual(ast.root.children[0]?.style, { fill: 'FF0000', stroke: 'FF0000' });
  assert.deepEqual(ast.root.children[1]?.style, { fill: 'FF0000', stroke: 'FF0000' });
});

test('a `;` closing a style property is not part of the colour, as for Mermaid', () => {
  const { ast } = parseBlock('block\n  a b\n  classDef k fill:#696,stroke:#333;\n  class a k\n  style b fill:#969;');
  assert.deepEqual(ast.root.children[0]?.style, { fill: '669966', stroke: '333333' });
  assert.deepEqual(ast.root.children[1]?.style, { fill: '996699' });
  // `fill#969` (no colon) sets nothing, for Mermaid too.
  assert.deepEqual(parseBlock('block\n  A\n  style A fill#969;').ast.root.children[0]?.style, {});
});

test('edges create implicit blocks', () => {
  const { ast } = parseBlock('block-beta\n  x --> y\n  z[("DB")] w[/"P"/]');
  assert.deepEqual(ast.root.children.map((c) => c.id), ['x', 'y', 'z', 'w']);
});

test('every delimiter pair gives the shape Mermaid reads from it', () => {
  const { ast, warnings } = parseBlock(
    'block\n  a b["s"] c("r") d(["st"]) e(("c")) f((("dc"))) g{"d"} h{{"h"}} i[["sub"]] j[("cyl")]\n' +
      '  k[/"lr"/] l[\\"ll"\\] m[/"t"\\] n[\\"it"/] o>"asym"] p<["arr"]>(right)',
  );
  assert.deepEqual(warnings, []);
  assert.deepEqual(
    ast.root.children.map((c) => [c.id, c.shape, c.label]),
    [
      ['a', 'rect', 'a'],
      ['b', 'rect', 's'],
      ['c', 'round', 'r'],
      ['d', 'stadium', 'st'],
      ['e', 'circle', 'c'],
      ['f', 'doubleCircle', 'dc'],
      ['g', 'diamond', 'd'],
      ['h', 'hexagon', 'h'],
      ['i', 'subroutine', 'sub'],
      ['j', 'cylinder', 'cyl'],
      ['k', 'parallelogram', 'lr'],
      ['l', 'parallelogramAlt', 'll'],
      ['m', 'trapezoid', 't'],
      ['n', 'trapezoidAlt', 'it'],
      ['o', 'asymmetric', 'asym'],
      ['p', 'blockArrow', 'arr'],
    ],
  );
});

test('block arrow directions: x and y stand for two, each kept once in Mermaid\'s order', () => {
  const dirs = (src: string): unknown => parseBlock(`block\n  ${src}`).ast.root.children[0]?.arrowDirections;
  assert.deepEqual(dirs('a<["l"]>(down)'), ['down']);
  assert.deepEqual(dirs('a<["l"]>(x)'), ['right', 'left']);
  assert.deepEqual(dirs('a<["l"]>(y)'), ['up', 'down']);
  assert.deepEqual(dirs('a<["l"]>(x, down)'), ['right', 'left', 'down']);
  assert.deepEqual(dirs('a<["l"]>(down, x, right)'), ['right', 'left', 'down']);
  // A word that is no direction, or none at all, is warned about (Mermaid refuses both).
  const odd = parseBlock('block\n  a<["l"]>(diagonal, up)');
  assert.deepEqual(odd.ast.root.children[0]?.arrowDirections, ['up']);
  assert.ok(odd.warnings.some((w) => w.includes('diagonal')));
  const none = parseBlock('block\n  a<["l"]>');
  assert.deepEqual(none.ast.root.children[0]?.arrowDirections, []);
  assert.ok(none.warnings.some((w) => w.includes('no direction')));
  // A later plain mention keeps the arrow; a new shape drops its directions.
  const redone = parseBlock('block\n  a<["l"]>(up)\n  a --> b\n  a["box"]').ast.root.children[0];
  assert.equal(redone?.shape, 'rect');
  assert.equal(redone?.arrowDirections, undefined);
});

test('link operators read as Mermaid reads them: line, end mark, start arrow', () => {
  const { ast, warnings } = parseBlock(
    'block\n  a b c d e f g\n  a --- b\n  b -.-> c\n  c ==> d\n  d --x e\n  e --o f\n  f <--> g\n  a ----> c\n  a <==> d\n  b -.- e',
  );
  assert.deepEqual(warnings, []);
  const shape = (l: (typeof ast.links)[number]): string =>
    `${l.from}${l.arrowAtFrom ? '<' : ''}${l.thick ? '=' : l.dashed ? '.' : '-'}${l.arrow ? (l.toMarker ?? 'arrow') : 'none'}${l.to}`;
  assert.deepEqual(ast.links.map(shape), ['a-noneb', 'b.arrowc', 'c=arrowd', 'd-crosse', 'e-circlef', 'f<-arrowg', 'a-arrowc', 'a<=arrowd', 'b.nonee']);
});

test('labelled links: any line, quoted or not; a `--` inside quotes is text', () => {
  const { ast, warnings } = parseBlock('block\n  a b c\n  a == "heavy" ==> b\n  b -. "dots" .-> c\n  a -- plain --> c\n  d["x -- y"] e');
  assert.deepEqual(warnings, []);
  assert.deepEqual(
    ast.links.map((l) => [l.from, l.to, l.label, l.thick === true, l.dashed]),
    [
      ['a', 'b', 'heavy', true, false],
      ['b', 'c', 'dots', false, true],
      ['a', 'c', 'plain', false, false],
    ],
  );
  assert.equal(ast.root.children.find((c) => c.id === 'd')?.label, 'x -- y');
});

test('a flowchart `-->|text|` label is drawn, with a warning: Mermaid\'s block diagram does not read it', () => {
  const { ast, warnings } = parseBlock('block\n  a b\n  a -->|go| b');
  assert.deepEqual(ast.links.map((l) => [l.from, l.to, l.label]), [['a', 'b', 'go']]);
  assert.ok(warnings.some((w) => w.includes('|go|')));
});

test('group titles: block:id["title"] in any delimiter, the span after it', () => {
  const { ast, warnings } = parseBlock('block\n  block:g["Title"]:2\n    a\n  end\n  block:h("Round")\n    b\n  end\n  block:k:3\n    c\n  end');
  assert.deepEqual(warnings, []);
  assert.deepEqual(
    ast.root.children.map((c) => [c.kind, c.id, c.label, c.span]),
    [
      ['group', 'g', 'Title', 2],
      ['group', 'h', 'Round', 1],
      ['group', 'k', '', 3],
    ],
  );
});

test('labels as Mermaid shows them (HTML): a break, bold, and an escaped tag kept as text', () => {
  const { ast } = parseBlock('block\n  a["one<br/>two"] b["<b>B</b> x"] c["A &lt;b&gt; #amp; R &amp; D"]\n  a -- "l1<br>l2" --> b');
  const [a, b, c] = ast.root.children;
  assert.equal(a?.label, 'one two');
  assert.deepEqual(a?.labelRuns, [{ text: 'one' }, { break: true }, { text: 'two' }]);
  assert.equal(b?.label, 'B x');
  assert.ok(b?.labelRuns?.some((r) => 'text' in r && r.text === 'B' && r.bold === true));
  assert.equal(c?.label, 'A <b> & R & D');
  assert.ok(!c?.labelRuns?.some((r) => 'bold' in r && r.bold));
  assert.equal(ast.links[0]?.label, 'l1 l2');
});

test('hostile input: caps, unclosed groups and garbage never throw', () => {
  const many = `block-beta\n${Array.from({ length: 700 }, (_, i) => `n${i}`).join(' ')}`;
  const r = parseBlock(many);
  assert.equal(r.ast.root.children.length, 500);
  assert.ok(r.warnings.some((w) => w.includes('500')));
  assert.ok(parseBlock('block-beta\n  block:g\n  a').warnings.some((w) => w.includes('Unclosed')));
  assert.ok(parseBlock('block-beta\n  end\n  !!! ???').warnings.length >= 1);
  const deep = `block-beta\n${'block\n'.repeat(30)}a\n${'end\n'.repeat(30)}`;
  assert.ok(parseBlock(deep).warnings.some((w) => w.includes('nesting')));
});

test('forms accepted by the real Mermaid parser (probed with mermaid 11.x) parse without warnings', () => {
  for (const src of [
    'block-beta\ncolumns 3\nA B:2\nspace C\nblock:g:2\n D E\nend\nA-->B\nB-- "t" -->C',
    'block-beta\nA("r") B(["s"]) C(("c")) D{"d"} E>"f"]',
    'block-beta\nA[("db")] B[["sub"]] C{{"hex"}}',
    'block-beta\nA B\nclassDef k fill:#0f0,stroke:#333\nclass A,B k\nstyle A fill:#f00,stroke:#333,stroke-width:4px',
    'block-beta\nA<-->B\nA---B\nA-.->B\nA==>B\nA--xB\nA--oB',
    'block-beta\nblock:g\n A\nend',
  ]) {
    assert.deepEqual(parseBlock(src).warnings, [], src);
  }
});
