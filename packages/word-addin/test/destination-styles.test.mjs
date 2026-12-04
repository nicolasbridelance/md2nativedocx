import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { XMLValidator } from 'fast-xml-parser';
import { openZip } from '../../web/src/zip.mjs';
import {
  adoptDestinationParagraphStyles,
  adoptDestinationStyleDefinitions,
  withDestinationStyles,
} from '../src/destination-styles.mjs';

const REFERENCE_DOCX = fileURLToPath(new URL('../../cli/assets/reference.docx', import.meta.url));
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const body = (paragraphs) => `<w:document ${W}><w:body>${paragraphs}</w:body></w:document>`;

test('body text, list items and table cells become Normal, keeping their other paragraph properties', () => {
  const xml = body(
    '<w:p><w:pPr><w:pStyle w:val="FirstParagraph" /></w:pPr><w:r><w:t>a</w:t></w:r></w:p>' +
      '<w:p><w:pPr><w:pStyle w:val="BodyText" /></w:pPr><w:r><w:t>b</w:t></w:r></w:p>' +
      // Pandoc writes w:numPr before w:pStyle in list items.
      '<w:p><w:pPr><w:numPr><w:ilvl w:val="0" /><w:numId w:val="1001" /></w:numPr><w:pStyle w:val="Compact" /></w:pPr></w:p>' +
      '<w:p><w:pPr><w:pStyle w:val="Compact" /><w:jc w:val="left" /></w:pPr></w:p>' +
      '<w:p><w:pPr><w:pStyle w:val="Figure" /></w:pPr></w:p>',
  );
  const out = adoptDestinationParagraphStyles(xml);
  assert.doesNotMatch(out, /w:pStyle/);
  assert.match(out, /<w:pPr><w:numPr><w:ilvl w:val="0" \/><w:numId w:val="1001" \/><\/w:numPr><\/w:pPr>/);
  assert.match(out, /<w:pPr><w:jc w:val="left" \/><\/w:pPr>/);
  assert.equal(XMLValidator.validate(out), true);
});

test('captions become Caption, and what kept with the next paragraph still does, once', () => {
  const out = adoptDestinationParagraphStyles(
    body(
      '<w:p><w:pPr><w:pStyle w:val="TableCaption" /></w:pPr></w:p>' +
        '<w:p><w:pPr><w:pStyle w:val="ImageCaption" /></w:pPr></w:p>' +
        '<w:p><w:pPr><w:pStyle w:val="CaptionedFigure" /><w:keepNext /></w:pPr></w:p>',
    ),
  );
  assert.match(out, /<w:pPr><w:pStyle w:val="Caption"\/><w:keepNext\/><\/w:pPr>/);
  assert.match(out, /<w:pPr><w:pStyle w:val="Caption"\/><\/w:pPr>/);
  assert.match(out, /<w:pPr><w:keepNext \/><\/w:pPr>/);
  assert.equal(out.match(/keepNext/g)?.length, 2);
});

test('headings, quotes, code and definitions keep their styles', () => {
  const kept = ['Heading1', 'BlockText', 'SourceCode', 'Definition', 'DefinitionTerm', 'Title'];
  const xml = body(kept.map((s) => `<w:p><w:pPr><w:pStyle w:val="${s}" /></w:pPr></w:p>`).join(''));
  assert.equal(adoptDestinationParagraphStyles(xml), xml);
});

test('the styles part loses the replaced styles, and nothing left points at them', async () => {
  const { pkg } = await openZip(new Uint8Array(readFileSync(REFERENCE_DOCX)));
  const styles = pkg.readText('word/styles.xml');
  assert.match(styles, /w:styleId="BodyText"/, 'the fixture still has the styles the test is about');
  const out = adoptDestinationStyleDefinitions(styles);
  for (const id of ['BodyText', 'BodyTextChar', 'FirstParagraph', 'Compact', 'Figure', 'CaptionedFigure', 'ImageCaption', 'TableCaption']) {
    assert.doesNotMatch(out, new RegExp(`w:(styleId|val)="${id}"`), id);
  }
  for (const id of ['Normal', 'Caption', 'Heading1', 'BlockText', 'Hyperlink', 'VerbatimChar']) {
    assert.match(out, new RegExp(`w:styleId="${id}"`), id);
  }
  // Heading 1 is followed by Normal, Hyperlink based on Default Paragraph Font, Image Caption's base is kept.
  assert.match(out, /w:styleId="Heading1"[\s\S]*?<w:next w:val="Normal"\/>/);
  assert.match(out, /w:styleId="Hyperlink"[\s\S]*?<w:basedOn w:val="DefaultParagraphFont"\/>/);
  assert.equal(XMLValidator.validate(out), true);
});

test('the package wrapper rewrites only the document and styles parts', () => {
  const parts = { 'word/document.xml': body('<w:p><w:pPr><w:pStyle w:val="Compact"/></w:pPr></w:p>'), 'word/numbering.xml': 'Compact' };
  const pkg = withDestinationStyles({ names: () => Object.keys(parts), readText: (name) => parts[name] });
  assert.deepEqual(pkg.names(), Object.keys(parts));
  assert.doesNotMatch(pkg.readText('word/document.xml'), /Compact/);
  assert.equal(pkg.readText('word/numbering.xml'), 'Compact');
});
