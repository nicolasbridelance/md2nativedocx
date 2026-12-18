import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDiagram } from '@md2nativedocx/core';
import { ClipboardConversionError } from '../src/errors.js';
import { fragmentText, fragmentToVml } from '../src/vml-converter.js';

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

function line(id: number, xfrm: string, extra = ''): string {
  return (
    `<wps:wsp><wps:cNvPr id="${id}" name="Connector ${id}"/><wps:cNvCnPr/><wps:spPr>${xfrm}` +
    `<a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="12700"><a:solidFill><a:srgbClr val="000000"/></a:solidFill>${extra}</a:ln></wps:spPr></wps:wsp>`
  );
}

/** The drawing's VML, without the conditional comment around it. */
function vmlOf(html: string): string {
  const start = html.indexOf('<!--[if gte vml 1]>');
  const end = html.indexOf('<![endif]-->', start);
  assert.ok(start >= 0 && end > start, 'the drawing sits in one VML conditional comment');
  return html.slice(start + '<!--[if gte vml 1]>'.length, end);
}

test('a flowchart becomes a canvas with presets and attached connectors', () => {
  const out = fragmentToVml(shapes('flowchart LR\n A[Start] --> B{Ok?}\n B --> C([End])'), { idPrefix: 'f' });
  const vml = vmlOf(out.html);
  assert.match(vml, /<v:group id="f" editas="canvas"/);
  // The canvas background comes first, with Word's own shape type id.
  assert.ok(vml.indexOf('_x0000_t75') < vml.indexOf('<v:rect'));
  assert.match(vml, /<v:rect id="f_s\d+"/);
  assert.match(vml, /type="#_x0000_t4"/);
  assert.match(vml, /<v:roundrect /);
  assert.equal(out.rules.length, 2);
  for (const rule of out.rules) {
    assert.match(rule, /^<o:r id="V:Rulef\d+" type="connector" idref="#f_s\d+">/);
    for (const [, ref] of rule.matchAll(/idref="#(f_s\d+)"/g)) assert.match(vml, new RegExp(`id="${ref}"`));
  }
  assert.deepEqual(out.warnings, []);
});

test('label text cannot break out of the text, the attribute or the conditional comment', () => {
  const out = fragmentToVml(shapes('flowchart LR\n A["a & b < c > d \\" e \' f --> <![endif]--> <script>x</script>"] --> B'));
  const vml = vmlOf(out.html);
  assert.doesNotMatch(vml, /<script|<!\[endif\]|-->/);
  assert.match(vml, /a &amp; b &lt; c &gt; d/);
  assert.doesNotMatch(out.html, /&apos;/);
  // The alt attribute carries the node id only; the name never leaves its text box unescaped.
  for (const [, alt] of vml.matchAll(/alt="([^"]*)"/g)) assert.doesNotMatch(alt ?? '', /[<>]/);
});

test('a line drawn right to left keeps its ends in box order and its direction in flip', () => {
  const out = fragmentToVml(
    canvas(line(1, '<a:xfrm flipH="1"><a:off x="127000" y="254000"/><a:ext cx="1270000" cy="0"/></a:xfrm>', '<a:tailEnd type="triangle"/>')),
  );
  const tag = /<v:line [^>]*>/.exec(out.html)?.[0] ?? '';
  assert.match(tag, /from="1000,2000" to="11000,2000"/);
  assert.match(tag, /flip:x/);
  assert.match(out.html, /endarrow="block"/);
});

test('a turned elbow connector is drawn unturned, at its real place', () => {
  // The core's own bentConnector5 for a detour: a 25 EMU tall box turned a quarter turn.
  const wsp =
    '<wps:wsp><wps:cNvPr id="9" name="B--C"/><wps:cNvCnPr/><wps:spPr>' +
    '<a:xfrm rot="5400000"><a:off x="-794540" y="3989772"/><a:ext cx="3474243" cy="25"/></a:xfrm>' +
    '<a:prstGeom prst="bentConnector5"><a:avLst><a:gd name="adj1" fmla="val 5483"/>' +
    '<a:gd name="adj2" fmla="val 2147316000"/><a:gd name="adj3" fmla="val 94517"/></a:avLst></a:prstGeom>' +
    '<a:ln w="12700"><a:solidFill><a:srgbClr val="2F5496"/></a:solidFill></a:ln></wps:spPr></wps:wsp>';
  const out = fragmentToVml(canvas(wsp));
  const tag = /<v:shape id="md2n_s9"[^>]*>/.exec(out.html)?.[0] ?? '';
  assert.doesNotMatch(tag, /rotation|flip/);
  const size = /coordsize="(\d+),(\d+)"/.exec(tag);
  // The detour reaches 536 829 EMU across the flow (adj2 of a 25 EMU box): about 4 227 hundredths of a point.
  assert.ok(size && Math.abs(Number(size[1]) - 4227) <= 1 && Math.abs(Number(size[2]) - 27356) <= 1, tag);
});

test('a turned single elbow is drawn through its turned corners, with no warning', () => {
  // bentConnector3 turned a quarter turn: corners at 0, adj1 across, then down the box (fragment-reading.ts).
  const wsp =
    '<wps:wsp><wps:cNvPr id="7" name="A--B"/><wps:cNvCnPr/><wps:spPr>' +
    '<a:xfrm rot="5400000"><a:off x="0" y="0"/><a:ext cx="1270000" cy="635000"/></a:xfrm>' +
    '<a:prstGeom prst="bentConnector3"><a:avLst><a:gd name="adj1" fmla="val 50000"/></a:avLst></a:prstGeom>' +
    '<a:ln w="12700"><a:solidFill><a:srgbClr val="2F5496"/></a:solidFill></a:ln></wps:spPr></wps:wsp>';
  const out = fragmentToVml(canvas(wsp));
  assert.deepEqual(out.warnings, []);
  const path = /<v:shape id="md2n_s7"[^>]*path="([^"]*)"/.exec(out.html)?.[1] ?? '';
  // Four corners: a move and three lines.
  assert.equal((path.match(/l/g) ?? []).length, 3, path);
});

test('a path drawn without outline is a shape of its own beneath, filled and never stroked', () => {
  // An architecture service's icon: its tile has no outline, its glyph is an outline only.
  const out = fragmentToVml(shapes('architecture-beta\n service api(server)[API]'));
  assert.deepEqual(out.warnings, []);
  const tile = /<v:shape id="(md2n_s\d+)b"[^>]*>/.exec(out.html);
  assert.ok(tile, 'the tile is its own shape');
  assert.match(tile[0], /stroked="f"/);
  assert.match(tile[0], /fillcolor="#[0-9a-f]{6}"/);
  // The glyph comes after it, outlined and unfilled: its fill colour is the tile's.
  const glyph = new RegExp(`<v:shape id="${tile[1]}"[^>]*>`).exec(out.html);
  assert.ok(glyph && (glyph.index ?? 0) > (tile.index ?? 0));
  assert.match(glyph[0], /filled="f"/);
  assert.match(glyph[0], /strokecolor=/);
  assert.doesNotMatch(tile[0] + glyph[0], /path="[^"]*(?:nf|ns)/);
});

test('a cylinder keeps its fill: its rim is traced out and back, never marked nf', () => {
  const out = fragmentToVml(shapes('flowchart LR\n A[(Base)]'));
  const tag = /<v:shape id="md2n_s\d+"[^>]*path="([^"]*)"[^>]*>/.exec(out.html);
  assert.ok(tag);
  assert.doesNotMatch(tag[1] ?? '', /nf|ns/);
  assert.match(tag[0], /fillcolor="#[0-9a-f]{6}"/);
});

test('shape text uses No Spacing, so Word keeps it centred', () => {
  const out = fragmentToVml(shapes('flowchart LR\n A[Start]'));
  assert.match(out.html, /<v:textbox[^>]*><div><p class=MsoNoSpacing/);
});

test('an id prefix that could break out of an id is refused', () => {
  assert.throws(() => fragmentToVml(shapes('flowchart LR\n A'), { idPrefix: 'a" onload="x' }), ClipboardConversionError);
  assert.throws(() => fragmentToVml(shapes('flowchart LR\n A'), { idPrefix: '' }), ClipboardConversionError);
});

test('DTD and entity declarations are refused', () => {
  assert.throws(() => fragmentToVml('<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><w:p>&e;</w:p>'), ClipboardConversionError);
});

test('every diagram family converts with no unknown construct passed through', () => {
  const sources = [
    'sequenceDiagram\n Alice->>Bob: Hi\n Bob-->>Alice: Hello\n Note over Alice,Bob: a note',
    'classDiagram\n Animal <|-- Dog\n Animal : +String name\n Dog o-- Bone',
    'pie title Parts\n "A" : 40\n "B" : 60',
    'mindmap\n  root((Root))\n    One\n    Two',
    'erDiagram\n CLIENT ||--o{ ORDER : places',
    'stateDiagram-v2\n [*] --> On\n On --> Off\n Off --> [*]',
    'gantt\n dateFormat YYYY-MM-DD\n section S\n Task :a1, 2024-01-01, 3d',
  ];
  for (const source of sources) {
    const out = fragmentToVml(shapes(source));
    const vml = vmlOf(out.html);
    assert.doesNotMatch(vml, /wps:|a:|w:t\b/, source);
    assert.ok(!out.warnings.some((w) => /has no clipboard mapping and was dropped/.test(w)), `${source}: ${out.warnings.join('; ')}`);
  }
});

test('fragmentText lists the diagram text, unescaped, one line per paragraph', () => {
  const text = fragmentText(shapes('flowchart LR\n A["a & b"] --> B[c]'));
  assert.deepEqual(text.split('\n').filter(Boolean).sort(), ['a & b', 'c']);
});
