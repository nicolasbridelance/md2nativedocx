import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseArchitectureDiagram } from '../../src/diagrams/architecture-diagram/parser.js';
import { translateArchitectureDiagramToOoxml } from '../../src/diagrams/architecture-diagram/translator.js';

const HEAD = 'architecture-beta\n';

test('titles, link labels and icon texts show entities decoded and <br/> as a line break', () => {
  const { ast, warnings } = parseArchitectureDiagram(
    `${HEAD}group g(cloud)["Grp &amp; co<br/>next"]\nservice a(server)["Rock #amp; roll #9829; &#x41;"] in g\nservice b"T &amp; U<br/>V" in g\na:R -["E &amp; F<br>G"]- L:b`,
  );
  assert.deepEqual(warnings, []);
  assert.equal(ast.nodes[0]?.title, 'Grp & co\nnext');
  assert.equal(ast.nodes[1]?.title, 'Rock & roll ♥ A');
  assert.equal(ast.nodes[2]?.iconText, 'T & U\nV');
  assert.equal(ast.edges[0]?.label, 'E & F\nG');
});

test('bold and italic markers are removed with a warning; an icon text is not Markdown', () => {
  const { ast, warnings } = parseArchitectureDiagram(`${HEAD}service a(server)["**bold** snake_case_name"]\nservice b"**raw**"`);
  assert.equal(ast.nodes[0]?.title, 'bold snake_case_name');
  assert.equal(ast.nodes[1]?.iconText, '**raw**');
  assert.equal(warnings.length, 1);
});

test('injection: markup named by entities is text, escaped in the XML', () => {
  const { ast } = parseArchitectureDiagram(`${HEAD}service a(server)["&lt;/w:t&gt;&quot;x&quot; &lt;br&gt; #1; &#2;"]`);
  assert.equal(ast.nodes[0]?.title?.startsWith('</w:t>"x" <br> '), true);
  const xml = translateArchitectureDiagramToOoxml(ast);
  assert.equal(xml.includes('</w:t>"'), false);
  assert.equal(xml.includes('&lt;/w:t&gt;'), true);
  // eslint-disable-next-line no-control-regex -- XML forbids these characters
  assert.equal(/[\u0001\u0002]/.test(xml), false);
});

test('each line of a title or label is its own paragraph, and shape names stay on one line', () => {
  const { ast } = parseArchitectureDiagram(
    `${HEAD}group g(cloud)["Top<br/>Bottom"]\nservice a(server)[A] in g\nservice b(server)[B] in g\na:R -["up<br/>down"]- L:b`,
  );
  const xml = translateArchitectureDiagramToOoxml(ast);
  for (const line of ['Top', 'Bottom', 'up', 'down']) assert.equal(xml.includes(`>${line}</w:t>`), true, line);
  assert.equal(xml.includes('name="Top Bottom"'), true);
});

test('a frame grows upwards by one line of text for each extra line of its group title', () => {
  // The distance from the frame's top to the top of the icon under it, nested one level or not.
  const headroom = (title: string): number => {
    const { ast } = parseArchitectureDiagram(`${HEAD}group g["${title}"]\nservice a(server)[A] in g`);
    const xml = translateArchitectureDiagramToOoxml(ast);
    // One <wps:wsp> per shape: read the offset from the shape that carries the name.
    const top = (name: string): number => {
      const found = xml.split('<wps:wsp>').find((s) => s.includes(`name="${name}"/>`));
      return Number(/<a:off x="\d+" y="(\d+)"/.exec(found ?? '')?.[1]);
    };
    return top('A') - top(title.replaceAll('<br/>', ' '));
  };
  const one = headroom('One');
  const two = headroom('One<br/>Two');
  const three = headroom('One<br/>Two<br/>Three');
  assert.ok(two > one);
  assert.ok(Math.abs(three - two - (two - one)) <= 2);
});
