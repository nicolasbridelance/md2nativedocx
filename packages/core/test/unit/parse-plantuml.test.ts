import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlantUml } from '../../src/diagrams/plantuml/parse-plantuml.js';

/** What each element of a diagram was read from: the text of its lines. */
function linesOf(source: string): (element: object) => string | undefined {
  const parsed = parsePlantUml(source);
  assert.ok(parsed);
  const lines = source.split('\n');
  return (element) => {
    const at = parsed.origins.get(element);
    return at && lines.slice(at.start, at.end + 1).join('\n');
  };
}

test('parsePlantUml: which of the four types it is, null for any other', () => {
  const typeOf = (body: string): string | undefined => parsePlantUml(`@startuml\n${body}\n@enduml`)?.type;
  assert.equal(typeOf('A -> B : x'), 'sequence');
  assert.equal(typeOf('class A'), 'class');
  assert.equal(typeOf('object A'), 'class');
  assert.equal(typeOf('[*] --> A'), 'state');
  assert.equal(typeOf('entity A {\n}\nA ||--o{ B'), 'er');
  assert.equal(typeOf('start\n:act;\nstop'), undefined);
  assert.equal(parsePlantUml('sequenceDiagram\n  A->>B: x'), null);
  assert.equal(parsePlantUml(''), null);
});

test('origins of a sequence diagram: messages, multi-line notes and names, separators across', () => {
  const source = "@startuml\n' x\nA -> B : one\nparticipant B\n== later ==\nnote over A\n  text\nend note\nparticipant C [\n  =Title\n]\nalt yes\nC -> A : two\nelse no\nend\n@enduml";
  const parsed = parsePlantUml(source);
  assert.ok(parsed?.type === 'sequence');
  const from = linesOf(source);
  // Each call reads the source again: the elements are matched by their place in the AST.
  const { ast, origins } = parsed;
  const text = (element: object): string => source.split('\n').slice(origins.get(element)?.start, (origins.get(element)?.end ?? 0) + 1).join('\n');
  assert.deepEqual(ast.participants.map(text), ['A -> B : one', 'participant B', 'participant C [\n  =Title\n]']);
  assert.deepEqual(ast.items.map(text), ['A -> B : one', '== later ==', 'note over A\n  text\nend note', 'alt yes', 'C -> A : two', 'else no', 'end']);
  assert.equal(from({}), undefined);
});

test('origins of a named element: the line of its label, else its declaration, else its first mention', () => {
  const source = '@startuml\nA --> B\nclass A\nclass "Long" as A {\n  +x\n  +y()\n}\nclass A <<s>>\nB : z\nclass D extends A\n@enduml';
  const parsed = parsePlantUml(source);
  assert.ok(parsed?.type === 'class');
  const line = (element: object | undefined): number | undefined => element && parsed.origins.get(element)?.start;
  const [a, b, d] = parsed.ast.classes;
  assert.deepEqual([line(a), line(b), line(d)], [3, 1, 9]);
  assert.deepEqual([line(a?.attributes[0]), line(a?.methods[0]), line(b?.attributes[0])], [4, 5, 8]);
  assert.deepEqual(parsed.ast.relationships.map(line), [1, 9]);
});

test('origins of state and entity diagrams', () => {
  const state = parsePlantUml('@startuml\n[*] --> A\nstate "x" as A\nnote left of A\n  one\nend note\nA --> B : go\n@enduml');
  assert.ok(state?.type === 'state');
  const at = (element: object | undefined): number[] | undefined => {
    const lines = element && state.origins.get(element);
    return lines && [lines.start, lines.end];
  };
  assert.deepEqual(at(state.ast.states.find((s) => s.id === 'A')), [2, 2]);
  assert.deepEqual(at(state.ast.notes?.[0]), [3, 5]);
  assert.deepEqual(state.ast.transitions.map(at), [[1, 1], [6, 6]]);
  const er = parsePlantUml('@startuml\nentity A {\n  id\n  --\n  name\n}\nA ||--o{ B : has\n@enduml');
  assert.ok(er?.type === 'er');
  const line = (element: object): number | undefined => er.origins.get(element)?.start;
  assert.deepEqual([er.ast.entities.map(line), er.ast.entities[0]?.attributes.map(line), er.ast.relationships.map(line)], [[1, 6], [2, 4], [6]]);
});
