import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlantUmlOutline } from '../../src/diagrams/plantuml/outline-parser.js';
import { detectDiagramType } from '../../src/parser/diagram-type.js';
import { renderDiagram } from '../../src/render-diagram.js';

const mind = (body: string): string => `@startmindmap\n${body}\n@endmindmap`;
const wbs = (body: string): string => `@startwbs\n${body}\n@endwbs`;
/** The links as `parent>child` labels, in source order. */
const links = (source: string): string[] => {
  const { ast } = parsePlantUmlOutline(source);
  const label = new Map(ast.nodes.map((n) => [n.id, n.label]));
  return ast.edges.map((e) => `${label.get(e.from)}>${label.get(e.to)}`);
};

test('detection: the header says which diagram it is', () => {
  for (const src of [mind('* a'), wbs('* a')]) assert.equal(detectDiagramType(src).type, 'plantumlOutline', src);
});

test('depth: OrgMode, indented, Markdown and arithmetic notations read the same tree', () => {
  const expected = ['r>a', 'a>b', 'r>c'];
  for (const body of ['* r\n** a\n*** b\n** c', '* r\n\t* a\n\t\t* b\n\t* c', '# r\n## a\n### b\n## c', '+ r\n++ a\n+++ b\n++ c']) {
    assert.deepEqual(links(mind(body)), expected, body);
  }
});

test('sides: two-sided maps stay shapes; a map all on one side is a mirrored tree', () => {
  const both = parsePlantUmlOutline(mind('+ r\n++ right\n-- left'));
  assert.deepEqual(links(mind('+ r\n++ right\n-- left')), ['r>right', 'left>r']);
  assert.match(both.shapesReason ?? '', /both sides/);
  assert.equal(renderDiagram(mind('+ r\n++ right\n-- left'), { smartArt: true }).kind, 'shapes');
  const leftOnly = parsePlantUmlOutline(mind('* r\nleft side\n** a\n** b'));
  assert.equal(leftOnly.ast.direction, 'RL');
  assert.equal(leftOnly.shapesReason, undefined);
  assert.deepEqual(leftOnly.ast.edges.map((e) => e.from), ['__o0', '__o0']);
});

test('nodes: colours, boxless, multi-line text, stereotypes, several roots, grouping nodes', () => {
  const { ast, warnings } = parsePlantUmlOutline(mind('*[#Orange] r\n**_ plain\n**:one\n**two**; <<x>>\n* second'));
  assert.deepEqual(ast.nodes.map((n) => n.label), ['r', 'plain', 'one two', 'second']);
  assert.equal(ast.nodes[0]?.fill, 'FFA500');
  assert.equal(ast.nodes[1]?.stroke, 'FFFFFF');
  assert.ok(warnings.some((w) => w.includes('Styles')));
  assert.deepEqual(links(wbs('* d\n** a\n**_\n*** e')), ['d>a', 'd>e']);
});

test('WBS: top down, aliases and the arrows between them', () => {
  const { ast, warnings } = parsePlantUmlOutline(wbs('* t\n**(b) B\n*** "C" as c1\n**< D\nb -> c1\nc1 ..> b #blue\nx -> y'));
  assert.equal(ast.direction, 'TD');
  assert.deepEqual(ast.edges.slice(3).map((e) => e.type), ['arrow', 'dotted']);
  assert.ok(warnings.some((w) => w.includes('unknown elements')));
  assert.ok(warnings.some((w) => w.includes('placement')));
});

test('hostile input: escaped in the output (AGENTS rule 2), never a throw, capped', () => {
  const { fragment } = renderDiagram(mind('* <w:evil/>&\n** </w:t><x>'));
  assert.ok(!fragment.includes('<w:evil') && !fragment.includes('<x>'));
  for (const junk of ['@startmindmap', mind('**:never closed'), mind('<style>\n* a'), wbs('a -> b')]) assert.doesNotThrow(() => parsePlantUmlOutline(junk));
  assert.equal(parsePlantUmlOutline(mind('* a\n'.repeat(1000))).ast.nodes.length, 400);
});
