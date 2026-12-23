/**
 * Mermaid 13 made `-beta` optional on every type that had it, and keeps it as an alias. Both spellings must
 * give the same drawing, with no warning about the header; the types new in 13 get a note, not a garbled flowchart.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectDiagramType, renderDiagram } from '../../src/index.js';

const newPartId = (): string => '00000000-0000-4000-8000-000000000000';

const SOURCES: Record<string, [header: string, body: string]> = {
  agentflow: ['agentflow', ' LR\n  A[One] --> B[Two]'],
  architecture: ['architecture', '\n  service a(server)[A]\n  service b(disk)[B]\n  a:R --> L:b'],
  block: ['block', '\n  columns 2\n  a b'],
  cynefin: ['cynefin', '\n  title T\n  complex\n    "Item"'],
  flowchart: ['swimlane', ' LR\n  subgraph one\n    A --> B\n  end'],
  ishikawa: ['ishikawa', '\n  Problem\n    Cause'],
  packet: ['packet', '\n  0-7: "A"\n  8-15: "B"'],
  radar: ['radar', '\n  axis a, b, c\n  curve x{1,2,3}'],
  railroad: ['railroad-ebnf', '\n  a = "x" | "y" ;'],
  sankey: ['sankey', '\n\nA,B,3'],
  treeView: ['treeView', '\n  src/\n    a.ts'],
  treemap: ['treemap', '\n  "A": 3\n  "B": 2'],
  usecase: ['usecase', '\n  actor User\n  User --> Pay'],
  venn: ['venn', '\n  set A\n  set B\n  union A,B'],
  wardley: ['wardley', '\n  title T\n  component A [0.5, 0.5]'],
  xychart: ['xychart', '\n  x-axis [a, b]\n  bar [1, 2]'],
};

for (const [type, [header, body]] of Object.entries(SOURCES)) {
  test(`${header} and ${header}-beta are the same diagram`, () => {
    const stable = renderDiagram(`${header}${body}`, { newPartId });
    const beta = renderDiagram(`${header}-beta${body}`, { newPartId });
    assert.equal(stable.metadata.diagramType, type);
    assert.deepEqual(stable, beta);
    assert.deepEqual(stable.metadata.warnings, []);
  });
}

test('a longer word is not a header', () => {
  for (const line of ['radar-chart', 'venndiagram', 'architecture-notes', 'jsonify', 'swimlane-x']) {
    assert.equal(detectDiagramType(line).type, 'unknown', line);
  }
});

test('json, yaml and c4-beta are named in a note, never drawn as a flowchart', () => {
  for (const source of ['json\n{ "a": 1 }', 'json-beta\n{ "a": 1 }', 'yaml\na: 1', 'c4-beta\nperson a "A"']) {
    const { metadata } = renderDiagram(source, { newPartId });
    assert.equal(metadata.diagramType, 'mermaidUnsupported', source);
    assert.equal(metadata.warnings.length, 1);
    assert.match(metadata.warnings[0] ?? '', /not converted yet/);
  }
});
