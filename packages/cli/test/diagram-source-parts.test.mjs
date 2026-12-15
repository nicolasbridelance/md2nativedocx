import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { injectDiagramSourcesIntoPackage } from '../src/diagramSourceParts.mjs';
import { idOf, readSourcePart, sourceMark } from '../src/word/diagram-source.mjs';

const A = '0123456789abcdef';
const B = 'fedcba9876543210';
const TYPES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="xml" ContentType="application/xml" /></Types>';
const RELS = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="t" Target="styles.xml" /></Relationships>';
const DRAWING = '<w:p><w:r><w:drawing><wp:inline/></w:drawing></w:r></w:p>';
const doc = (body) => `<w:document><w:body>${body}<w:sectPr/></w:body></w:document>`;

/** An in-memory DocxPackage, its writes recorded. */
function memoryPackage(files) {
  const entries = new Map(Object.entries(files));
  const written = new Set();
  return {
    entries,
    written,
    names: () => [...entries.keys()],
    readText: (name) => {
      if (!entries.has(name)) throw new Error(`missing ${name}`);
      return entries.get(name);
    },
    write: (name, content) => {
      entries.set(name, content);
      written.add(name);
    },
  };
}

const basePackage = (body, extra = {}) =>
  memoryPackage({ 'word/document.xml': doc(body), '[Content_Types].xml': TYPES, 'word/_rels/document.xml.rels': RELS, ...extra });

const byId = (sources) => (key) => (sources[key] === undefined ? null : { id: key, source: sources[key] });

test('a document without a mark is not touched', () => {
  const pkg = basePackage(DRAWING);
  assert.equal(injectDiagramSourcesIntoPackage(pkg, byId({}), randomUUID), false);
  assert.equal(pkg.written.size, 0);
});

test('each marked diagram gets its control and a part as Word writes it, with its relationships and content type', () => {
  const pkg = basePackage(`${DRAWING}${sourceMark(A)}<w:p/>${DRAWING}${sourceMark(B)}`);
  const sources = { [A]: 'flowchart LR\n  A["a & b"] --> B', [B]: "@startuml\nAlice -> Bob : <'hi'>\n@enduml" };
  assert.equal(injectDiagramSourcesIntoPackage(pkg, byId(sources), randomUUID), true);

  const documentXml = pkg.entries.get('word/document.xml');
  assert.doesNotMatch(documentXml, /md2n-source/);
  const tags = [...documentXml.matchAll(/<w:tag w:val="([^"]*)"\/><w15:appearance w15:val="hidden"\/><\/w:sdtPr><w:sdtContent><w:p>/g)].map((m) => idOf(m[1]));
  assert.deepEqual(tags, [A, B]);

  for (const [n, id] of [[1, A], [2, B]]) {
    const item = pkg.entries.get(`customXml/item${n}.xml`);
    assert.deepEqual(readSourcePart(item), { id, source: sources[id] });
    assert.match(
      pkg.entries.get(`customXml/itemProps${n}.xml`),
      /^<\?xml [^>]*\?>\n<ds:datastoreItem ds:itemID="\{[0-9A-F-]{36}\}" xmlns:ds="http:\/\/schemas.openxmlformats.org\/officeDocument\/2006\/customXml"><ds:schemaRefs><ds:schemaRef ds:uri="https:\/\/md2nativedocx.com\/ns\/diagram-source"\/><\/ds:schemaRefs><\/ds:datastoreItem>$/,
    );
    assert.match(pkg.entries.get(`customXml/_rels/item${n}.xml.rels`), new RegExp(`Type="[^"]*/customXmlProps" Target="itemProps${n}.xml"/>`));
  }
  const rels = pkg.entries.get('word/_rels/document.xml.rels');
  assert.match(rels, /<Relationship Id="rIdSource1" Type="[^"]*\/relationships\/customXml" Target="\.\.\/customXml\/item1\.xml"\/>/);
  assert.match(rels, /<Relationship Id="rIdSource2" [^>]*Target="\.\.\/customXml\/item2\.xml"\/>/);
  assert.doesNotMatch(rels, /TargetMode/);
  const types = pkg.entries.get('[Content_Types].xml');
  assert.match(types, /<Override PartName="\/customXml\/itemProps2\.xml" ContentType="application\/vnd\.openxmlformats-officedocument\.customXmlProperties\+xml"\/>/);
  assert.doesNotMatch(types, /PartName="\/customXml\/item1\.xml"/, 'the xml default covers the items');
});

test('parts are numbered past those already in the package', () => {
  const pkg = basePackage(`${DRAWING}${sourceMark(A)}`, { 'customXml/item1.xml': '<other/>', 'customXml/item3.xml': '<other/>' });
  injectDiagramSourcesIntoPackage(pkg, byId({ [A]: 'x' }), randomUUID);
  assert.equal(readSourcePart(pkg.entries.get('customXml/item4.xml'))?.id, A);
  assert.equal(pkg.entries.get('customXml/item1.xml'), '<other/>');
});

test('without an xml default, each item names its content type', () => {
  const pkg = basePackage(`${DRAWING}${sourceMark(A)}`, { '[Content_Types].xml': TYPES.replace(/<Default [^>]*>/, '') });
  injectDiagramSourcesIntoPackage(pkg, byId({ [A]: 'x' }), randomUUID);
  assert.match(pkg.entries.get('[Content_Types].xml'), /<Override PartName="\/customXml\/item1\.xml" ContentType="application\/xml"\/>/);
});

test('a mark with no source, out of place, or naming an id twice is only removed', () => {
  // A raw block of the Markdown can write any mark: one that names no source, one before a paragraph, a copy of a real one.
  const body = `${DRAWING}${sourceMark('0')}${sourceMark(A)}<w:p/>${DRAWING}${sourceMark(A)}<w:p/>${DRAWING}${sourceMark(B)}`;
  const pkg = basePackage(body);
  assert.equal(injectDiagramSourcesIntoPackage(pkg, byId({ [A]: 'a', [B]: 'b' }), randomUUID), true);
  const documentXml = pkg.entries.get('word/document.xml');
  assert.doesNotMatch(documentXml, /md2n-source/);
  assert.equal(documentXml.match(/<w:sdt /g)?.length, 2);
  assert.deepEqual([...documentXml.matchAll(/md2nativedocx:([0-9a-f]{16})/g)].map((m) => m[1]), [A, B]);
  assert.ok(!pkg.entries.has('customXml/item3.xml'));
});

test('only marks: no part, no relationship, and the document left clean', () => {
  const pkg = basePackage(`<w:p/>${sourceMark('7')}`);
  assert.equal(injectDiagramSourcesIntoPackage(pkg, byId({}), randomUUID), true);
  assert.deepEqual([...pkg.written], ['word/document.xml']);
  assert.doesNotMatch(pkg.entries.get('word/document.xml'), /md2n-source|w:sdt/);
});

test('an id or a GUID that is not one this project writes never reaches the package', () => {
  const pkg = basePackage(`${DRAWING}${sourceMark(A)}`);
  injectDiagramSourcesIntoPackage(pkg, () => ({ id: 'x"/><evil/>', source: 's' }), randomUUID);
  assert.doesNotMatch(pkg.entries.get('word/document.xml'), /evil|w:sdt/);
  assert.ok(!pkg.entries.has('customXml/item1.xml'));
  assert.throws(() => injectDiagramSourcesIntoPackage(basePackage(`${DRAWING}${sourceMark(A)}`), byId({ [A]: 's' }), () => '"/><evil/>'), /not a GUID/);
});
