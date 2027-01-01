import { test } from 'node:test';
import { boxAdded, carries, deleted, lineDrawn, reports, retyped, textDrawn } from './edited-drawing.mjs';

const ABC = 'sequenceDiagram\n  %% kept\n  participant A as Ann\n  participant B as Bob\n  A->>B: one\n  B-->>A: two\n';
const uml = (body) => `@startuml\n${body}@enduml\n`;
/** An arrow between two lifelines, halfway between two shapes. */
const between = (from, to, above, below, how) => {
  const [a, b] = [from, to].map((end) => (typeof end === 'number' ? end : `${end}: lifeline`));
  return lineDrawn({ from: a, to: b, above, below, ...how });
};

test('a message is added where its arrow is', () => {
  carries(ABC, ABC.replace('one\n', 'one\n  B->>A: new\n'), between('B', 'A', '1: message arrow', '2: message arrow'), textDrawn('new'));
  carries(ABC, ABC.replace('  A->>B: one', '  A->>B:\n  A->>B: one'), between('A', 'B', 'A: participant', '1: message arrow'));
  carries(ABC, `${ABC.trimEnd()}\n  A-->>B:\n`, between('A', 'B', '2: message arrow', 'A: participant below', { dashed: true }));
  carries(ABC, `${ABC.trimEnd()}\n  A<<->>B: both; #35;1\n`.replace('both; #35;1', 'both#59; #35;1'), between('A', 'B', '2: message arrow', 'A: participant below', { head: 'triangle' }), textDrawn('both; #1'));
  const plain = uml('A -> B : one\nB --> A : two\n');
  carries(plain, plain.replace('one\n', 'one\nB -> A : new\n'), between('B', 'A', '1: message arrow', '2: message arrow'), textDrawn('new'));
  carries(plain, plain.replace('one\n', 'one\nB --> A\n'), between('B', 'A', '1: message arrow', '2: message arrow', { dashed: true }));
});

test('the head says who receives, whichever end was drawn first and however Word turned the line', () => {
  const after = ABC.replace('one\n', 'one\n  B->>A:\n');
  carries(ABC, after, between('A', 'B', '1: message arrow', '2: message arrow', { head: 'triangle', tail: '' }));
  carries(ABC, after, between('B', 'A', '1: message arrow', '2: message arrow', { turned: true }));
});

const BLOCKS = 'sequenceDiagram\n  A->>B: ask\n  alt yes\n    B-->>A: ok\n  else no\n    Note over A: sad\n  end\n  A->>B: bye\n';
test('in, before and after a block, a divider or a note', () => {
  const put = (after, line) => BLOCKS.replace(after, `${after}\n${line}`);
  carries(BLOCKS, put('ask', '  A->>B:'), between('A', 'B', '1: message arrow', '1: block kind'));
  carries(BLOCKS, put('alt yes', '    A->>B:'), between('A', 'B', '1: block kind', '2: message arrow'));
  carries(BLOCKS, put(': ok', '    A->>B:'), between('A', 'B', '2: message arrow', '1.1: block'));
  carries(BLOCKS, put('else no', '    A->>B:'), between('A', 'B', '1.1: block', '1: note'));
  carries(BLOCKS, put('\n  end', '  A->>B:'), between('A', 'B', '3: message', '3: message arrow'));
});

test('several at once, with what is renamed and deleted', () => {
  const two = [between('A', 'B', '1: message arrow', '2: message arrow', { part: 0.3 }), between('B', 'A', '1: message arrow', '2: message arrow', { part: 0.7, id: 951 })];
  carries(ABC, ABC.replace('one\n', 'one\n  A->>B:\n  B->>A:\n'), ...two);
  carries(ABC, ABC.replace('one\n', 'first\n  A->>B:\n  B->>A:\n'), ...two, retyped('1: message', 'one', 'first'));
  carries(ABC, ABC.replace('  A->>B: one\n', '').replace('two\n', 'two\n  A->>B:\n').trimEnd() + '\n', between('A', 'B', '2: message arrow', 'A: participant below'), deleted('1: message arrow', '1: message'));
});

const beside = (id, text) => boxAdded(id, text, { x: 3000000, y: 100000, w: 800000, h: 300000 });
test('a participant is added as the last column, with the messages that join it', () => {
  carries(ABC, ABC.replace('as Bob\n', 'as Bob\n  participant the_bank as The bank\n'), beside(900, 'The bank'));
  carries(ABC, ABC.replace('as Bob\n', 'as Bob\n  participant bank as Bank\n').replace('one\n', 'one\n  B->>bank: pay\n'), beside(900, 'Bank'), between('B', 900, '1: message arrow', '2: message arrow'), textDrawn('pay'));
  const bare = 'sequenceDiagram\n  A->>B: one\n  B->>A: two\n';
  carries(bare, bare.replace('one\n', 'one\n  participant bank as Bank\n'), beside(900, 'Bank'));
  // Declared before it is named, where both go after the same message.
  carries(bare, bare.replace('one\n', 'one\n  participant bank as Bank\n  B->>bank: pay\n'), beside(900, 'Bank'), between('B', 900, '1: message arrow', '2: message arrow'), textDrawn('pay'));
  const plain = uml('A -> B : one\nB --> A : two\n');
  carries(plain, plain.replace('one\n', 'one\nparticipant "Bank" as bank\n'), beside(900, 'Bank'));
});

test('a doubt is reported, and nothing written', () => {
  reports(ABC, /a line is added/, between('A', 'B', '1: message arrow', '2: message arrow', { tail: '' }));
  reports(ABC, /a line is added/, between('A', 'B', '1: message arrow', '2: message arrow', { short: 0.4 }));
  reports(ABC, /a box "Mid" is added/, boxAdded(900, 'Mid', { x: 1300000, y: 100000, w: 100000, h: 300000 }));
  // No shape says which side of the activation it is on.
  const active = 'sequenceDiagram\n  A->>B: one\n  activate B\n  B-->>A: two\n  deactivate B\n';
  reports(active, /a message from "A" to "B" is added/, between('A', 'B', '1: message arrow', '2: message arrow'));
  reports(BLOCKS, /a message from "A" to "B" is added/, between('A', 'B', '1: message arrow', '2: message arrow', { slant: 400000 }));
});
