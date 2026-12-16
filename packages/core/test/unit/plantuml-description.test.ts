import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlantUmlDescription } from '../../src/diagrams/plantuml/description-parser.js';
import { detectDiagramType } from '../../src/parser/diagram-type.js';
import { renderDiagram } from '../../src/render-diagram.js';
import { renderDiagramOdf } from '../../src/render-diagram-odf.js';
import { planRendering } from '../../src/rendering-plan.js';

const uml = (body: string): string => `@startuml\n${body}\n@enduml`;
const read = (src: string) => {
  const { ast, warnings } = parsePlantUmlDescription(uml(src));
  const name = new Map<string, string>([...ast.nodes.map((n) => [n.id, n.label] as const), ...ast.subgraphs.map((s) => [s.id, s.title] as const)]);
  return {
    ast,
    warnings,
    nodes: ast.nodes.map((n) => `${n.shape} ${n.label}`),
    edges: ast.edges.map((e) => `${name.get(e.from)} ${e.type}${e.label ? `[${e.label}]` : ''} ${name.get(e.to)}`),
    frames: ast.subgraphs.map((s) => `${s.title}: ${[...s.nodeIds, ...s.subgraphIds].map((id) => name.get(id)).join(', ')}`),
  };
};

test('detection: use case, component and deployment diagrams', () => {
  for (const src of [
    ':User: --> (Use)', ':User: --> [App]', 'actor A\nA --> (Login)', '(A) <|-- (B)', 'usecase UC1', '[Web]\n[Web] --> [DB]',
    'component X', 'node "Server" {\n}', 'database D\n[A] --> D', 'interface "HTTP" as H\n[A] - H', 'package p {\n  [A]\n}',
  ]) {
    assert.equal(detectDiagramType(uml(src)).type, 'plantumlDescription', src);
  }
  assert.equal(detectDiagramType(uml('[*] --> Idle')).type, 'plantumlState');
  assert.equal(detectDiagramType(uml(':Hello;\n:World;')).type, 'plantumlActivity');
  assert.equal(detectDiagramType(uml('Alice -> Bob : [x]')).type, 'plantumlSequence');
  assert.equal(detectDiagramType(uml('[-> Alice : in')).type, 'plantumlSequence');
});

test('use cases and actors, in their shorthand and keyword forms', () => {
  const r = read('left to right direction\nactor "Guest user" as g\n:Admin: as a\nusecase (Log in) as UC1\ng --> UC1\na --> (Ban)\n:Admin: ..> (Log in) : <<include>>\n(Ban) <|-- UC1');
  assert.equal(r.ast.direction, 'LR');
  assert.deepEqual(r.nodes, ['actor Guest user', 'actor Admin', 'ellipse Log in', 'ellipse Ban']);
  assert.deepEqual(r.edges, ['Guest user arrow Log in', 'Admin arrow Ban', 'Admin dotted[<<include>>] Log in', 'Log in generalization Ban']);
  assert.deepEqual(r.warnings, []);
});

test('components, interfaces, deployment shapes and frames', () => {
  const r = read(
    'package "Back end" {\n  [API] as api <<service>>\n  () HTTP as h\n  database "Orders" as db\n}\ncloud Internet {\n}\nqueue jobs\nInternet -(0- h\nh - api\napi "1" *-- "n" db : owns\napi -[#red,dashed]-> jobs\nInternet --> [Back end]',
  );
  assert.deepEqual(r.nodes, ['rect API «service»', 'interface HTTP', 'cylinder Orders', 'horizontalCylinder jobs', 'rect Internet']);
  assert.deepEqual(r.frames, ['Back end: API «service», HTTP, Orders']);
  assert.deepEqual(r.edges, [
    'Internet line HTTP', 'HTTP line API «service»', 'Orders circle[1 owns n] API «service»'.replace('Orders circle', 'Orders circle'),
    'API «service» dotted jobs', 'Internet arrow Back end',
  ]);
});

test('long descriptions and notes', () => {
  const r = read('node srv [\n  **Main** server\n  Linux\n]\n[App]\nnote left of App : runs here\nnote as N\n  floating\nend note\nApp .. N');
  assert.deepEqual(r.nodes, ['rect Main server Linux', 'rect App', 'card runs here', 'card floating']);
  assert.deepEqual(r.edges, ['runs here dottedLine App', 'App dottedLine floating']);
});

test('includes are never followed; unknown lines are reported; markup never escapes into XML', () => {
  const r = read('!include http://example.com/x\n[<script>&"]\nnonsense here\n[A] --> B : "<x>"');
  assert.match(r.warnings.join('\n'), /include/);
  assert.match(r.warnings.join('\n'), /nonsense here/);
  const { fragment, metadata } = renderDiagram(uml('[<script>&"] --> (b) : <w:t>'));
  assert.equal(metadata.diagramType, 'plantumlDescription');
  assert.doesNotMatch(fragment, /<script>|<w:t><w:t>/);
});

test('an arrow between a frame and its content is dropped, and hostile sizes are capped', () => {
  assert.equal(read('node N {\n  [A]\n}\nN --> A').edges.length, 0);
  const many = read(Array.from({ length: 900 }, (_, i) => `[c${i}] --> [c${i + 1}]`).join('\n'));
  assert.equal(many.nodes.length, 400);
  for (const junk of ['{{{{', '}}}}', 'note left\n', '[', '-->', 'as as as', `[a] ${'-'.repeat(1999)} [b]`]) {
    assert.doesNotThrow(() => parsePlantUmlDescription(uml(junk)), junk);
  }
});

test('an element named only at the end of an arrow is enough; the old activity syntax is not read as use cases', () => {
  assert.equal(detectDiagramType(uml('actor A\nA --> (Login)')).type, 'plantumlDescription');
  assert.equal(detectDiagramType(uml('Web --> [Database]')).type, 'plantumlDescription');
  assert.equal(detectDiagramType(uml('(*) --> "First"\n"First" --> (*)')).type, 'plantumlActivity');
});

test('forms of the official pages: multi-line texts, aliased quotes, stereotypes, lollipops, sprites', () => {
  const r = read(
    'usecase UC1 as "first\nsecond"\ncloud c1 [this\nis a cloud]\n"Main Admin" as Admin\n"Use it" as (Use)\nAdmin << Human >>\nsprite $x [2x2/16] {\nFF\n00\n}\nAdmin -le(0)-> c1\nAdmin --||> UC1\nlabel " "',
  );
  assert.deepEqual(r.nodes, ['ellipse first second', 'cloud this is a cloud', 'rect Main Admin «Human»', 'ellipse Use it']);
  assert.deepEqual(r.edges, ['Main Admin «Human» arrow this is a cloud', 'Main Admin «Human» generalization first second']);
  assert.equal(r.warnings.filter((w) => /Unsupported/.test(w)).length, 0);
  assert.equal(detectDiagramType(uml('left to right direction\nf0 -- b0')).type, 'plantumlDescription');
});

test('an actor or an interface is never drawn as a SmartArt box, a plain chain still is', () => {
  for (const src of ['actor User\nUser --> (Log in)\n(Log in) --> (Pay)', '() Api\nApi --> [Server]']) {
    assert.equal(planRendering(uml(src), { smartArt: true, nativeCharts: false }).rendering, 'shapes', src);
    const { kind, metadata } = renderDiagram(uml(src), { smartArt: true });
    assert.equal(kind, 'shapes', src);
    assert.match(metadata.notes.join(' '), /stick figure/, src);
  }
  assert.equal(planRendering(uml('[A] --> [B]\n[B] --> [C]'), { smartArt: true, nativeCharts: false }).rendering, 'smartart');
});

test('.odt: a connector attaches to the glue points of the figure itself, numbered after the four default ones', () => {
  const { fragment: content } = renderDiagramOdf(uml('actor User\nUser --> (Log in)'));
  assert.match(content, /draw:glue-points="/);
  assert.match(content, /draw:start-glue-point="[4-7]"[^>]*draw:end-glue-point="[0-3]"/);
});
