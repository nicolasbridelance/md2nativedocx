import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDrawioFile, drawioNotePage, renderDiagramDrawio } from '../../src/render-diagram-drawio.js';
import { ownPoint } from '../../src/translator/drawio-translator.js';
import { parseClassDiagram } from '../../src/diagrams/class-diagram/parser.js';
import { layoutClassDiagram, relationEnds } from '../../src/diagrams/class-diagram/layout.js';
import { DiagramTooLargeError } from '../../src/layout/graph-limits.js';

/** Every `mxCell` of a page, as its attributes (decoded once, as an XML parser would). */
function cells(xml: string): Array<Record<string, string>> {
  return [...xml.matchAll(/<mxCell\b([^>]*?)\/?>/g)].map((m) => {
    const attrs: Record<string, string> = {};
    for (const a of m[1]!.matchAll(/([A-Za-z]+)="([^"]*)"/g)) attrs[a[1]!] = decode(a[2]!);
    return attrs;
  });
}

/** The cell's geometry, as numbers. */
function geometry(xml: string, id: string): { x: number; y: number; width: number; height: number } {
  const m = new RegExp(`<mxCell id="${id}"[^>]*>\\s*<mxGeometry x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"`).exec(xml);
  assert.ok(m, `no geometry for ${id}`);
  return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
}

function decode(text: string): string {
  return text.replace(/&(lt|gt|quot|apos|amp);/g, (_, e: string) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e] ?? '');
}

/** A style string as a map (draw.io's `key=value;` and bare `name;` tokens). */
function style(text: string): Map<string, string> {
  return new Map(
    text
      .split(';')
      .filter(Boolean)
      .map((kv) => {
        const i = kv.indexOf('=');
        return i === -1 ? [kv, ''] : [kv.slice(0, i), kv.slice(i + 1)];
      }),
  );
}

function render(source: string) {
  return renderDiagramDrawio(source);
}

test('a flowchart: draw.io root and layer, a vertex per node, an edge per link attached to existing vertices', () => {
  const { page, metadata } = render('flowchart TD\n  A[Start] --> B{Ok?}\n  B -->|yes| C[End]');
  assert.deepEqual(metadata, { diagramType: 'flowchart', label: 'Flowchart', warnings: [], notes: [] });
  assert.equal(page.name, 'Flowchart');
  assert.ok(page.graphModel.startsWith('<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>'));
  assert.ok(page.graphModel.endsWith('</root></mxGraphModel>'));
  const all = cells(page.graphModel);
  const vertices = all.filter((c) => c['vertex'] === '1');
  const edges = all.filter((c) => c['edge'] === '1');
  assert.deepEqual(
    vertices.map((v) => v['value']),
    ['Start', 'Ok?', 'End'],
  );
  assert.equal(edges.length, 2);
  const ids = new Set(vertices.map((v) => v['id']));
  for (const e of edges) {
    assert.ok(ids.has(e['source']!) && ids.has(e['target']!), JSON.stringify(e));
    assert.equal(style(e['style']!).get('edgeStyle'), 'orthogonalEdgeStyle');
  }
  assert.equal(edges[1]!['value'], 'yes');
  assert.equal(style(vertices[1]!['style']!).has('rhombus'), true);
});

test('cell ids are the translator\'s own, never the source\'s', () => {
  // Source ids that look like draw.io's reserved cells and like the translator's own ids.
  const { page } = render('flowchart TD\n  e1[First] --> n1[Second]\n  0 --> 1');
  const all = cells(page.graphModel);
  assert.deepEqual(
    all.map((c) => c['id']),
    ['0', '1', 'n1', 'n2', 'n3', 'n4', 'e1', 'e2'],
  );
  const byValue = new Map(all.map((c) => [c['value'], c['id']]));
  const first = all.find((c) => c['id'] === 'e1')!;
  assert.deepEqual([first['source'], first['target']], [byValue.get('First'), byValue.get('Second')]);
  assert.equal(all.filter((c) => c['parent'] === '0').length, 1); // only the layer hangs from the root
});

test('subgraphs are containers holding their nodes in relative coordinates; nested ones too', () => {
  const { page } = render('flowchart TD\n  subgraph S[Outer]\n    A --> B\n    subgraph T[Inner]\n      C\n    end\n  end\n  B --> C\n  X --> S');
  const all = cells(page.graphModel);
  const byValue = new Map(all.map((c) => [c['value'], c]));
  const outer = byValue.get('Outer')!;
  const inner = byValue.get('Inner')!;
  assert.equal(style(outer['style']!).get('container'), '1');
  assert.equal(outer['parent'], '1');
  assert.equal(inner['parent'], outer['id']);
  assert.equal(byValue.get('A')!['parent'], outer['id']);
  assert.equal(byValue.get('C')!['parent'], inner['id']);
  assert.equal(byValue.get('X')!['parent'], '1');
  // C's geometry is relative to Inner, Inner's to Outer: both small and positive.
  const c = geometry(page.graphModel, byValue.get('C')!['id']!);
  const innerBox = geometry(page.graphModel, inner['id']!);
  assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.width <= innerBox.width && c.y + c.height <= innerBox.height, JSON.stringify({ c, innerBox }));
  const edges = all.filter((e) => e['edge'] === '1');
  // B --> C lives in Outer (the innermost container holding both), X --> S in the layer, ending on the container.
  const bc = edges.find((e) => e['source'] === byValue.get('B')!['id'])!;
  assert.equal(bc['parent'], outer['id']);
  const xs = edges.find((e) => e['source'] === byValue.get('X')!['id'])!;
  assert.equal(xs['parent'], '1');
  assert.equal(xs['target'], outer['id']);
});

test('a folded subgraph is one rounded box in the subgraph colours', () => {
  const { page } = render('flowchart TD\n  subgraph F[Folded]\n    G\n  end\n  F@{ view: collapsed }\n  A --> F');
  const folded = cells(page.graphModel).find((c) => c['value']?.startsWith('Folded'))!;
  const s = style(folded['style']!);
  assert.equal(s.get('rounded'), '1');
  assert.equal(s.get('fillColor'), '#E8E8E8');
  assert.equal(s.has('container'), false);
});

test('an invisible link is not written, and a warning says why', () => {
  const { page, metadata } = render('flowchart TD\n  A ~~~ B\n  A --> C');
  assert.equal(cells(page.graphModel).filter((c) => c['edge'] === '1').length, 1);
  assert.ok(metadata.warnings.some((w) => /1 invisible link/.test(w)), metadata.warnings.join('\n'));
});

test('labels are escaped twice: as HTML text, then for the attribute; only <b>, <i>, <br> are written as tags', () => {
  const { page } = render(
    'flowchart TD\n  A["<img src=x onerror=alert(1)>"] -->|"<script>x</script>"| B["`**bold** _it_ <br/> 2nd`"]\n  subgraph S["<iframe>"]\n    B\n  end',
  );
  // In the file itself: the hostile text is entity-escaped twice.
  assert.ok(page.graphModel.includes('value="&amp;lt;img src=x onerror=alert(1)&amp;gt;"'), page.graphModel);
  assert.ok(page.graphModel.includes('&amp;lt;script&amp;gt;'));
  assert.ok(page.graphModel.includes('&amp;lt;iframe&amp;gt;'));
  // What draw.io's HTML renderer receives: no tag but the three this project writes.
  for (const c of cells(page.graphModel)) {
    const html = c['value'] ?? '';
    for (const tag of html.matchAll(/<\/?([A-Za-z]+)/g)) assert.ok(['b', 'i', 'br'].includes(tag[1]!), `${tag[1]} in ${html}`);
  }
  const formatted = cells(page.graphModel).find((c) => c['value']?.includes('<b>'))!;
  assert.equal(formatted['value'], '<b>bold</b> <i>it</i> <br> 2nd');
});

test('colours from the source are validated; anything else falls back, never copied', () => {
  const { page } = render(
    'flowchart TD\n  A --> B\n  style A fill:#ffcc00,stroke:#aa5500,color:#102030\n  style B fill:url(javascript:x),stroke:#zzz\n  linkStyle 0 stroke:#ff0000,stroke-width:4px',
  );
  const [a, b] = cells(page.graphModel).filter((c) => c['vertex'] === '1');
  assert.equal(style(a!['style']!).get('fillColor'), '#FFCC00');
  assert.equal(style(a!['style']!).get('strokeColor'), '#AA5500');
  assert.equal(style(a!['style']!).get('fontColor'), '#102030');
  assert.equal(style(b!['style']!).get('fillColor'), '#D9E2F3');
  assert.equal(style(b!['style']!).get('strokeColor'), '#2F5496');
  assert.ok(!page.graphModel.includes('javascript'));
  const edge = cells(page.graphModel).find((c) => c['edge'] === '1')!;
  assert.equal(style(edge['style']!).get('strokeColor'), '#FF0000');
  assert.equal(style(edge['style']!).get('strokeWidth'), '4');
});

test('link types: dashes, widths and line ends, the UML hollow triangle included', () => {
  const { page } = render('flowchart LR\n  A --> B\n  B -.-> C\n  C ==> D\n  D <--> E\n  E --o F\n  F --x G\n  G --- H');
  const styles = cells(page.graphModel)
    .filter((c) => c['edge'] === '1')
    .map((c) => style(c['style']!));
  assert.deepEqual(
    styles.map((s) => [s.get('startArrow'), s.get('endArrow'), s.get('dashed') ?? '0', s.get('strokeWidth')]),
    [
      ['none', 'block', '0', '1'],
      ['none', 'block', '1', '1'],
      ['none', 'block', '0', '2'],
      ['block', 'block', '0', '1'],
      ['none', 'oval', '0', '1'],
      ['none', 'cross', '0', '1'],
      ['none', 'none', '0', '1'],
    ],
  );
  const uml = renderDiagramDrawio('@startuml\n[A] --|> [B]\n@enduml');
  const hollow = cells(uml.page.graphModel)
    .filter((c) => c['edge'] === '1')
    .map((c) => style(c['style']!));
  assert.equal(hollow.length, 1);
  assert.deepEqual([hollow[0]!.get('endArrow'), hollow[0]!.get('endFill')], ['block', '0']);
});

test('turned shapes: the points asked for are turned back, as draw.io turns them (measured 2026-12-16)', () => {
  // draw.io: with `south` a point asked on the top lands on the right, with `north` on the left.
  const turn = (p: { x: number; y: number }, d: 'north' | 'south') => (d === 'south' ? { x: 1 - p.y, y: p.x } : { x: p.y, y: 1 - p.x });
  for (const d of ['north', 'south'] as const) {
    for (const visual of [{ x: 0.5, y: 0 }, { x: 1, y: 0.5 }, { x: 0.5, y: 1 }, { x: 0, y: 0.5 }, { x: 0.25, y: 0 }, { x: 1, y: 0.75 }]) {
      assert.deepEqual(turn(ownPoint(visual, d), d), visual, `${d} ${JSON.stringify(visual)}`);
    }
  }
  assert.deepEqual(ownPoint({ x: 0.5, y: 0 }, 'south'), { x: 0, y: 0.5 });
  assert.deepEqual(ownPoint({ x: 0.5, y: 0 }, 'north'), { x: 1, y: 0.5 });
  assert.deepEqual(ownPoint({ x: 0.3, y: 1 }, undefined), { x: 0.3, y: 1 });
  // In a drawing: the horizontal cylinder is turned, and a link entering it from above asks for its own left side.
  const { page } = render('flowchart TD\n  A --> B@{ shape: h-cyl, label: "Disk" }');
  const disk = cells(page.graphModel).find((c) => c['value'] === 'Disk')!;
  assert.equal(style(disk['style']!).get('direction'), 'south');
  const edge = style(cells(page.graphModel).find((c) => c['edge'] === '1')!['style']!);
  assert.deepEqual([edge.get('entryX'), edge.get('entryY')], ['0', '0.5']);
});

test('several links on one side of a cell are spread along it, in the order of what they lead to', () => {
  const { page } = render('flowchart TD\n  A --> D\n  B --> D\n  C --> D');
  const edges = cells(page.graphModel).filter((c) => c['edge'] === '1');
  const entries = edges.map((e) => style(e['style']!)).map((s) => [Number(s.get('entryX')), Number(s.get('entryY'))]);
  for (const [, y] of entries) assert.equal(y, 0);
  const xs = entries.map(([x]) => x!).sort();
  assert.deepEqual(xs, [0.25, 0.5, 0.75]);
  // Left to right as their sources stand.
  const sourceX = (id: string) => geometry(page.graphModel, id).x;
  const ordered = [...edges].sort((p, q) => sourceX(p['source']!) - sourceX(q['source']!));
  assert.deepEqual(
    ordered.map((e) => Number(style(e['style']!).get('entryX'))),
    [0.25, 0.5, 0.75],
  );
});

test('a loop is left to draw.io, with no fixed attachment', () => {
  const { page } = render('flowchart TD\n  A --> A');
  const edge = cells(page.graphModel).find((c) => c['edge'] === '1')!;
  assert.equal(edge['source'], edge['target']);
  assert.equal(style(edge['style']!).has('exitX'), false);
});

test('every node shape is a draw.io built-in shape, with a label where the node has one', () => {
  const shapes = [
    'rect', 'rounded', 'stadium', 'diamond', 'cyl', 'circle', 'hex', 'lean-r', 'lean-l', 'trap-b', 'trap-t', 'fr-rect',
    'dbl-circ', 'doc', 'notch-rect', 'delay', 'tri', 'flip-tri', 'win-pane', 'hourglass', 'curv-trap', 'bolt', 'brace',
    'brace-r', 'braces', 'cross-circ', 'f-circ', 'paper-tape', 'h-cyl', 'lin-cyl', 'manual-input', 'odd',
  ];
  const source = 'flowchart TD\n' + shapes.map((s, i) => `  N${i}@{ shape: ${s}, label: "L${i}" }`).join('\n');
  const { page, metadata } = render(source);
  assert.deepEqual(metadata.warnings, []);
  const vertices = cells(page.graphModel).filter((c) => c['vertex'] === '1');
  for (const v of vertices) {
    const s = v['style']!;
    assert.ok(!/stencil\(|image|link|placeholders/.test(s), s);
    const name = style(s).get('shape');
    if (name !== undefined) assert.match(name, /^[A-Za-z0-9.]+$/);
  }
  // A pair of braces is two cells: the closing brace is a child of the opening one, not connectable.
  const closing = vertices.find((v) => v['id']?.endsWith('b'))!;
  assert.equal(closing['connectable'], '0');
  assert.equal(closing['parent'], closing['id']!.slice(0, -1));
});

test('PlantUML and the other flowchart-family languages are drawn; actors carry their label below the figure', () => {
  const { page, metadata } = renderDiagramDrawio('@startuml\nactor User\nUser --> (Log in)\n@enduml');
  assert.equal(metadata.diagramType, 'plantumlDescription');
  const actor = cells(page.graphModel).find((c) => c['value'] === 'User')!;
  const s = style(actor['style']!);
  assert.equal(s.get('shape'), 'umlActor');
  assert.equal(s.get('verticalLabelPosition'), 'bottom');
  assert.ok(Number(s.get('labelWidth')) > 0);
});

test('a type not drawn yet gives a page with a visible note and a warning', () => {
  const { page, metadata } = render('pie\n  "a": 1');
  assert.equal(page.name, 'Pie chart');
  assert.equal(metadata.warnings.length, 1);
  assert.match(metadata.warnings[0]!, /Pie chart not converted: \.drawio output does not draw this type yet/);
  const note = cells(page.graphModel).find((c) => c['id'] === 'note')!;
  assert.match(note['value']!, /not converted/);
});

test('page names: the diagram\'s title first, then the caller\'s fallback, then the type', () => {
  assert.equal(renderDiagramDrawio('---\ntitle: Mine\n---\nflowchart TD\n  A', { fallbackPageName: 'Heading' }).page.name, 'Mine');
  assert.equal(renderDiagramDrawio('flowchart TD\n  A', { fallbackPageName: 'Heading' }).page.name, 'Heading');
  assert.equal(renderDiagramDrawio('flowchart TD\n  A').page.name, 'Flowchart');
});

test('buildDrawioFile: an uncompressed mxfile, pages in order with their own ids, names escaped', () => {
  const a = renderDiagramDrawio('flowchart TD\n  A', { fallbackPageName: '<One> & "two"' }).page;
  const b = renderDiagramDrawio('flowchart TD\n  B', { fallbackPageName: 'Two' }).page;
  const file = buildDrawioFile([a, b]);
  assert.ok(file.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="md2nativedocx"><diagram id="page-1" name="&lt;One&gt; &amp; &quot;two&quot;">'));
  assert.ok(file.includes('<diagram id="page-2" name="Two"><mxGraphModel>'));
  assert.ok(file.endsWith('</mxfile>\n'));
  assert.equal((file.match(/<diagram /g) ?? []).length, 2);
  // No compression, no external anything.
  assert.ok(!/compressed="true"|https?:|file:|data:/.test(file));
  const empty = buildDrawioFile([]);
  assert.ok(empty.includes('<diagram id="page-1" name="Page 1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel></diagram>'));
});

test('limits: an oversized source or graph throws DiagramTooLargeError; a note page stands in, escaped', () => {
  assert.throws(() => renderDiagramDrawio('flowchart TD\n  A --> B', { maxSourceLength: 5 }), DiagramTooLargeError);
  assert.throws(() => renderDiagramDrawio('flowchart TD\n  A --> B --> C', { maxNodes: 2 }), DiagramTooLargeError);
  const note = drawioNotePage('Too big <script>', 'Big & bad');
  assert.equal(note.name, 'Big & bad');
  assert.ok(note.graphModel.includes('Too big &amp;lt;script&amp;gt;'));
});

test('every coordinate written is a finite number', () => {
  const { page } = render('flowchart LR\n  A --> B\n  A --> B\n  B --> C\n  subgraph S\n    C --> D\n  end\n  D --> A');
  for (const m of page.graphModel.matchAll(/\b(x|y|width|height)="([^"]*)"/g)) assert.ok(Number.isFinite(Number(m[2])), m[0]);
});

// --- Class diagrams (ADR 0020 §4: one type at a time) ---

test('a class diagram: one swimlane per class, one text cell per member, the divider only between attributes and methods', () => {
  const { page, metadata } = render('classDiagram\n  class A {\n    +String name\n    +int age\n    +run() void\n  }\n  class B {\n    +go()\n  }\n  class C\n  A <|-- B\n  A -- C');
  assert.deepEqual(metadata, { diagramType: 'class', label: 'Class diagram', warnings: [], notes: [] });
  const all = cells(page.graphModel);
  const byValue = new Map(all.map((c) => [c['value'], c]));
  const a = byValue.get('A')!;
  const s = style(a['style']!);
  assert.equal(s.has('swimlane'), true);
  assert.equal(s.get('childLayout'), 'stackLayout');
  assert.equal(s.get('fontStyle'), '1');
  const kids = all.filter((c) => c['parent'] === a['id']);
  assert.deepEqual(
    kids.map((c) => c['value']),
    ['+String name', '+int age', '', '+run() void'],
  );
  assert.equal(style(kids[2]!['style']!).has('line'), true);
  // Rows stacked from the header down, filling the class exactly: draw.io restacks them as they are.
  const box = geometry(page.graphModel, a['id']!);
  let y = Number(s.get('startSize'));
  for (const kid of kids) {
    const g = geometry(page.graphModel, kid['id']!);
    assert.equal(g.y, y);
    assert.equal(g.width, box.width);
    y += g.height;
  }
  assert.equal(y, box.height);
  // B has methods only, C nothing: no divider in either.
  for (const name of ['B', 'C']) {
    const id = byValue.get(name)!['id'];
    assert.equal(all.filter((c) => c['parent'] === id && style(c['style']!).has('line')).length, 0, name);
  }
  assert.equal(all.filter((c) => c['parent'] === byValue.get('C')!['id']).length, 0);
});

test('class relations: attached edges with draw.io\'s UML ends, at the end Mermaid puts them', () => {
  const { page } = render(
    'classDiagram\n  A <|-- B\n  C ..|> D\n  E *-- F\n  G o-- H\n  I --> J\n  K ..> L\n  M -- N\n  O .. P\n  Q <|--|> R',
  );
  const all = cells(page.graphModel);
  const idOf = new Map(all.filter((c) => c['vertex'] === '1').map((c) => [c['value'], c['id']]));
  const edgeFrom = (name: string) => all.find((c) => c['edge'] === '1' && c['source'] === idOf.get(name))!;
  const ends = (name: string) => {
    const s = style(edgeFrom(name)['style']!);
    return [s.get('startArrow'), s.get('startFill'), s.get('endArrow'), s.get('endFill'), s.get('dashed') ?? '0'].join(' ');
  };
  // `A <|-- B`: the triangle is at A, the edge's source.
  assert.equal(ends('A'), 'block 0 none  0');
  assert.equal(ends('C'), 'none  block 0 1');
  assert.equal(ends('E'), 'diamondThin 1 none  0');
  assert.equal(ends('G'), 'diamondThin 0 none  0');
  assert.equal(ends('I'), 'none  block 1 0');
  assert.equal(ends('K'), 'none  block 1 1');
  assert.equal(ends('M'), 'none  none  0');
  assert.equal(ends('O'), 'none  none  1');
  assert.equal(ends('Q'), 'block 0 block 0 0');
  for (const e of all.filter((c) => c['edge'] === '1')) {
    assert.ok([...idOf.values()].includes(e['source']) && [...idOf.values()].includes(e['target']), JSON.stringify(e));
    // Straight, as in Word: draw.io aims it at the other class and keeps it so when either moves.
    assert.equal(style(e['style']!).has('edgeStyle'), false);
  }
});

test('class relations: the label on the edge, each cardinality a label hanging on its end', () => {
  const { page } = render('classDiagram\n  A "1" --> "*" B : has');
  const all = cells(page.graphModel);
  const edge = all.find((c) => c['edge'] === '1')!;
  assert.equal(edge['value'], 'has');
  const labels = all.filter((c) => c['parent'] === edge['id']);
  assert.deepEqual(
    labels.map((c) => [c['value'], c['connectable'], style(c['style']!).has('edgeLabel')]),
    [
      ['1', '0', true],
      ['*', '0', true],
    ],
  );
  const x = (id: string) => /<mxCell id="[^"]*" [^>]*><mxGeometry x="([^"]+)" relative="1"/.exec(page.graphModel.slice(page.graphModel.indexOf(`<mxCell id="${id}"`)))![1];
  assert.equal(x(labels[0]!['id']!), '-1'); // at A, the source end
  assert.equal(x(labels[1]!['id']!), '1'); // at B, the target end
});

test('class relations sharing two classes are drawn side by side, fixed to their own points, labels spread along', () => {
  const source = 'classDiagram\n  A --> B : places\n  B ..> A : notifies';
  const { page } = render(source);
  const edges = cells(page.graphModel).filter((c) => c['edge'] === '1');
  const exits = edges.map((e) => {
    const s = style(e['style']!);
    return { x: Number(s.get('exitX')), y: Number(s.get('exitY')) };
  });
  assert.equal(edges.length, 2);
  for (const p of exits) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), JSON.stringify(exits));
  // The two leave their own classes at different points (B's edge leaves B, A's leaves A: compare entries too).
  const entries = edges.map((e) => style(e['style']!).get('entryX'));
  assert.notDeepEqual(exits[0], { x: Number(entries[1]), y: Number(style(edges[1]!['style']!).get('entryY')) });
  // Labels: not both in the middle, and not on one spot once directions are accounted for.
  const at = edges.map((e) => Number(/<mxGeometry x="([^"]+)" relative="1"/.exec(page.graphModel.slice(page.graphModel.indexOf(`<mxCell id="${e['id']}"`)))?.[1] ?? 0));
  assert.notEqual(at[0], 0);
  assert.equal(at[0], at[1]); // opposite directions: the same signed position puts them at opposite ends
  // The shared ends, in layout terms: on each box's border, apart, the labels spread.
  const chart = parseClassDiagram(source).ast;
  const placed = layoutClassDiagram(chart, () => ({ width: 100, height: 40, titleH: 40, attrH: 0, methodH: 0 }));
  const ends = relationEnds(chart, placed);
  const [first, second] = [ends.get(0)!, ends.get(1)!];
  assert.ok(first.shifted && second.shifted);
  assert.ok(Math.hypot(first.start.x - second.end.x, first.start.y - second.end.y) > 10, JSON.stringify({ first, second }));
  for (const [p, id] of [
    [first.start, 'A'],
    [first.end, 'B'],
    [second.start, 'B'],
    [second.end, 'A'],
  ] as const) {
    const c = placed.centres.get(id)!;
    const onBorder = Math.abs(Math.abs(p.x - c.x) - 50) < 0.01 || Math.abs(Math.abs(p.y - c.y) - 20) < 0.01;
    assert.ok(onBorder, `${id}: ${JSON.stringify(p)} off the border of ${JSON.stringify(c)}`);
  }
  assert.notEqual(first.labelAt, 0.5);
  assert.equal(first.labelAt, second.labelAt); // measured from each relation's own start, opposite directions
});

test('a lone relation floats: no fixed point, the label in the middle', () => {
  const { page } = render('classDiagram\n  A --> B : x');
  const edge = cells(page.graphModel).find((c) => c['edge'] === '1')!;
  assert.equal(style(edge['style']!).has('exitX'), false);
  assert.ok(page.graphModel.includes(`source="${edge['source']}" target="${edge['target']}"><mxGeometry relative="1" as="geometry">`));
});

test('class annotations, namespaces, notes and lollipops', () => {
  const { page } = render(
    'classDiagram\n  namespace Outer {\n    class A {\n      <<interface>>\n      +x()\n    }\n  }\n  namespace Outer.Inner {\n    class B\n  }\n  A <|-- B\n  C --> A\n  note for A "first<br>second"\n  note "free"\n  B --() Port',
  );
  const all = cells(page.graphModel);
  const byValue = new Map(all.map((c) => [c['value'], c]));
  const a = byValue.get('«interface»<br><b>A</b>')!;
  assert.equal(style(a['style']!).get('fontStyle'), '0');
  const outer = byValue.get('Outer')!;
  const inner = byValue.get('Inner')!;
  assert.equal(style(outer['style']!).get('container'), '1');
  assert.equal(outer['parent'], '1');
  assert.equal(inner['parent'], outer['id']);
  assert.equal(a['parent'], outer['id']);
  assert.equal(byValue.get('B')!['parent'], inner['id']);
  assert.equal(byValue.get('C')!['parent'], '1');
  // A <|-- B lives in Outer, the innermost namespace holding both; C --> A on the page.
  const edges = all.filter((c) => c['edge'] === '1');
  assert.equal(edges.find((e) => e['source'] === a['id'] && e['target'] === byValue.get('B')!['id'])!['parent'], outer['id']);
  assert.equal(edges.find((e) => e['source'] === byValue.get('C')!['id'])!['parent'], '1');
  // Notes: draw.io's note shape, lines kept; the one for A joined by a dotted edge.
  const note = byValue.get('first<br>second')!;
  assert.equal(style(note['style']!).get('shape'), 'note');
  const link = edges.find((e) => e['source'] === note['id'])!;
  assert.equal(link['target'], a['id']);
  assert.equal(style(link['style']!).get('dashed'), '1');
  assert.ok(byValue.has('free'));
  assert.equal(edges.filter((e) => e['source'] === byValue.get('free')!['id']).length, 0);
  // The lollipop: a small circle joined to B, its name beside it.
  const port = byValue.get('Port')!;
  assert.equal(style(port['style']!).has('ellipse'), true);
  assert.ok(edges.some((e) => e['source'] === byValue.get('B')!['id'] && e['target'] === port['id']));
  assert.ok(geometry(page.graphModel, port['id']!).width <= 20);
});

test('class colours are validated, unstyled classes keep the Word output\'s colours', () => {
  const { page } = render('classDiagram\n  class A\n  class B\n  class C\n  style A fill:#336699,stroke:#ff0000,color:#ffee00\n  style B fill:url(javascript:x),stroke:#zzz');
  const byValue = new Map(cells(page.graphModel).map((c) => [c['value'], style(c['style'] ?? '')]));
  assert.deepEqual(
    ['fillColor', 'swimlaneFillColor', 'strokeColor', 'fontColor'].map((k) => byValue.get('A')!.get(k)),
    ['#336699', '#336699', '#FF0000', '#FFEE00'],
  );
  assert.deepEqual(
    ['fillColor', 'swimlaneFillColor', 'strokeColor'].map((k) => byValue.get('C')!.get(k)),
    ['#D9E2F3', '#FFFFFF', '#2F5496'],
  );
  assert.ok(!page.graphModel.includes('javascript') && !page.graphModel.includes('zzz'));
});

test('class texts are escaped twice; ids are the translator\'s own', () => {
  const { page } = render(
    'classDiagram\n  class Evil["<img src=x onerror=alert(1)>"] {\n    +run(a & b) <b>x</b>\n  }\n  Evil "<i>1</i>" --> Other : <script>y</script>\n  note for Evil "<iframe>"',
  );
  assert.ok(page.graphModel.includes('value="&amp;lt;img src=x onerror=alert(1)&amp;gt;"'), page.graphModel);
  for (const c of cells(page.graphModel)) {
    for (const tag of (c['value'] ?? '').matchAll(/<\/?([A-Za-z]+)/g)) assert.ok(['b', 'i', 'br'].includes(tag[1]!), `${tag[1]} in ${c['value']}`);
    assert.match(c['id']!, /^(0|1|[cgrtf]\d+[a-z]?\d*e?)$/);
  }
});

test('PlantUML class diagrams take the same path; an empty class diagram gives a note page', () => {
  const plant = render('@startuml\nclass Loan {\n  - due : Date\n}\nMember "1" -- "0..*" Loan\n@enduml');
  assert.equal(plant.metadata.diagramType, 'plantumlClass');
  assert.equal(cells(plant.page.graphModel).filter((c) => style(c['style'] ?? '').has('swimlane')).length, 2);
  const empty = render('classDiagram\n');
  assert.equal(empty.metadata.warnings.length, 0);
  assert.match(cells(empty.page.graphModel).find((c) => c['id'] === 'note')!['value']!, /has no content/);
});

test('a state diagram: pseudo-states, composites holding their states, region dividers, notes', () => {
  const { page, metadata } = render(
    'stateDiagram-v2\n  [*] --> A\n  state c <<choice>>\n  state f <<fork>>\n  A --> c\n  c --> f\n  f --> [*]\n  state Big {\n    X --> Y\n    --\n    Z\n  }\n  note right of X : Mind <this>',
  );
  assert.deepEqual(metadata, { diagramType: 'state', label: 'State diagram', warnings: [], notes: [] });
  const all = cells(page.graphModel);
  const named = (value: string) => all.find((c) => c['value'] === value)!;
  const shapes = all.filter((c) => c['vertex'] === '1').map((c) => style(c['style']!));
  assert.equal(shapes.filter((s) => s.get('shape') === 'endState').length, 1);
  assert.equal(shapes.filter((s) => s.has('rhombus')).length, 1);
  assert.equal(style(named('Big')['style']!).has('swimlane'), true);
  // Both regions' states, the divider and the note are the composite's own: they move with it.
  for (const name of ['X', 'Y', 'Z']) assert.equal(named(name)['parent'], named('Big')['id'], name);
  const divider = all.find((c) => style(c['style'] ?? '').has('line'))!;
  assert.equal(divider['parent'], named('Big')['id']);
  const note = all.find((c) => style(c['style'] ?? '').get('shape') === 'note')!;
  assert.equal(note['parent'], named('Big')['id']);
  assert.equal(note['value'], 'Mind &lt;this&gt;');
  // A transition inside the composite lives in it; one between top-level states on the page.
  const from = (name: string) => all.find((c) => c['edge'] === '1' && c['source'] === named(name)['id'])!;
  assert.equal(from('X')['parent'], named('Big')['id']);
  assert.equal(from('A')['parent'], '1');
});

test('state transitions: twins fixed side by side, a loop on the right side, any other floating', () => {
  const { page } = render('stateDiagram-v2\n  A --> B : go\n  B --> A : back\n  B --> C\n  C --> C : again');
  const edges = cells(page.graphModel).filter((c) => c['edge'] === '1').map((c) => style(c['style']!));
  assert.deepEqual(edges.map((s) => s.has('exitX')), [true, true, false, false]);
  assert.notEqual(edges[0]!.get('exitX'), edges[1]!.get('entryX'));
  assert.deepEqual(edges.map((s) => s.get('edgeStyle')), [undefined, undefined, undefined, 'loopEdgeStyle']);
  assert.equal(edges[3]!.get('direction'), 'west');
});

test('state texts are escaped twice, colours validated; PlantUML states take the same path', () => {
  const hostile = render('stateDiagram-v2\n  state "<img src=x>" as E\n  style E fill:url(javascript:1),stroke:#112233').page.graphModel;
  assert.match(hostile, /value="&amp;lt;img src=x&amp;gt;"/);
  assert.match(hostile, /fillColor=#D9E2F3;strokeColor=#112233/);
  const plant = render('@startuml\n[*] --> Open\nOpen : entry / <create>\n@enduml');
  assert.equal(plant.metadata.diagramType, 'plantumlState');
  assert.ok(cells(plant.page.graphModel).some((c) => c['value'] === '<b>Open</b><br>entry / &lt;create&gt;'));
  assert.match(cells(render('stateDiagram-v2\n').page.graphModel).find((c) => c['id'] === 'note')!['value']!, /has no content/);
});

test('an ER diagram: entities as tables with only the columns they fill, crow\'s feet, dashes', () => {
  const { page, metadata } = render(
    'erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER }|..o| TAG : has\n  CUSTOMER {\n    int id PK\n    string name\n  }\n  ORDER {\n    date placed\n  }',
  );
  assert.deepEqual(metadata, { diagramType: 'er', label: 'Entity Relationship diagram', warnings: [], notes: [] });
  const all = cells(page.graphModel);
  const named = (value: string) => all.find((c) => c['value'] === value)!;
  const childrenOf = (id: string) => all.filter((c) => c['parent'] === id);
  const customer = named('CUSTOMER');
  assert.equal(style(customer['style']!).get('shape'), 'table');
  const rows = childrenOf(customer['id']!);
  assert.deepEqual(rows.map((r) => style(r['style']!).get('shape')), ['tableRow', 'tableRow']);
  assert.deepEqual(rows.map((r) => childrenOf(r['id']!).map((c) => c['value'])), [['PK', 'int', 'id'], ['', 'string', 'name']]);
  // No key in ORDER: no empty column. The cells of a row fill the table's width.
  const row = childrenOf(named('ORDER')['id']!)[0]!;
  assert.deepEqual(childrenOf(row['id']!).map((c) => c['value']), ['date', 'placed']);
  const widths = childrenOf(row['id']!).map((c) => geometry(page.graphModel, c['id']!).width);
  assert.ok(Math.abs(widths.reduce((a, b) => a + b, 0) - geometry(page.graphModel, named('ORDER')['id']!).width) < 0.05);
  assert.equal(style(named('TAG')['style']!).has('shape'), false);
  const [places, has] = all.filter((c) => c['edge'] === '1').map((c) => style(c['style']!));
  assert.deepEqual([places!.get('startArrow'), places!.get('endArrow'), places!.has('dashed')], ['ERmandOne', 'ERzeroToMany', false]);
  assert.deepEqual([has!.get('startArrow'), has!.get('endArrow'), has!.get('dashed')], ['ERoneToMany', 'ERzeroToOne', '1']);
});

test('ER relationships: twins fixed side by side, a loop on the free side, groups as containers', () => {
  const edges = (source: string) => cells(render(source).page.graphModel).filter((c) => c['edge'] === '1').map((c) => style(c['style']!));
  const twins = edges('erDiagram\n  A ||--o{ B : one\n  B ||--o{ A : two\n  A ||--|| C : three');
  assert.deepEqual(twins.map((s) => s.has('exitX')), [true, true, false]);
  assert.notEqual(twins[0]!.get('exitX'), twins[1]!.get('entryX'));
  assert.equal(edges('erDiagram\n  A ||--o{ A : in')[0]!.get('direction'), 'west');
  assert.equal(edges('erDiagram\n  direction LR\n  A ||--o{ A : in')[0]!.get('direction'), 'south');

  const { page } = render('erDiagram\n  subgraph Out\n    subgraph In\n      A ||--|| B : x\n    end\n    C ||--|| A : y\n  end\n  D ||--|| In : z');
  const all = cells(page.graphModel);
  const named = (value: string) => all.find((c) => c['value'] === value)!;
  assert.equal(named('In')['parent'], named('Out')['id']);
  assert.equal(named('A')['parent'], named('In')['id']);
  assert.deepEqual(['x', 'y', 'z'].map((label) => named(label)['parent']), [named('In')['id'], named('Out')['id'], '1']);
  assert.equal(named('z')['target'], named('In')['id']);
});

test('ER texts are escaped twice, colours validated; PlantUML entities take the same path', () => {
  const hostile = render('erDiagram\n  A["<img src=x>"] {\n    string name\n  }\n  style A fill:url(javascript:1),stroke:#112233').page.graphModel;
  assert.match(hostile, /value="&amp;lt;img src=x&amp;gt;"/);
  assert.ok(!hostile.includes('javascript'));
  assert.match(hostile, /strokeColor=#112233/);
  const plant = render('@startuml\nentity A {\n  id : <int>\n  --\n  name\n}\nentity B\nA ||--o{ B\n@enduml');
  assert.equal(plant.metadata.diagramType, 'plantumlEr');
  const rows = cells(plant.page.graphModel).filter((c) => style(c['style'] ?? '').get('shape') === 'tableRow');
  assert.deepEqual(rows.map((r) => style(r['style']!).get('bottom')), ['1', '0']);
  assert.match(cells(render('erDiagram\n').page.graphModel).find((c) => c['id'] === 'note')!['value']!, /has no content/);
});

test('a sequence diagram: lifelines holding their activations and notes, messages at their own heights', () => {
  const { page, metadata } = render(
    'sequenceDiagram\n  autonumber\n  actor U as User\n  participant A as App\n  U->>+A: ask\n  A->>A: think\n  Note right of A: mind <this>\n  Note over U,A: both\n  A--)-U: answer\n  U-xA: bye',
  );
  assert.deepEqual(metadata, { diagramType: 'sequence', label: 'Sequence diagram', warnings: [], notes: [] });
  const all = cells(page.graphModel);
  const named = (value: string) => all.find((c) => c['value'] === value)!;
  const user = named('User');
  const app = named('App');
  assert.equal(style(user['style']!).get('participant'), 'umlActor');
  assert.equal(style(app['style']!).get('shape'), 'umlLifeline');
  // No second heads at the bottom: each participant is one cell.
  assert.equal(all.filter((c) => style(c['style'] ?? '').get('shape') === 'umlLifeline').length, 2);
  const bar = all.find((c) => style(c['style'] ?? '').get('targetShapes') === 'umlLifeline')!;
  assert.equal(bar['parent'], app['id']);
  assert.equal(named('mind &lt;this&gt;')['parent'], app['id']);
  assert.equal(named('both')['parent'], '1');

  const ask = named('ask');
  assert.deepEqual([ask['source'], ask['target'], ask['parent']], [user['id'], bar['id'], '1']);
  const answer = named('answer');
  assert.deepEqual([answer['source'], answer['target']], [bar['id'], user['id']]);
  assert.deepEqual([style(answer['style']!).get('endArrow'), style(answer['style']!).get('dashed')], ['open', '1']);
  assert.equal(style(named('bye')['style']!).get('endArrow'), 'cross');
  // Horizontal: both ends at the same height on the page.
  const s = style(ask['style']!);
  const barY = geometry(page.graphModel, app['id']!).y + geometry(page.graphModel, bar['id']!).y;
  assert.ok(Math.abs(geometry(page.graphModel, user['id']!).y + Number(s.get('exitDy')) - (barY + Number(s.get('entryDy')))) < 0.05);
  // A self-message is its lifeline's own edge, so its bends move with it; each message carries its number.
  assert.deepEqual([named('think')['parent'], named('think')['source'], named('think')['target']], [app['id'], app['id'], app['id']]);
  assert.deepEqual(['1', '2', '3', '4'].map((n) => named(n)['parent']), [ask['id'], named('think')['id'], answer['id'], named('bye')['id']]);
});

test('sequence blocks, groups, creation and destruction', () => {
  const { page } = render(
    'sequenceDiagram\n  box Aqua Team\n    participant A\n    participant B\n  end\n  alt yes\n    A->>B: x\n  else no\n    B->>A: y\n  end\n  create participant C\n  B->>C: new\n  destroy C\n  C->>B: end',
  );
  const all = cells(page.graphModel);
  const named = (value: string) => all.find((c) => c['value'] === value)!;
  assert.deepEqual(['A', 'B', 'C'].map((p) => named(p)['parent']), [named('Team')['id'], named('Team')['id'], '1']);
  const frame = named('alt');
  assert.equal(style(frame['style']!).get('shape'), 'umlFrame');
  assert.deepEqual([named('[yes]')['parent'], named('[no]')['parent']], [frame['id'], frame['id']]);
  // The creating message ends on the side of the new head.
  assert.equal(style(named('new')['style']!).get('entryX'), '0');
  assert.equal(all.find((c) => style(c['style'] ?? '').get('shape') === 'umlDestroy')!['parent'], named('C')['id']);

  // A `rect` goes between the group and the lifelines, which then stay on the page.
  const rect = cells(render('sequenceDiagram\n  box Aqua Team\n    participant A\n  end\n  rect rgb(255, 0, 0)\n    A->>B: x\n  end').page.graphModel);
  const ids = rect.map((c) => c['id']);
  assert.ok(ids.indexOf('g1') < ids.indexOf('k1') && ids.indexOf('k1') < ids.indexOf('p1'));
  assert.equal(rect.find((c) => c['id'] === 'p1')!['parent'], '1');
});

test('sequence texts are escaped twice; heads draw.io lacks are said; PlantUML and ZenUML take the same path', () => {
  const hostile = render('sequenceDiagram\n  participant A as <img src=x>\n  A->>A: <script>x</script>').page.graphModel;
  assert.match(hostile, /value="&amp;lt;img src=x&amp;gt;"/);
  assert.ok(!/<script|&lt;script/.test(hostile));
  assert.match(render('sequenceDiagram\n  participant Q@{ "type": "queue" }\n  Q->>A: x').metadata.warnings.join(), /no queue head/);
  for (const [source, type] of [['@startuml\nBob -> Alice : hi\n@enduml', 'plantumlSequence'], ['zenuml\n  Bob->Alice: hi', 'zenuml']] as const) {
    const { page, metadata } = render(source);
    assert.equal(metadata.diagramType, type);
    assert.ok(cells(page.graphModel).some((c) => c['value'] === 'hi' && c['edge'] === '1'));
  }
  assert.match(cells(render('sequenceDiagram\n').page.graphModel).find((c) => c['id'] === 'note')!['value']!, /has no content/);
});
