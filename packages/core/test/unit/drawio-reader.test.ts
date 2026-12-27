import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { readDrawioFile, type Inflater } from '../../src/drawio-reader/index.js';
import { labelText, readLabel, type DrawioLabel } from '../../src/drawio-reader/label.js';
import { DRAWIO_LIMITS, DrawioRefusedError } from '../../src/drawio-reader/limits.js';
import type { DrawioPage } from '../../src/drawio-reader/types.js';
import { buildDrawioFile, renderDiagramDrawio } from '../../src/render-diagram-drawio.js';
import { escapeXml } from '../../src/translator/xml-escape.js';

/** The reader of `.drawio` files: one test per line of ADR 0017 §A and §B, then the drawing itself. */

/** As `zlibInflater` in the CLI. */
const inflate: Inflater = (data, limit) => {
  try {
    return inflateRawSync(data, { maxOutputLength: limit + 1 });
  } catch (err) {
    if ((err as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE') return null;
    throw err;
  }
};

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const model = (cells: string): string => `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel>`;
const file = (...diagrams: string[]): string => `<mxfile host="x">${diagrams.map((d, i) => `<diagram id="d${i}" name="P${i}">${d}</diagram>`).join('')}</mxfile>`;
const pack = (xml: string): string => deflateRawSync(encodeURIComponent(xml)).toString('base64');
const box = (id: string, value: string, style = 'html=1;', extra = '', geometry = 'x="10" y="20" width="120" height="60"'): string =>
  `<mxCell id="${id}" value="${escapeXml(value)}" style="${escapeXml(style)}" vertex="1" parent="1" ${extra}><mxGeometry ${geometry} as="geometry"/></mxCell>`;

const read = (text: string): Promise<DrawioPage[]> => readDrawioFile(bytes(text), { inflate });
const readOne = async (cells: string): Promise<DrawioPage> => (await read(file(model(cells))))[0]!;
const refused = (text: string | Uint8Array, reason: RegExp): Promise<void> =>
  assert.rejects(readDrawioFile(typeof text === 'string' ? bytes(text) : text, { inflate }), (err: unknown) => err instanceof DrawioRefusedError && reason.test(err.reason));

// --- ADR 0017 §A: the whole file refused -------------------------------------------------------------------

test('refused: a file above 20 MB, before anything is read', async () => {
  await refused(new Uint8Array(DRAWIO_LIMITS.maxFileBytes + 1), /larger than 20 MB/);
});

test('refused: a decompression bomb, stopped at the limit while inflating', async () => {
  let asked = 0;
  const bomb = deflateRawSync(Buffer.alloc(DRAWIO_LIMITS.maxInflatedBytes + 1, 0x20)).toString('base64');
  await assert.rejects(
    readDrawioFile(bytes(file(bomb)), { inflate: (data, limit) => ((asked = limit), inflate(data, limit)) }),
    (err: unknown) => err instanceof DrawioRefusedError && /decompresses to more than 50 MB/.test(err.reason),
  );
  assert.equal(asked, DRAWIO_LIMITS.maxInflatedBytes);
});

test('refused: pages that pass the decompressed limit only together, whatever the inflater returns', async () => {
  const limits: number[] = [];
  const counting: Inflater = (data, limit) => {
    limits.push(limit);
    return inflate(data, limit);
  };
  const page = model(box('a', 'A'));
  await readDrawioFile(bytes(file(pack(page), pack(page))), { inflate: counting });
  assert.equal(limits[0]! - limits[1]!, encodeURIComponent(page).length);
  // An inflater that ignores its limit is not trusted.
  await assert.rejects(readDrawioFile(bytes(file(pack(page))), { inflate: () => new Uint8Array(DRAWIO_LIMITS.maxInflatedBytes + 1) }), DrawioRefusedError);
});

test('refused: anything but UTF-8, before and after decompression', async () => {
  await refused(new Uint8Array([...bytes('<mxfile>'), 0xff, ...bytes('</mxfile>')]), /UTF-8/);
  await refused(new Uint8Array(Buffer.from('\ufeff' + file(model('')), 'utf16le')), /UTF-8/);
  await refused(new Uint8Array(Buffer.from('<!DOCTYPE x>' + file(model('')), 'utf16le')), /UTF-8/);
  await refused(`<?xml version="1.0" encoding="UTF-16"?>${file(model(''))}`, /UTF-8/);
  await refused(file(deflateRawSync(Buffer.from([0x3c, 0xff])).toString('base64')), /UTF-8/);
  await refused(file(deflateRawSync('%FF%FE').toString('base64')), /encoded/);
  // A byte order mark and a UTF-8 declaration are fine.
  assert.equal((await read(`\ufeff<?xml version="1.0" encoding="UTF-8"?>${file(model(''))}`)).length, 1);
});

test('refused: a document type or an entity, in the file and in a compressed page', async () => {
  const doctype = '<!DOCTYPE mxGraphModel [<!ENTITY x SYSTEM "file:///etc/passwd">]>';
  await refused(doctype + file(model('')), /document type/);
  await refused(`<!doctype x>${file(model(''))}`, /document type/);
  await refused(file(pack(doctype + model(box('a', 'x')))), /document type/);
  // Hidden one step further: only visible once the percent encoding is undone too.
  await refused(file(deflateRawSync('%3C%21DOCTYPE%20x%3E' + encodeURIComponent(model(''))).toString('base64')), /document type/);
  await refused(file(model('<mxCell id="a" value="&x;"/>')), /unknown entity/);
  await refused(file(model('<mxCell id="a" value="&#0;"/>')), /forbids/);
  await refused(file(model('<mxCell id="a" value="&#xD800;"/>')), /forbids/);
  await refused(file(model('<![CDATA[x]]>')), /declaration/);
});

test('refused: damaged base64, deflate or encoding, and a second level of compression', async () => {
  await refused(file('not base64!'), /base64/);
  await refused(file('AAAA===='), /base64/);
  await refused(file(Buffer.from('not deflate at all').toString('base64')), /decompressed/);
  await refused(file(deflateRawSync('%zz').toString('base64')), /encoded/);
  await refused(file(pack(file(pack(model(''))))), /not a plain drawing/);
  await refused(file(pack(pack(model('')))), /well-formed/);
});

test('refused: another root (library, SVG), or a page with two drawings', async () => {
  await refused('<mxlibrary>[]</mxlibrary>', /not a draw\.io drawing/);
  await refused('<svg xmlns="http://www.w3.org/2000/svg"/>', /not a draw\.io drawing/);
  await refused(file(model('') + model('')), /two drawings/);
  await refused(file(model('') + pack(model(''))), /two drawings/);
  await refused('', /no element/);
});

test('read: a bare mxGraphModel is one page', async () => {
  const pages = await read(model(box('a', 'A')));
  assert.equal(pages.length, 1);
  assert.equal(pages[0]!.name, 'Page-1');
  assert.equal(pages[0]!.shapes.length, 1);
});

test('refused: more than 100 pages, 2,000 elements in a page or 32 levels of XML; read at the limit', async () => {
  assert.equal((await read(file(...Array<string>(100).fill(model(''))))).length, 100);
  await refused(file(...Array<string>(101).fill(model(''))), /100 pages/);
  const cells = (n: number): string => Array.from({ length: n }, (_, i) => box(`c${i}`, '')).join('');
  assert.equal((await readOne(cells(1998))).shapes.length, 1998); // with draw.io's root and layer
  await refused(file(model(cells(1999))), /2000 elements/);
  await refused(file(pack(model(cells(1999)))), /2000 elements/);
  // mxfile, diagram, mxGraphModel and root are the first four levels.
  const nested = (n: number): string => '<x>'.repeat(n) + '</x>'.repeat(n);
  await readOne(nested(28));
  await refused(file(model(nested(29))), /32 levels/);
  await refused(file(model('<x/>'.repeat(40_000))), /XML elements/);
});

test('refused: the same id twice, and elements inside one another in a loop', async () => {
  await refused(file(model(box('a', '') + box('a', ''))), /same id/);
  await refused(file(model('<UserObject id="a"><mxCell parent="1"/></UserObject>' + box('a', ''))), /same id/);
  await refused(file(model('<mxCell id="a" parent="b"/><mxCell id="b" parent="a"/>')), /loop/);
  await refused(file(model('<mxCell id="a" parent="a"/>')), /loop/);
});

test('ids named after object properties are ids like any other', async () => {
  const page = await readOne(box('__proto__', 'A') + box('constructor', 'B') + '<mxCell id="toString" edge="1" parent="1" source="__proto__" target="constructor"><mxGeometry relative="1" as="geometry"/></mxCell>');
  assert.deepEqual([page.connectors[0]!.start.shape, page.connectors[0]!.end.shape], ['s1', 's2']);
  assert.equal(({} as Record<string, unknown>)['vertex'], undefined);
});

test('refused: XML that is not well-formed', async () => {
  for (const bad of ['<mxfile>', '<mxfile></x>', '<mxfile a=b/>', '<mxfile a="1" a="2"/>', '<mxfile a="1"b="2"/>', '<mxfile/><mxfile/>', '<mxfile/>text', '<mxfile><!-- </mxfile>', '<mxfile a="<"/>', '<mxfile><?php x ?></mxfile>', '<mxfile']) {
    await refused(bad, /well-formed/);
  }
});

// --- ADR 0017 §B: read, the element left out and said ------------------------------------------------------

const noLosses = () => ({ images: 0, links: 0, hiddenTexts: 0, cutLabels: 0 });
const html = (value: string, fontStyle = 0): { label: DrawioLabel; losses: ReturnType<typeof noLosses> } => {
  const losses = noLosses();
  return { label: readLabel(value, true, fontStyle, losses), losses };
};

test('an HTML label: its text and five formattings, nothing else', () => {
  assert.deepEqual(html('a <b>bold <i>both</i></b><br><u>under</u>').label, [
    { text: 'a ' },
    { text: 'bold ', bold: true },
    { text: 'both', bold: true, italic: true },
    { break: true },
    { text: 'under', underline: true },
  ]);
  assert.deepEqual(html('<span style="font-weight: 700; font-style:italic">x</span><font color="red" style="font-size:20px">y</font>', 4).label, [
    { text: 'x', bold: true, italic: true, underline: true },
    { text: 'y', underline: true, colour: 'FF0000' },
  ]);
  const text = (value: string): string => labelText(html(value).label);
  assert.equal(text('<div>one</div><div><br></div><div>two</div>'), 'one\n\ntwo');
  assert.equal(text('one<div>two</div>three'), 'one\ntwo\nthree');
  assert.equal(text('  a \n  b&nbsp;&amp;&eacute;&#8364; '), 'a b\u00a0&\u00e9\u20ac');
  assert.equal(text('<table><tr><td>a</td><td>b</td></tr><tr><td>c</td></tr></table>'), 'a b\nc');
  assert.equal(text('1 < 2 <3 && x'), '1 < 2 <3 && x');
  assert.equal(text('x&#1;y'), 'xy');
});

test('an HTML label: a colour is checked digits or the element\'s own, never text of the file', () => {
  const colours = (value: string): Array<string | undefined> => html(value).label.map((t) => ('text' in t ? t.colour : 'break'));
  assert.deepEqual(colours('a<font color="#fff">b</font><span style="COLOR : rgb(255, 0, 128)">c<b>d</b></span>e'), [undefined, 'FFFFFF', 'FF0080', 'FF0080', undefined]);
  assert.deepEqual(colours('<font color="blue" style="color: light-dark(rgb(1, 2, 3), rgb(4, 5, 6));">a</font>'), ['010203']);
  assert.deepEqual(colours('<font style="color:#00ff00 !important" color="blue">a</font>'), ['00FF00']);
  // The last declaration understood wins, the way CSS reads them; `background-color` is another property.
  assert.deepEqual(colours('<i style="color:red;color:var(--x, #000);background-color:#123456">a</i>'), ['FF0000']);
  for (const bad of ['#12', 'url(http://evil.example)', 'rgb(1,2)', 'rgb(1,2,3', '&quot;/&gt;&lt;x y=&quot;', 'expression(1)', 'inherit', '']) {
    assert.deepEqual(colours(`<font color="${bad}">a</font><font style="color:${bad}">b</font>`), [undefined], bad);
  }
  assert.deepEqual(colours('<font color="red">a</font><font color="#ff0000">b</font>'), ['FF0000']);
});

test('an HTML label: transparent text is not seen in draw.io, so it does not come out', () => {
  for (const clear of ['transparent', 'rgba(1, 2, 3, 0)', 'rgba(1,2,3,0.0)']) {
    const { label, losses } = html(`ok <span style="color:${clear}">secret <b style="color:red">seen</b></span>`);
    assert.equal(labelText(label), 'ok seen', clear);
    assert.equal(losses.hiddenTexts, 1);
  }
});

test('an HTML label: scripts, comments and hidden text never come out', () => {
  for (const bad of [
    '<script>alert(1)</script>', '<SCRIPT>alert(1)', '<style>a{}</style>', '<!-- alert(1) -->', '<!-- alert(1)', '<iframe src="x">alert(1)</iframe>',
    '<span style="display : NONE">alert(1)</span>', '<div style="visibility:hidden"><b>alert(1)</b></div>', '<p hidden>alert(1)</p>', '<i style="font-size:0px">alert(1)</i>', '<i style="opacity: 0">alert(1)</i>',
    '<b title="alert(1)', '<img src=x onerror="alert(1)">', '<svg onload="alert(1)"><text>alert(1)</text></svg>',
  ]) {
    assert.equal(labelText(html(`ok ${bad}`).label), 'ok', bad);
  }
  assert.equal(html('<span style="display:none">secret</span>').losses.hiddenTexts, 1);
  // Text in a style that only looks like a hiding one stays.
  assert.equal(labelText(html('<span style="font-size:0.9em;opacity:0.5">seen</span>').label), 'seen');
  assert.equal(labelText(html('<span style="display:none">no</span>yes').label), 'yes');
});

test('an HTML label: links keep their words, pictures are dropped, both counted', () => {
  const { label, losses } = html('see <a href="javascript:alert(1)">this</a> <img src="\\\\server\\share\\x.png">');
  assert.deepEqual(label, [{ text: 'see this' }]);
  assert.deepEqual(losses, { images: 1, links: 1, hiddenTexts: 0, cutLabels: 0 });
});

test('a label stops at 10,000 characters, and says so', async () => {
  const { label, losses } = html('é'.repeat(10_001));
  assert.equal(labelText(label).length, 10_000);
  assert.equal(losses.cutLabels, 1);
  assert.equal(html('<br>'.repeat(20_000) + 'x').label.length, 0);
  const page = await readOne(box('a', 'x'.repeat(10_001), ''));
  assert.deepEqual(page.warnings, ['1 label cut: too long.']);
});

test('a label is read in linear time', () => {
  const start = performance.now();
  for (const piece of ['<b>', '<', '</b>', '<b ', '<b a="', "<b a='", '<script>', '<!--', '&', '&#', ' ', '<div>', '<p style="', '= ', '<a href=']) html(piece.repeat(200_000));
  assert.ok(performance.now() - start < 10_000);
});

test('pictures, links, actions, tooltips and custom properties: not carried over, all reported', async () => {
  const url = 'http://evil.example/x.png';
  const page = await readOne(
    box('a', 'photo', `shape=image;image=${url};html=1;`) +
      box('b', 'icon', 'html=1;image=file://server/share/x.png;') +
      `<UserObject id="c" label="go" link="data:action/json,{}" tooltip="secret tip" owner="secret owner"><mxCell style="html=1;fontSource=https%3A%2F%2Fevil.example%2Ff;" vertex="1" parent="1"><mxGeometry width="10" height="10" as="geometry"/></mxCell></UserObject>`,
  );
  assert.deepEqual(page.shapes.map((s) => [s.figure, labelText(s.label)]), [['picture', 'photo'], ['picture', 'icon'], ['rect', 'go']]);
  assert.deepEqual(page.warnings, [
    '2 pictures not carried over (never opened).',
    '1 link or action removed, the text kept.',
    '1 tooltip left out.',
    'custom properties of 1 element left out.',
  ]);
  assert.doesNotMatch(JSON.stringify(page), /evil|share|secret|action\/json/);
});

test('a stencil or an unknown shape is a rectangle, its content never inflated', async () => {
  let calls = 0;
  const pages = await readDrawioFile(bytes(file(model(box('a', 'A', `shape=stencil(${pack('<shape/>')});html=1;`) + box('b', 'B', 'shape=mxgraph.aws4.lambda;')))), {
    inflate: (data, limit) => ((calls += 1), inflate(data, limit)),
  });
  assert.equal(calls, 0);
  assert.deepEqual(pages[0]!.shapes.map((s) => s.figure), ['rect', 'rect']);
  assert.deepEqual(pages[0]!.warnings, ['2 shapes of a kind not drawn here made plain shapes.']);
});

test('what is hidden in draw.io is left out: a layer, an element, the contents of a folded container', async () => {
  const child = (id: string, parent: string, attributes = ''): string => `<mxCell id="${id}" value="secret" vertex="1" parent="${parent}" ${attributes}><mxGeometry width="10" height="10" as="geometry"/></mxCell>`;
  const page = await readOne(
    '<mxCell id="layer" parent="0" visible="0"/>' + child('a', 'layer') + child('b', '1', 'visible="0"') + child('b2', 'b') +
      box('folded', 'shown', 'swimlane;', 'collapsed="1"') + child('c', 'folded') + child('d', 'folded') + box('out', 'shown', '', 'opacity="1"') +
      box('clear', 'secret', 'opacity=0;') + box('mute', 'secret', 'noLabel=1;') +
      '<mxCell id="e1" edge="1" parent="1" source="c" target="out"><mxGeometry relative="1" as="geometry"/></mxCell>' +
      '<mxCell id="e2" edge="1" parent="1" source="c" target="d"><mxGeometry relative="1" as="geometry"/></mxCell>',
  );
  assert.doesNotMatch(JSON.stringify(page), /secret/);
  assert.deepEqual(page.shapes.map((s) => labelText(s.label)), ['shown', 'shown', '']);
  // As in draw.io, a connector to a folded element holds to its container; one wholly inside is not shown.
  assert.equal(page.connectors.length, 1);
  assert.deepEqual([page.connectors[0]!.start.shape, page.connectors[0]!.end.shape], ['s1', 's2']);
  assert.deepEqual(page.warnings, ['7 hidden elements (hidden, in a hidden layer or in a folded container) left out.', '1 label had text draw.io does not show, left out.']);
});

test('styles: colours are six hexadecimal digits, everything else from a closed list', async () => {
  const bad = '"/><x y="';
  const page = await readOne(
    box('a', '', 'fillColor=#abc;strokeColor=none;fontColor=light-dark(#123456, #ffffff);') +
      box('b', '', `fillColor=${bad};strokeColor=url(http://evil.example);fontColor=#12345g;align=${bad};verticalAlign=${bad};direction=${bad};rotation=${bad};`) +
      box('c', '', 'fillColor=default;strokeColor=red;ellipse;'),
  );
  const [a, b, c] = page.shapes;
  assert.deepEqual([a!.fill, a!.stroke.colour, a!.text.colour], ['AABBCC', undefined, '123456']);
  assert.deepEqual([b!.fill, b!.stroke.colour, b!.text], ['FFFFFF', '000000', { colour: '000000', sizePx: 12, align: 'center', verticalAlign: 'middle' }]);
  assert.deepEqual([c!.fill, c!.stroke.colour, c!.figure], ['FFFFFF', 'FF0000', 'ellipse']);
  assert.doesNotMatch(JSON.stringify(page), /evil|<x/);
});

test('numbers: finite and bounded, the default otherwise', async () => {
  for (const bad of ['Infinity', 'NaN', '1e999', '-1e300', '0x10', '', '1,5', '9'.repeat(50)]) {
    const page = await readOne(box('a', '', `strokeWidth=${bad};fontSize=${bad};rotation=${bad};opacity=${bad};`, '', `x="${bad}" y="${bad}" width="${bad}" height="-5"`));
    const shape = page.shapes[0]!;
    assert.deepEqual(shape.box, { x: 0, y: 0, width: 0, height: 0 }, bad);
    assert.deepEqual([shape.stroke.widthPx, shape.text.sizePx, shape.rotation, shape.opacity], [1, 12, 0, 100], bad);
  }
  // Containers inside one another cannot add up beyond the bound either.
  let cells = '';
  for (let i = 0; i < 50; i++) cells += `<mxCell id="n${i}" vertex="1" parent="${i === 0 ? '1' : `n${i - 1}`}"><mxGeometry x="900000" width="9" height="9" as="geometry"/></mxCell>`;
  for (const shape of (await readOne(cells)).shapes) assert.ok(Math.abs(shape.box.x) <= 1e6);
});

// --- The drawing ------------------------------------------------------------------------------------------

test('contents are placed in absolute px, and know the shape they are in', async () => {
  const page = await readOne(
    box('c', 'Lane', 'swimlane;startSize=30;', '', 'x="100" y="200" width="300" height="200"') +
      '<mxCell id="n" value="In" vertex="1" parent="c"><mxGeometry x="10" y="40" width="80" height="40" as="geometry"/></mxCell>' +
      '<mxCell id="port" vertex="1" parent="n"><mxGeometry x="1" y="0.5" width="10" height="10" relative="1" as="geometry"><mxPoint x="-5" y="-5" as="offset"/></mxGeometry></mxCell>' +
      '<mxCell id="e" value="yes" style="edgeStyle=orthogonalEdgeStyle;exitX=1;exitY=0.5;dashed=1;endArrow=block;endFill=0;" edge="1" parent="c" source="n" target="1">' +
      '<mxGeometry x="-0.5" relative="1" as="geometry"><mxPoint x="250" y="150" as="targetPoint"/><Array as="points"><mxPoint x="120" y="60"/></Array></mxGeometry></mxCell>' +
      '<mxCell id="l" value="more" style="edgeLabel;html=1;" vertex="1" connectable="0" parent="e"><mxGeometry x="0.7" relative="1" as="geometry"><mxPoint y="-9" as="offset"/></mxGeometry></mxCell>',
  );
  assert.deepEqual(page.warnings, []);
  assert.deepEqual(page.shapes.map((s) => [s.id, s.parent, s.box.x, s.box.y]), [['s1', undefined, 100, 200], ['s2', 's1', 110, 240], ['s3', 's2', 185, 255]]);
  assert.equal(page.shapes[0]!.headerSize, 30);
  const [c] = page.connectors;
  assert.deepEqual(c!.start, { arrow: 'none', filled: true, at: { x: 1, y: 0.5 }, shape: 's2' });
  assert.deepEqual(c!.end, { arrow: 'triangle', filled: false, point: { x: 350, y: 350 } });
  assert.deepEqual(c!.points, [{ x: 220, y: 260 }]);
  assert.deepEqual([c!.route, c!.stroke.dashed], ['orthogonal', true]);
  assert.deepEqual(c!.labels.map((l) => [labelText(l.label), l.at, l.offset.y]), [['yes', -0.5, 0], ['more', 0.7, -9]]);
});

test('an empty page, an orphan and a connector joined to nothing', async () => {
  const [empty, page] = await read(file('', model('<mxCell id="a" value="x" vertex="1" parent="gone"><mxGeometry as="geometry"/></mxCell><mxCell id="e" edge="1" parent="1"><mxGeometry relative="1" as="geometry"/></mxCell>')));
  assert.deepEqual(empty, { name: 'P0', shapes: [], connectors: [], warnings: [] });
  assert.deepEqual(page!.warnings, ['1 element attached to nothing on the page left out.', '1 connector without a start or an end left out.']);
});

test('a plain and a compressed page read the same', async () => {
  const drawing = model(box('a', '<b>Été</b> 100 %') + box('b', 'B', 'rhombus;'));
  const [plain] = await read(file(drawing));
  const [packed] = await read(file(pack(drawing)));
  assert.deepEqual(packed, plain);
});

test("this project's own .drawio files are read back whole", async () => {
  const folder = new URL('../../../../../test-corpus/drawio/', import.meta.url);
  let pages = 0;
  for (const name of readdirSync(folder).filter((n) => /\.(mmd|puml)$/.test(n))) {
    const { page } = renderDiagramDrawio(readFileSync(new URL(name, folder), 'utf8'));
    const [back] = await read(buildDrawioFile([page]));
    assert.deepEqual(back!.warnings, [], name);
    const attached = (page.graphModel.match(/ edge="1"/g) ?? []).length;
    assert.equal(back!.connectors.length, attached, name);
    assert.ok(back!.shapes.length > 0, name);
    pages += 1;
  }
  assert.ok(pages > 20);
});
