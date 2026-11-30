/** Entities in label text: which diagram type reads which spelling, as Mermaid 12.3.0 renders them. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withEntities } from '../../src/parser/entities.js';
import { parseMermaid } from '../../src/parser/parser.js';
import { parseAgentflow } from '../../src/diagrams/agentflow/parser.js';
import { parseUseCase } from '../../src/diagrams/usecase/parser.js';
import { parseGanttChart } from '../../src/diagrams/gantt/parser.js';
import { parseSequence } from '../../src/diagrams/sequence/parser.js';
import { parseStateDiagram } from '../../src/diagrams/state-diagram/parser.js';
import { renderDiagram } from '../../src/index.js';

const labels = (source: string, parse = parseMermaid): string[] => parse(source).ast.nodes.map((n) => n.label);

test('Mermaid entity codes are decoded; markup characters stay text for the translator to escape', () => {
  assert.deepEqual(labels('flowchart LR\n A["#quot;<x> & y#quot;"]'), ['"<x> & y"']);
});

test('a flowchart reads HTML entities, as text: no tag or line break comes out of one', () => {
  assert.deepEqual(labels('flowchart LR\n A[x &amp; y] --> B["&lt;br&gt; &#233; &foo; a & b"]'), ['x & y', '<br> &é &foo; a & b']);
});

test('the `;` of an entity does not end a statement, in an edge label either', () => {
  for (const source of ['flowchart LR\n A -->|l &amp; m| B', 'flowchart LR\n A -- l #amp; m --> B']) {
    const { ast, warnings } = parseMermaid(source);
    assert.deepEqual(ast.edges.map((e) => [e.from, e.to, e.label]), [['A', 'B', 'l & m']]);
    assert.deepEqual(warnings, []);
  }
  assert.equal(parseStateDiagram('stateDiagram-v2\n a --> b : l &amp; m').ast.transitions[0]?.label, 'l & m');
});

test('a type Mermaid draws without HTML keeps `&amp;` as written and still reads `#amp;`', () => {
  const { ast } = parseGanttChart('gantt\n title t &amp; u #amp; v\n dateFormat YYYY-MM-DD\n task : 2024-01-01, 3d');
  assert.equal(ast.title, 't &amp; u & v');
});

test('agent flows read HTML entities and use case diagrams do not, like Mermaid', () => {
  assert.deepEqual(labels('agentflow-beta TB\n a["x &amp; #quot;y#quot;"]', parseAgentflow), ['x & "y"']);
  assert.deepEqual(labels('usecase-beta\n A("x &amp; #quot;y#quot;")', parseUseCase), ['x &amp; "y"']);
});

test('a sequence diagram reads `&amp;`, which Mermaid rejects, and says so', () => {
  const { ast, warnings } = parseSequence('sequenceDiagram\n participant A as x &amp; y\n A->>A: m &amp; n');
  assert.equal(ast.participants[0]?.label, 'x & y');
  assert.equal(warnings.length, 1);
  assert.match(warnings[0]!, /write `#amp;`/);
  assert.deepEqual(parseSequence('sequenceDiagram\n %% &amp;\n A->>A: m #amp; n').warnings, []);
});

test('a hex colour in a style statement is not taken for an entity', () => {
  const { ast } = parseMermaid('flowchart LR\n A[a]\n style A fill:#123456;\n classDef c fill:#654321;\n class A c');
  assert.equal(ast.nodes[0]?.label, 'a');
  assert.equal(ast.nodes[0]?.fill, '123456');
});

test('warnings quote the source as written, and a character the source uses is never a placeholder', () => {
  const parse = withEntities((text: string) => ({ text, warnings: [`ignored: ${text}`] }), { html: true });
  const source = '\ue000 &amp; #35; &amp;';
  assert.deepEqual(parse(source), { text: '\ue000 & # &', warnings: [`ignored: ${source}`] });
});

test('maps, sets, keys and shared objects of a result are decoded once; other values are kept', () => {
  const parse = withEntities((text: string) => {
    const shared = { name: text };
    return { map: new Map([[text, shared]]), set: new Set([text]), record: { [text]: shared }, at: new Date(0), warnings: [] };
  });
  const result = parse('#38;');
  assert.deepEqual([...result.map.keys(), ...result.set, ...Object.keys(result.record)], ['&', '&', '&']);
  assert.equal(result.map.get('&'), result.record['&']);
  assert.equal(result.record['&']?.name, '&');
  assert.ok(result.at instanceof Date);
});

test('a decoded entity is escaped in the drawing, and a forbidden character cannot reach it', () => {
  const fragment = JSON.stringify(renderDiagram('flowchart LR\n A["&lt;a:t&gt; #34; #1; &#xFFFF;"]'));
  assert.ok(!fragment.includes('<a:t> '));
  assert.ok(fragment.includes('&lt;a:t&gt;'));
  // JSON.stringify writes a control character as an escape, `\u0001`.
  assert.ok(!fragment.includes(String.raw`\u0001`) && !fragment.includes(String.fromCharCode(0xffff)));
});
