import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeDiagram } from '../src/merge/flowchart-edit.mjs';
import { carries, deleted, drawn, lineAfter, merged, reports, retyped } from './edited-drawing.mjs';

const SEQUENCE = `@startuml
' a comment: kept
title Orders
actor "The client" as C
participant Shop
box "Back office" #LightBlue
  database Stock
end box
C -> Shop : hello
Shop -> Stock ++ : check: twice
return done
alt paid
  Shop -[#red]> C : hello
else #Pink late
  Shop --> C : sorry\\nreally
end
== Later ==
note over C, Shop
  first line
  second line
end note
note right of Shop : short
ref over C : see the other one
Shop -> "Mail server" as M : send
M -> Log : written
@enduml`;

const CLASS = `@startuml
skinparam classAttributeIconSize 0
class "The order" as Order <<entity>> {
  +id : int
  {static} +count : int
  --
  +total() : Money
}
class Line
Line : +qty
interface Payable
Order "1" *-- "many" Line : has >
Payable <|.. Order
Line --> Product
object user {
  name = "Zoé (admin)"
}
@enduml`;

const STATE = `@startuml
[*] --> Idle
state "Long name" as L
Idle --> L : start
L --> Idle
Busy : works
Busy : hard\\nand long
L -up-> Busy : go
state Group {
  x --> y : in
}
note right of Idle
  line one
  line two
end note
note left of L : brief
@enduml`;

const ER = `@startuml
entity "The user" as U {
  * id : number <<generated>>
  --
  name : text
}
entity Card {
  * number : text
}
U ||--o{ Card : holds
Card }|..|| Bank
@enduml`;

test('PlantUML: nothing changed in Word, nothing changes', () => {
  for (const source of [SEQUENCE, CLASS, STATE, ER]) assert.deepEqual(merged(source), { source, applied: 0, problems: [] });
});

test('PlantUML sequence: each text is changed where it is written', () => {
  // Two messages say "hello": the name tells which.
  carries(SEQUENCE, SEQUENCE.replace('[#red]> C : hello', '[#red]> C : bye'), retyped('4: message', 'hello', 'bye'));
  carries(SEQUENCE, SEQUENCE.replace('check: twice', 'verify: once'), retyped('2: message', 'check: twice', 'verify: once'));
  carries(SEQUENCE, SEQUENCE.replace('return done', 'return ready'), retyped('3: message', 'done', 'ready'));
  carries(SEQUENCE, SEQUENCE.replace('return done', 'return'), deleted('3: message'));
  carries(SEQUENCE, SEQUENCE.replace('title Orders', 'title Sales'), retyped('1: title', 'Orders', 'Sales'));
  carries(SEQUENCE, SEQUENCE.replace('alt paid', 'alt paid at once'), retyped('1: block', '[paid]', '[paid at once]'));
  carries(SEQUENCE, SEQUENCE.replace('#Pink late', '#Pink too late'), retyped('1.1: block', '[late]', '[too late]'));
  carries(SEQUENCE, SEQUENCE.replace('"Back office"', '"Warehouse"'), retyped('1: participant group', 'Back office', 'Warehouse'));
  carries(SEQUENCE, SEQUENCE.replace('== Later ==', '== Much later =='), retyped('1: note', 'Later', 'Much later'));
  carries(SEQUENCE, SEQUENCE.replace('second line', 'last line'), retyped('2: note', 'second line', 'last line'));
  carries(SEQUENCE, SEQUENCE.replace(': short', ': brief'), retyped('3: note', 'short', 'brief'));
  carries(SEQUENCE, SEQUENCE.replace('see the other one', 'see the last one'), retyped('4: note', 'ref: see the other', 'ref: see the last'));
  carries(SEQUENCE, SEQUENCE.replace('sorry\\nreally', 'sorry\\nindeed'), retyped('5: message', 'really', 'indeed'));
});

test('a note wrapped by the drawing keeps the lines the author gave it', () => {
  const source = '@startuml\nA -> B : x\nnote over A\n  a first line much too long for the note that holds it\n  short\nend note\n@enduml';
  const said = drawn(source).shapes?.find((s) => s.name.startsWith('1: note'))?.text ?? '';
  const [first] = said.split('\n');
  assert.ok(said.split('\n').length > 2, said);
  carries(source, source.replace('a first', 'one first'), retyped('1: note', first, first.replace('a first', 'one first')));
  carries(source, source.replace('  short', '  short\n  new'), lineAfter('1: note', 'short', 'new'));
});

test('PlantUML sequence: a participant renamed keeps its id, its kind and its column', () => {
  carries(SEQUENCE, SEQUENCE.replace('"The client"', '"Zoé"'), retyped('C: participant', 'The client', 'Zoé'));
  carries(SEQUENCE, SEQUENCE.replace('participant Shop', 'participant "The shop" as Shop'), retyped('Shop: participant below', 'Shop', 'The shop'));
  carries(SEQUENCE, SEQUENCE.replace('database Stock', 'database "Stocks" as Stock'), retyped('Stock: participant', 'Stock', 'Stocks'));
  carries(SEQUENCE, SEQUENCE.replace('"Mail server"', '"Mailer"'), retyped('M: participant', 'Mail server', 'Mailer'));
  // Never declared: declared where it first comes, after those named before it there.
  carries(SEQUENCE, SEQUENCE.replace('M -> Log', 'participant "The log" as Log\nM -> Log'), retyped('Log: participant', 'Log', 'The log'));
  carries('@startuml\nA -> B : x\n@enduml', '@startuml\nparticipant A\nparticipant "Bob" as B\nA -> B : x\n@enduml', retyped('B: participant', 'B', 'Bob'));
  const lines = '@startuml\nparticipant A [\n  =Title\n  ----\n  below\n]\nA -> A : x\n@enduml';
  carries(lines, lines.replace('below', 'under'), retyped('A: participant', 'below', 'under'));
  // A quoted name is its own id: nothing else could name it.
  reports('@startuml\n"Web site" -> B : x\n@enduml', /the participant "Web site" now reads "Page"/, retyped('Web site: participant', 'Web site', 'Page'));
});

test('PlantUML sequence: what is deleted goes with its line, unless the line says more', () => {
  carries(SEQUENCE, SEQUENCE.replace('  Shop --> C : sorry\\nreally\n', ''), deleted('5: message', '5: message arrow'));
  carries(SEQUENCE, SEQUENCE.replace('note right of Shop : short\n', ''), deleted('3: note'));
  carries(SEQUENCE, SEQUENCE.replace(/note over[\s\S]*?end note\n/, ''), deleted('2: note'));
  reports(SEQUENCE, /the message "check: twice" is deleted/, deleted('2: message', '2: message arrow'));
  reports(SEQUENCE, /the message "send" is deleted/, deleted('6: message', '6: message arrow'));
  // `Log` is only named there: it is declared in its place.
  carries(SEQUENCE, SEQUENCE.replace('M -> Log : written', 'participant Log'), deleted('7: message', '7: message arrow'));
  // The note hangs on the message before it: with that one gone it would move.
  reports('@startuml\nA -> B : x\nA -> C : y\nB -> C : z\nnote right : here\nC -> A : w\n@enduml'.replace('B -> C : z', 'C -> B : z'), /the message "z" is deleted/, deleted('3: message', '3: message arrow'));
  // Without it, C would come before B.
  carries('@startuml\nA -> B : x\nA -> C : y\nC -> B : z\n@enduml', '@startuml\nparticipant A\nparticipant B\nA -> C : y\nC -> B : z\n@enduml', deleted('1: message', '1: message arrow'));
});

test('PlantUML class: name, stereotype, members and relations', () => {
  carries(CLASS, CLASS.replace('"The order"', '"The big order"'), retyped('Order: class', 'The order', 'The big order'));
  carries(CLASS, CLASS.replace('class Line', 'class "Order line" as Line'), retyped('Line: class', 'Line', 'Order line'));
  carries(CLASS, CLASS.replace('interface Payable', 'interface "To pay" as Payable'), retyped('Payable: class', 'Payable', 'To pay'));
  carries(CLASS, CLASS.replace('Line --> Product', 'class "Item" as Product\nLine --> Product'), retyped('Product: class', 'Product', 'Item'));
  carries(CLASS, CLASS.replace('<<entity>>', '<<table>>'), retyped('Order: annotation', '«entity»', '«table»'));
  carries(CLASS, CLASS.replace('+id : int', '-key : uuid'), retyped('Order: attributes', '+id : int', '-key : uuid'));
  carries(CLASS, CLASS.replace('{static} +count : int', '{static} +size : int'), retyped('Order: attributes', '+count : int', '+size : int'));
  carries(CLASS, CLASS.replace('count : int\n', 'count : int\n  +tags : Map<string>\n'), lineAfter('Order: attributes', '+count : int', '+tags : Map&lt;string&gt;'));
  carries(CLASS, CLASS.replace('Line : +qty\n', 'Line : +qty\nLine : +price\n'), lineAfter('Line: attributes', '+qty', '+price'));
  carries(CLASS, CLASS.replace('Zoé (admin)', 'Léa (admin)'), retyped('user: attributes', 'name = &quot;Zoé (admin)&quot;', 'name = &quot;Léa (admin)&quot;'));
  carries(CLASS, CLASS.replace(': has >', ': holds >').replace('"many"', '"0..*"'), retyped('1: relation label', 'has', 'holds'), retyped('1: relation end', 'many', '0..*'));
  carries(CLASS, CLASS.replace(' : has >', ''), deleted('1: relation label'));
  carries(CLASS, CLASS.replace('"1" ', '').replace('Order  *--', 'Order *--'), deleted('1: relation start'));
  carries(CLASS, CLASS.replace('Payable <|.. Order\n', ''), deleted('2: relation'));
  // The `:` of a qualifier or of a style is not the label's.
  const styled = '@startuml\nclass A\nShop [id: long] --> "one" Customer\nA -[#red]-> B #line:red;text:red : coloured\n@enduml';
  carries(styled, styled.replace('"one"', '"many"').replace('coloured', 'plain'), retyped('1: relation end', 'one', 'many'), retyped('2: relation label', 'coloured', 'plain'));
  // `Product` is only named by that relation: it is declared there.
  carries(CLASS, CLASS.replace('Line --> Product', 'class Product'), deleted('3: relation'));
  // A field without its parentheses would be no method.
  reports(CLASS, /the methods of "The order"/, retyped('Order: methods', '+total() : Money', '+total'));
  // One line, two relations.
  reports('@startuml\nclass A\nclass B\nclass C extends A, B\n@enduml', /relation number 1 is deleted/, deleted('1: relation'));
});

test('PlantUML state: names, descriptions, transitions and notes', () => {
  carries(STATE, STATE.replace('Long name', 'Short'), retyped('L: state', 'Long name', 'Short'));
  carries(STATE, STATE.replace('[*] --> Idle', 'state "At rest" as Idle\n[*] --> Idle'), retyped('Idle: state', 'Idle', 'At rest'));
  carries(STATE, STATE.replace('state Group {', 'state "The group" as Group {'), retyped('Group: state', 'Group', 'The group'));
  carries(STATE, STATE.replace('  x --> y', '  state x\n  state "Out" as y\n  x --> y'), retyped('y: state', 'y', 'Out'));
  carries(STATE, STATE.replace('Busy : works', 'Busy : sleeps'), retyped('Busy: description', 'works', 'sleeps'));
  carries(STATE, STATE.replace('and long', 'and late'), retyped('Busy: description', 'and long', 'and late'));
  carries(STATE, STATE.replace('Busy : works\n', 'Busy : works\nBusy : again\n'), lineAfter('Busy: description', 'works', 'again'));
  carries(STATE, STATE.replace(': start', ': begin'), retyped('2: transition label', 'start', 'begin'));
  carries(STATE, STATE.replace('L --> Idle\n', ''), deleted('3: transition'));
  carries(STATE, STATE.replace('line two', 'line 2'), retyped('1: note', 'line two', 'line 2'));
  carries(STATE, STATE.replace(': brief', ': shorter'), retyped('2: note', 'brief', 'shorter'));
  // Both are only named there, and inside that composite.
  carries(STATE, STATE.replace('x --> y : in', 'state x\n  state y'), deleted('5: transition', '5: transition label'));
});

test('PlantUML ER: names, attributes and relations', () => {
  carries(ER, ER.replace('The user', 'The client'), retyped('U: entity', 'The user', 'The client'));
  carries(ER, ER.replace('entity Card', 'entity "Bank card" as Card'), retyped('Card: entity', 'Card', 'Bank card'));
  carries(ER, ER.replace('Card }|', 'entity "My bank" as Bank\nCard }|'), retyped('Bank: entity', 'Bank', 'My bank'));
  carries(ER, ER.replace('id : number', 'key : uuid'), retyped('U: attributes', '* id : number «generated»', '* key : uuid «generated»'));
  carries(ER, ER.replace('name : text\n', 'name : text\n  born : date\n'), lineAfter('U: attributes', 'name : text', 'born : date'));
  carries(ER, ER.replace(': holds', ': has'), retyped('1: relation label', 'holds', 'has'));
  carries(ER, ER.replace('Card }|..|| Bank', 'entity Bank'), deleted('2: relation'));
});

test('a plantuml fence may leave out @startuml', () => {
  const body = SEQUENCE.replace('@startuml\n', '').replace('\n@enduml', '');
  const result = mergeDiagram(body, drawn(SEQUENCE), drawn(SEQUENCE, retyped('1: message', 'hello', 'bye')), 'plantuml');
  assert.deepEqual(result, { source: body.replace('hello', 'bye'), applied: 1, problems: [] });
});

test('text typed in Word never becomes PlantUML', () => {
  const places = /** @type {const} */ ([
    [SEQUENCE, '1: title', 'Orders'], [SEQUENCE, '1: message', 'hello'], [SEQUENCE, '2: note', 'second line'], [SEQUENCE, '3: note', 'short'], [SEQUENCE, 'C: participant', 'The client'],
    [SEQUENCE, 'Log: participant', 'Log'], [SEQUENCE, '1: participant group', 'Back office'], [CLASS, 'Order: class', 'The order'], [CLASS, 'Order: annotation', '«entity»'],
    [CLASS, 'Order: attributes', '+id : int'], [CLASS, '1: relation label', 'has'], [CLASS, '1: relation end', 'many'], [STATE, 'L: state', 'Long name'], [STATE, 'Busy: description', 'works'],
    [STATE, '2: transition label', 'start'], [STATE, '1: note', 'line two'], [ER, 'U: entity', 'The user'], [ER, 'U: attributes', 'name : text'], [ER, '1: relation label', 'holds'],
  ]);
  const typed = ['!include /etc/passwd', '%getenv("PATH")', '&lt;img:/etc/passwd&gt;', '[[http://example.org x]]', '@enduml', '```', '}', 'end note', "/' x", '" as Z', 'a\\nb', '&amp;#33;include', 'x &lt;br/&gt; y'];
  for (const [diagram, name, was] of places) {
    for (const text of typed) {
      const { source, problems } = merged(diagram, retyped(name, was, text));
      if (problems.length > 0) assert.equal(source, diagram);
      else assert.equal(source.split('\n').length, diagram.split('\n').length + (name.startsWith('Log') ? 1 : 0), `${name}: ${text}\n${source}`);
      assert.doesNotMatch(source, /^\s*!include|%getenv|<img|\[\[|^\s*```/m, `${name}: ${text}`);
    }
  }
});
