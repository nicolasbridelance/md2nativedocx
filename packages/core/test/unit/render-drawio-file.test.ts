import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { DrawioRefusedError, renderDrawioFile, type Inflater } from '../../src/index.js';
import { escapeXml } from '../../src/translator/xml-escape.js';
import { assertWellFormedXml } from '../well-formed-xml.js';

/** The public entry point of the `.drawio` reader. What it reads and draws is tested beside each part. */

const inflate: Inflater = (data, limit) => inflateRawSync(data, { maxOutputLength: limit + 1 });
const box = (id: string, value: string, style = 'html=1;'): string =>
  `<mxCell id="${id}" value="${escapeXml(value)}" style="${style}" vertex="1" parent="1"><mxGeometry x="${id.length * 200}" width="100" height="60" as="geometry"/></mxCell>`;
const model = (cells: string): string => `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel>`;
const pack = (xml: string): string => deflateRawSync(encodeURIComponent(xml)).toString('base64');
const bytes = (...pages: Array<[name: string, content: string]>): Uint8Array =>
  new TextEncoder().encode(`<mxfile>${pages.map(([name, content]) => `<diagram name="${escapeXml(name)}">${content}</diagram>`).join('')}</mxfile>`);

const FILE = bytes(['One & <two>', model(box('a', 'A <font color="#ffffff">white</font>'))], ['Packed', pack(model(box('b', 'B', 'shape=image;')))], ['Empty', '']);

test('every page is drawn in order, plain or compressed, for Word', async () => {
  const { pages } = await renderDrawioFile(FILE, { format: 'docx', inflate });
  assert.deepEqual(pages.map((p) => p.name), ['One & <two>', 'Packed', 'Empty']);
  assert.match(pages[0]!.fragment, /^<w:p [^>]*>[\s\S]*<w:color w:val="FFFFFF"\/>[\s\S]*>white</);
  assert.equal(pages[0]!.smallestTextPt, 9);
  assert.deepEqual(pages[1]!.warnings, ['1 picture not carried over (never opened).']);
  assert.deepEqual(pages[2], { name: 'Empty', fragment: '', automaticStyles: [], warnings: [], smallestTextPt: undefined });
  for (const page of pages.slice(0, 2)) assertWellFormedXml(page.fragment);
});

test('for LibreOffice, ids and styles are distinct from page to page and start with the prefix', async () => {
  const { pages } = await renderDrawioFile(FILE, { format: 'odt', inflate, idPrefix: 'doc' });
  assert.match(pages[0]!.fragment, /^<text:p>/);
  assert.match(pages[0]!.automaticStyles.join(''), /fo:color="#FFFFFF"/);
  const names = pages.flatMap((p) => p.automaticStyles.map((s) => /style:name="([^"]+)"/.exec(s)![1]!));
  assert.equal(new Set(names).size, names.length);
  assert.ok(names.every((name) => /^doc-p[12]-/.test(name)), names.join());
});

test('a drawing larger than the area given is scaled down, its text with it', async () => {
  const { pages } = await renderDrawioFile(FILE, { format: 'docx', inflate, maxDrawingCx: 476250 });
  assert.ok(pages[0]!.smallestTextPt! < 9);
});

test('a refused file, a bad format and a bad prefix are typed errors', async () => {
  await assert.rejects(renderDrawioFile(new TextEncoder().encode('<!DOCTYPE x><mxfile/>'), { format: 'docx', inflate }), DrawioRefusedError);
  await assert.rejects(renderDrawioFile(FILE, { format: 'pdf' as 'docx', inflate }), RangeError);
  for (const idPrefix of ['', '1a', 'a"b', 'a'.repeat(25)]) await assert.rejects(renderDrawioFile(FILE, { format: 'odt', inflate, idPrefix }), RangeError);
});
