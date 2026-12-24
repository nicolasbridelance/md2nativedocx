import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lateralRoutesOf, straightenedLinks } from '../../src/translator/connector-sides.js';
import { withLateralRoutes } from '../../src/translator/parallel-edges.js';
import { renderDiagramDrawio } from '../../src/render-diagram-drawio.js';
import { renderDiagramOdf } from '../../src/render-diagram-odf.js';
import { parseMermaid } from '../../src/parser/index.js';
import type { LayoutBox, LayoutResult } from '../../src/types.js';

const box = (x: number, y: number): LayoutBox => ({ x, y, width: 70, height: 40 });
/** A and B above C and D, in columns. */
const GRID: Record<string, LayoutBox> = { A: box(0, 0), B: box(200, 0), C: box(0, 120), D: box(200, 120) };

function straightened(source: string, nodes: Record<string, LayoutBox> = GRID): number[] {
  const { ast } = parseMermaid(source);
  const layout: LayoutResult = { nodes, subgraphs: {}, edges: ast.edges.map(() => []) } as unknown as LayoutResult;
  const moved = withLateralRoutes(layout, lateralRoutesOf(ast, layout, 20));
  return [...straightenedLinks(ast, moved.layout, moved.routes, 20)].sort();
}

test('two crossing links between the same ranks are drawn straight', () => {
  assert.deepEqual(straightened('flowchart TD\n A --> D\n B --> C'), [0, 1]);
});

test('left to right, elbows shifted a few pixels by nodes of unequal width still read as one', () => {
  const nodes = { A: { ...box(0, 0), width: 90 }, B: box(10, 120), C: { ...box(200, 0), width: 100 }, D: box(215, 120) };
  assert.deepEqual(straightened('flowchart LR\n A --> D\n B --> C', nodes), [0, 1]);
});

test('a fork, a merge and links side by side keep their elbows', () => {
  assert.deepEqual(straightened('flowchart TD\n A --> C\n A --> D'), []);
  assert.deepEqual(straightened('flowchart TD\n A --> C\n B --> C'), []);
  assert.deepEqual(straightened('flowchart TD\n A --> C\n B --> D'), []);
});

test('a link whose straight line would cross a node keeps its elbow', () => {
  const nodes = { ...GRID, X: { x: 100, y: 70, width: 60, height: 20 } };
  assert.deepEqual(straightened('flowchart TD\n A --> D\n B --> C\n X', nodes), []);
});

test('.drawio and .odt draw them as straight connectors, still attached', () => {
  const source = 'flowchart TD\n A[Ship order] -->|one| D[Notify the client]\n B[Back order] -->|two| C[Invoice]\n A --> C\n B --> D';
  const drawio = JSON.stringify(renderDiagramDrawio(source));
  assert.equal(drawio.match(/edgeStyle=none/g)?.length, 2);
  const odt = JSON.stringify(renderDiagramOdf(source, { idPrefix: 'd1' }));
  assert.equal(odt.match(/draw:type=\\"line\\"/g)?.length, 2);
  assert.equal(odt.match(/draw:end-shape/g)?.length, 4);
});
