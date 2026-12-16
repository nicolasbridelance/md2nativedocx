import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlantUmlJson } from '../../src/diagrams/plantuml/json-parser.js';
import type { JsonData } from '../../src/diagrams/json-data/types.js';
import { detectDiagramType } from '../../src/parser/diagram-type.js';
import { renderDiagram } from '../../src/render-diagram.js';

const json = (body: string): string => `@startjson\n${body}\n@endjson`;

/** A value as compact text: scalars as their text, `{k: v, ...}`, `[a, ...]`. */
function show(v: JsonData | undefined): string {
  if (!v) return '<none>';
  if (v.kind === 'scalar') return v.type === 'string' ? JSON.stringify(v.text) : v.text;
  if (v.kind === 'array') return `[${v.items.map(show).join(', ')}]`;
  return `{${v.entries.map((e) => `${e.key}: ${show(e.value)}`).join(', ')}}`;
}

const read = (body: string): { shown: string; warnings: string[] } => {
  const { ast, warnings } = parsePlantUmlJson(json(body));
  return { shown: show(ast.root), warnings };
};

test('detection: @startjson is a PlantUML JSON diagram, drawn as tables', () => {
  const source = json('{"fruit": "Apple", "color": ["Red", "Green"]}');
  assert.equal(detectDiagramType(source).type, 'plantumlJson');
  const { fragment, metadata } = renderDiagram(source);
  assert.equal(metadata.diagramType, 'plantumlJson');
  assert.deepEqual(metadata.warnings, []);
  assert.equal(metadata.textFit?.readable, true);
  assert.ok(fragment.includes('<wpc:wpc') && fragment.includes('fruit') && fragment.includes('Green'));
  // Two tables (the object and the array), one arrow between them.
  assert.equal(fragment.match(/prst="roundRect"/g)?.length, 2);
  assert.equal(fragment.match(/prst="curvedConnector3"/g)?.length, 1);
});

test('reader: what was written is kept (number text, key order, duplicate keys, escapes)', () => {
  assert.equal(read('{"b": 1, "1": 2, "b": 3}').shown, '{b: 1, 1: 2, b: 3}');
  assert.equal(read('[1E5, -0.5e-3, 12345678901234567890, 0]').shown, '[1E5, -0.5e-3, 12345678901234567890, 0]');
  assert.equal(read('{"a\\u005Cb": "\\uD83D\\uDE10", "q": "a\\"b\\n\\t/\\/"}').shown, '{a\\b: "😐", q: "a\\"b\\n\\t//"}');
  assert.equal(read('[true, false, null, {}, []]').shown, '[true, false, null, {}, []]');
  assert.equal(read('"Hello world!"').shown, '"Hello world!"');
  assert.equal(read('42').shown, '42');
});

test('lines before the JSON: highlights read, styling and preprocessor reported, !include never followed', () => {
  const { ast, warnings } = parsePlantUmlJson(
    json(
      [
        "' a comment",
        '<style>',
        '  .h1 { BackGroundColor green }',
        '</style>',
        'skinparam monochrome true',
        '!include https://example.com/evil.puml',
        '!pragma something',
        '#highlight "lastName"',
        '#highlight "phones" / "0" / "number" <<h1>>',
        '#highlight lastName',
        'title Not here',
        '{"lastName": "Smith", "phones": [{"number": "1"}]}',
      ].join('\n'),
    ),
  );
  assert.deepEqual(ast.highlights, [['lastName'], ['phones', '0', 'number']]);
  assert.deepEqual(warnings, [
    '`<style>` blocks are ignored; the diagram uses the default look.',
    '`skinparam` styling is ignored; the diagram uses the default look.',
    '`!include` is not followed (it would read a file or a URL); its content is missing.',
    'PlantUML preprocessor line ignored: !pragma something',
    'A highlight style (`<<name>>`) is ignored; the row keeps the default highlight.',
    'Highlight not understood, ignored: #highlight lastName',
    'Line ignored before the JSON: title Not here',
  ]);
});

test('highlighted rows are filled, object keys and array indexes alike', () => {
  const { fragment } = renderDiagram(json('#highlight "1" / "hr"\n[{"hr": 65}, {"hr": 63}]'));
  assert.equal(fragment.match(/CCFF02/g)?.length, 1);
});

test('text that is not JSON: a note and a warning saying where reading stopped', () => {
  const { ast, warnings } = parsePlantUmlJson(json('{\n  "a": 1,\n  "b": oops\n}'));
  assert.equal(ast.root, undefined);
  assert.deepEqual(warnings, ['The JSON could not be read (line 4: unexpected "o"); a note stands in place of the diagram.']);
  const { fragment, metadata } = renderDiagram(json('{"a": '));
  assert.ok(!fragment.includes('<wpc:wpc'));
  assert.match(metadata.warnings[0] ?? '', /could not be read/);
  assert.deepEqual(parsePlantUmlJson('@startjson\n@endjson').warnings, ['No JSON value was found; a note stands in place of the diagram.']);
  assert.deepEqual(read('{"a": 1} trailing').warnings, ['Text after the JSON value was ignored.']);
  assert.deepEqual(parsePlantUmlJson('[1]').warnings, ['No `@startjson` line: the text was read as PlantUML JSON anyway.']);
});

test('caps: deep nesting is shown as "…", too many values are dropped, both reported', () => {
  const deep = `${'['.repeat(100)}1${']'.repeat(100)}`;
  const nested = read(deep);
  assert.ok(nested.shown.endsWith(`${'['.repeat(32)}"…"${']'.repeat(32)}`));
  assert.deepEqual(nested.warnings, ['JSON nested deeper than 32 levels: the deeper values are shown as "…".']);
  // Far deeper than any recursion could go: skipped without building it.
  assert.doesNotThrow(() => renderDiagram(json(`${'['.repeat(200_00)}${']'.repeat(200_00)}`)));
  const many = read(`[${Array.from({ length: 6000 }, (_, i) => i).join(',')}]`);
  assert.deepEqual(many.warnings, ['JSON diagram limited to 5000 values; the rest were ignored.']);
  assert.deepEqual(parsePlantUmlJson(json(`"${'x'.repeat(200_001)}"`)).warnings, ['JSON diagram longer than 200000 characters; it was not read.']);
});

test('untrusted text: escaped in the XML, links and images never kept, markup reduced', () => {
  // Not `<w:...>`: that is PlantUML's waved-text markup, removed before escaping.
  const evil = '<x:evil/>&"\'';
  const { fragment } = renderDiagram(
    json(
      JSON.stringify({
        [evil]: evil,
        link: '[[https://example.com/x go there]]',
        image: '<img:https://example.com/logo.png>',
        markup: '<color:green>**TBC** <U+221E> <&account-login><:calendar:>',
        bold: '**whole**',
        control: 'a\bb',
      }),
    ),
  );
  assert.ok(!fragment.includes('<x:evil'));
  assert.ok(fragment.includes('&lt;x:evil/&gt;&amp;&quot;&apos;'));
  assert.ok(!fragment.includes('example.com'));
  assert.ok(fragment.includes('>go there<'));
  assert.ok(fragment.includes('>TBC ∞ <'));
  assert.ok(/<w:b\/><w:color w:val="000000"\/><w:sz w:val="\d+"\/><\/w:rPr><w:t xml:space="preserve">whole</.test(fragment));
  assert.ok(fragment.includes('a�b'));
});

test('scalars and empty values: ☒ true, ☐ false, ␀, empty boxes; arrows attached to the dot and the table', () => {
  const { fragment } = renderDiagram(json('{"t": true, "f": false, "n": null, "o": {}, "a": []}'));
  for (const text of ['☒ true', '☐ false', '␀']) assert.ok(fragment.includes(`>${text}<`), text);
  assert.equal(fragment.match(/prst="roundRect"/g)?.length, 3);
  const ids = new Set([...fragment.matchAll(/<wps:cNvPr id="(\d+)"/g)].map((m) => m[1]));
  const links = [...fragment.matchAll(/<a:stCxn id="(\d+)" idx="6"\/>\s*<a:endCxn id="(\d+)" idx="1"\/>/g)];
  assert.equal(links.length, 2);
  for (const [, from, to] of links) assert.ok(ids.has(from) && ids.has(to));
});
