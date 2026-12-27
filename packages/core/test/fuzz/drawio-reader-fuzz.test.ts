import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import * as fc from 'fast-check';
import { readDrawioFile } from '../../src/drawio-reader/index.js';
import { labelText, readLabel } from '../../src/drawio-reader/label.js';
import { DrawioRefusedError } from '../../src/drawio-reader/limits.js';
import type { DrawioPage } from '../../src/drawio-reader/types.js';
import { drawPageOdf } from '../../src/drawio-reader/drawing/to-odf.js';
import { drawPageOoxml } from '../../src/drawio-reader/drawing/to-ooxml.js';
import { escapeXml } from '../../src/translator/xml-escape.js';
import { assertWellFormedXml } from '../well-formed-xml.js';

/** Property-based tests on the `.drawio` reader (ADR 0017 §D): the file, the HTML of its labels, and what is drawn of it. */

const inflate = (data: Uint8Array, limit: number): Uint8Array => inflateRawSync(data, { maxOutputLength: limit + 1 });
const COLOUR = /^[0-9A-F]{6}$/;
const FORBIDDEN =
  // eslint-disable-next-line no-control-regex -- matching control characters is the whole point
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/** Every value but texts and names is from a closed set, whatever the file. */
function assertClean(pages: DrawioPage[]): void {
  JSON.stringify(pages, (key, value: unknown) => {
    if (typeof value === 'number') assert.ok(Number.isFinite(value) && Math.abs(value) <= 2e6, `${key} = ${value}`);
    if (typeof value === 'string') {
      if (key === 'colour' || key === 'fill' || key === 'bodyFill' || key === 'background') assert.match(value, COLOUR);
      else if (key === 'text' || key === 'name') assert.doesNotMatch(value, FORBIDDEN);
      else if (key === 'id' || key === 'parent' || key === 'shape') assert.match(value, /^[sc]\d+$/);
      else if (/^\d+$/.test(key)) assert.match(value, /^(?:\d+ |custom properties of \d)[a-z0-9 ,().]+$/); // a warning
      else assert.match(value, /^[A-Za-z]+$/, `${key} = ${value}`);
    }
    return value;
  });
  for (const page of pages) {
    const ids = new Set(page.shapes.map((s) => s.id));
    for (const c of page.connectors) for (const end of [c.start, c.end]) assert.ok(end.shape === undefined ? end.point !== undefined : ids.has(end.shape));
    for (const s of page.shapes) assert.ok(s.parent === undefined || ids.has(s.parent));
  }
}

/** What would make Word or LibreOffice open, run or fetch something (AGENTS.md rule 3). */
const REACHING_OUT = /<(?:a:hlinkClick|a:blip|w:hyperlink|w:instrText|w:fldSimple|w:object|text:a|draw:a|draw:image|draw:object|draw:plugin|draw:applet|draw:floating-frame|office:)|r:(?:id|embed|link)=|xlink:|TargetMode/;

/** Every page read gives a drawing of finite numbers and well-formed XML, for Word and for LibreOffice. */
function assertDrawable(pages: DrawioPage[]): void {
  pages.forEach((page, i) => {
    const odf = drawPageOdf(page, { idPrefix: `d${i}` });
    for (const xml of [drawPageOoxml(page).fragment, odf.fragment, ...odf.automaticStyles]) {
      assertWellFormedXml(xml);
      const structure = xml.replace(/>[^<]*</g, '><').replace(/ (?:name|descr|title|draw:name)="[^"]*"/g, '');
      assert.doesNotMatch(structure, /NaN|Infinity|undefined|null/);
      assert.doesNotMatch(structure, REACHING_OUT);
    }
  });
}

async function readOrRefuse(bytes: Uint8Array): Promise<void> {
  let pages: DrawioPage[];
  try {
    pages = await readDrawioFile(bytes, { inflate });
  } catch (err) {
    assert.ok(err instanceof DrawioRefusedError, String(err));
    return;
  }
  assertClean(pages);
  assertDrawable(pages);
}

const text = fc.oneof(fc.string({ maxLength: 30 }), fc.string({ unit: 'binary', maxLength: 30 }));
const id = fc.constantFrom('a', 'b', 'c', 'd', '__proto__');
/** The layer most of the time: a parent drawn at random is often missing, or makes a loop. */
const parent = fc.oneof({ weight: 4, arbitrary: fc.constant('1') }, { weight: 1, arbitrary: id });
const number = fc.oneof(fc.double().map(String), fc.constantFrom('1e999', '-5', '10', '', 'x'));
const styleItem = fc.tuple(
  fc.constantFrom('shape', 'html', 'fillColor', 'strokeColor', 'fontColor', 'align', 'edgeStyle', 'endArrow', 'rotation', 'opacity', 'startSize', 'image', 'exitX', 'exitY', 'exitDx', 'entryX', 'entryY', 'entryPerimeter', 'swimlane', 'horizontal', 'curved',
    'perimeter', 'elbow', 'labelBackgroundColor', 'top', 'left', 'rowLines', 'columnLines', 'labelPosition', 'verticalLabelPosition', 'spacing', 'spacingLeft', 'direction', 'flipH', 'rounded', 'startArrow'),
  fc.oneof(text, number, fc.constantFrom('1', '#fff', 'none', 'red', 'image', 'swimlane', 'constructor', 'toString',
    'inherit', '0', '0.25', 'orthogonalEdgeStyle', 'elbowEdgeStyle', 'entityRelationEdgeStyle', 'vertical', 'centerPerimeter', 'orthogonalPerimeter', 'table', 'tableRow', 'partialRectangle', 'umlLifeline', 'umlFrame', 'endState', 'rhombus', 'cloud', 'cylinder3', 'block', 'ERmany', 'left', 'right', 'top', 'bottom', 'south')),
);
const cell = fc
  .record({ id, parent, source: id, target: id, kind: fc.constantFrom('vertex', 'edge', 'other'), value: text, style: fc.array(styleItem, { maxLength: 6 }), x: number, y: number, width: number, height: number, relative: fc.constantFrom('0', '1'), visible: fc.constantFrom('0', '1', '1', '1') })
  .map((c) => {
    const attributes = { id: c.id, parent: c.parent, value: c.value, style: c.style.map(([k, v]) => `${k}=${v}`).join(';'), source: c.source, target: c.target, visible: c.visible, [c.kind]: '1' };
    return `<mxCell ${Object.entries(attributes).map(([k, v]) => `${k}="${escapeXml(v)}"`).join(' ')}><mxGeometry x="${c.x}" y="${c.y}" width="${c.width}" height="${c.height}" relative="${c.relative}" as="geometry"><mxPoint x="${c.y}" as="sourcePoint"/><mxPoint y="${c.x}" as="targetPoint"/></mxGeometry></mxCell>`;
  });
/** Distinct ids most of the time, so that many files are read, not refused. */
const drawing = fc.uniqueArray(cell, { maxLength: 6, selector: (xml) => /id="([^"]*)"/.exec(xml)![1] }).map((cells) => `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel>`);

test('any bytes are read clean or refused, never another error', async () => {
  await fc.assert(fc.property(fc.uint8Array({ maxLength: 300 }), readOrRefuse), { numRuns: 500 });
});

test('any text in the file, a page or a compressed page is read clean or refused', async () => {
  const wrap = fc.constantFrom<(t: string) => string>(
    (t) => t,
    (t) => `<mxfile>${t}</mxfile>`,
    (t) => `<mxfile><diagram>${t}</diagram></mxfile>`,
    (t) => `<mxfile><diagram>${deflateRawSync(t).toString('base64')}</diagram></mxfile>`,
    (t) => `<mxGraphModel ${t}/>`,
    (t) => `<mxGraphModel><root>${t}</root></mxGraphModel>`,
  );
  await fc.assert(fc.property(wrap, text, (w, t) => readOrRefuse(new TextEncoder().encode(w(t)))), { numRuns: 1000 });
});

test('any drawing gives values from closed sets, plain or compressed', async () => {
  let read = 0;
  await fc.assert(
    fc.property(drawing, fc.boolean(), async (xml, packed) => {
      const page = packed ? deflateRawSync(encodeURIComponent(xml)).toString('base64') : xml;
      const bytes = new TextEncoder().encode(`<mxfile><diagram name="p">${page}</diagram></mxfile>`);
      await readOrRefuse(bytes);
      await readDrawioFile(bytes, { inflate }).then((pages) => (read += pages[0]!.shapes.length), () => undefined);
    }),
    { numRuns: 1500 },
  );
  assert.ok(read > 300, `only ${read} shapes read: the generator no longer reaches the reader`);
});

test('any drawing cut or damaged anywhere is read clean or refused', async () => {
  await fc.assert(
    fc.property(drawing, fc.nat(), fc.nat(), text, (xml, a, b, inserted) => {
      const at = a % (xml.length + 1);
      return readOrRefuse(new TextEncoder().encode(xml.slice(0, at) + inserted + xml.slice(at + (b % 20))));
    }),
    { numRuns: 1000 },
  );
});

const htmlPiece = fc.oneof(
  text,
  fc.constantFrom('<b>', '</b>', '<i>', '<div>', '</div>', '<br>', '<', '>', '"', "'", '<a href="', '">', '<!--', '-->', '&lt;', '&#1;', '&#x41;', '<img src=x>', '<td>', '<p hidden>', '</p>', ' ', '<font color="', '<font color=red>', '<span style="color:', 'rgb(1,2,300)', 'light-dark(', 'transparent', '#fff', ';', '</font>', '</span>'),
);

test('any label gives plain text without forbidden characters', async () => {
  await fc.assert(
    fc.property(fc.array(htmlPiece, { maxLength: 40 }), fc.boolean(), (pieces, html) => {
      const label = readLabel(pieces.join(''), html, 0, { images: 0, links: 0, hiddenTexts: 0, cutLabels: 0 });
      assert.doesNotMatch(labelText(label), FORBIDDEN);
      for (const token of label) assert.ok('break' in token || (token.text !== '' && (token.colour === undefined || COLOUR.test(token.colour))));
    }),
    { numRuns: 2000 },
  );
});

test('text a label hides never comes out, whatever stands around it', async () => {
  const hiding = fc.constantFrom('<span style="display:none">', '<div style="color:red; visibility : hidden">', '<b hidden>', '<script>', '<style>');
  await fc.assert(
    fc.property(fc.array(fc.constantFrom('<b>', '</b>', '<div>', '</div>', '<br>', 'x', ' ', '&amp;', '<i>', '</i>'), { maxLength: 20 }), hiding, (before, open) => {
      const name = /^<(\w+)/.exec(open)![1];
      const label = readLabel(`${before.join('')}${open}SECRET</${name}>`, true, 0, { images: 0, links: 0, hiddenTexts: 0, cutLabels: 0 });
      assert.doesNotMatch(labelText(label), /SECRET/);
    }),
    { numRuns: 1000 },
  );
});
