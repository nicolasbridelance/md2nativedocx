import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { layOutPage, SIDE, type DrawnLine, type DrawnShape } from '../../src/drawio-reader/drawing/elements.js';
import { drawPageOdf } from '../../src/drawio-reader/drawing/to-odf.js';
import { drawPageOoxml } from '../../src/drawio-reader/drawing/to-ooxml.js';
import { readDrawioFile } from '../../src/drawio-reader/index.js';
import { labelText } from '../../src/drawio-reader/label.js';
import type { DrawioPage } from '../../src/drawio-reader/types.js';
import { buildDrawioFile, renderDiagramDrawio } from '../../src/render-diagram-drawio.js';
import { escapeXml } from '../../src/translator/xml-escape.js';
import { assertWellFormedXml } from '../well-formed-xml.js';

/** The drawing of `.drawio` pages: what is drawn and where (`layOutPage`), then how Word and LibreOffice are told. */

type Rect = [x: number, y: number, width: number, height: number];

const box = (id: string, value: string, style: string, [x, y, width, height]: Rect, parent = '1'): string =>
  `<mxCell id="${id}" value="${escapeXml(value)}" style="${style}" vertex="1" parent="${parent}"><mxGeometry x="${x}" y="${y}" width="${width}" height="${height}" as="geometry"/></mxCell>`;
const edge = (source: string, target: string, style: string, value = '', points = ''): string =>
  `<mxCell id="e-${source}-${target}" value="${escapeXml(value)}" style="${style}" edge="1" parent="1" source="${source}" target="${target}"><mxGeometry relative="1" as="geometry">${points}</mxGeometry></mxCell>`;

const readAll = (file: string): Promise<DrawioPage[]> =>
  readDrawioFile(new TextEncoder().encode(file), { inflate: (data, limit) => inflateRawSync(data, { maxOutputLength: limit + 1 }) });
const read = async (cells: string, name = 'P'): Promise<DrawioPage> =>
  (await readAll(`<mxfile><diagram name="${escapeXml(name)}"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel></diagram></mxfile>`))[0]!;

interface Laid {
  page: DrawioPage;
  elements: Array<DrawnShape | DrawnLine>;
  shapes: DrawnShape[];
  lines: DrawnLine[];
}
const layOut = async (cells: string): Promise<Laid> => {
  const page = await read(cells);
  const { elements } = layOutPage(page, () => true);
  return {
    page,
    elements,
    shapes: elements.filter((e): e is DrawnShape => e.kind === 'shape'),
    lines: elements.filter((e): e is DrawnLine => e.kind === 'line'),
  };
};
const way = (line: DrawnLine | undefined): number[][] => line!.route.points.map((p) => [Math.round(p.x), Math.round(p.y)]);
const word = (page: DrawioPage): string => drawPageOoxml(page).fragment;
const writer = (page: DrawioPage): string => drawPageOdf(page, { idPrefix: 'd1' }).fragment;

const A = box('a', 'A', 'html=1;', [0, 0, 100, 60]);
const RIGHT = box('b', 'B', 'html=1;', [300, 0, 100, 60]);
const BELOW = box('b', 'B', 'html=1;', [300, 200, 100, 60]);
const ORTHOGONAL = 'edgeStyle=orthogonalEdgeStyle;';

// --- Lines keep to the shapes they join --------------------------------------------------------------------

test('a line between two middles is attached by their numbers, in Word and in LibreOffice', async () => {
  const { page, lines } = await layOut(A + RIGHT + edge('a', 'b', ORTHOGONAL));
  assert.deepEqual(way(lines[0]), [[100, 30], [300, 30]]);
  assert.match(word(page), /<a:stCxn id="2" idx="3"\/><a:endCxn id="3" idx="1"\/>/);
  assert.match(writer(page), /draw:start-shape="d1-s1" draw:start-glue-point="1" draw:end-shape="d1-s2" draw:end-glue-point="3"/);
  assert.equal(drawPageOdf(page, { idPrefix: 'd1' }).looseLines, 0);
});

test('a line fixed off the middle of a side gets a point of its own there', async () => {
  const { page, shapes, lines } = await layOut(A + BELOW + edge('a', 'b', `${ORTHOGONAL}exitX=1;exitY=0.25;entryX=0.5;entryY=0;`));
  assert.deepEqual(way(lines[0]), [[100, 15], [350, 15], [350, 200]]);
  assert.deepEqual(shapes[0]!.sites, [{ at: { x: 100, y: 15 }, side: SIDE.right }]);
  assert.deepEqual(shapes[1]!.sites, []);
  const xml = word(page);
  // A ready-made rectangle has no such point: the shape is drawn, its fifth point (4) is the line's.
  assert.match(xml, /<a:gd name="siteX0" fmla="\*\/ w 100000 100000"\/><a:gd name="siteY0" fmla="\*\/ h 25000 100000"\/>/);
  assert.equal(xml.match(/<a:cxn /g)!.length, 5);
  assert.match(xml, /<a:stCxn id="2" idx="4"\/><a:endCxn id="3" idx="0"\/>/);
  assert.match(writer(page), /draw:glue-points="21600 5400"/);
  assert.match(writer(page), /draw:start-glue-point="4"[^>]* draw:end-glue-point="0"/);
});

test('a line meets a UML activation bar level with its other end, and a centre perimeter in its middle', async () => {
  const bar = await layOut(A + box('b', '', 'perimeter=orthogonalPerimeter;', [300, -100, 10, 400]) + edge('a', 'b', ''));
  assert.deepEqual(way(bar.lines[0]), [[100, 30], [300, 30]]);
  const dot = await layOut(A + box('b', '', 'ellipse;perimeter=centerPerimeter;', [300, -100, 40, 40]) + edge('a', 'b', ''));
  assert.deepEqual(way(dot.lines[0]).at(-1), [320, -80]);
});

test('an elbow runs across by default, down when its style says so, through its fixed point', async () => {
  const across = await layOut(A + BELOW + edge('a', 'b', 'edgeStyle=elbowEdgeStyle;'));
  assert.deepEqual(way(across.lines[0]), [[100, 30], [200, 30], [200, 230], [300, 230]]);
  const down = await layOut(A + BELOW + edge('a', 'b', 'edgeStyle=elbowEdgeStyle;elbow=vertical;'));
  assert.deepEqual(way(down.lines[0]), [[50, 60], [50, 130], [350, 130], [350, 200]]);
  const moved = await layOut(A + BELOW + edge('a', 'b', 'edgeStyle=elbowEdgeStyle;', '', '<Array as="points"><mxPoint x="140" y="0"/></Array>'));
  assert.deepEqual(way(moved.lines[0]), [[100, 30], [140, 30], [140, 230], [300, 230]]);
  assert.match(writer(moved.page), /draw:line-skew="-1\.\d+cm"/);
});

test('a line from a shape to itself is drawn as it goes, held by nothing', async () => {
  const { page, lines } = await layOut(A + edge('a', 'a', ORTHOGONAL));
  assert.equal(way(lines[0]).length, 4);
  assert.doesNotMatch(word(page), /stCxn|endCxn/);
  assert.match(writer(page), /<draw:path /);
  assert.equal(drawPageOdf(page, { idPrefix: 'd1' }).looseLines, 1);
});

// --- Shapes ------------------------------------------------------------------------------------------------

test('shapes and lines are painted in the order of the file', async () => {
  const { page, elements } = await layOut(A + edge('a', 'b', ORTHOGONAL) + RIGHT);
  assert.deepEqual(elements.map((e) => e.kind), ['shape', 'line', 'shape']);
  const xml = word(page);
  assert.ok(xml.indexOf('Connector') < xml.lastIndexOf('name="Shape'));
});

const PARTIAL = 'shape=partialRectangle;fillColor=inherit;strokeColor=inherit;top=0;left=0;bottom=0;right=0;';
const table = (tableStyle: string, rowStyle: string): string =>
  box('t', '', `shape=table;startSize=0;fillColor=#AABBCC;strokeColor=#112233;${tableStyle}`, [0, 0, 200, 80]) +
  [0, 1].map((r) => box(`r${r}`, '', `shape=tableRow;startSize=0;fillColor=inherit;strokeColor=inherit;${rowStyle}`, [0, 40 * r, 200, 40], 't') + [0, 1].map((c) => box(`c${r}${c}`, 'x', PARTIAL, [100 * c, 0, 100, 40], `r${r}`)).join('')).join('');
const BARE = 'top=0;left=0;bottom=0;right=0;';

test('a table draws the lines between its rows and columns, not after the last', async () => {
  const lines = async (style: string, row = BARE): Promise<Array<string | undefined>> =>
    (await read(table(style, row))).shapes.slice(1).map((s) => (s.stroke.colour === undefined ? 'none' : s.linedSides === undefined ? 'all' : Object.entries(s.linedSides).filter(([, on]) => on).map(([side]) => side).join()));
  assert.deepEqual(await lines(''), ['bottom', 'right', 'none', 'none', 'right', 'none']);
  assert.deepEqual(await lines('rowLines=0;'), ['none', 'right', 'none', 'none', 'right', 'none']);
  assert.deepEqual(await lines('columnLines=0;'), ['bottom', 'none', 'none', 'none', 'none', 'none']);
  // Rows with a line all around still have cells with the columns' lines.
  assert.deepEqual(await lines('', ''), ['all', 'right', 'none', 'all', 'right', 'none']);
});

test("a table's cells take its colours, and an unlined side has a fill but no line", async () => {
  const { page } = await layOut(table('', BARE));
  assert.ok(page.shapes.every((s) => s.fill === 'AABBCC' && (s.stroke.colour === undefined || s.stroke.colour === '112233')));
  assert.match(word(page), /<a:path [^>]*stroke="0">/);
  assert.match(writer(page), / S N /);
});

test('a UML final state is a full disc in an empty ring', async () => {
  const { shapes } = await layOut(box('a', '', 'ellipse;shape=endState;fillColor=#000000;', [0, 0, 30, 30]));
  assert.deepEqual(shapes[0]!.figure.paths.map((p) => p.filled), [false, true]);
});

test('the title of a lane with its header on the left is read upwards', async () => {
  const { page, shapes } = await layOut(box('a', 'Lane', 'swimlane;horizontal=0;startSize=30;', [0, 0, 200, 100]));
  const title = shapes.find((s) => s.text !== undefined)!;
  assert.deepEqual([title.box, title.text!.upwards], [{ x: 0, y: 0, width: 30, height: 100 }, true]);
  assert.match(word(page), /<wps:bodyPr rot="0" vert="vert270"/);
  // 270° clockwise; ODF counts the other way.
  assert.match(writer(page), /draw:transform="rotate\(-4\.712389\)/);
});

test('a label set beside its shape stands there, on its own', async () => {
  const { shapes } = await layOut(
    box('a', 'Under', 'verticalLabelPosition=bottom;verticalAlign=top;', [0, 0, 40, 40]) + box('b', 'Beside', 'labelPosition=right;align=left;', [100, 0, 40, 40]),
  );
  const [under, beside] = ['Under', 'Beside'].map((name) => shapes.find((s) => s.text !== undefined && labelText(s.text.label) === name)!);
  assert.ok(under!.box.y >= 40 && Math.abs(under!.box.x + under!.box.width / 2 - 20) < 0.01, JSON.stringify(under!.box));
  assert.ok(beside!.box.x >= 140 && Math.abs(beside!.box.y + beside!.box.height / 2 - 20) < 0.01, JSON.stringify(beside!.box));
  assert.ok(shapes.filter((s) => s.id !== undefined).every((s) => s.text === undefined));
});

test("a connector's label hides the line behind it, unless its style says not to", async () => {
  const label = async (style: string): Promise<DrawnShape> => (await layOut(A + RIGHT + edge('a', 'b', ORTHOGONAL + style, 'yes'))).shapes.at(-1)!;
  const plain = await label('');
  assert.equal(plain.fill, 'FFFFFF');
  assert.ok(Math.abs(plain.box.x + plain.box.width / 2 - 200) < 0.01 && Math.abs(plain.box.y + plain.box.height / 2 - 30) < 0.01);
  assert.equal((await label('labelBackgroundColor=none;')).fill, undefined);
  assert.equal((await label('labelBackgroundColor=#ffee00;')).fill, 'FFEE00');
});

// --- The document it goes in -------------------------------------------------------------------------------

test('every text of the file is escaped, wherever it is written', async () => {
  const hostile = `</a:t></w:t><w:r>&"'<x y="1"/>`;
  const page = await read(
    box('a', hostile, 'html=0;', [0, 0, 100, 60]) + box('b', hostile, 'html=0;swimlane;horizontal=0;', [300, 0, 100, 60]) + edge('a', 'b', 'html=0;', hostile),
    hostile,
  );
  for (const xml of [word(page), writer(page)]) {
    assertWellFormedXml(xml);
    assert.doesNotMatch(xml, /<x /);
    assert.equal(xml.split('&lt;x y=&quot;1&quot;/&gt;').length > 4, true);
  }
});

test('a page with nothing on it draws nothing', async () => {
  const page = await read('');
  assert.deepEqual(drawPageOoxml(page), { fragment: '', smallestTextPt: undefined });
  assert.deepEqual(drawPageOdf(page, { idPrefix: 'd1' }), { fragment: '', automaticStyles: [], looseLines: 0, smallestTextPt: undefined });
});

test('a page larger than the paper is scaled down to it, and says how small its text gets', async () => {
  const page = await read(A + box('b', 'B', '', [2000, 0, 100, 60]));
  const small = drawPageOoxml(page);
  const [, cx] = /<wp:extent cx="(\d+)"/.exec(small.fragment)!;
  const full = drawPageOoxml(page, { maxDrawingCx: 1e9, maxDrawingCy: 1e9 });
  const [, fullCx] = /<wp:extent cx="(\d+)"/.exec(full.fragment)!;
  assert.ok(Number(cx) < Number(fullCx) / 2);
  assert.equal(full.smallestTextPt, 9);
  assert.ok(Math.abs(small.smallestTextPt! - (9 * Number(cx)) / Number(fullCx)) < 0.01);
});

test('an id prefix that is not a plain name is refused', async () => {
  const page = await read(A);
  assert.throws(() => drawPageOdf(page, { idPrefix: 'd"1' }), RangeError);
});

test("this project's own .drawio files are drawn whole", async () => {
  const folder = new URL('../../../../../test-corpus/drawio/', import.meta.url);
  let pages = 0;
  for (const name of readdirSync(folder).filter((n) => /\.(mmd|puml)$/.test(n))) {
    const [page] = await readAll(buildDrawioFile([renderDiagramDrawio(readFileSync(new URL(name, folder), 'utf8')).page]));
    const xml = word(page!);
    assertWellFormedXml(xml);
    assertWellFormedXml(writer(page!));
    assert.equal(xml.match(/name="Connector /g)?.length ?? 0, page!.connectors.length + page!.shapes.filter((s) => s.figure === 'line' || s.figure === 'lifeline').length, name);
    const ids = new Set([...xml.matchAll(/<wps:cNvPr id="(\d+)"/g)].map((m) => m[1]));
    for (const m of xml.matchAll(/<a:(?:st|end)Cxn id="(\d+)"/g)) assert.ok(ids.has(m[1]), name);
    pages += 1;
  }
  assert.ok(pages > 20);
});
