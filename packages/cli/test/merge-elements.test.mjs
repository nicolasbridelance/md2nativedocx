import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDiagram } from '@md2nativedocx/core';
import { saysTheSame } from '../src/merge/element-edit.mjs';
import { mergeDiagram } from '../src/merge/flowchart-edit.mjs';
import { canvasShapes } from '../src/word/word-flowchart.mjs';

/** A diagram as drawn in Word, its XML edited. @param {string} source @param {(xml: string) => string} [edit] */
const drawn = (source, edit = (xml) => xml) => {
  const xml = edit(renderDiagram(source, { smartArt: false }).fragment);
  return { kind: /** @type {const} */ ('other'), exact: xml.replace(/<[^>]*>/g, ''), shapes: canvasShapes(xml, new Map()) };
};
/** The shape with a name. @param {string} xml @param {string} name @param {(shape: string) => string} edit */
const onShape = (xml, name, edit) => {
  let met = 0;
  const out = xml.replace(/<wps:wsp>[\s\S]*?<\/wps:wsp>/g, (shape) => (shape.includes(`name="${name}"`) ? (met++, edit(shape)) : shape));
  assert.ok(met > 0, `no shape named ${name}`);
  return out;
};
/** A shape's text retyped. @param {string} name @param {string} was @param {string} now */
const retyped = (name, was, now) => (/** @type {string} */ xml) =>
  onShape(xml, name, (shape) => {
    assert.ok(shape.includes(`>${was}<`), `${name} does not say ${was}`);
    return shape.replace(`>${was}<`, `>${now}<`);
  });
/** Shapes deleted. @param {string[]} names */
const deleted = (...names) => (/** @type {string} */ xml) => names.reduce((out, name) => onShape(out, name, () => ''), xml);
/** A line added under another in a list. @param {string} name @param {string} after @param {string} line */
const lineAfter = (name, after, line) => (/** @type {string} */ xml) =>
  onShape(xml, name, (shape) => shape.replace(new RegExp(`<w:p>(?:(?!</w:p>)[\\s\\S])*>${after.replace(/[+()*?[\]]/g, '\\$&')}<[\\s\\S]*?</w:p>`), (p) => p + p.replace(`>${after}<`, `>${line}<`)));

/**
 * The source once merged; checked as `mergeWordEdits` does, by drawing it again.
 * @param {string} source @param {...(xml: string) => string} edits
 */
function merged(source, ...edits) {
  const theirs = drawn(source, (xml) => edits.reduce((out, edit) => edit(out), xml));
  const result = mergeDiagram(source, drawn(source), theirs);
  if (result.problems.length === 0) assert.ok(saysTheSame(/** @type {any} */ (drawn(result.source).shapes), /** @type {any} */ (theirs.shapes)), `not what Word says:\n${result.source}`);
  return result;
}
/** @param {string} source @param {string} expected @param {...(xml: string) => string} edits */
function carries(source, expected, ...edits) {
  const { source: out, problems } = merged(source, ...edits);
  assert.deepEqual(problems, []);
  assert.equal(out, expected);
}
/** @param {string} source @param {RegExp} says @param {...(xml: string) => string} edits */
function reports(source, says, ...edits) {
  const { source: out, problems } = merged(source, ...edits);
  assert.equal(out, source);
  assert.equal(problems.length, 1, problems.join(' | '));
  assert.match(problems[0], says);
}

const SEQUENCE = `%% kept
sequenceDiagram
  title Orders
  autonumber
  participant A as Alice
  participant B
  A->>B: Hello<br/>there %% kept too
  loop every day
    B->>+C: check; C-->>-B: done
  end
  alt paid
    A->>A: think
  else late
    B--xA: no
  end
  Note over A,B: first note
  A->>B: Hello
`;

const CLASS = `classDiagram
  direction LR
  class Order["The order"] {
    <<entity>>
    +id: int
    +List~int~ lines
    +total() Money
  }
  class Line
  Line : +qty
  Order "1" *-- "many" Line : has
  Line --> Product
  note for Order "Read me"
`;

const STATE = `stateDiagram-v2
  [*] --> Idle
  state "Long name" as L
  Idle --> L : start
  L --> Idle
  Busy : Working hard
  L --> Busy : go
  state Group {
    x --> y : in
  }
  note right of Idle
    line one
    line two
  end note
  note left of L : short
`;

const ER = `erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ LINE : "is made of"
  CUSTOMER {
    string id PK "the key"
    string name
  }
  p[Person] ||--|| CUSTOMER : is
`;

test('nothing changed in Word: nothing changes', () => {
  for (const source of [SEQUENCE, CLASS, STATE, ER]) assert.deepEqual(merged(source), { source, applied: 0, problems: [] });
});

test('sequence: each text is changed where it is written', () => {
  // Two messages say "Hello": the name tells which.
  carries(SEQUENCE, SEQUENCE.replace(/Hello\n$/, 'Bye#58; all#59; done\n'), retyped('6: message', 'Hello', 'Bye: all; done'));
  carries(SEQUENCE, SEQUENCE.replace('check;', 'verify;'), retyped('2: message', 'check', 'verify'));
  carries(SEQUENCE, SEQUENCE.replace('title Orders', 'title Sales'), retyped('1: title', 'Orders', 'Sales'));
  carries(SEQUENCE, SEQUENCE.replace('first note', 'other note'), retyped('1: note', 'first note', 'other note'));
  carries(SEQUENCE, SEQUENCE.replace('every day', 'weekly'), retyped('1: block', '[every day]', '[weekly]'));
  carries(SEQUENCE, SEQUENCE.replace('else late', 'else too late'), retyped('2.1: block', '[late]', 'too late'));
});

test('sequence: a participant renamed on one of its two boxes, or on both', () => {
  carries(SEQUENCE, SEQUENCE.replace('as Alice', 'as Zoé'), retyped('A: participant', 'Alice', 'Zoé'));
  carries(SEQUENCE, SEQUENCE.replace('as Alice', 'as Zoé'), retyped('A: participant below', 'Alice', 'Zoé'));
  carries(SEQUENCE, SEQUENCE.replace('participant B\n', 'participant B as Bob\n'), retyped('B: participant', 'B', 'Bob'), retyped('B: participant below', 'B', 'Bob'));
  reports(SEQUENCE, /two boxes of the participant "Alice" now read "Zoé" and "Léa"/, retyped('A: participant', 'Alice', 'Zoé'), retyped('A: participant below', 'Alice', 'Léa'));
  // Never declared: declared where it first comes, the columns keeping their order.
  carries('sequenceDiagram\n  A->>B: x\n', 'sequenceDiagram\n  participant A\n  participant B as Bob\n  A->>B: x\n', retyped('B: participant', 'B', 'Bob'));
});

test('sequence: a deleted message goes with its line, and those after it are numbered again', () => {
  carries(SEQUENCE, SEQUENCE.replace('    B--xA: no\n', ''), deleted('5: message', '5: message arrow', '5: message number'));
  carries(
    SEQUENCE,
    SEQUENCE.replace('    A->>A: think\n', '').replace(/Hello\n$/, 'Bye\n'),
    deleted('4: message', '4: message arrow', '4: message number'),
    retyped('6: message', 'Hello', 'Bye'),
  );
  carries(SEQUENCE, SEQUENCE.replace('  Note over A,B: first note\n', ''), (xml) => deleted('1: note')(xml).replace(/<wps:wsp>(?:(?!<\/wps:wsp>)[\s\S])*name="Note"[\s\S]*?<\/wps:wsp>/, ''));
});

test('sequence: what the source cannot take is said, and nothing else touched', () => {
  reports(SEQUENCE, /the arrow of the message "no" is deleted/, deleted('5: message arrow'));
  // Its `+` opens an activation: the line says more than the message.
  reports(SEQUENCE, /the message "check" is deleted/, deleted('2: message', '2: message arrow', '2: message number'));
  reports(SEQUENCE, /a line is added/, (xml) => xml.replace('</wpc:wpc>', '<wps:wsp><wps:cNvPr id="900" name="Straight Connector 4"/><wps:cNvCnPr/><wps:spPr/><wps:bodyPr/></wps:wsp></wpc:wpc>'));
  reports(SEQUENCE, /lifeline of "Alice" is deleted/, deleted('A: lifeline'));
});

test('class: name, members, relations and notes', () => {
  carries(CLASS, CLASS.replace('The order', "The client's order"), retyped('Order: class', 'The order', "The client's order"));
  carries(CLASS, CLASS.replace('class Line\n', 'class Line["Order line"]\n'), retyped('Line: class', 'Line', 'Order line'));
  carries(CLASS, `${CLASS}  class Product["Item"]\n`, retyped('Product: class', 'Product', 'Item'));
  carries(CLASS, CLASS.replace('<<entity>>', '<<table>>'), retyped('Order: annotation', '«entity»', '«table»'));
  carries(CLASS, CLASS.replace('+id: int', '-key: uuid'), retyped('Order: attributes', '+id: int', '-key: uuid'));
  carries(CLASS, CLASS.replace('List~int~ lines\n', 'List~int~ lines\n    +Map~string~ tags\n'), lineAfter('Order: attributes', '+List&lt;int&gt; lines', '+Map&lt;string&gt; tags'));
  carries(CLASS, CLASS.replace('Line : +qty\n', 'Line : +qty\n  Line : +price\n'), lineAfter('Line: attributes', '+qty', '+price'));
  carries(CLASS, CLASS.replace(': has', ': holds').replace('"many"', '"0..*"'), retyped('1: relation label', 'has', 'holds'), retyped('1: relation end', 'many', '0..*'));
  carries(CLASS, CLASS.replace(' : has', ''), deleted('1: relation label'));
  carries(CLASS, CLASS.replace('  Order "1" *-- "many" Line : has\n', ''), deleted('1: relation', '1: relation label', '1: relation start', '1: relation end'));
  carries(CLASS, CLASS.replace('Read me', 'Read #quot;this#quot;'), retyped('1: note', 'Read me', 'Read "this"'));
});

test('class: a change that would make another class appear, vanish or move is reported', () => {
  // `Product` is only named by that relation.
  reports(CLASS, /relation number 2 is deleted/, deleted('2: relation'));
  reports(CLASS, /the methods of "The order"/, retyped('Order: methods', '+total() Money', '+total'));
  reports(CLASS, /the class "Line" is deleted/, deleted('Line: class'));
});

test('state: names, transitions and notes', () => {
  carries(STATE, STATE.replace('Long name', 'Short'), retyped('L: state', 'Long name', 'Short'));
  carries(STATE, STATE.replace('Working hard', 'Resting'), retyped('Busy: state', 'Working hard', 'Resting'));
  carries(STATE, `${STATE}  Idle : At rest\n`, retyped('Idle: state', 'Idle', 'At rest'));
  carries(STATE, STATE.replace('state Group {', 'state "The group" as Group {'), retyped('Group: state', 'Group', 'The group'));
  carries(STATE, STATE.replace(': start', ': begin'), retyped('2: transition label', 'start', 'begin'));
  carries(STATE, STATE.replace('  L --> Idle\n', ''), deleted('3: transition'));
  carries(STATE, STATE.replace('line two', 'line 2'), retyped('1: note', 'line two', 'line 2'));
  carries(STATE, STATE.replace(': short', ': brief'), retyped('2: note', 'short', 'brief'));
  reports(STATE, /the arrow of the transition "go" is deleted/, deleted('4: transition'));
});

test('ER: names, attributes with their comment, relations', () => {
  carries(ER, ER.replace('CUSTOMER {', 'CUSTOMER["The client"] {'), retyped('CUSTOMER: entity', 'CUSTOMER', 'The client'));
  carries(ER, `${ER}  LINE["Order line"]\n`, retyped('LINE: entity', 'LINE', 'Order line'));
  carries(ER, ER.replace('p[Person]', 'p["User"]'), retyped('p: entity', 'Person', 'User'));
  carries(ER, ER.replace('string id PK', 'uuid key PK'), retyped('CUSTOMER: attributes', 'PK string id', 'PK uuid key'));
  carries(ER, ER.replace('string name\n', 'string name\n    date born\n'), lineAfter('CUSTOMER: attributes', 'string name', 'date born'));
  carries(ER, ER.replace(': places', ': "sends in"').replace('is made of', 'holds'), retyped('1: relation label', 'places', 'sends in'), retyped('2: relation label', 'is made of', 'holds'));
  reports(ER, /the attributes of "CUSTOMER": "string name" is gone, "a name of three words" is new/, retyped('CUSTOMER: attributes', 'string name', 'a name of three words'));
});

test('text typed in Word never becomes Mermaid', () => {
  const evil = 'x; B->>A: y &lt;br/&gt; %% z #35; "q" #';
  const { source, problems } = merged(SEQUENCE, retyped('6: message', 'Hello', evil));
  assert.deepEqual(problems, []);
  assert.equal(source.split('\n').length, SEQUENCE.split('\n').length);
  for (const [diagram, name, was] of /** @type {const} */ ([[CLASS, '1: relation label', 'has'], [CLASS, '1: note', 'Read me'], [STATE, '2: transition label', 'start'], [STATE, 'L: state', 'Long name'], [ER, '2: relation label', 'is made of'], [ER, 'p: entity', 'Person'], [CLASS, 'Order: class', 'The order']])) {
    const result = merged(diagram, retyped(name, was, '}"] end; [*] --&gt; Z : &lt;b&gt;#quot;'));
    assert.ok(result.problems.length === 1 ? result.source === diagram : result.source.split('\n').length === diagram.split('\n').length, result.source);
  }
});

test('a drawing made before the shapes had names is compared by its texts, one of PlantUML reported by element', () => {
  const old = drawn(SEQUENCE, (xml) => xml.replace(/name="[^"]*: [^"]*"/g, 'name="Label 1"').replace('>Hello<', '>Bye<'));
  assert.match(mergeDiagram(SEQUENCE, drawn(SEQUENCE), { ...old, shapes: undefined }).problems[0], /it now reads/);
  const uml = '@startuml\nA -> B : hello\n@enduml';
  assert.deepEqual(merged(uml, retyped('1: message', 'hello', 'bye')), { source: uml, applied: 0, problems: ['the message "hello" now reads "bye"'] });
});
