import { test } from 'node:test';
import { arrowAdded, boxAdded, carries, reports } from './edited-drawing.mjs';

const STATE = 'stateDiagram-v2\n  %% kept\n  [*] --> Idle\n  Idle --> Busy : go\n';
const CLASS = 'classDiagram\n  class Order["The order"] {\n    +id: int\n  }\n  Order --> Line : has\n';
const ER = 'erDiagram\n  A ||--o{ B : has\n';
const uml = (body) => `@startuml\n${body}@enduml\n`;

test('a box added is declared at the end, with an id from its text', () => {
  carries(STATE, `${STATE}  state "On hold" as on_hold\n`, boxAdded(900, 'On hold'));
  carries(CLASS, `${CLASS}  class invoice["Invoice"]\n`, boxAdded(900, 'Invoice'));
  carries(ER, `${ER}  invoice["Invoice"]\n`, boxAdded(900, 'Invoice'));
  carries(STATE, `${STATE}  state "Note" as box_note\n`, boxAdded(900, 'Note'));
  carries(uml('[*] --> Idle\nIdle --> Busy : go\n'), uml('[*] --> Idle\nIdle --> Busy : go\nstate "On hold" as on_hold\n'), boxAdded(900, 'On hold'));
  carries(uml('class Order\nOrder --> Line : has\n'), uml('class Order\nOrder --> Line : has\nclass "Invoice" as invoice\n'), boxAdded(900, 'Invoice'));
});

test('an arrow attached at both ends says what it joins, whichever shape of the box it is attached to', () => {
  carries(STATE, `${STATE}  Busy --> Idle\n`, arrowAdded('Busy: state', 'Idle'));
  carries(STATE, `${STATE}  Idle --> Busy\n`, arrowAdded('Busy', 'Idle', { head: 'triangle', tail: '' }));
  carries(CLASS, `${CLASS}  Line --> Order\n`, arrowAdded('Line title', 'Order: attributes'));
  carries(CLASS, `${CLASS}  Line .. Order\n`, arrowAdded('Line', 'The order', { tail: '', dashed: true }));
  carries(uml('[*] --> Idle\nIdle --> Busy : go\n'), uml('[*] --> Idle\nIdle --> Busy : go\nBusy --> Idle\n'), arrowAdded('Busy', 'Idle'));
});

test('a box and the arrow that joins it', () => {
  carries(STATE, `${STATE}  state "On hold" as on_hold\n  Busy --> on_hold\n`, boxAdded(900, 'On hold'), arrowAdded('Busy', 900));
  carries(CLASS, `${CLASS}  class invoice["Invoice"]\n  Order --> invoice\n`, boxAdded(900, 'Invoice'), arrowAdded('The order', 900));
});

test('what the drawing does not say enough about is reported, and nothing written', () => {
  reports(STATE, /a line between "Busy" and "Idle" is added/, arrowAdded('Busy', 'Idle', { tail: '' }));
  reports(ER, /a line between "B" and "A" is added/, arrowAdded('B', 'A'));
  reports(STATE, /a line is added/, arrowAdded('Busy', 'Shape 4'));
  reports(STATE, /a line is added/, arrowAdded('Busy', 12345));
  reports('sequenceDiagram\n  A->>B: x\n', /a box "New" is added/, boxAdded(900, 'New'));
  // A composite state's frame holds the texts of several.
  reports('stateDiagram-v2\n  state G {\n    a --> b\n  }\n  c --> G\n', /a line is added/, arrowAdded('c', 'G'));
  // A text without a frame may be the label of something.
  reports(STATE, /a box "loose" is added/, (xml) => boxAdded(900, 'loose')(xml).replace(/<a:ln><a:solidFill><a:srgbClr val="000000"\/><\/a:solidFill><\/a:ln>(?=<\/wps:spPr><wps:txbx><w:txbxContent><w:p><w:r><w:t>loose)/, '<a:ln><a:noFill/></a:ln>'));
});
