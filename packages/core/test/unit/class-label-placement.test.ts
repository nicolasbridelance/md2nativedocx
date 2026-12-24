import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relationEnds, type ClassLayout } from '../../src/diagrams/class-diagram/layout.js';
import { parseClassDiagram } from '../../src/diagrams/class-diagram/parser.js';

const size = { width: 100, height: 40, titleH: 40, attrH: 0, methodH: 0 };

/** Boss above Dev, 200 px of line between them; Dev in a namespace whose top edge is at `top`. */
function labelAt(source: string, top: number): number {
  const { ast } = parseClassDiagram(source);
  const namespaces = ast.namespaces ?? [];
  const placed: ClassLayout = {
    sizes: new Map([['Boss', size], ['Dev', size]]),
    centres: new Map([['Boss', { x: 100, y: 20 }], ['Dev', { x: 100, y: 260 }]]),
    namespaces,
    namespaceBoxes: new Map(namespaces.map((ns) => [ns.id, { x: 0, y: top, width: 200, height: 290 - top }])),
    notes: [],
    interfaceCentres: new Map(),
  };
  return relationEnds(ast, placed).get(0)!.labelAt;
}

const SOURCE = 'classDiagram\nnamespace Engineering {\n class Dev\n}\nclass Boss\nBoss --> Dev : oversees';

test('a relation label moves along its line, off the title of the namespace the line enters', () => {
  const at = labelAt(SOURCE, 130);
  // The line runs from y = 40 to y = 240: the label is 20 px high, the title band 24.
  const y = 40 + 200 * at;
  assert.ok(y + 10 <= 130 || y - 10 >= 154, `label at y = ${y} covers the title (130 to 154)`);
});

test('a relation label that covers no title stays in the middle', () => {
  assert.equal(labelAt(SOURCE, 200), 0.5);
});
