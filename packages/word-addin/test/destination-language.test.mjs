import { test } from 'node:test';
import assert from 'node:assert/strict';
import { documentLanguage } from '../src/destination-language.mjs';

/** A Flat OPC shaped as Word 16.0.20625's `Paragraph.getOoxml()` (2026-12-05), reduced to what is read. */
function flatOpc({ paragraph = '<w:p w14:paraId="31902A95" w:rsidR="000828A5"/>', defaults = 'fr-FR', normal = '', styles = '' } = {}) {
  const lang = defaults ? `<w:lang w:val="${defaults}" w:eastAsia="en-US" w:bidi="ar-SA"/>` : '';
  return (
    '<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">' +
    '<pkg:part pkg:name="/word/document.xml"><pkg:xmlData><w:document><w:body>' +
    paragraph +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document></pkg:xmlData></pkg:part>' +
    '<pkg:part pkg:name="/word/styles.xml"><pkg:xmlData><w:styles xmlns:w="w">' +
    `<w:docDefaults><w:rPrDefault><w:rPr><w:sz w:val="24"/>${lang}</w:rPr></w:rPrDefault></w:docDefaults>` +
    // A table style imported by an earlier paste carries a language of its own: not the document's.
    '<w:style w:type="table" w:styleId="Table"><w:rPr><w:lang w:val="en-US"/></w:rPr></w:style>' +
    `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/>${normal}</w:style>` +
    styles +
    '</w:styles></pkg:xmlData></pkg:part></pkg:package>'
  );
}

test("the document's default language, when Normal sets none (Word's blank document)", () => {
  assert.equal(documentLanguage(flatOpc()), 'fr-FR');
});

test('Normal, or a style it is based on, wins over the defaults', () => {
  assert.equal(documentLanguage(flatOpc({ normal: '<w:rPr><w:lang w:val="it-IT"/></w:rPr>' })), 'it-IT');
  const based = flatOpc({
    normal: '<w:basedOn w:val="Base"/>',
    styles: '<w:style w:type="paragraph" w:styleId="Base"><w:rPr><w:lang w:val="en-GB"/></w:rPr></w:style>',
  });
  assert.equal(documentLanguage(based), 'en-GB');
});

test("the destination paragraph's own language and style are not read: the pasted text has neither", () => {
  const paragraph = '<w:p><w:pPr><w:pStyle w:val="Quote"/><w:rPr><w:lang w:val="de-DE"/></w:rPr></w:pPr><w:r><w:rPr><w:lang w:val="de-DE"/></w:rPr><w:t>Hallo</w:t></w:r></w:p>';
  const styles = '<w:style w:type="paragraph" w:styleId="Quote"><w:rPr><w:lang w:val="es-ES"/></w:rPr></w:style>';
  assert.equal(documentLanguage(flatOpc({ paragraph, styles })), 'fr-FR');
});

test('a w:basedOn loop stops, and a package with no language at all gives none', () => {
  const opc = flatOpc({
    defaults: '',
    normal: '<w:basedOn w:val="A"/>',
    styles: '<w:style w:type="paragraph" w:styleId="A"><w:basedOn w:val="Normal"/></w:style>',
  });
  assert.equal(documentLanguage(opc), undefined);
  assert.equal(documentLanguage(''), undefined);
});
