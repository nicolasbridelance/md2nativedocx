import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packageLanguage, withDrawingLanguage, withChartLanguage } from '../src/drawingLanguage.mjs';

/** A package holding only `word/styles.xml` (or nothing). */
function packageWithStyles(stylesXml) {
  return {
    readText(name) {
      if (name !== 'word/styles.xml' || stylesXml === undefined) throw new Error(`no ${name}`);
      return stylesXml;
    },
  };
}

const styles = (lang) =>
  `<w:styles><w:docDefaults><w:rPrDefault><w:rPr><w:lang w:bidi="ar-SA" w:eastAsia="en-US" w:val="${lang}" /></w:rPr></w:rPrDefault></w:docDefaults><w:style><w:rPr><w:lang w:val="xx-XX"/></w:rPr></w:style></w:styles>`;

test("the package language is the document defaults' w:lang, completed like the document's", () => {
  assert.equal(packageLanguage(packageWithStyles(styles('de-DE'))), 'de-DE');
  assert.equal(packageLanguage(packageWithStyles(styles('zh'))), 'zh-CN');
});

test('no styles part, no document defaults or no tag: no language, the parts stay as written', () => {
  assert.equal(packageLanguage(packageWithStyles(undefined)), undefined);
  assert.equal(packageLanguage(packageWithStyles('<w:styles><w:style><w:rPr><w:lang w:val="de-DE"/></w:rPr></w:style></w:styles>')), undefined);
  for (const value of ['fr_FR', 'fr-FR&quot; x=&quot;', 'f', '']) {
    assert.equal(packageLanguage(packageWithStyles(styles(value))), undefined, value);
  }
});

test('every run and end of paragraph gets the tag, replacing the one core wrote', () => {
  const xml =
    '<a:p><a:r><a:rPr lang="en-US" b="1"/><a:t>A</a:t></a:r><a:br><a:rPr/></a:br>' +
    '<a:r><a:rPr sz="1200"><a:solidFill/></a:rPr><a:t>rPr lang="en-US"</a:t></a:r><a:endParaRPr lang="en-US"/></a:p>';
  assert.equal(
    withDrawingLanguage(xml, 'de-DE'),
    '<a:p><a:r><a:rPr lang="de-DE" b="1"/><a:t>A</a:t></a:r><a:br><a:rPr lang="de-DE"/></a:br>' +
      '<a:r><a:rPr lang="de-DE" sz="1200"><a:solidFill/></a:rPr><a:t>rPr lang="en-US"</a:t></a:r><a:endParaRPr lang="de-DE"/></a:p>',
  );
});

test("a chart gets c:lang after c:date1904 (CT_ChartSpace order), once, and its runs the tag", () => {
  const chart =
    '<c:chartSpace xmlns:c="c"><c:date1904 val="0"/><c:roundedCorners val="0"/><c:chart><a:rPr lang="en-US" b="1"/></c:chart></c:chartSpace>';
  const once = withChartLanguage(chart, 'ja-JP');
  assert.equal(
    once,
    '<c:chartSpace xmlns:c="c"><c:date1904 val="0"/><c:lang val="ja-JP"/><c:roundedCorners val="0"/><c:chart><a:rPr lang="ja-JP" b="1"/></c:chart></c:chartSpace>',
  );
  assert.equal(withChartLanguage(once, 'ja-JP'), once, 'idempotent');
  assert.equal(withChartLanguage('<c:chartSpace><c:chart/></c:chartSpace>', 'fr-FR'), '<c:chartSpace><c:lang val="fr-FR"/><c:chart/></c:chartSpace>');
});
