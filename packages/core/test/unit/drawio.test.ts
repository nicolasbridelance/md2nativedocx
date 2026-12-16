import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDrawioFile, drawioNotePage, renderDiagramDrawio } from '../../src/render-diagram-drawio.js';
import { ownPoint } from '../../src/translator/drawio-translator.js';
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

test('a type outside the flowchart family gives a page with a visible note and a warning', () => {
  const { page, metadata } = render('pie\n  "a": 1');
  assert.equal(page.name, 'Pie chart');
  assert.equal(metadata.warnings.length, 1);
  assert.match(metadata.warnings[0]!, /\.drawio output draws flowcharts/);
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
