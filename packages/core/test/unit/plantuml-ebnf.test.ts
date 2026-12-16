import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlantUmlEbnf } from '../../src/diagrams/plantuml/ebnf-parser.js';
import { parseRailroad } from '../../src/diagrams/railroad/parser.js';
import { layoutRailroad } from '../../src/diagrams/railroad/layout.js';
import type { RailroadNode } from '../../src/diagrams/railroad/types.js';
import { detectDiagramType } from '../../src/parser/diagram-type.js';
import { renderDiagram } from '../../src/render-diagram.js';

const ebnf = (body: string): string => `@startebnf\n${body}\n@endebnf`;

/** A node as compact text: `"t"`, `name`, `?s?`, `(a , b)`, `(a | b)`, `[a]`, `{a}min..max`, `(*note*)`. */
function show(n: RailroadNode): string {
  const note = n.note ? ` (*${n.note.replace(/\n/g, '/')}*)` : '';
  switch (n.type) {
    case 'terminal':
      return `"${n.value}"${note}`;
    case 'nonterminal':
      return n.name + note;
    case 'special':
      return `?${n.text}?${note}`;
    case 'sequence':
      return `(${n.elements.map(show).join(' , ')})${note}`;
    case 'choice':
      return `(${n.alternatives.map(show).join(' | ')})${note}`;
    case 'optional':
      return `[${show(n.element)}]${note}`;
    case 'repeat':
      return `{${show(n.element)}}${n.min}..${n.max === Infinity ? '' : n.max}${note}`;
  }
}

const rules = (body: string): string[] => parsePlantUmlEbnf(ebnf(body)).ast.rules.map((r) => `${r.notes ? `(*${r.notes.join('/')}*) ` : ''}${r.name} = ${show(r.definition)}`);

test('detection: @startebnf is a PlantUML EBNF diagram, drawn as a railroad', () => {
  const source = ebnf('binaryDigit = "0" | "1";');
  assert.equal(detectDiagramType(source).type, 'plantumlEbnf');
  const { fragment, metadata } = renderDiagram(source);
  assert.equal(metadata.diagramType, 'plantumlEbnf');
  assert.deepEqual(metadata.warnings, []);
  assert.ok(fragment.includes('<wpc:wpc') && fragment.includes('binaryDigit'));
});

test('ISO EBNF: sequence, choice, option, repetition, group, special, exception, title', () => {
  const { ast } = parsePlantUmlEbnf(ebnf('title All elements\ngroup = (a | b) , c;\nwithout_group = a | b , c;\noptional = [a];\nzero_or_more = {a};\nspecial = ? any ?;\nconsonant = letter - vowel;'));
  assert.equal(ast.title, 'All elements');
  assert.deepEqual(rules('group = (a | b) , c;\nwithout_group = a | b , c;\noptional = [a];\nzero_or_more = {a};\nspecial = ? any ?;\nconsonant = letter - vowel;'), [
    'group = ((a | b) , c)',
    'without_group = (a | (b , c))',
    'optional = [a]',
    'zero_or_more = {a}0..',
    'special = ?any?',
    'consonant = (letter , ?except vowel?)',
  ]);
});

test('PlantUML additions: {a}- is one or more, N * a exactly N, any letter in names, ?? an empty special', () => {
  assert.deepEqual(rules('one = {a}-;\nsep = {a, \',\'}-;\nexcept = {a} - b;\nbb = 3 * aa, "B";\ncc = 3 * [aa];\nalt = été | hiver;\nn = [1], [12];\ne = ??;'), [
    'one = {a}1..',
    'sep = {(a , ",")}1..',
    'except = ({a}0.. , ?except b?)',
    'bb = ({aa}3..3 , "B")',
    'cc = {[aa]}3..3',
    'alt = (été | hiver)',
    'n = ([1] , [12])',
    'e = ??',
  ]);
});

test('comments are notes: on the element they follow, above the next rule, under the last one', () => {
  const { ast, warnings } = parsePlantUmlEbnf(
    ebnf('title Comments\n(* Notes for Rule1 *)\nRule1 = {"a-z" (* any letter *) };\n(* Notes for Rule2 *)\nRule2 =;\nb = (one (* 1 *), two (* 2 *)), three (* 3 *);\n(* Additional notes\n   and references *)'),
  );
  assert.deepEqual(warnings, []);
  assert.deepEqual(
    ast.rules.map((r) => `${r.notes ? `(*${r.notes.join('/')}*) ` : ''}${r.name} = ${show(r.definition)}`),
    ['(*Notes for Rule1*) Rule1 = {"a-z" (*any letter*)}0..', '(*Notes for Rule2*) Rule2 = ()', 'b = ((one (*1*) , two (*2*)) , three (*3*))'],
  );
  assert.deepEqual(ast.endNotes, ['Additional notes\nand references']);
});

test('notes are laid out as boxes: under their element, above their rule, under the last rule', () => {
  const { ast } = parsePlantUmlEbnf(ebnf('(* before *)\nr = a (* on a *), b;\n(* end *)'));
  const layout = layoutRailroad(ast);
  const rule = layout.rules[0];
  assert.ok(rule);
  const notes = rule.boxes.filter((b) => b.kind === 'note');
  const a = rule.boxes.find((b) => b.kind === 'nonterminal' && b.text === 'a');
  const onA = notes.find((b) => b.text === 'on a');
  const before = notes.find((b) => b.text === 'before');
  assert.ok(a && onA && before);
  assert.ok(onA.y > a.y + a.h, 'the note sits under its element');
  assert.ok(before.y + before.h < rule.heading.y, 'the rule note sits above the rule name');
  const end = layout.endNotes?.[0];
  assert.ok(end && end.text === 'end' && end.y > Math.max(...rule.boxes.map((b) => b.y + b.h)));
  assert.ok(end.y + end.h <= layout.height);
});

test("Mermaid's EBNF dialect keeps skipping comments and keeps its own names", () => {
  const { ast } = parseRailroad('railroad-ebnf-beta\n(* rule note *)\nr = a (* note *) ;');
  assert.equal(ast.rules[0]?.notes, undefined);
  assert.equal(ast.rules[0]?.definition.note, undefined);
  assert.equal(ast.endNotes, undefined);
});

test('lines around the grammar: style, skinparam, pragma, preprocessor and !include are reported, never silent', () => {
  const { ast, warnings } = parsePlantUmlEbnf(ebnf('<style>\nelement {\n  ebnf { LineColor blue }\n}\n</style>\n!pragma compact\nskinparam x y\n!include other.puml\n!define A B\nr = a;'));
  assert.equal(ast.rules.length, 1);
  assert.equal(warnings.length, 5);
  assert.ok(warnings.some((w) => w.includes('<style>')));
  assert.ok(warnings.some((w) => w.includes('!pragma compact')));
  assert.ok(warnings.some((w) => w.includes('skinparam')));
  assert.ok(warnings.some((w) => w.includes('!include')));
  assert.ok(warnings.some((w) => w.includes('!define')));
});

test('syntax errors are warnings: an unbalanced group keeps the rest of the grammar', () => {
  const { ast, warnings } = parsePlantUmlEbnf(ebnf('a = (b};\nc = d;'));
  assert.deepEqual(
    ast.rules.map((r) => r.name),
    ['a', 'c'],
  );
  assert.ok(warnings.length > 0);
});

test('a long grammar is scaled down with a warning that says how to split it', () => {
  const many = Array.from({ length: 80 }, (_, i) => `rule${i} = a${i}, {b${i}}, [c${i}];`).join('\n');
  const { metadata } = renderDiagram(ebnf(many));
  assert.equal(metadata.textFit?.readable, false);
  assert.ok(metadata.warnings.some((w) => w.includes('Split the grammar into several diagrams (80 rules')));
  const small = renderDiagram(ebnf('r = a;')).metadata;
  assert.deepEqual(small.textFit, { nodeTextPt: 10, readable: true });
});

test('injection: names, terminals, specials, notes and the title are escaped in the XML', () => {
  const { fragment } = renderDiagram(ebnf('title <w:evil/>&\n(* <w:evil/>& *)\nr = "<w:evil/>&" (* <w:evil/>"\' *), ? <w:evil/> ?;\n(* </w:p>& *)'));
  assert.ok(!fragment.includes('<w:evil'));
  assert.ok(!fragment.includes('</w:p>&'));
  assert.ok(fragment.includes('&lt;w:evil/&gt;&amp;'));
});

test('hostile input: never throws, stays fast, caps the notes', () => {
  for (const junk of ['@startebnf\n(* unclosed', ebnf('{'.repeat(500)), ebnf('a = 9 * ;'), ebnf(`a = ${'9'.repeat(2000)} *`), ebnf('?'.repeat(2000)), ebnf('}-'.repeat(1000))]) {
    assert.doesNotThrow(() => parsePlantUmlEbnf(junk));
    assert.doesNotThrow(() => renderDiagram(junk));
  }
  const started = Date.now();
  parsePlantUmlEbnf(ebnf(`a = ${'1 '.repeat(1000)}${' '.repeat(2000)};`));
  parsePlantUmlEbnf(ebnf(`a = ${'(*x*)'.repeat(4000)};`));
  parsePlantUmlEbnf(ebnf(`a = ${'? '.repeat(2000)}`));
  assert.ok(Date.now() - started < 500);
  const { warnings } = parsePlantUmlEbnf(ebnf(`${'(*x*)'.repeat(4000)}\na = b;`));
  assert.ok(warnings.some((w) => w.includes('notes')));
});
