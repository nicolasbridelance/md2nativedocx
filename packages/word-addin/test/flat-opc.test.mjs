import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { XMLValidator } from 'fast-xml-parser';
import { openZip } from '../../web/src/zip.mjs';
import { flatOpcFromPackage, FlatOpcError } from '../src/flat-opc.mjs';

const REFERENCE_DOCX = fileURLToPath(new URL('../../cli/assets/reference.docx', import.meta.url));

/** A package of in-memory parts, the shape flatOpcFromPackage reads. @param {Record<string, string | Uint8Array>} files */
function memoryPackage(files) {
  const enc = new TextEncoder();
  const data = new Map(Object.entries(files).map(([name, v]) => [name, typeof v === 'string' ? enc.encode(v) : v]));
  return {
    pkg: { names: () => [...data.keys()], readText: (name) => new TextDecoder().decode(data.get(name)) },
    bytes: (name) => data.get(name),
  };
}

const TYPES =
  '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Default ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" Extension="xlsx"/>' +
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
  '</Types>';
const DOCUMENT = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>a &amp; b</w:t></w:r></w:p></w:body></w:document>';

test('every part of a real .docx goes in, well-formed, with its content type and no XML declaration inside', async () => {
  const archive = await openZip(new Uint8Array(readFileSync(REFERENCE_DOCX)));
  const flat = flatOpcFromPackage(archive.pkg, archive.bytes);
  assert.equal(XMLValidator.validate(flat), true);
  const inlined = [...flat.matchAll(/pkg:name="\/([^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(inlined, archive.pkg.names().filter((n) => n !== '[Content_Types].xml' && !n.endsWith('/')).sort());
  assert.match(flat, /pkg:name="\/word\/document\.xml" pkg:contentType="application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document\.main\+xml"><pkg:xmlData><w:document/);
  assert.equal(flat.match(/<\?xml /g)?.length, 1, 'only the package itself has an XML declaration');
});

test('an Override wins over the Default of its extension', () => {
  const { pkg, bytes } = memoryPackage({ '[Content_Types].xml': TYPES, 'word/document.xml': DOCUMENT, 'word/other.xml': '<x/>' });
  const flat = flatOpcFromPackage(pkg, bytes);
  assert.match(flat, /pkg:name="\/word\/document\.xml" pkg:contentType="[^"]*document\.main\+xml"/);
  assert.match(flat, /pkg:name="\/word\/other\.xml" pkg:contentType="application\/xml"><pkg:xmlData><x\/>/);
  assert.match(flat, /<w:t>a &amp; b<\/w:t>/, 'XML content is carried as is, entities included');
});

test('a binary part, such as the workbook behind a chart, goes in as base64 and comes back byte for byte', () => {
  const workbook = new Uint8Array(70000).map((_, i) => (i * 31) % 256);
  const { pkg, bytes } = memoryPackage({ '[Content_Types].xml': TYPES, 'word/document.xml': DOCUMENT, 'word/embeddings/Workbook1.xlsx': workbook });
  const flat = flatOpcFromPackage(pkg, bytes);
  const m = /pkg:name="\/word\/embeddings\/Workbook1\.xlsx" pkg:contentType="application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet" pkg:compression="store"><pkg:binaryData>([^<]+)</.exec(flat);
  assert.ok(m, 'binary part present');
  assert.deepEqual(new Uint8Array(Buffer.from(m[1], 'base64')), workbook);
});

test('a part without a content type is refused', () => {
  const { pkg, bytes } = memoryPackage({ '[Content_Types].xml': TYPES, 'word/document.xml': DOCUMENT, 'word/media/a.png': new Uint8Array([1]) });
  assert.throws(() => flatOpcFromPackage(pkg, bytes), (e) => e instanceof FlatOpcError && /word\/media\/a\.png/.test(e.message));
});

test('a part with a document type declaration is refused, never passed on to Word', () => {
  const { pkg, bytes } = memoryPackage({
    '[Content_Types].xml': TYPES,
    'word/document.xml': '<?xml version="1.0"?><!DOCTYPE x [<!ENTITY e SYSTEM "file:///c:/windows/win.ini">]><w:document>&e;</w:document>',
  });
  assert.throws(() => flatOpcFromPackage(pkg, bytes), (e) => e instanceof FlatOpcError && /document type declaration/.test(e.message));
});

test('an archive that is not a Word document is refused', () => {
  const { pkg, bytes } = memoryPackage({ '[Content_Types].xml': TYPES, 'xl/workbook.xml': '<w/>' });
  assert.throws(() => flatOpcFromPackage(pkg, bytes), FlatOpcError);
});
