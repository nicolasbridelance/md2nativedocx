import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDiagram, renderDiagramOdf } from '../../src/index.js';
import { MAX_ALT_TEXT, diagramAltText, withAltText, withOdfAltText } from '../../src/translator/alt-text.js';
import { accessibilityText, splitAccessibilityStatements } from '../../src/parser/metadata-statements.js';

/** The attributes of every `wp:docPr` in `xml`. */
function docPrs(xml: string): Array<Record<string, string>> {
  return [...xml.matchAll(/<wp:docPr\b([^>]*)>/g)].map((m) =>
    Object.fromEntries([...(m[1] ?? '').matchAll(/([\w:]+)="([^"]*)"/g)].map((a) => [a[1] ?? '', a[2] ?? ''])),
  );
}

test('shapes: the labels in drawing order, each once, after the frontmatter title', () => {
  const source = '---\ntitle: Release\n---\nflowchart LR\n  A[Request] --> B{Approved?}\n  B -- yes --> C[Deploy]\n  B -- no --> A';
  const [docPr] = docPrs(renderDiagram(source).fragment);
  assert.ok(docPr, 'one drawing');
  assert.equal(docPr.title, 'Release');
  assert.match(docPr.descr ?? '', /^Release: /);
  for (const label of ['Request', 'Approved?', 'Deploy', 'yes', 'no']) assert.ok(docPr.descr?.includes(label), label);
  assert.equal(docPr.descr?.split('Request').length, 2, 'a label repeated in the drawing is said once');
  assert.match(docPr.id ?? '', /^\d+$/);
  assert.ok(/<wp:docPr id="\d+" name="[^"]*" descr=/.test(renderDiagram(source).fragment), 'id and name stay first (the CLI renumbers them)');
});

test("SmartArt: the text of the graphic's data model", () => {
  const result = renderDiagram('flowchart LR\n  A[Plan] --> B[Build] --> C[Ship]', { smartArt: true, newPartId: () => 'p1' });
  assert.equal(result.kind, 'smartart');
  assert.equal(docPrs(result.fragment)[0]?.descr, 'Plan, Build, Ship');
});

test('chart: its title, series and categories, not the values', () => {
  const result = renderDiagram('pie title Pets adopted\n  "Dogs" : 386\n  "Cats" : 85', { nativeCharts: true, newPartId: () => 'c1' });
  assert.equal(result.kind, 'chart');
  const descr = docPrs(result.fragment)[0]?.descr ?? '';
  assert.equal(descr, 'Pets adopted, Dogs, Cats', 'no values, and not the lone series name the translator makes up');
});

test('chart with several series: their names too, as its legend shows them', () => {
  const source = 'radar-beta\n  axis s["Speed"], p["Power"], r["Range"]\n  curve a["Alice"]{1, 2, 3}\n  curve b["Bob"]{3, 2, 1}';
  const result = renderDiagram(source, { nativeCharts: true, newPartId: () => 'r1' });
  assert.equal(result.kind, 'chart');
  const descr = docPrs(result.fragment)[0]?.descr ?? '';
  for (const text of ['Alice', 'Bob', 'Speed', 'Power', 'Range']) assert.ok(descr.includes(text), `${text} in ${descr}`);
});

test("the author's accDescr wins; a multi-line one keeps its line breaks", () => {
  const source = 'flowchart LR\n  accTitle: Approval\n  accDescr {\n    Requests are reviewed,\n    then deployed.\n  }\n  A --> B';
  const fragment = renderDiagram(source).fragment;
  assert.match(fragment, /<wp:docPr [^>]*descr="Requests are reviewed,&#xA;then deployed\." title="Approval"/);
});

test('text from the source cannot break out of the attribute (rule 2)', () => {
  const evil = 'x" onload="y\' <w:t>&';
  const fromLabel = renderDiagram(`flowchart LR\n  A["${evil.replace(/"/g, '#quot;')}"] --> B`).fragment;
  const fromAcc = renderDiagram(`flowchart LR\n  accDescr: ${evil}\n  A --> B`).fragment;
  for (const fragment of [fromLabel, fromAcc]) {
    const tag = /<wp:docPr\b[^>]*>/.exec(fragment)?.[0] ?? '';
    assert.ok(!tag.includes('<w:t>') && !/descr="[^"]*" onload=/.test(tag), tag);
    assert.ok(tag.includes('&quot;') && tag.includes('&lt;w:t&gt;'), tag);
  }
  // A control character XML forbids even as a reference never reaches the attribute.
  assert.ok(!withAltText('<wp:docPr id="1" name="d"/>', { descr: 'a\u0001b' }).includes('\u0001'));
});

test('a long text is cut at a label, under the cap', () => {
  const labels = Array.from({ length: 400 }, (_, i) => `Node number ${i}`);
  const alt = diagramAltText(labels.map((l) => `<a:t>${l}</a:t>`).join(''), [], {});
  assert.ok((alt.descr ?? '').length <= MAX_ALT_TEXT, String(alt.descr?.length));
  assert.match(alt.descr ?? '', /Node number \d+…$/);
});

test('withAltText: a docPr that already has a description is left alone; nothing to say, nothing written', () => {
  const written = '<wp:docPr id="1" name="d" descr="mine"/>';
  assert.equal(withAltText(written, { descr: 'other' }), written);
  assert.equal(withAltText('<wp:docPr id="1" name="d"/>', {}), '<wp:docPr id="1" name="d"/>');
  assert.equal(withAltText('<wp:docPr id="1" name="d"></wp:docPr>', { descr: 'x' }), '<wp:docPr id="1" name="d" descr="x"></wp:docPr>');
});

test('accessibilityText: first of each, trimmed, trailing %% comment dropped, empty ones skipped, unclosed brace read to the end', () => {
  const read = (text: string) => accessibilityText(splitAccessibilityStatements(text).statements);
  assert.deepEqual(read('accTitle:  One %% note\naccTitle: Two\naccDescr:\naccDescr: Desc'), { title: 'One', description: 'Desc' });
  assert.deepEqual(read('accDescr {  one line }'), { description: 'one line' });
  assert.deepEqual(read('accDescr {\n  a\n\n  b'), { description: 'a\nb' });
  assert.deepEqual(read('gantt\naccDescription: Plan'), { description: 'Plan' });
  assert.deepEqual(read('flowchart LR\n  A --> B'), {});
});

test('.odt: the same text as svg:title and svg:desc, first in the diagram group', () => {
  const source = '---\ntitle: Release\n---\nflowchart LR\n  A[Request] --> B["`Approved?\nby **QA**`"]\n  B -- yes --> C[Deploy]';
  const fragment = renderDiagramOdf(source).fragment;
  const head = /<draw:g\b[^>]*>(<svg:title>[^<]*<\/svg:title>)(<svg:desc>[^<]*<\/svg:desc>)/.exec(fragment);
  assert.ok(head, 'title then desc, right after the group opens');
  assert.equal(head[1], '<svg:title>Release</svg:title>');
  assert.equal(head[2], '<svg:desc>Release: Request, Approved? by QA, Deploy, yes</svg:desc>', 'line break read as a space, spans as text');
  assert.equal(fragment.match(/<svg:desc>/g)?.length, 1, 'one description, on the group only');
});

test('.odt: accDescr wins, and text from the source cannot break out of the element (rule 2)', () => {
  const fragment = renderDiagramOdf('flowchart LR\n  accDescr: a</svg:desc><draw:a xlink:href="x">&\n  A --> B').fragment;
  assert.match(fragment, /<svg:desc>a&lt;\/svg:desc&gt;&lt;draw:a xlink:href=&quot;x&quot;&gt;&amp;<\/svg:desc>/);
  assert.ok(!fragment.includes('<draw:a'), 'no link element reaches the drawing');
});

test('withOdfAltText: a group that already has a title is left alone; nothing to say, nothing written', () => {
  const titled = '<text:p><draw:g draw:name="g"><svg:title>Mine</svg:title></draw:g></text:p>';
  assert.equal(withOdfAltText(titled, { descr: 'x', title: 'y' }), titled);
  const bare = '<text:p><draw:g draw:name="g"></draw:g></text:p>';
  assert.equal(withOdfAltText(bare, {}), bare);
});
