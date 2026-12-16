import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlantUmlActivityEitherSyntax, parsePlantUmlLegacyActivity } from '../../src/diagrams/plantuml/activity-legacy-parser.js';
import { detectDiagramType } from '../../src/parser/diagram-type.js';
import { renderDiagram } from '../../src/render-diagram.js';

const uml = (body: string): string => `@startuml\n${body}\n@enduml`;
/** Edges as `from -[label]-> to`: diamonds in <>, the start and end discs as (*), bars as ===. */
const flow = (src: string): string[] => {
  const { ast } = parsePlantUmlLegacyActivity(uml(src));
  const name = (id: string): string => {
    const n = ast.nodes.find((x) => x.id === id);
    if (!n) return '?';
    return n.shape === 'diamond' ? `<${n.label}>` : n.shape === 'bar' ? '===' : n.shape === 'ellipse' && n.label === '' ? '(*)' : n.label;
  };
  return ast.edges.map((e) => `${name(e.from)} ${e.type === 'arrow' && !e.label ? '' : `-${e.type === 'arrow' ? '' : e.type}${e.label ? `[${e.label}]` : ''}`}-> ${name(e.to)}`);
};

test('detection: (*) or a bar at one end of an arrow is the old activity syntax, even with if / endif', () => {
  for (const src of ['(*) --> "First"\n"First" --> (*)', '(*top) -> A', 'A --> (*)', '(*) --> if "x" then\n--> "a"\nendif', '===B1=== --> "a"', 'A -->[x] === S2 ===']) {
    assert.equal(detectDiagramType(uml(src)).type, 'plantumlActivity', src);
    assert.ok(parsePlantUmlActivityEitherSyntax(uml(src)).ast.nodes.length > 0, src);
  }
  // The current syntax still goes to its own parser.
  assert.deepEqual(parsePlantUmlActivityEitherSyntax(uml('start\n:a;\nstop')).ast.nodes.map((n) => n.label), ['', 'a', '']);
});

test('arrows: from the last element or a named one, labels, one start and one end, actions found again', () => {
  assert.deepEqual(flow('(*) --> "First Action"\n-->[You can put also labels] "Second Action"\n--> (*)\n"First Action" -up-> (*)'), [
    '(*) -> First Action',
    'First Action -[You can put also labels]-> Second Action',
    'Second Action -> (*)',
    'First Action -> (*)',
  ]);
  const { ast } = parsePlantUmlLegacyActivity(uml('(*) --> A\nA --> (*)'));
  assert.equal(ast.nodes.length, 3);
  assert.deepEqual(flow('(*) ..> A\nA -[hidden]-> B\nB -[dotted]-> C\nC -[#red]-> D'), ['(*) -dotted-> A', 'A -invisible-> B', 'B -dotted-> C', 'C -> D']);
});

test('if / else / endif: branches leave the diamond; after endif the flow goes on from the last element written', () => {
  assert.deepEqual(flow('(*) --> "check input"\nIf "input is verbose" then\n--> [Yes] "turn on verbosity"\n--> "run command"\nelse\n--> "run command"\nEndif\n-->(*)'), [
    '(*) -> check input',
    'check input -> <input is verbose>',
    '<input is verbose> -[Yes]-> turn on verbosity',
    'turn on verbosity -> run command',
    '<input is verbose> -> run command',
    'run command -> (*)',
  ]);
  assert.deepEqual(flow('(*) --> if "T" then\n-->[true] "a" as a3\nelse\n->[false] "b"\nendif\na3 --> if "" then\n--> c\nendif'), [
    '(*) -> <T>',
    '<T> -[true]-> a',
    '<T> -[false]-> b',
    'a -> <>',
    '<> -> c',
  ]);
});

test('bars, aliases, bare words, partitions (the same name adds to it)', () => {
  const src = 'partition Conductor {\n(*) --> "Climbs" as C\n--> === S1 ===\n--> Bows\n}\npartition Audience #LightSkyBlue {\n=== S1 === --> Applauds\n}\npartition Conductor {\nBows --> ===S2===\nApplauds --> ===S2===\n--> render\n}';
  assert.deepEqual(flow(src), ['(*) -> Climbs', 'Climbs -> ===', '=== -> Bows', '=== -> Applauds', 'Bows -> ===', 'Applauds -> ===', '=== -> render']);
  const { ast, warnings, shapesReason } = parsePlantUmlLegacyActivity(uml(src));
  assert.deepEqual(ast.subgraphs.map((s) => [s.title, s.nodeIds.length]), [['Conductor', 6], ['Audience', 1]]);
  assert.equal(ast.nodes.filter((n) => n.shape === 'bar').length, 2);
  assert.ok(ast.nodes.filter((n) => n.shape === 'bar').every((n) => n.fill === '000000' && n.label === ''));
  assert.ok(warnings.some((w) => /Colours/.test(w)));
  assert.match(shapesReason ?? '', /synchronisation bar/);
  // An alias is found again by name; a later quoted text of the same words is the same action.
  assert.deepEqual(flow('(*) --> "Page.onRender()" as render\n--> X\nY --> render\nZ --> "Page.onRender()"'), [
    '(*) -> Page.onRender()',
    'Page.onRender() -> X',
    'Y -> Page.onRender()',
    'Z -> Page.onRender()',
  ]);
});

test('multi-line actions, markup reduced to text, images never kept', () => {
  const { ast, warnings } = parsePlantUmlLegacyActivity(
    uml('(*) -left-> "this <size:20>action</size>\nis <b>very</b> long" as A1\n-up-> "Another\\n on two lines"\nA1 --> "Short <img:https://example.com/x.png>"'),
  );
  assert.deepEqual(ast.nodes.map((n) => n.label), ['', 'this action is very long', 'Another on two lines', 'Short']);
  assert.ok(!JSON.stringify(ast).includes('example.com'));
  assert.ok(warnings.some((w) => /Images/.test(w)));
});

test('skipped content: notes, skinparam, title, stereotypes, include; unknown lines are reported', () => {
  const { ast, warnings } = parsePlantUmlLegacyActivity(
    uml('title T\nskinparam activity {\n BarColor red\n}\n!include x.puml\n(*) --> "Some action" << Begin >>\nnote right: x\n"Some action" --> (*)\nnote left\n several\nend note\nwhat is this'),
  );
  assert.equal(ast.nodes.length, 3);
  assert.deepEqual(warnings.filter((w) => /ignored:/.test(w)), ['Unsupported line ignored: what is this']);
  for (const word of ['Notes', 'skinparam', 'include', 'Stereotypes', 'Display']) assert.ok(warnings.some((w) => w.includes(word)), word);
});

test('hostile labels are escaped in the Word output (AGENTS rule 2)', () => {
  const { fragment } = renderDiagram(uml('(*) --> "<evil a=\'1\'>&"\n--> if "</w:t><w:evil/>" then\n-->[<b>"q" & \'x\'] (*)\nendif'));
  assert.ok(!fragment.includes('<evil'));
  assert.ok(!fragment.includes('<w:evil'));
  assert.ok(fragment.includes('&lt;evil'));
});

test('renderDiagram: drawn as a flowchart; a bar is a thin black rectangle; never a SmartArt with a bar', () => {
  const plain = renderDiagram(uml('(*) --> "A"\n--> "B"\n--> (*)'), { smartArt: true });
  assert.equal(plain.metadata.diagramType, 'plantumlActivity');
  const barred = renderDiagram(uml('(*) --> ===B1===\n--> "A"\n--> ===B2===\n--> (*)'), { smartArt: true });
  assert.equal(barred.kind, 'shapes');
  assert.match(barred.fragment, /prst="rect"/);
});

test('never throws on malformed input, and caps hostile sizes', () => {
  for (const junk of ['@startuml\n(*) -->', uml('endif\nelse\n}\n(*) --> "unclosed\nmore'), uml('(*) --> if "a" then\n'.repeat(60)), uml('-->\n--> [x]\n"x" -->'), uml(`(*) --> "${'a'.repeat(3000)}`)]) {
    assert.doesNotThrow(() => parsePlantUmlLegacyActivity(junk));
    assert.doesNotThrow(() => renderDiagram(junk));
  }
  const { ast, warnings } = parsePlantUmlLegacyActivity(uml(['(*) --> a0', ...Array.from({ length: 500 }, (_, i) => `--> a${i + 1}`)].join('\n')));
  assert.equal(ast.nodes.length, 400);
  assert.ok(warnings.some((w) => w.includes('limited to 400')));
  const started = Date.now();
  parsePlantUmlLegacyActivity(uml(`${'-'.repeat(1000)}${'['.repeat(500)}${'"'.repeat(500)}`));
  parsePlantUmlLegacyActivity(uml(`A ${'-'.repeat(1999)}`));
  // Overlapping quantifiers once made this one take seconds.
  parsePlantUmlLegacyActivity(uml(`==${' '.repeat(1996)}x\n-->[x] ==${' '.repeat(1990)}\nif ${' '.repeat(1997)}`));
  assert.ok(Date.now() - started < 200);
});

test('.odt: the old syntax is drawn as LibreOffice shapes, bars included', async () => {
  const { renderDiagramOdf } = await import('../../src/render-diagram-odf.js');
  const { fragment, metadata } = renderDiagramOdf(uml('(*) --> "Step <one>"\n--> ===B===\n--> (*)'));
  assert.equal(metadata.diagramType, 'plantumlActivity');
  assert.ok(fragment.includes('Step &lt;one&gt;'));
  assert.ok(fragment.includes('draw:type="rectangle"'));
  assert.ok(!/xlink:href|draw:a\b|text:a\b|office:script/.test(fragment));
});
