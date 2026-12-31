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
} from '../../cli/src/word/word-markdown.mjs';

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

test('an SVG picture, which Word marks with what its file declared, is a part like another', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
  const part = `<pkg:part pkg:name="/word/media/image2.svg" pkg:contentType="image/svg+xml" pkg:compression="store"><pkg:xmlData pkg:originalXmlStandalone="no">${svg}</pkg:xmlData></pkg:part>`;
  const parts = partsFromFlatOpc(flat('').replace('</pkg:package>', `${part}</pkg:package>`));
  assert.ok(String(parts.find((p) => p.name === 'word/media/image2.svg')?.data).endsWith(svg));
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
  assert.equal(written.options.to, 'gfm-raw_html+yaml_metadata_block+fancy_lists+definition_lists');
  assert.match(written.stdin, /https:\/\/example.com/);
  assert.match(written.stdin, /#part/);
  assert.doesNotMatch(written.stdin, /javascript|data:text|<script>/i);
  assert.match(written.stdin, /"bad"/);
});

test('tracked changes are asked of Pandoc and written as CriticMarkup, counted', () => {
  const insertion = { t: 'Span', c: [['', ['insertion'], [['author', 'Ana']]], [str('x')]] };
  const { convert, calls } = fakePandoc(doc([insertion]));
  const { report } = markdownFromWord(convert, flat(''));
  assert.equal(calls[0].options['track-changes'], 'all');
  assert.equal(report.revisions, 1);
  assert.equal(report.comments, 0);
  assert.match(calls[1].stdin, /"RawInline","c":\["gfm","\{\+\+ "\]/);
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

/**
 * A fake pandoc that reads the paragraphs it is given: each `w:p` of the archive's `document.xml` (stored, so
 * readable as it is) becomes a `Para` of its words.
 */
function paragraphPandoc() {
  const calls = [];
  const convert = (options, stdin, files) => {
    calls.push({ options, stdin, files });
    if (options.from !== 'docx') return { stdout: 'md', stderr: '' };
    const xml = new TextDecoder().decode(files['input.docx']);
    const body = /<w:body>([\s\S]*?)<\/w:body>/.exec(xml)[1];
    const blocks = [...body.matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)].map((p) => {
      const words = [...p[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join('').split(' ');
      return { t: 'Para', c: words.flatMap((w, i) => [...(i ? [{ t: 'Space' }] : []), str(w)]) };
    });
    return { stdout: JSON.stringify({ 'pandoc-api-version': [1, 23], meta: {}, blocks }), stderr: '' };
  };
  return { convert, calls };
}

const DIAGRAM_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/diagramData';
/** A SmartArt's data part, with `loTypeId` and a two-step content. */
const dataPart = (n, loTypeId) =>
  `<pkg:part pkg:name="/word/diagrams/data${n}.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.drawingml.diagramData+xml"><pkg:xmlData>` +
  '<dgm:dataModel xmlns:dgm="urn:dgm" xmlns:a="urn:a"><dgm:ptLst>' +
  `<dgm:pt modelId="0" type="doc"><dgm:prSet loTypeId="${loTypeId}"/></dgm:pt>` +
  '<dgm:pt modelId="1"><dgm:t><a:p><a:r><a:t>Plan</a:t></a:r></a:p></dgm:t></dgm:pt>' +
  '<dgm:pt modelId="2"><dgm:t><a:p><a:r><a:t>Do</a:t></a:r></a:p></dgm:t></dgm:pt>' +
  '</dgm:ptLst><dgm:cxnLst><dgm:cxn modelId="3" srcId="0" destId="1" srcOrd="0"/><dgm:cxn modelId="4" srcId="0" destId="2" srcOrd="1"/></dgm:cxnLst></dgm:dataModel>' +
  '</pkg:xmlData></pkg:part>';
const smartArt = (rId, descr) =>
  `<w:drawing><wp:inline xmlns:wp="urn:wp"><wp:docPr id="1" name="SmartArt" descr="${descr}"/><a:graphic xmlns:a="urn:a"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/diagram">` +
  `<dgm:relIds xmlns:dgm="urn:dgm" xmlns:r="urn:r" r:dm="${rId}" r:lo="x" r:qs="x" r:cs="x"/></a:graphicData></a:graphic></wp:inline></w:drawing>`;

test('a SmartArt we wrote comes back as a ```mermaid block cutting its paragraph; another SmartArt stays a counted placeholder', () => {
  const rels =
    '<pkg:part pkg:name="/word/_rels/document.xml.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData>' +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId7" Type="${DIAGRAM_REL}" Target="diagrams/data1.xml"/><Relationship Id="rId9" Type="${DIAGRAM_REL}" Target="/word/diagrams/data2.xml"/></Relationships>` +
    '</pkg:xmlData></pkg:part>';
  const body =
    `<w:p><w:r><w:t xml:space="preserve">Before </w:t></w:r><w:r>${smartArt('rId7', 'Plan, Do')}</w:r><w:r><w:t xml:space="preserve"> after</w:t></w:r></w:p>` +
    `<w:p><w:r>${smartArt('rId9', 'Word own')}</w:r></w:p>`;
  const package_ = flat(body).replace('</pkg:package>', `${rels}${dataPart(1, 'urn:md2nativedocx/smartart-layout/cycle1-n2')}${dataPart(2, 'urn:microsoft.com/office/officeart/2005/8/layout/process1')}</pkg:package>`);
  const { convert, calls } = paragraphPandoc();
  const { report } = markdownFromWord(convert, package_);
  assert.equal(report.drawings, 1);
  const blocks = JSON.parse(calls[1].stdin).blocks;
  assert.deepEqual(blocks.map((b) => b.t), ['Para', 'RawBlock', 'Para', 'Para']);
  assert.deepEqual(blocks[0].c, [str('Before')]);
  assert.deepEqual(blocks[1].c, ['gfm', '```mermaid\nflowchart LR\n  n1["Plan"]\n  n2["Do"]\n  n1 --> n2\n  n2 --> n1\n```\n']);
  assert.deepEqual(blocks[2].c, [str('after')]);
  assert.deepEqual(blocks[3].c, [str('[drawing:'), { t: 'Space' }, str('Word'), { t: 'Space' }, str('own]')]);
});

test('a SmartArt inside a table cell is read into the cell’s line, and the table counted', () => {
  const rels =
    '<pkg:part pkg:name="/word/_rels/document.xml.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData>' +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId7" Type="${DIAGRAM_REL}" Target="diagrams/data1.xml"/></Relationships>` +
    '</pkg:xmlData></pkg:part>';
  const package_ = flat(`<w:p><w:r>${smartArt('rId7', 'x')}</w:r></w:p>`).replace(
    '</pkg:package>',
    `${rels}${dataPart(1, 'urn:md2nativedocx/smartart-layout/chain1')}</pkg:package>`,
  );
  // Pandoc reads the paragraph; put it in a one-cell table, as it would for a SmartArt in a cell.
  const inner = paragraphPandoc();
  const convert = (options, stdin, files) => {
    const out = inner.convert(options, stdin, files);
    if (options.from !== 'docx') return out;
    const ast = JSON.parse(out.stdout);
    const cell = [['', [], []], { t: 'AlignDefault' }, 1, 1, ast.blocks];
    const table = { t: 'Table', c: [['', [], []], [null, []], [], [['', [], []], []], [[['', [], []], 0, [], [[['', [], []], [cell]]]]], [['', [], []], []]] };
    return { stdout: JSON.stringify({ ...ast, blocks: [table] }), stderr: '' };
  };
  const { report } = markdownFromWord(convert, package_);
  assert.equal(report.tablesFlattened, 1);
  assert.equal(report.drawings, 0);
  const written = inner.calls[1].stdin;
  assert.doesNotMatch(written, /RawBlock|MDNDXDIAGRAM/);
  assert.match(written, /"Code".*"flowchart LR"/);
});

const CHART_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart';
/** A chart part holding one pie or doughnut series. */
const chartPart = (n, kind) =>
  `<pkg:part pkg:name="/word/charts/chart${n}.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"><pkg:xmlData>` +
  `<c:chartSpace xmlns:c="urn:c"><c:chart><c:plotArea><c:${kind}Chart><c:ser><c:idx val="0"/><c:order val="0"/>` +
  '<c:cat><c:strRef><c:strCache><c:ptCount val="2"/><c:pt idx="0"><c:v>Yes</c:v></c:pt><c:pt idx="1"><c:v>No</c:v></c:pt></c:strCache></c:strRef></c:cat>' +
  '<c:val><c:numRef><c:numCache><c:ptCount val="2"/><c:pt idx="0"><c:v>3</c:v></c:pt><c:pt idx="1"><c:v>1</c:v></c:pt></c:numCache></c:numRef></c:val>' +
  `</c:ser></c:${kind}Chart></c:plotArea></c:chart></c:chartSpace></pkg:xmlData></pkg:part>`;
const chartDrawing = (rId, descr) =>
  `<w:drawing><wp:inline xmlns:wp="urn:wp"><wp:docPr id="1" name="Chart" descr="${descr}"/><a:graphic xmlns:a="urn:a"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">` +
  `<c:chart xmlns:c="urn:c" xmlns:r="urn:r" r:id="${rId}"/></a:graphicData></a:graphic></wp:inline></w:drawing>`;

test('a chart Mermaid can draw comes back as a ```mermaid block; a doughnut stays a counted placeholder', () => {
  const rels =
    '<pkg:part pkg:name="/word/_rels/document.xml.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData>' +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId4" Type="${CHART_REL}" Target="charts/chart1.xml"/>` +
    `<Relationship Id="rId5" Type="${CHART_REL}" Target="charts/chart2.xml"/><Relationship Id="rId6" Type="${DIAGRAM_REL}" Target="charts/chart1.xml"/></Relationships>` +
    '</pkg:xmlData></pkg:part>';
  // rId6 points at a chart part with the SmartArt data type: a drawing never reads a part of another kind.
  const body = `<w:p><w:r>${chartDrawing('rId4', 'Votes')}</w:r></w:p><w:p><w:r>${chartDrawing('rId5', 'Ring')}</w:r></w:p><w:p><w:r>${smartArt('rId6', 'Odd')}</w:r></w:p>`;
  const package_ = flat(body).replace('</pkg:package>', `${rels}${chartPart(1, 'pie')}${chartPart(2, 'doughnut')}</pkg:package>`);
  const { convert, calls } = paragraphPandoc();
  const { report } = markdownFromWord(convert, package_);
  assert.equal(report.drawings, 2);
  const blocks = JSON.parse(calls[1].stdin).blocks;
  assert.deepEqual(blocks.map((b) => b.t), ['RawBlock', 'Para', 'Para']);
  assert.deepEqual(blocks[0].c, ['gfm', '```mermaid\npie\n  "Yes" : 3\n  "No" : 1\n```\n']);
});

test('a flowchart canvas of a compatibility-mode document comes back as a ```mermaid block, found through the settings part', () => {
  const fixture = readFileSync(new URL('fixtures/flowchart-compat-mode.xml', import.meta.url), 'utf8');
  const canvas = /<w:pict>[\s\S]*<\/w:pict>/.exec(fixture)[0];
  const settings =
    '<pkg:part pkg:name="/word/settings.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"><pkg:xmlData>' +
    `<w:settings xmlns:w="urn:w" xmlns:o="urn:o" xmlns:v="urn:v"><w:shapeDefaults>${/<o:shapelayout[\s\S]*<\/o:shapelayout>/.exec(fixture)[0]}</w:shapeDefaults></w:settings>` +
    '</pkg:xmlData></pkg:part>';
  const body = `<w:p><w:r>${canvas}</w:r></w:p>`;
  const { convert, calls } = paragraphPandoc();
  const { report } = markdownFromWord(convert, flat(body).replace('</pkg:package>', `${settings}</pkg:package>`));
  assert.equal(report.drawings, 0);
  const blocks = JSON.parse(calls[1].stdin).blocks;
  assert.deepEqual(blocks.map((b) => b.t), ['RawBlock']);
  assert.match(blocks[0].c[1], /^```mermaid\nflowchart LR\n {2}start\("Start"\)\n[\s\S]* {2}pay ==> done\n```\n$/);
  // The same canvas without the settings part: its connectors are attached to nothing known, a counted drawing.
  const alone = paragraphPandoc();
  assert.equal(markdownFromWord(alone.convert, flat(body)).report.drawings, 1);
});

test('the body paragraphs’ texts come back only when asked, read from Word’s XML as it was', () => {
  const body = '<w:p><w:r><w:t>One</w:t></w:r></w:p><w:p><w:r><w:t>Two</w:t></w:r></w:p>';
  const { convert } = fakePandoc(doc([str('x')]));
  assert.equal(markdownFromWord(convert, flat(body)).paragraphs, undefined);
  assert.deepEqual(markdownFromWord(convert, flat(body), { paragraphs: true }).paragraphs, ['One', 'Two']);
});
