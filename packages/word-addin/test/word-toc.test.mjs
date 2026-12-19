import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withTableOfContentsAsList, withoutTablesOfFigures } from '../../cli/src/word/word-toc.mjs';

const R = (inner) => `<w:r><w:rPr><w:noProof/></w:rPr>${inner}</w:r>`;
const field = (instr, result) =>
  R('<w:fldChar w:fldCharType="begin"/>') + R(`<w:instrText xml:space="preserve">${instr}</w:instrText>`) +
  R('<w:fldChar w:fldCharType="separate"/>') + result + R('<w:fldChar w:fldCharType="end"/>');
const pageRef = (bookmark) => field(` PAGEREF ${bookmark} \\h `, R('<w:t>1</w:t>'));
/** An entry as Word 16.0.20625 writes it (2026-12-05), with links (`\h`) or without. */
const entry = (style, text, bookmark, { linked = true, open = '' } = {}) => {
  const inner = R(`<w:t>${text}</w:t>`) + R('<w:tab/>') + pageRef(bookmark);
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9062"/></w:tabs></w:pPr>${open}` +
    (linked ? `<w:hyperlink w:anchor="${bookmark}" w:history="1">${inner}</w:hyperlink>` : inner) + '</w:p>';
};
const tocField = (entries, instr = ' TOC \\o "1-3" \\h \\z \\u ') => {
  const open = R('<w:fldChar w:fldCharType="begin"/>') + R(`<w:instrText xml:space="preserve">${instr}</w:instrText>`) + R('<w:fldChar w:fldCharType="separate"/>');
  return entries.map((e, i) => (i === 0 ? e.replace('</w:pPr>', `</w:pPr>${open}`) : e)).join('') +
    `<w:p>${R('<w:fldChar w:fldCharType="end"/>')}</w:p>`;
};
const heading = '<w:p><w:pPr><w:pStyle w:val="Titre1"/></w:pPr><w:bookmarkStart w:id="0" w:name="_Toc1"/><w:r><w:t>Introduction</w:t></w:r><w:bookmarkEnd w:id="0"/></w:p>';
const styles =
  '<w:styles><w:style w:type="paragraph" w:styleId="TM1"><w:name w:val="toc 1"/></w:style>' +
  '<w:style w:type="paragraph" w:styleId="TM2"><w:name w:val="toc 2"/></w:style></w:styles>';
const parts = (body, extra = []) => [
  { name: '_rels/.rels', contentType: 'application/vnd.openxmlformats-package.relationships+xml', data: '<Relationships/>' },
  { name: 'word/document.xml', contentType: 'main', data: `<w:document><w:body>${body}</w:body></w:document>` },
  { name: 'word/_rels/document.xml.rels', contentType: 'application/vnd.openxmlformats-package.relationships+xml', data: '<Relationships xmlns="x"></Relationships>' },
  { name: 'word/styles.xml', contentType: 'styles', data: styles },
  ...extra,
];
const documentOf = (ps) => ps.find((p) => p.name === 'word/document.xml').data;

test('a table of contents with links becomes a nested bullet list of internal links, page numbers and field codes gone', () => {
  const body = tocField([entry('TM1', 'Introduction', '_Toc1'), entry('TM2', 'D&amp;tails', '_Toc2'), entry('TM1', 'Fin', '_Toc3')]) + heading;
  const out = withTableOfContentsAsList(parts(body));
  const xml = documentOf(out);
  const items = [...xml.matchAll(/<w:p><w:pPr><w:numPr><w:ilvl w:val="(\d)"\/><w:numId w:val="1"\/><\/w:numPr><\/w:pPr><w:hyperlink w:anchor="([^"]+)"><w:r><w:t xml:space="preserve">([^<]*)<\/w:t><\/w:r><\/w:hyperlink><\/w:p>/g)]
    .map((m) => [m[1], m[2], m[3]]);
  assert.deepEqual(items, [['0', '_Toc1', 'Introduction'], ['1', '_Toc2', 'D&amp;tails'], ['0', '_Toc3', 'Fin']]);
  assert.doesNotMatch(xml, /PAGEREF|TOC \\o|fldChar|<w:t>1<\/w:t>/);
  assert.ok(xml.endsWith(`${heading}</w:body></w:document>`), 'the heading after the field is untouched');
  const numbering = out.find((p) => p.name === 'word/numbering.xml');
  assert.match(numbering.data, /<w:abstractNum w:abstractNumId="1">.*<w:numFmt w:val="bullet"\/>.*<\/w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="1"\/><\/w:num>/);
  assert.match(out.find((p) => p.name === 'word/_rels/document.xml.rels').data, /Type="[^"]*\/numbering" Target="numbering.xml"\/><\/Relationships>/);
});

test('a table of contents without links (no \\h) links each entry to the bookmark of its page number', () => {
  const body = tocField([entry('TM1', 'Introduction', '_Toc1', { linked: false })], ' TOC \\o "1-3" ');
  const xml = documentOf(withTableOfContentsAsList(parts(body)));
  assert.match(xml, /<w:hyperlink w:anchor="_Toc1"><w:r><w:t xml:space="preserve">Introduction<\/w:t>/);
  assert.doesNotMatch(xml, /PAGEREF|>1</);
});

test('an existing numbering part gets the list after its own definitions, with new ids', () => {
  const numbering = {
    name: 'word/numbering.xml',
    contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml',
    data: '<w:numbering><w:abstractNum w:abstractNumId="4"/><w:num w:numId="7"><w:abstractNumId w:val="4"/></w:num></w:numbering>',
  };
  const out = withTableOfContentsAsList(parts(tocField([entry('TM1', 'A', '_Toc1')]), [numbering]));
  const data = out.find((p) => p.name === 'word/numbering.xml').data;
  assert.match(data, /^<w:numbering><w:abstractNum w:abstractNumId="4"\/><w:abstractNum w:abstractNumId="5">.*<\/w:abstractNum><w:num w:numId="7">.*<\/w:num><w:num w:numId="8"><w:abstractNumId w:val="5"\/><\/w:num><\/w:numbering>$/);
  assert.match(documentOf(out), /<w:numId w:val="8"\/>/);
  assert.doesNotMatch(out.find((p) => p.name === 'word/_rels/document.xml.rels').data, /numbering/);
});

test('a bookmark name Word would not write is not turned into a link; the text stays', () => {
  const body = tocField([entry('TM1', 'Evil', 'x" r:id="rId1', { linked: false })], ' TOC \\o ');
  const xml = documentOf(withTableOfContentsAsList(parts(body)));
  assert.doesNotMatch(xml, /w:hyperlink|rId1/);
  assert.match(xml, /<w:numPr>.*<w:t xml:space="preserve">Evil<\/w:t>/);
});

test('the title over a table of contents is bold text, not a chapter; it goes with a table that has no entry', () => {
  const titled = (/** @type {string} */ style) => `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:t>Sommaire</w:t></w:r></w:p>`;
  const full = documentOf(withTableOfContentsAsList(parts(heading + titled('TOCHeading') + tocField([entry('TM1', 'A', '_Toc1')]))));
  assert.match(full, /<w:p><w:r><w:rPr><w:b\/><\/w:rPr><w:t xml:space="preserve">Sommaire<\/w:t><\/w:r><\/w:p><w:p><w:pPr><w:numPr>/);
  assert.doesNotMatch(full, /TOCHeading/);

  const empty = tocField(['<w:p><w:pPr></w:pPr></w:p>']);
  assert.equal(documentOf(withTableOfContentsAsList(parts(titled('TOCHeading') + empty + heading))), documentOf(parts(heading)));
  // A translated Word names the style otherwise; a paragraph of any other style is the document's.
  const french = parts(titled('En-tte') + empty).map((p) =>
    p.name === 'word/styles.xml' ? { ...p, data: p.data.replace('</w:styles>', '<w:style w:styleId="En-tte"><w:name w:val="TOC Heading"/></w:style></w:styles>') } : p,
  );
  assert.equal(documentOf(withTableOfContentsAsList(french)), documentOf(parts('')));
  assert.equal(documentOf(withTableOfContentsAsList(parts(titled('Titre1') + empty))), documentOf(parts(titled('Titre1'))));
});

test('without a table of contents the parts are returned as they were', () => {
  const ps = parts(heading);
  assert.equal(withTableOfContentsAsList(ps), ps);
});

// Tables of figures (ADR 0021): `lof`/`lot` in the front matter, not a list of links.
const title = (text) => `<w:p><w:pPr><w:pStyle w:val="TOCHeading" /></w:pPr><w:r><w:rPr><w:lang w:val="fr-FR" /></w:rPr><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
const caption = (style, seq) =>
  `<w:p><w:pPr><w:pStyle w:val="${style}" /></w:pPr><w:r><w:t xml:space="preserve">${seq} </w:t></w:r>${field(` SEQ ${seq} \\* ARABIC `, R('<w:t>1</w:t>'))}</w:p>`;
const figureEntry = (text) => `<w:p><w:pPr><w:pStyle w:val="TableofFigures"/></w:pPr>${R(`<w:t>${text}</w:t>`)}</w:p>`;

test('tables of figures and their titles leave the body and come back as lof and lot, a table of contents left as it was', () => {
  const toc = tocField([entry('TM1', 'Introduction', '_Toc1')]);
  const body =
    toc + title('Table des figures') + tocField([figureEntry('Figure 1 : A')], ' TOC \\h \\z \\c &quot;Figure&quot; ') +
    title('Liste des tableaux') + tocField([figureEntry('Tableau 1 : B')], ' TOC \\h \\z \\c &quot;Tableau&quot; ') +
    heading + caption('ImageCaption', 'Figure') + caption('TableCaption', 'Tableau');
  const out = withoutTablesOfFigures(parts(body));
  assert.equal(out.lof, true);
  assert.equal(out.lot, true);
  assert.equal(documentOf(out.parts), `<w:document><w:body>${toc}${heading}${caption('ImageCaption', 'Figure')}${caption('TableCaption', 'Tableau')}</w:body></w:document>`);
});

test('a table of figures Word inserted over a caption style, without a title, is a list of figures or of tables by that style', () => {
  const figures = withoutTablesOfFigures(parts(tocField([figureEntry('Figure 1')], ' TOC \\h \\z \\t &quot;Image Caption&quot; \\c ') + heading));
  assert.deepEqual([figures.lof, figures.lot], [true, false]);
  assert.equal(documentOf(figures.parts), `<w:document><w:body>${heading}</w:body></w:document>`);
  const tables = withoutTablesOfFigures(parts(tocField([figureEntry('Table 1')], ' TOC \\h \\z \\t "Table Caption" ') + heading));
  assert.deepEqual([tables.lof, tables.lot], [false, true]);
});

test('without a table of figures the parts, and a table of contents, are returned as they were', () => {
  const given = parts(tocField([entry('TM1', 'Introduction', '_Toc1')]) + heading);
  const out = withoutTablesOfFigures(given);
  assert.deepEqual([out.lof, out.lot], [false, false]);
  assert.equal(out.parts[1], given[1]);
});
