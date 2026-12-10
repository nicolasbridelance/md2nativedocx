import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDiagram } from '@md2nativedocx/core';
import { ClipboardConversionError } from '../src/errors.js';
import { fragmentToSvg } from '../src/svg-converter.js';

function shapes(source: string): string {
  return renderDiagram(source, { smartArt: false, nativeCharts: false }).fragment;
}

/** A canvas holding the given `wps:wsp` elements, as the core wraps them. */
function canvas(...wsp: string[]): string {
  return (
    '<w:p><w:r><w:drawing><wp:inline><wp:extent cx="2540000" cy="1270000"/><a:graphic><a:graphicData>' +
    `<wpc:wpc>${wsp.join('')}</wpc:wpc></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
  );
}

test('a flowchart becomes one svg with its shapes, text and arrowheads', () => {
  const out = fragmentToSvg(shapes('flowchart LR\n A[Start] -->|yes| B{Ok?}\n B -.-> C([End])'), { idPrefix: 'f' });
  assert.equal(out.html.match(/<svg /g)?.length, 1);
  assert.match(out.html, /<rect /);
  assert.match(out.html, /<path d="M[\d.]+ 0L/); // the decision's diamond
  assert.match(out.html, /<rect [^>]*rx="/); // the stadium as a rounded rectangle
  assert.match(out.html, /stroke-dasharray="/);
  for (const label of ['Start', 'Ok?', 'End', 'yes']) assert.ok(out.html.includes(`>${label}</span>`), label);
  // Every marker used is defined once, in the drawing.
  const used = new Set([...out.html.matchAll(/marker-(?:start|end)="url\(#([^)]+)\)"/g)].map((m) => m[1]));
  assert.ok(used.size > 0);
  for (const id of used) assert.equal(out.html.split(`<marker id="${id}"`).length - 1, 1, id);
  // The canvas is sized as in the .docx (the extent in EMU, as CSS pixels).
  const extent = /<wp:extent cx="(\d+)" cy="(\d+)"/.exec(shapes('flowchart LR\n A[Start] -->|yes| B{Ok?}\n B -.-> C([End])'));
  assert.ok(extent);
  assert.match(out.html, new RegExp(`width="${Math.round((Number(extent[1]) / 9525) * 100) / 100}"`));
  assert.deepEqual(out.warnings, []);
});

test('the alternative text of the drawing labels the svg', () => {
  const out = fragmentToSvg(shapes('flowchart LR\n accTitle: Approval\n accDescr: Draft goes to review\n A --> B'));
  assert.match(out.html, /<svg [^>]*role="img" aria-label="Draft goes to review"/);
});

test('label text cannot break out of the text, an attribute or the svg', () => {
  const out = fragmentToSvg(shapes('flowchart LR\n A["a & b < c > d \\" e \' f </svg><script>x</script>"] --> B'));
  assert.doesNotMatch(out.html, /<script|onerror/i);
  assert.equal(out.html.match(/<\/svg>/g)?.length, 1);
  assert.match(out.html, /a &amp; b &lt; c &gt; d/);
  for (const [, label] of out.html.matchAll(/aria-label="([^"]*)"/g)) assert.doesNotMatch(label ?? '', /[<>]/);
});

test('colours that are not six hex digits never reach the svg', () => {
  const wsp =
    '<wps:wsp><wps:cNvPr id="2" name="A"/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="914400" cy="457200"/></a:xfrm>' +
    '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="red&quot; onload=&quot;x"/></a:solidFill>' +
    '<a:ln w="12700"><a:solidFill><a:schemeClr val="accent9"/></a:solidFill><a:tailEnd type="weird"/></a:ln></wps:spPr></wps:wsp>';
  const out = fragmentToSvg(canvas(wsp));
  assert.doesNotMatch(out.html, /onload|red/);
  assert.match(out.html, /fill="#000000"/);
  assert.ok(out.warnings.some((w) => w.includes('colour')));
});

test('a turned connector is drawn through its turned corners', () => {
  const wsp =
    '<wps:wsp><wps:cNvPr id="4" name="C"/><wps:cNvCnPr/><wps:spPr><a:xfrm rot="5400000"><a:off x="0" y="0"/><a:ext cx="1270000" cy="0"/></a:xfrm>' +
    '<a:prstGeom prst="straightConnector1"><a:avLst/></a:prstGeom><a:ln w="12700"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln></wps:spPr></wps:wsp>';
  const out = fragmentToSvg(canvas(wsp));
  // A 100 pt line turned a quarter about its centre: vertical, from (50, -50) to (50, 50) pt.
  assert.match(out.html, /d="M5000 -5000L5000 5000"/);
});

test('every diagram type the core draws converts without a warning', () => {
  const sources = [
    'sequenceDiagram\n Alice->>Bob: Hello\n Bob-->>Alice: Hi\n Note over Alice,Bob: a note',
    'classDiagram\n Animal <|-- Duck\n Animal : +int age',
    'stateDiagram-v2\n [*] --> Still\n Still --> [*]',
    'pie title Pets\n "Dogs" : 386\n "Cats" : 85',
    'gantt\n dateFormat YYYY-MM-DD\n section S\n Task A :a1, 2024-01-01, 30d',
    'erDiagram\n CUSTOMER ||--o{ ORDER : places',
    'flowchart TD\n A[(Db)] --> B>Flag] --> C{{Hex}} --> D[/Lean/] --> E((Circle))',
  ];
  for (const source of sources) assert.deepEqual(fragmentToSvg(shapes(source)).warnings, [], source.split('\n')[0]);
});

test('ids must be safe to place in the markup', () => {
  assert.throws(() => fragmentToSvg(shapes('flowchart LR\n A --> B'), { idPrefix: '"><x' }), ClipboardConversionError);
});
