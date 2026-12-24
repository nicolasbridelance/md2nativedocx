import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseErDiagram } from '../../src/diagrams/er-diagram/parser.js';
import { translateErDiagramToOoxml } from '../../src/diagrams/er-diagram/translator.js';
import { layoutErDiagram, type Frame } from '../../src/diagrams/er-diagram/layout.js';

function translate(text: string): string {
  const { ast } = parseErDiagram(text);
  return translateErDiagramToOoxml(ast);
}

const BASIC = `erDiagram
  CUSTOMER {
    int id PK
    string email UK
  }
  ORDER {
    int id PK
  }
  CUSTOMER ||--o{ ORDER : places`;

test('wraps the drawing canvas in the schema-required paragraph hierarchy, same envelope as the other Family B translators', () => {
  const xml = translate(BASIC);
  assert.ok(xml.startsWith('<w:p '));
  const order = ['<w:p ', '<w:r>', '<w:drawing>', '<wp:inline ', '<wpc:wpc ', '<wps:wsp>', '</wpc:wpc>', '</w:p>'];
  let idx = -1;
  for (const token of order) {
    const found = xml.indexOf(token, idx + 1);
    assert.ok(found > idx, `expected "${token}" after position ${idx}`);
    idx = found;
  }
});

test('renders one connector per relationship, with a marker at both ends (unlike classDiagram)', () => {
  const xml = translate(BASIC);
  assert.equal((xml.match(/<wps:cNvCnPr\/>/g) ?? []).length, 1);
  assert.equal((xml.match(/<a:headEnd /g) ?? []).length, 0, 'exactly-one maps to no marker');
  assert.equal((xml.match(/<a:tailEnd /g) ?? []).length, 1, 'zero-or-many maps to a marker');
  assert.ok(xml.includes('type="diamond"'));
});

test('a relationship label renders as its own text box', () => {
  assert.ok(translate(BASIC).includes('>places<'));
});

test('every cardinality pair produces a distinguishable marker/dash combination', () => {
  const cases = ['A |o--o| B', 'A ||--|| B', 'A }o--o{ B', 'A }|--|{ B', 'A }|..|{ B'];
  const renders = cases.map((line) => translate(`erDiagram\n  ${line}`));
  const unique = new Set(renders);
  assert.equal(unique.size, renders.length);
});

test('a non-identifying relationship renders a dashed line', () => {
  const xml = translate('erDiagram\n  A }|..|{ B');
  assert.ok(xml.includes('<a:prstDash val="dash"/>'));
});

test('an entity with attributes has 2 text regions (title + attributes); one with none has just the title', () => {
  const xml = translate(BASIC);
  // CUSTOMER: title + attrs. ORDER: title + attrs. Plus 1 relationship label.
  const textBoxCount = (xml.match(/txBox="1"/g) ?? []).length;
  assert.equal(textBoxCount, 2 + 2 + 1);

  const noAttrs = translate('erDiagram\n  LONELY {\n  }\n  A ||--|| B');
  const noAttrsCount = (noAttrs.match(/txBox="1"/g) ?? []).length;
  // LONELY (title only) + A (title only) + B (title only) = 3.
  assert.equal(noAttrsCount, 3);
});

test('entity id and attribute text is XML-escaped', () => {
  // "A&B" as the type, "<tag>" as the name — a valid 2-token attribute line
  // (Mermaid attribute types/names are whitespace-delimited, so neither
  // token itself contains a space) that still exercises escaping.
  const xml = translate('erDiagram\n  A {\n    A&B <tag>\n  }');
  assert.ok(xml.includes('&amp;'));
  assert.ok(xml.includes('&lt;tag&gt;'));
  assert.ok(!xml.includes('<tag>'));
});

test('every <w:jc> uses a valid ST_Jc value', () => {
  const xml = translate(BASIC);
  const jcValues = [...xml.matchAll(/<w:jc w:val="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(jcValues.length > 0);
  for (const val of jcValues) {
    assert.ok(['left', 'center', 'right'].includes(val!), `invalid ST_Jc value: ${val}`);
  }
});

test('an empty ER diagram renders a visible note, not a silent blank canvas', () => {
  const xml = translate('erDiagram');
  assert.ok(xml.includes('has no content to render'));
  assert.ok(!xml.includes('wpc:wpc'));
});

test('is a pure function: identical input produces byte-identical output', () => {
  assert.equal(translate(BASIC), translate(BASIC));
});

/** Offset and extent of the shape named `name` (the first one), in EMU. */
function frameOf(xml: string, name: string): { x: number; y: number; w: number; h: number } {
  const at = xml.indexOf(`name="${name}"`);
  assert.ok(at !== -1, name);
  const m = /<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/>/.exec(xml.slice(at));
  assert.ok(m, name);
  return { x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4]) };
}
const inside = (inner: { x: number; y: number; w: number; h: number }, outer: { x: number; y: number; w: number; h: number }): boolean =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

test('groups: a dashed titled box around its entities, nested groups inside their parent, title escaped', () => {
  const xml = translate(`erDiagram
  subgraph outer [Outer <&>]
    CAR ||--o{ DRIVER : allows
    subgraph inner
      PERSON
    end
  end
  HOUSE`);
  assert.ok(xml.includes('Outer &lt;&amp;&gt;') && !xml.includes('Outer <&>'));
  const boxes = [...xml.matchAll(/<a:prstDash val="dash"\/>/g)].length;
  assert.ok(boxes >= 2, 'two dashed group boxes');
  const group = (title: string): { x: number; y: number; w: number; h: number } => {
    // A group's box is the shape just before its title text box.
    const titleAt = xml.indexOf(`>${title}<`);
    const before = xml.slice(0, titleAt);
    const all = [...before.matchAll(/<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/>/g)];
    const m = all[all.length - 2] as RegExpMatchArray;
    return { x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4]) };
  };
  const outer = group('Outer &lt;&amp;&gt;');
  const innerBox = group('inner');
  assert.ok(inside(innerBox, outer), 'inner group inside outer');
  assert.ok(inside(frameOf(xml, 'CAR'), outer) && inside(frameOf(xml, 'DRIVER'), outer));
  assert.ok(inside(frameOf(xml, 'PERSON'), innerBox));
  assert.ok(!inside(frameOf(xml, 'HOUSE'), outer));
  // Groups are drawn first, behind the entities.
  assert.ok(xml.indexOf('>inner<') < xml.indexOf('name="PERSON"'));
});

test('groups: a relationship to a group ends on its box; one per relationship, none lost', () => {
  const xml = translate('erDiagram\n  subgraph G1\n    A ||--|| B : x\n  end\n  subgraph G2\n    C\n  end\n  G1 ||--|| G2 : links\n  G2 ||--|| A : y');
  assert.equal((xml.match(/<wps:cNvCnPr\/>/g) ?? []).length, 3);
  assert.ok(!xml.includes('name="G1"'), 'no entity box for a group name');
});

test('groups: an empty, cyclic or dangling group from a hand-built AST is drawn or dropped without throwing', () => {
  const xml = translateErDiagramToOoxml({
    entities: [{ id: 'A', attributes: [], group: 'nowhere' }, { id: 'B', attributes: [], group: 'X' }],
    relationships: [{ from: 'A', to: 'Y', fromCardinality: 'exactly-one', toCardinality: 'exactly-one', identifying: true }],
    groups: [
      { id: 'X', label: 'X', parent: 'Y' },
      { id: 'Y', label: 'Y', parent: 'X' },
      { id: 'E', label: 'Empty', fill: '"/><evil/>' },
    ],
  });
  assert.ok(xml.includes('>Empty<') && !xml.includes('evil'));
  assert.ok(xml.includes('name="A"') && xml.includes('name="B"'));
});

test('styling: fill, stroke and text colour of an entity; text contrasts with a dark fill', () => {
  const xml = translate('erDiagram\n  A {\n    int id\n  }\n  style A fill:#000080,stroke:#ff0000');
  assert.ok(xml.includes('<a:srgbClr val="000080"/>'));
  assert.ok(xml.includes('<a:srgbClr val="FF0000"/>'));
  assert.ok(/w:color w:val="FFFFFF"/.test(xml), 'white text on navy');
  const plain = translate('erDiagram\n  A {\n    int id\n  }');
  assert.ok(!plain.includes('000080'));
});

test('groups: a group no relationship crosses keeps its own direction; a crossed one follows the diagram', () => {
  const centreX = (xml: string, name: string): number => {
    const f = frameOf(xml, name);
    return f.x + f.w / 2;
  };
  const centreY = (xml: string, name: string): number => {
    const f = frameOf(xml, name);
    return f.y + f.h / 2;
  };
  // B1 runs right to left inside a top-to-bottom diagram: `I1 -- F1` puts F1 left of I1, on the same row.
  const own = translate('erDiagram\n  subgraph B1\n    direction RL\n    I1 ||--|| F1 : links\n  end\n  A ||--|| B1 : x');
  assert.ok(centreX(own, 'F1') < centreX(own, 'I1'));
  assert.equal(centreY(own, 'F1'), centreY(own, 'I1'));
  // The same group with a relationship crossing its border is laid out with the rest, top to bottom.
  const crossed = translate('erDiagram\n  subgraph B1\n    direction RL\n    I1 ||--|| F1 : links\n  end\n  A ||--|| F1 : x');
  assert.notEqual(centreY(crossed, 'F1'), centreY(crossed, 'I1'));
});

test('a relationship whose straight line would cross another entity follows the route around it, its label off that entity', () => {
  // Dagre puts ORDER between CUSTOMER and LINE-ITEM: a straight CUSTOMER–LINE-ITEM line ran through it, label included.
  // The `test:visual` fixture `er-diagram.mmd`, where this was seen in Word and LibreOffice.
  const xml = translate(`erDiagram
  CUSTOMER {
    int id PK
    string email UK
    string name
  }
  ORDER {
    int id PK
    int customer_id FK
    string status
  }
  LINE-ITEM {
    int id PK
    int order_id FK
    string product
  }
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ LINE-ITEM : contains
  CUSTOMER }|..|{ LINE-ITEM : "reviews"`);
  const segments = xml.split('prst="line"').length - 1;
  assert.ok(segments > 3, `expected the third relationship in several segments, got ${segments} segments in all`);
  const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  assert.ok(!overlap(frameOf(xml, 'reviews background'), frameOf(xml, 'ORDER')));
  // Markers stay at the two ends only: one start marker and one end marker for that relationship.
  assert.equal(xml.split('<a:headEnd type="triangle"').length - 1, 1);
});

test('two relationships between the same entities are both laid out and both labelled', () => {
  const xml = translate('erDiagram\n  A ||--o{ B : owns\n  A ||--o{ B : rents');
  assert.ok(xml.includes('name="owns background"'));
  assert.ok(xml.includes('name="rents background"'));
});

const place = (text: string) => layoutErDiagram(parseErDiagram(text).ast, () => ({ width: 100, height: 40 }), { labelPx: 11, fontWidth: 1 });
const apart = (a: Frame, b: Frame): boolean => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

test('two relationships between the same entities are side by side, on their boxes, their labels apart', () => {
  const placed = place('erDiagram\n  PERSON ||--o{ HOUSE : owns\n  HOUSE ||--o{ PERSON : "is lived in by"');
  const [one, two] = [placed.routes.get(0)!, placed.routes.get(1)!];
  assert.ok(one.shifted && two.shifted);
  assert.ok(Math.abs(one.path[0]!.x - two.path[1]!.x) >= 24, 'far enough apart for their markers');
  assert.ok(apart(one.label!, two.label!));
  const person = placed.entityFrames.get('PERSON')!;
  for (const p of [one.path[0]!, two.path[1]!]) {
    assert.ok(Math.abs(p.y - (person.y + person.height)) < 0.01 && p.x > person.x && p.x < person.x + person.width);
  }
});

test('a relationship from an entity to itself is a loop outside it, clear of its neighbours', () => {
  for (const [direction, side] of [['TB', 'right'], ['LR', 'bottom']] as const) {
    const placed = place(`erDiagram\n  direction ${direction}\n  A ||--o{ A : manages\n  A ||--|| B : x\n  A ||--|| C : y`);
    const loop = placed.routes.get(0)!;
    assert.equal(loop.loop, side);
    assert.equal(loop.path.length, 4);
    for (const f of placed.entityFrames.values()) assert.ok(apart(loop.label!, f), `${direction}: label off the boxes`);
    assert.ok(placed.extent.maxX + 24 >= loop.label!.x + loop.label!.width - 6);
    assert.ok(placed.extent.maxY + 24 >= loop.label!.y + loop.label!.height);
  }
});

test('an entity or a group named after a built-in property is placed like any other', () => {
  const xml = translate('erDiagram\n  subgraph constructor\n    __proto__ ||--o{ valueOf : x\n  end\n  subgraph __proto2__\n    toString\n  end');
  assert.ok(!xml.includes('NaN'));
  assert.match(xml, />__proto__</);
});
