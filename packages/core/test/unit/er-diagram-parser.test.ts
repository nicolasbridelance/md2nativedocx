import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseErDiagram } from '../../src/diagrams/er-diagram/parser.js';

test('parses an entity attribute block with keys and a quoted comment', () => {
  const { ast, warnings } = parseErDiagram(
    'erDiagram\n  CUSTOMER {\n    int id PK\n    string email UK\n    string name\n    text address "Physical location"\n  }',
  );
  assert.equal(warnings.length, 0);
  const customer = ast.entities.find((e) => e.id === 'CUSTOMER')!;
  assert.equal(customer.attributes.length, 4);
  assert.deepEqual(customer.attributes[0], { type: 'int', name: 'id', keys: ['PK'] });
  assert.deepEqual(customer.attributes[1], { type: 'string', name: 'email', keys: ['UK'] });
  assert.deepEqual(customer.attributes[2], { type: 'string', name: 'name', keys: [] });
  assert.deepEqual(customer.attributes[3], { type: 'text', name: 'address', keys: [], comment: 'Physical location' });
});

test('parses a relationship with cardinality on both ends and a quoted label', () => {
  const { ast, warnings } = parseErDiagram('erDiagram\n  CUSTOMER ||--o{ ORDER : "places"');
  assert.equal(warnings.length, 0);
  assert.equal(ast.relationships.length, 1);
  const rel = ast.relationships[0]!;
  assert.equal(rel.from, 'CUSTOMER');
  assert.equal(rel.to, 'ORDER');
  assert.equal(rel.fromCardinality, 'exactly-one');
  assert.equal(rel.toCardinality, 'zero-or-many');
  assert.equal(rel.identifying, true);
  assert.equal(rel.label, 'places');
});

test('recognizes all 4 cardinality states on each side, and the non-identifying line style', () => {
  const cases: Array<[string, string, string, boolean]> = [
    ['A |o--o| B', 'zero-or-one', 'zero-or-one', true],
    ['A ||--|| B', 'exactly-one', 'exactly-one', true],
    ['A }o--o{ B', 'zero-or-many', 'zero-or-many', true],
    ['A }|--|{ B', 'one-or-many', 'one-or-many', true],
    ['A }|..|{ B', 'one-or-many', 'one-or-many', false],
  ];
  for (const [line, fromCard, toCard, identifying] of cases) {
    const { ast, warnings } = parseErDiagram(`erDiagram\n  ${line}`);
    assert.equal(ast.relationships.length, 1, `expected one relationship for: ${line}`);
    assert.equal(ast.relationships[0]!.fromCardinality, fromCard, `wrong fromCardinality for: ${line}`);
    assert.equal(ast.relationships[0]!.toCardinality, toCard, `wrong toCardinality for: ${line}`);
    assert.equal(ast.relationships[0]!.identifying, identifying, `wrong identifying for: ${line}`);
    assert.equal(warnings.length, 0, `expected no warnings for: ${line}`);
  }
});

test('the PERSON/CAR/NAMED-DRIVER example from the docs parses fully', () => {
  const { ast, warnings } = parseErDiagram(
    'erDiagram\n  PERSON }|..|{ CAR : "driver"\n  CAR ||--o{ NAMED-DRIVER : "insures"\n  PERSON ||--o{ NAMED-DRIVER : "is"',
  );
  assert.equal(warnings.length, 0);
  assert.equal(ast.entities.length, 3);
  assert.equal(ast.relationships.length, 3);
  assert.equal(ast.relationships[0]?.identifying, false);
  assert.equal(ast.relationships[1]?.identifying, true);
});

test('a styling line it cannot read is warned, not silently dropped', () => {
  const { warnings } = parseErDiagram('erDiagram\n  classDef foo\n  style\n  A ||--|| B');
  assert.deepEqual(warnings, ['Unsupported line ignored: classDef foo', 'Unsupported line ignored: style']);
});

test('styling: classDef default, then classes in order (`:::` or `class`), then `style`, as Mermaid layers them', () => {
  const { ast, warnings } = parseErDiagram(`erDiagram
  PERSON:::foo ||--|| CAR : owns
  PERSON o{--|| HOUSE:::bar : has
  class CAR baz
  style HOUSE fill:white,color:#00f
  classDef default fill:#f9f,stroke-width:4px
  classDef foo stroke:#f00
  classDef bar stroke:#0f0,fill:#123456
  classDef baz fill:red`);
  assert.deepEqual(warnings, []);
  const look = Object.fromEntries(ast.entities.map((e) => [e.id, [e.fill, e.stroke, e.textColor]]));
  assert.deepEqual(look, {
    PERSON: ['FF99FF', 'FF0000', undefined],
    CAR: ['FF0000', undefined, undefined],
    HOUSE: ['FFFFFF', '00FF00', '0000FF'],
  });
});

test('styling: an undefined class is reported; injected text never becomes a colour', () => {
  const { ast, warnings } = parseErDiagram('erDiagram\n  A:::nope\n  style A fill:"/><x/>,stroke:#zzz');
  assert.deepEqual(warnings, ['classDef "nope" referenced but not defined.']);
  assert.deepEqual([ast.entities[0]?.fill, ast.entities[0]?.stroke], [undefined, undefined]);
});

test('an unclosed attribute block is warned, not silently dropped', () => {
  const { warnings } = parseErDiagram('erDiagram\n  CUSTOMER {\n    int id PK');
  assert.ok(warnings.some((w) => w.includes('not closed')));
});

test('a relationship with an unrecognized cardinality token is warned, not silently dropped', () => {
  const { ast, warnings } = parseErDiagram('erDiagram\n  A xx--yy B');
  assert.equal(ast.relationships.length, 0);
  assert.ok(warnings.some((w) => w.includes('Unsupported line')));
});

// The cases below come from Mermaid's official ER examples, where our parser differed from Mermaid's own
// (tools/mermaid-differential/).

test('relationships in words: cardinality aliases and `to` / `optionally to`', () => {
  const { ast, warnings } = parseErDiagram(
    'erDiagram\n  CAR 1 to zero or more NAMED-DRIVER : allows\n  PERSON many(0) optionally to 0+ NAMED-DRIVER : is\n  MANUFACTURER only one to one or many CAR : makes',
  );
  assert.deepEqual(
    ast.relationships.map((r) => [r.from, r.fromCardinality, r.identifying, r.toCardinality, r.to, r.label]),
    [
      ['CAR', 'exactly-one', true, 'zero-or-many', 'NAMED-DRIVER', 'allows'],
      ['PERSON', 'zero-or-many', false, 'zero-or-many', 'NAMED-DRIVER', 'is'],
      ['MANUFACTURER', 'exactly-one', true, 'one-or-many', 'CAR', 'makes'],
    ],
  );
  assert.equal(warnings.length, 0);
});

test('symbols without spaces, and a right-side spelling on the left (o{--||)', () => {
  const { ast, warnings } = parseErDiagram('erDiagram\n  id1||--||id2 : label\n  PERSON o{--|| HOUSE : has');
  assert.deepEqual(
    ast.relationships.map((r) => [r.from, r.fromCardinality, r.toCardinality, r.to]),
    [
      ['id1', 'exactly-one', 'exactly-one', 'id2'],
      ['PERSON', 'zero-or-many', 'exactly-one', 'HOUSE'],
    ],
  );
  assert.equal(warnings.length, 0);
});

test('an alias is drawn instead of the id; quoted and Unicode names; bare declarations', () => {
  const { ast, warnings } = parseErDiagram(
    'erDiagram\n  p[Person] {\n    string firstName\n  }\n  a["Customer Account"] {\n    string email\n  }\n  p ||--o| a : has\n  "This ❤ Unicode"\n  CUSTOMER',
  );
  assert.deepEqual(
    ast.entities.map((e) => [e.id, e.label, e.attributes.length]),
    [
      ['p', 'Person', 1],
      ['a', 'Customer Account', 1],
      ['This ❤ Unicode', undefined, 0],
      ['CUSTOMER', undefined, 0],
    ],
  );
  assert.equal(warnings.length, 0);
});

test('`:::class` suffixes are stripped from the entity name', () => {
  const { ast, warnings } = parseErDiagram('erDiagram\n  PERSON:::foo ||--|| CAR : owns\n  HOUSE:::a,b\n  classDef foo,a,b fill:#eee');
  assert.deepEqual(ast.entities.map((e) => e.id), ['PERSON', 'CAR', 'HOUSE']);
  assert.deepEqual(warnings, []);
});

test('direction is kept; a subgraph keeps its entities, its id and its title', () => {
  const { ast, warnings } = parseErDiagram('erDiagram\n  direction LR\n  subgraph id1 [title 1]\n    CUSTOMER\n  end\n  CUSTOMER ||--o{ ORDER : places');
  assert.equal(ast.direction, 'LR');
  assert.deepEqual(ast.entities.map((e) => [e.id, e.group]), [['CUSTOMER', 'id1'], ['ORDER', undefined]]);
  assert.deepEqual(ast.groups, [{ id: 'id1', label: 'title 1' }]);
  assert.deepEqual(warnings, []);
});

test('subgraphs: nesting, both ends of a relationship, an inner group keeps its entities, quoted titles', () => {
  const { ast, warnings } = parseErDiagram(`erDiagram
  subgraph title2
    CAR ||--o{ NAMED-DRIVER : allows
    subgraph title3
      direction LR
      PERSON
      CAR
    end
  end
  subgraph "Customer Domain"
    CUSTOMER
  end`);
  assert.deepEqual(warnings, []);
  assert.deepEqual(ast.groups, [
    { id: 'title2', label: 'title2' },
    { id: 'Customer Domain', label: 'Customer Domain' },
    { id: 'title3', label: 'title3', parent: 'title2', direction: 'LR' },
  ]);
  // CAR is named in title3 too: the inner group, closed first, keeps it.
  assert.deepEqual(Object.fromEntries(ast.entities.map((e) => [e.id, e.group])), { CAR: 'title3', 'NAMED-DRIVER': 'title2', PERSON: 'title3', CUSTOMER: 'Customer Domain' });
});

test('subgraphs: a group name in a relationship is the group, not a new entity', () => {
  const { ast, warnings } = parseErDiagram('erDiagram\n  subgraph G1\n    A ||--|| B : x\n  end\n  subgraph G2\n    C\n  end\n  G1 ||--|| G2 : links\n  G2 ||--|| A : y');
  assert.deepEqual(warnings, []);
  assert.deepEqual(ast.entities.map((e) => e.id), ['A', 'B', 'C']);
  assert.deepEqual(ast.relationships.map((r) => [r.from, r.to]), [['A', 'B'], ['G1', 'G2'], ['G2', 'A']]);
});

test('subgraphs: unclosed, duplicated, nameless and too deep groups are reported; hostile nesting does not throw', () => {
  assert.ok(parseErDiagram('erDiagram\n  subgraph G\n    A').warnings.some((w) => w.includes('never closed')));
  assert.ok(parseErDiagram('erDiagram\n  subgraph G\n  end\n  subgraph G\n  end').warnings.some((w) => w.includes('declared twice')));
  assert.ok(parseErDiagram('erDiagram\n  subgraph\n  A\n  end').warnings.some((w) => w.includes('without a name')));
  const deep = parseErDiagram('erDiagram\n' + Array.from({ length: 41 }, (_, i) => `subgraph g${i}\n`).join('') + 'A\n' + 'end\n'.repeat(41));
  assert.ok(deep.warnings.some((w) => w.includes('nested deeper')));
  assert.equal(deep.ast.groups?.length, 20);
  // A is named past the cap, in groups that are not drawn: it goes to the innermost drawn one around them.
  assert.equal(deep.ast.entities.find((e) => e.id === 'A')?.group, 'g19');
  // A group inside a second group of the same name is drawn, in the drawn group around them.
  const dup = parseErDiagram('erDiagram\n  subgraph G\n  end\n  subgraph O\n    subgraph G\n      subgraph I\n        B\n      end\n    end\n  end');
  assert.deepEqual(dup.ast.groups?.map((g) => [g.id, g.parent]), [['G', undefined], ['O', undefined], ['I', 'O']]);
  assert.ok(!dup.warnings.some((w) => w.includes('nested deeper')));
});

test('a line that is not a statement is still warned, not guessed', () => {
  const { ast, warnings } = parseErDiagram('erDiagram\n  CAR ||-- NAMED-DRIVER\n  CAR <> TRUCK');
  assert.equal(ast.relationships.length, 0);
  assert.equal(warnings.length, 2);
});

test('attributes read as Mermaid reads them: a block on one line, several attributes on a line, keys and comments', () => {
  const { ast, warnings } = parseErDiagram(
    'erDiagram\n  A { string email UK }\n  B { enum type string name }\n  C { int id PK, FK "the } id" decimal(10,2) price }\n  D {\n    int a string b\n    List~int, string~ items\n  }',
  );
  const attrs = (id: string) => ast.entities.find((e) => e.id === id)!.attributes.map((a) => [a.type, a.name, a.keys.join(','), a.comment ?? '']);
  assert.deepEqual(attrs('A'), [['string', 'email', 'UK', '']]);
  assert.deepEqual(attrs('B'), [['enum', 'type', '', ''], ['string', 'name', '', '']]);
  assert.deepEqual(attrs('C'), [['int', 'id', 'PK,FK', 'the } id'], ['decimal(10,2)', 'price', '', '']]);
  assert.deepEqual(attrs('D'), [['int', 'a', '', ''], ['string', 'b', '', ''], ['List~int, string~', 'items', '', '']]);
  assert.deepEqual(warnings, []);
  // A type alone on its line takes its name from the next line, as in Mermaid; a word left after an attribute,
  // or one that cannot start an attribute (Mermaid rejects both), is warned, never read as a new attribute.
  const split = parseErDiagram('erDiagram\n  R {\n    id\n    name\n    int a FK nullable\n    string b\n    enum t [x, y]\n  }');
  assert.deepEqual(split.ast.entities[0]!.attributes.map((a) => `${a.type} ${a.name}`), ['id name', 'int a', 'string b', 'enum t']);
  assert.deepEqual(split.warnings, ['Unsupported attribute line ignored: nullable', 'Unsupported attribute line ignored: [x, y]']);
  // The block is closed: what follows is read as statements again.
  assert.equal(parseErDiagram('erDiagram\n  A { int x }\n  A ||--o{ B : has').ast.relationships.length, 1);
  assert.match(parseErDiagram('erDiagram\n  A {\n    int\n  }').warnings[0]!, /Unsupported attribute line ignored: int/);
});

test('"erDiagram LR" is read as the direction, with a warning (Mermaid draws an entity named LR)', () => {
  const { ast, warnings } = parseErDiagram('erDiagram LR\n  A ||--o{ B : has');
  assert.equal(ast.direction, 'LR');
  assert.ok(!ast.entities.some((e) => e.id === 'LR'));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0]!, /direction LR/);
});
