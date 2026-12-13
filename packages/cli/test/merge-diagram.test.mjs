import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeDiagram } from '../src/merge/flowchart-edit.mjs';
import { scanFlowchart } from '../src/merge/flowchart-scan.mjs';

const SOURCE = `%% commentaire de l'auteur
flowchart LR
  order[Passer commande] --> check{En stock ?}
  check -->|oui| pack[Préparer]
  check -- non --> wait[Attendre]
  pack --> ship([Expédier]) --> check & wait
  linkStyle 1,3 stroke:red
  class ship,wait hot
`;

/** As the reader of Word writes it, every colour given. */
const SHAPES = `flowchart TD
  order["Passer commande"]
  check{"En stock ?"}
  pack["Préparer"]
  wait["Attendre"]
  ship("Expédier")
  order --> check
  check -->|"oui"| pack
  check -->|"non"| wait
  pack --> ship
  ship --> check
  ship --> wait
  style order fill:#ffffff,stroke:#000000
  style wait fill:#ffffff,stroke:#000000`;

/** @param {string} theirs @param {string} [source] @param {string} [base] */
const shapes = (theirs, source = SOURCE, base = SHAPES) => mergeDiagram(source, { kind: 'shapes', exact: base }, { kind: 'shapes', exact: theirs });
/** @param {string} text @param {RegExp} pattern */
const drop = (text, pattern) => text.split('\n').filter((l) => !pattern.test(l)).join('\n');

test('scanFlowchart: chains, &, both label forms, shapes, subgraphs, comments and several statements a line', () => {
  const scan = scanFlowchart(`graph TD
  a-b["x ] y"] -->|"1; 2"| c((C)):::hot; c -. txt .-> d@{ shape: doc, label: "D" } %% note
  subgraph one [Title]
    e & f <--> g[/G/]
  end
  g ~~~ a-b`);
  assert.deepEqual(scan.edges.map((e) => [e.from, e.arrow, e.label, e.to].join(' ')), ['a-b --> 1; 2 c', 'c -..-> txt d', 'e <-->  g', 'f <-->  g', 'g ~~~  a-b']);
  assert.deepEqual([...scan.nodes.values()].map((n) => [n.id, n.label, n.open, n.scope]), [
    ['a-b', 'x ] y', '[]', -1],
    ['c', 'C', '(())', -1],
    ['d', 'D', 'doc', -1],
    ['e', 'e', '[]', 0],
    ['f', 'f', '[]', 0],
    ['g', 'G', '[//]', 0],
  ]);
  assert.equal(scan.subgraphs[0].title, 'Title');
});

test('mergeDiagram: texts and colours change in place, nothing else', () => {
  const theirs = SHAPES.replace('"Préparer"', '"Préparer (le) colis"').replace('"non"', '"rupture"').replace('order fill:#ffffff', 'order fill:#00b050');
  const { source, applied, problems } = shapes(theirs);
  assert.deepEqual(problems, []);
  assert.equal(applied, 3);
  assert.equal(
    source,
    SOURCE.replace('[Préparer]', '["Préparer (le) colis"]').replace('-- non -->', '-- rupture -->').replace('class ship,wait hot\n', 'class ship,wait hot\n  style order fill:#00b050\n'),
  );
});

test('mergeDiagram: an existing style line is edited, its other properties kept', () => {
  const { source } = shapes(SHAPES.replace('order fill:#ffffff', 'order fill:#00b050'), `${SOURCE}  style order fill:#fff,color:#111\n`);
  assert.match(source, /style order fill:#00b050,color:#111\n$/);
  assert.equal(source.match(/style order/g)?.length, 1);
});

test('mergeDiagram: a deleted box goes with its arrows, its classes and the numbers of the arrows after', () => {
  const { source, problems } = shapes(drop(SHAPES, /ship/));
  assert.deepEqual(problems, []);
  assert.equal(
    source,
    `%% commentaire de l'auteur
flowchart LR
  order[Passer commande] --> check{En stock ?}
  check -->|oui| pack[Préparer]
  check -- non --> wait[Attendre]
  linkStyle 1 stroke:red
  class wait hot
`,
  );
});

test('mergeDiagram: a deleted arrow leaves the others of its line', () => {
  const { source, problems } = shapes(drop(SHAPES, /ship --> check/));
  assert.deepEqual(problems, []);
  assert.match(source, /\n {2}pack --> ship\(\[Expédier\]\)\n {2}ship --> wait\n/);
  // The only line that says a box's text keeps it.
  assert.match(shapes(drop(SHAPES, /order --> check/)).source, /\n {2}order\[Passer commande\]\n {2}check\{En stock \?\}\n/);
});

test('mergeDiagram: an added box is named after its text, its arrow with it', () => {
  const { source, problems } = shapes(SHAPES.replace('  order -->', '  Rectangle["Facturer l\'envoi"]\n  order -->') + '\n  ship -.->|"après"| Rectangle');
  assert.deepEqual(problems, []);
  assert.equal(source, `${SOURCE}  facturer_l_envoi["Facturer l'envoi"]\n  ship -.->|"après"| facturer_l_envoi\n`);
});

test('mergeDiagram: a box moved into a subgraph is reported, not guessed', () => {
  const base = 'flowchart TD\n  subgraph s ["Zone"]\n    a["A"]\n  end\n  b["B"]\n  a --> b';
  const theirs = 'flowchart TD\n  subgraph s ["Zone"]\n    a["A"]\n    b["B"]\n  end\n  a --> b';
  const source = 'flowchart TD\n  subgraph s [Zone]\n    a[A]\n  end\n  a --> b[B]\n';
  assert.deepEqual(shapes(theirs, source, base), { source, applied: 0, problems: ['the box "B" is now in the subgraph "Zone"'] });
  assert.equal(shapes(base.replace('"Zone"', '"Zone 2"'), source, base).source, source.replace('[Zone]', '[Zone 2]'));
});

test('mergeDiagram: SmartArt, ids made up and arrow labels joined to their box', () => {
  const source = SOURCE.replace(' --> check & wait', '').replace(/ {2}linkStyle.*\n/, '');
  const base = `flowchart LR
  n1["Passer commande"]
  n2{"En stock ?"}
  n3["oui : Préparer"]
  n4["Expédier"]
  n5["non : Attendre"]
  n1 --> n2
  n2 --> n3
  n3 --> n4
  n2 --> n5`;
  const theirs = `flowchart LR
  n1["Passer commande"]
  n2{"En stock ?"}
  n3["disponible : Préparer"]
  n4["Livrer"]
  n5["Archiver"]
  n6["non : Attendre"]
  n1 --> n2
  n2 --> n3
  n3 --> n4
  n4 --> n5
  n2 --> n6`;
  const merged = mergeDiagram(source, { kind: 'smartart', exact: base }, { kind: 'smartart', exact: theirs });
  assert.deepEqual(merged.problems, []);
  assert.equal(merged.source, `${source.replace('|oui|', '|disponible|').replace('Expédier', 'Livrer')}  archiver["Archiver"]\n  ship --> archiver\n`);
});

test('mergeDiagram: a box put between two others, in a SmartArt and where the author uses the ids readers make up', () => {
  const chain = (/** @type {string[]} */ ...texts) =>
    ['flowchart LR', ...texts.map((t, i) => `  n${i + 1}["${t}"]`), ...texts.slice(1).map((_, i) => `  n${i + 1} --> n${i + 2}`)].join('\n');
  const source = 'flowchart LR\n  a[Check] -->|yes| b[Pack]\n  b -->|then| c[Ship]\n  c --> d[Close]\n';
  const inserted = mergeDiagram(
    source,
    { kind: 'smartart', exact: chain('Check', 'yes : Pack', 'then : Ship', 'Close') },
    { kind: 'smartart', exact: chain('Check', 'yes : Pack', 'Weigh', 'then : Ship', 'Close') },
  );
  assert.deepEqual(inserted.problems, []);
  assert.equal(inserted.source, 'flowchart LR\n  a[Check] -->|yes| b[Pack]\n  c[Ship]\n  c --> d[Close]\n  weigh["Weigh"]\n  b --> weigh\n  weigh -->|"then"| c\n');

  // n1 now has the text of n2, and n2 a new one: two boxes still, never an arrow from a box to itself.
  const own = 'flowchart LR\n  n1[A] --> n2[B]\n';
  const { source: renamed } = mergeDiagram(own, { kind: 'shapes', exact: chain('A', 'B') }, { kind: 'shapes', exact: chain('B', 'C') });
  assert.doesNotMatch(renamed, /(\w+) --> \1\b/);
  assert.match(renamed, /n2 --> c$/m);
});

test('mergeDiagram: other diagrams, a text in its place, a chart value, and a warning when it cannot be read', () => {
  const mindmap = 'mindmap\n  root((Projet))\n    Budget\n    Équipe\n';
  const drawn = 'flowchart LR\n  n1(("Projet"))\n  n2["Budget"]\n  n3["Équipe"]\n  n1 --> n2\n  n1 --> n3';
  assert.equal(
    mergeDiagram(mindmap, { kind: 'smartart', exact: drawn }, { kind: 'smartart', exact: drawn.replace('Budget', 'Coûts') }).source,
    mindmap.replace('Budget', 'Coûts'),
  );
  const pie = 'pie title Parts\n  "A" : 40\n  "B" : 60\n';
  const chart = 'pie title Parts\n  "A" : 40\n  "B" : 60';
  assert.equal(mergeDiagram(pie, { kind: 'chart', exact: chart }, { kind: 'chart', exact: chart.replace('60', '75') }).source, pie.replace('60', '75'));
  const sequence = 'sequenceDiagram\n  A->>B: hello\n';
  assert.deepEqual(mergeDiagram(sequence, { kind: 'other', exact: 'A\nB\nhello' }, { kind: 'other', exact: 'A\nB\nbonjour' }), {
    source: sequence,
    applied: 0,
    problems: ['it no longer reads "hello"; it now reads "bonjour"'],
  });
});
