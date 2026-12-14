import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlantUmlEr } from '../../src/diagrams/plantuml/er-parser.js';
import { detectDiagramType } from '../../src/parser/diagram-type.js';
import { renderDiagram } from '../../src/render-diagram.js';

const uml = (body: string): string => `@startuml\n${body}\n@enduml`;

test('detection: crow\'s feet or an entity with attributes; a participant, or a diagram with classes, is not one', () => {
  for (const src of ['A ||--o{ B', 'A }|..|| B', 'entity "User" as u {\n  *id\n}', 'entity E {\n}']) {
    assert.equal(detectDiagramType(uml(src)).type, 'plantumlEr', src);
  }
  assert.equal(detectDiagramType(uml('entity Bob\nBob -> Alice : hi')).type, 'plantumlSequence');
  assert.equal(detectDiagramType(uml('class A\nA ||--o{ B')).type, 'plantumlClass');
});

test('relations: the four cardinalities on either side, identifying or not, labels', () => {
  const { ast, warnings } = parsePlantUmlEr(uml('A |o--|| B\nC }o..o| D : owns >\nE }|-up-o{ F\nG ||--|{ H'));
  assert.deepEqual(warnings, []);
  assert.deepEqual(
    ast.relationships.map((r) => [r.fromCardinality, r.toCardinality, r.identifying, r.label]),
    [
      ['zero-or-one', 'exactly-one', true, undefined],
      ['zero-or-many', 'zero-or-one', false, 'owns'],
      ['one-or-many', 'zero-or-many', true, undefined],
      ['exactly-one', 'one-or-many', true, undefined],
    ],
  );
});

test('entities: aliases, attributes as written, separator, stereotypes and creole', () => {
  const { ast } = parsePlantUmlEr(uml('entity "User" as u {\n  *id : number <<generated>>\n  --\n  **bold** : text\n}\nentity o as "Order" <<T>> #pink {\n}'));
  assert.deepEqual(ast.entities.map((e) => [e.id, e.label]), [['u', 'User'], ['o', 'Order']]);
  assert.deepEqual(ast.entities[0]?.attributes, [
    { type: '', name: '*id : number «generated»', keys: [] },
    { type: '', name: 'bold : text', keys: [], separatorBefore: true },
  ]);
});

test('renderDiagram: shapes with the separator rule, hostile text escaped (AGENTS rule 2)', () => {
  const { fragment, metadata } = renderDiagram(uml('entity "<w:evil/>&" as e {\n  a\n  --\n  </w:t><x>\n}'));
  assert.equal(metadata.diagramType, 'plantumlEr');
  assert.ok(fragment.includes('name="Separator"'));
  assert.ok(!fragment.includes('<w:evil') && !fragment.includes('<x>'));
});

test('never throws on malformed input, and caps hostile sizes', () => {
  const { ast } = parsePlantUmlEr(uml(`entity E {\n${'a\n'.repeat(200)}`));
  assert.equal(ast.entities[0]?.attributes.length, 100);
  assert.equal(parsePlantUmlEr(uml(Array.from({ length: 400 }, (_, i) => `entity E${i}`).join('\n'))).ast.entities.length, 300);
});
