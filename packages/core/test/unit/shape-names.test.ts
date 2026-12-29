import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDiagram } from '../../src/render-diagram.js';
import { ShapeNames } from '../../src/translator/shape-names.js';

/** The names of the shapes that say which element they draw, in drawing order. */
const named = (source: string): string[] =>
  [...renderDiagram(source, { smartArt: false }).fragment.matchAll(/<wps:cNvPr id="\d+" name="([^"]*: [^"]*)"/g)].map((m) => m[1]!);

test('a sequence names its messages, notes and blocks in source order, and both heads of a participant', () => {
  const names = named('sequenceDiagram\n  autonumber\n  participant A as Alice\n  A->>B: Hi\n  alt ok\n    B->>B: think\n  else no\n    B-->>A: bye\n  end\n  Note over A: n');
  for (const name of ['1: message', '1: message arrow', '1: message number', '2: message', '3: message', '1: block', '1.1: block', '1: note', 'A: participant', 'A: participant below', 'A: lifeline']) {
    assert.ok(names.includes(name), `${name} in ${names.join(' | ')}`);
  }
  assert.equal(names.filter((n) => n === '2: message arrow').length, 3, 'the three segments of a self-message');
});

test('blocks are numbered as they open, not as they close', () => {
  const xml = renderDiagram('sequenceDiagram\n  loop outer\n    opt inner\n      A->>B: x\n    end\n  end', { smartArt: false }).fragment;
  assert.match(xml, /name="1: block"[\s\S]*?\[outer\]/);
  assert.match(xml.slice(xml.indexOf('name="2: block"')), /^name="2: block"(?:(?!<\/wps:wsp>)[\s\S])*\[inner\]/);
});

test('class, state and ER drawings name boxes by id and lines by number', () => {
  const classes = named('classDiagram\n  class Order["The order"] {\n    +id\n    +total()\n  }\n  Order "1" --> "*" Line : has\n  note for Order "n"');
  for (const name of ['Order: class', 'Order: attributes', 'Order: methods', '1: relation', '1: relation label', '1: relation start', '1: relation end', '1: note']) assert.ok(classes.includes(name), name);
  const states = named('stateDiagram-v2\n  [*] --> S\n  S --> T : go\n  state C {\n    a --> b\n  }');
  for (const name of ['S: state', 'C: state', '1: transition', '2: transition label']) assert.ok(states.includes(name), name);
  const er = named('erDiagram\n  A ||--o{ B : has\n  A {\n    string id PK\n  }');
  for (const name of ['A: entity', 'A: attributes', '1: relation', '1: relation label']) assert.ok(er.includes(name), name);
});

test('an id that holds XML is escaped in the name, and a label keeps its frame inside the canvas', () => {
  const { fragment } = renderDiagram('erDiagram\n  "a<b & \'c\'" ||--|| B : x', { smartArt: false });
  assert.ok(fragment.includes('name="a&lt;b &amp; &apos;c&apos;: entity"'), fragment.match(/name="a[^"]*"/)?.[0]);
  assert.equal(new ShapeNames().write('<wps:cNvPr id="1" name="Label 1"/>'), '<wps:cNvPr id="1" name="Label 1"/>');
  // The frame of a text is widened, then brought back in: naming must come after.
  const xml = renderDiagram('sequenceDiagram\n  A->>B: hello', { smartArt: false }).fragment;
  const width = Number(/<wp:extent cx="(\d+)"/.exec(xml)![1]);
  for (const m of xml.matchAll(/name="[^"]*: [^"]*"[\s\S]*?<a:off x="(-?\d+)" y="-?\d+"\/><a:ext cx="(\d+)"/g)) {
    assert.ok(Number(m[1]) >= 0 && Number(m[1]) + Number(m[2]) <= width, m[0].slice(0, 40));
  }
});
