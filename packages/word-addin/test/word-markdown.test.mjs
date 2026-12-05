import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openZip } from '../../web/src/zip.mjs';
import { flatOpcFromPackage } from '../src/flat-opc.mjs';
import {
  WORD_CONTENT_LIMITS,
  WordContentRefusedError,
  WordContentTooLargeError,
  docxFromParts,
  markdownFromWord,
  partsFromFlatOpc,
} from '../../web/src/word-markdown.mjs';

const REFERENCE_DOCX = fileURLToPath(new URL('../../cli/assets/reference.docx', import.meta.url));
const PKG = 'xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage"';
const RELS_PART =
  '<pkg:part pkg:name="/_rels/.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' +
  '</pkg:xmlData></pkg:part>';
/** @param {string} body */
const documentPart = (body) =>
  '<pkg:part pkg:name="/word/document.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"><pkg:xmlData>' +
  `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>` +
  '</pkg:xmlData></pkg:part>';
/** @param {string} body */
const flat = (body) => `<?xml version="1.0"?><pkg:package ${PKG}>${RELS_PART}${documentPart(body)}</pkg:package>`;

test('a real package goes through flat OPC and back into an archive with the same parts', async () => {
  const z = await openZip(new Uint8Array(readFileSync(REFERENCE_DOCX)));
  const parts = partsFromFlatOpc(flatOpcFromPackage(z.pkg, z.bytes));
  const back = await openZip(docxFromParts(parts));
  assert.deepEqual(back.pkg.names().sort(), z.pkg.names().sort());
  assert.match(back.pkg.readText('[Content_Types].xml'), /PartName="\/word\/document.xml"/);
});

test('a document type or entity declaration is refused, whatever the person chooses (rule 5)', () => {
  const evil = flat('').replace('<pkg:package', '<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><pkg:package');
  assert.throws(() => partsFromFlatOpc(evil, { allowLarge: true }), WordContentRefusedError);
});

test('above the first limit, content is read only when the person chose to; above the second, never', () => {
  const limits = { ...WORD_CONTENT_LIMITS, confirmAbove: 1000, refuseAbove: 5000 };
  const big = flat(`<w:p><w:r><w:t>${'x'.repeat(2000)}</w:t></w:r></w:p>`);
  assert.throws(
    () => partsFromFlatOpc(big, { limits }),
    (err) => err instanceof WordContentTooLargeError && err.canOverride && err.limit === 1000,
  );
  assert.equal(partsFromFlatOpc(big, { limits, allowLarge: true }).length, 2);
  const huge = flat(`<w:p><w:r><w:t>${'x'.repeat(6000)}</w:t></w:r></w:p>`);
  assert.throws(
    () => partsFromFlatOpc(huge, { limits, allowLarge: true }),
    (err) => err instanceof WordContentTooLargeError && !err.canOverride,
  );
});

test('a part name that leaves the package is refused', () => {
  for (const name of ['/../evil.xml', '/word/../../x', '/a\\b', 'word/document.xml', '//x']) {
    const evil = flat('').replace('/word/document.xml', name);
    assert.throws(() => partsFromFlatOpc(evil), WordContentRefusedError, name);
  }
});

test('too many parts, or no package at all, is refused with the reason', () => {
  const limits = { ...WORD_CONTENT_LIMITS, maxParts: 1 };
  assert.throws(() => partsFromFlatOpc(flat(''), { limits }), /more than 1 parts/);
  assert.throws(() => partsFromFlatOpc('<w:document/>'), /not a Word package/);
});

/** A fake pandoc: returns `ast` for docx → json, records what it was given. */
function fakePandoc(ast) {
  const calls = [];
  const convert = (options, stdin, files) => {
    calls.push({ options, stdin, files });
    return options.from === 'docx' ? { stdout: JSON.stringify(ast), stderr: '' } : { stdout: 'md', stderr: '' };
  };
  return { convert, calls };
}

const doc = (inlines) => ({ 'pandoc-api-version': [1, 23], meta: {}, blocks: [{ t: 'Para', c: inlines }] });
const str = (c) => ({ t: 'Str', c });

test('a link that could run code keeps its text and loses its target; raw HTML is dropped; both are counted', () => {
  const ast = doc([
    { t: 'Link', c: [['', [], []], [str('safe')], ['https://example.com', '']] },
    { t: 'Link', c: [['', [], []], [str('bad')], [' JavaScript:alert(1)', '']] },
    { t: 'Link', c: [['', [], []], [str('data')], ['data:text/html,x', '']] },
    { t: 'Link', c: [['', [], []], [str('anchor')], ['#part', '']] },
    { t: 'RawInline', c: ['html', '<script>x</script>'] },
  ]);
  const { convert, calls } = fakePandoc(ast);
  const { report } = markdownFromWord(convert, flat(''));
  assert.equal(report.unsafeLinks, 2);
  const written = calls[1];
  assert.equal(written.options.to, 'gfm-raw_html+yaml_metadata_block');
  assert.match(written.stdin, /https:\/\/example.com/);
  assert.match(written.stdin, /#part/);
  assert.doesNotMatch(written.stdin, /javascript|data:text|<script>/i);
  assert.match(written.stdin, /"bad"/);
});

test('a Title paragraph (metadata for Pandoc) is written as front matter; other metadata is left out, links in it sanitized', () => {
  const ast = {
    ...doc([str('body')]),
    meta: {
      title: { t: 'MetaInlines', c: [{ t: 'Link', c: [['', [], []], [str('Report')], ['javascript:x', '']] }] },
      subtitle: { t: 'MetaInlines', c: [str('Draft')] },
      creator: { t: 'MetaInlines', c: [str('Someone')] },
    },
  };
  const { convert, calls } = fakePandoc(ast);
  const { report } = markdownFromWord(convert, flat(''));
  const written = calls[1];
  assert.equal(written.options.standalone, true);
  const meta = JSON.parse(written.stdin).meta;
  assert.deepEqual(Object.keys(meta).sort(), ['subtitle', 'title']);
  assert.deepEqual(meta.title.c, [str('Report')]);
  assert.equal(report.unsafeLinks, 1);
});

test('a picture becomes its alternative text, counted', () => {
  const ast = doc([{ t: 'Image', c: [['', [], []], [str('logo')], ['media/image1.png', '']] }]);
  const { convert, calls } = fakePandoc(ast);
  const { report } = markdownFromWord(convert, flat(''));
  assert.equal(report.images, 1);
  assert.doesNotMatch(calls[1].stdin, /media\/image1/);
  assert.match(calls[1].stdin, /"\[image".*"logo".*"\]"/);
});

test('a drawing Pandoc does not read leaves its alternative text in place, escaped, and is counted', async () => {
  const drawing = (docPr, inner = '') =>
    `<w:p><w:r><w:drawing><wp:inline xmlns:wp="urn:wp">${docPr}${inner}</wp:inline></w:drawing></w:r></w:p>`;
  const body =
    drawing('<wp:docPr id="1" name="d" descr="A &amp; &lt;B&gt;"/>') +
    `<w:p><w:r><mc:AlternateContent xmlns:mc="urn:mc"><mc:Choice Requires="wps">${drawing('<wp:docPr id="2" name="d" title="Flow" descr="x"/>').slice(10, -12)}</mc:Choice><mc:Fallback><w:pict/></mc:Fallback></mc:AlternateContent></w:r></w:p>` +
    drawing('<wp:docPr id="3" name="p"/>', '<pic:pic xmlns:pic="urn:pic"/>');
  const { convert, calls } = fakePandoc(doc([]));
  const { report } = markdownFromWord(convert, flat(body));
  assert.equal(report.drawings, 2);
  const z = await openZip(calls[0].files['input.docx']);
  const xml = z.pkg.readText('word/document.xml');
  assert.match(xml, /<w:t xml:space="preserve">\[drawing: A &amp; &lt;B&gt;\]<\/w:t>/);
  assert.match(xml, /\[drawing: Flow\]/);
  assert.doesNotMatch(xml, /mc:AlternateContent|w:pict/);
  assert.match(xml, /<pic:pic/);
});

test('a VML drawing (Word’s form for a drawing canvas in compatibility mode) is counted too, a VML picture is left to Pandoc', async () => {
  // As Word 16.0.20625 gave our flowchart back through WordOpenXML (2026-12-05), trimmed.
  const group = '<w:p><w:r><w:pict><v:group xmlns:v="urn:v" id="Diagram 1" editas="canvas" alt="Début, Choix &amp; Fin"><v:shape id="s1"><v:textbox><w:txbxContent><w:p><w:r><w:t>Début</w:t></w:r></w:p></w:txbxContent></v:textbox></v:shape></v:group></w:pict></w:r></w:p>';
  const unnamed = '<w:p><w:r><w:pict><v:rect xmlns:v="urn:v" style="width:10pt"/></w:pict></w:r></w:p>';
  const picture = '<w:p><w:r><w:pict><v:shape xmlns:v="urn:v" alt="photo"><v:imagedata r:id="rId9"/></v:shape></w:pict></w:r></w:p>';
  const { convert, calls } = fakePandoc(doc([]));
  const { report } = markdownFromWord(convert, flat(group + unnamed + picture));
  assert.equal(report.drawings, 2);
  const xml = (await openZip(calls[0].files['input.docx'])).pkg.readText('word/document.xml');
  assert.match(xml, /<w:t xml:space="preserve">\[drawing: Début, Choix &amp; Fin\]<\/w:t>/);
  assert.match(xml, /<w:t xml:space="preserve">\[drawing\]<\/w:t>/);
  assert.doesNotMatch(xml, /v:group|v:rect/);
  assert.match(xml, /<v:imagedata r:id="rId9"\/>/);
});

test('the body paragraphs’ texts come back only when asked, read from Word’s XML as it was', () => {
  const body = '<w:p><w:r><w:t>One</w:t></w:r></w:p><w:p><w:r><w:t>Two</w:t></w:r></w:p>';
  const { convert } = fakePandoc(doc([str('x')]));
  assert.equal(markdownFromWord(convert, flat(body)).paragraphs, undefined);
  assert.deepEqual(markdownFromWord(convert, flat(body), { paragraphs: true }).paragraphs, ['One', 'Two']);
});
