import { test } from 'node:test';
import { carries, deleted, reports } from './edited-drawing.mjs';

/** A box deleted whole: its frame, known by what it says, and its texts. @param {string} frame @param {...string} names */
const boxGone = (frame, ...names) => deleted(frame, `${frame} title`, ...names);
/** The same for a state, which has no title band. @param {string} frame @param {...string} names */
const stateGone = (frame, ...names) => deleted(frame, ...names);

const CLASS = `classDiagram
  class Order {
    +id: int
    +total() Money
  }
  %% kept
  class Line["A line"]:::hot
  <<entity>> Line
  Line : +qty
  Order --> Line : has
  Line --> Product
  note for Line "Read me"
  style Line fill:#fff
  cssClass "Order,Line" hot
  classDef hot fill:#f00
`;

test('class: a class deleted in Word goes with everything that speaks of it alone', () => {
  carries(
    CLASS,
    `classDiagram
  class Order {
    +id: int
    +total() Money
  }
  %% kept
  class Product
  cssClass "Order" hot
  classDef hot fill:#f00
`,
    boxGone('A line', 'Line: class', 'Line: annotation', 'Line: attributes'),
    deleted('1: relation', '1: relation label', '2: relation', '1: note', '1: note line'),
  );
  // With its body; and one only a relation names, gone with that relation.
  const source = 'classDiagram\n  class A {\n    +x: int\n  }\n  class B\n  B --> C\n';
  carries(source, 'classDiagram\n  class B\n  B --> C\n', boxGone('A', 'A: class', 'A: attributes'));
  carries(source, 'classDiagram\n  class A {\n    +x: int\n  }\n  class B\n', boxGone('C', 'C: class'), deleted('1: relation'));
});

test('class: what is not a whole box deleted is reported', () => {
  const source = 'classDiagram\n  class A\n  class B\n  A --> B\n';
  reports(source, /the class "A" is deleted, but not the arrows or notes tied to it$/, boxGone('A', 'A: class'));
  reports('classDiagram\n  class A\n  class B\n  note for A "n"\n', /the class "A" is deleted, but not the arrows or notes tied to it$/, boxGone('A', 'A: class'));
  // Its frame stays: a text deleted, not a box.
  reports(source, /the class "A" is deleted$/, deleted('A: class'));
});

const STATE = `stateDiagram-v2
  [*] --> Idle
  Idle --> Busy : go
  state "Long name" as L
  state Group {
    x --> y : in
  }
  Busy : Working
  Busy --> L
  class Busy,L hot
  classDef hot fill:#f00
  note right of L : short
`;

test('state: a state deleted, alone or composite', () => {
  carries(
    STATE,
    STATE.replace('  Idle --> Busy : go\n', '').replace('  Busy : Working\n  Busy --> L\n', '').replace('Busy,L', 'L'),
    stateGone('Working', 'Busy: state'),
    deleted('2: transition', '2: transition label', '4: transition'),
  );
  carries(
    STATE,
    STATE.replace(/ {2}state Group \{[\s\S]*?\}\n/, ''),
    stateGone('Group', 'Group content', 'Group: state'),
    stateGone('x', 'x: state'),
    stateGone('y', 'y: state'),
    deleted('3: transition', '3: transition label'),
  );
  // Out of its composite, which stays; the state its transition alone named is declared there.
  carries(STATE, STATE.replace('x --> y : in', 'state x'), stateGone('y', 'y: state'), deleted('3: transition', '3: transition label'));
  reports(STATE, /the state "Group" is deleted, but not all the states inside it$/, stateGone('Group', 'Group content', 'Group: state'));
});

const ER = `erDiagram
  CUSTOMER ||--o{ ORDER : places
  CUSTOMER {
    string id PK "the key"
  }
  p[Person] ||--|| CUSTOMER : is
  style CUSTOMER fill:#fff
`;

test('ER: an entity deleted, the others keeping what its relations said of them', () => {
  carries(ER, 'erDiagram\n  ORDER\n  p["Person"]\n', boxGone('CUSTOMER', 'CUSTOMER: entity', 'CUSTOMER: attributes'), deleted('1: relation', '1: relation label', '2: relation', '2: relation label'));
  carries('erDiagram\n  ORDER ||--|{ LINE-ITEM : has\n  ORDER ||--|| BILL : for\n', 'erDiagram\n  LINE-ITEM\n  ORDER ||--|| BILL : for\n', deleted('1: relation', '1: relation label'));
});

test('PlantUML: a class, a state and an entity deleted', () => {
  const classes = '@startuml\nclass "An order" as Order <<entity>> {\n  {static} +id : int\n  --\n  +total()\n}\nOrder : +late\nclass Line\nOrder --> Line : has\n@enduml';
  carries(
    classes,
    '@startuml\nclass Line\n@enduml',
    boxGone('An order', 'Order: class', 'Order: annotation', 'Order: attributes', 'Order: methods'),
    deleted('1: relation', '1: relation label'),
  );
  const states = '@startuml\n[*] --> Idle\nstate Group {\n  state x\n  x --> y : in\n}\nBusy : works\nIdle --> Busy\n@enduml';
  carries(states, '@startuml\n[*] --> Idle\nstate Group {\n  state x\n  x --> y : in\n}\n@enduml', stateGone('Busy', 'Busy: state', 'Busy: description'), deleted('3: transition'));
  carries(
    states,
    '@startuml\n[*] --> Idle\nBusy : works\nIdle --> Busy\n@enduml',
    stateGone('Group', 'Group content', 'Group: state'),
    stateGone('x', 'x: state'),
    stateGone('y', 'y: state'),
    deleted('2: transition', '2: transition label'),
  );
  const entities = '@startuml\nentity A {\n  * id : int\n}\nentity B\nA ||--o{ B : has\nB ||--|| C\n@enduml';
  carries(entities, '@startuml\nentity B\nB ||--|| C\n@enduml', boxGone('A', 'A: entity', 'A: attributes'), deleted('1: relation', '1: relation label'));
});

test('sequence: a deleted message leaves the participants it alone named, in their columns', () => {
  const source = 'sequenceDiagram\n  A->>B: x\n  A->>C: y\n  C->>B: z\n';
  carries(source, source.replace('A->>B: x', 'participant A\n  participant B'), deleted('1: message', '1: message arrow'));
});
