import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import AdmZip from 'adm-zip';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { headerFooterPlan } from '../src/headerFooter.mjs';
import {
  resolvePageSize,
  resolveMargins,
  resolveLineSpacing,
  patchTheme,
  patchStyles,
  patchSectPr,
  patchSettings,
  patchRelsForPart,
  patchContentTypesForPart,
  buildReferenceDoc,
  resolveMaxDrawingExtentEmu,
  PAGE_SIZES_TWIPS,
  MARGIN_PRESETS_TWIPS,
} from '../src/referenceDocBuilder.mjs';

const REFERENCE_DOC = fileURLToPath(new URL('../assets/reference.docx', import.meta.url));

// --- resolvePageSize ---

test('resolvePageSize: portrait keeps width < height for every known format', () => {
  for (const pageSize of ['A3', 'A4', 'Letter', 'Legal']) {
    const { w, h, orientation } = resolvePageSize(pageSize, 'portrait');
    assert.equal(orientation, 'portrait');
    assert.ok(w < h, `${pageSize} portrait should have w < h`);
    assert.deepEqual({ w, h }, PAGE_SIZES_TWIPS[pageSize]);
  }
});

test('resolvePageSize: landscape swaps width and height', () => {
  const portrait = resolvePageSize('A4', 'portrait');
  const landscape = resolvePageSize('A4', 'landscape');
  assert.equal(landscape.w, portrait.h);
  assert.equal(landscape.h, portrait.w);
  assert.equal(landscape.orientation, 'landscape');
});

test('resolvePageSize: unrecognized page size falls back to A4', () => {
  assert.deepEqual(resolvePageSize('Tabloid', 'portrait'), resolvePageSize('A4', 'portrait'));
  assert.deepEqual(resolvePageSize(undefined, 'portrait'), resolvePageSize('A4', 'portrait'));
});

// --- resolveMargins ---

test('resolveMargins: known presets return their fixed twip values', () => {
  for (const name of Object.keys(MARGIN_PRESETS_TWIPS)) {
    assert.deepEqual(resolveMargins(name), MARGIN_PRESETS_TWIPS[name]);
  }
});

test('resolveMargins: unrecognized preset falls back to normal', () => {
  assert.deepEqual(resolveMargins('huge'), MARGIN_PRESETS_TWIPS.normal);
  assert.deepEqual(resolveMargins(undefined), MARGIN_PRESETS_TWIPS.normal);
});

test('resolveMargins: custom cm values convert to twips (1440 twip/in, 2.54cm/in)', () => {
  const result = resolveMargins('custom', { top: 2.54, right: 2.54, bottom: 2.54, left: 2.54 });
  assert.deepEqual(result, { top: 1440, right: 1440, bottom: 1440, left: 1440 });
});

test('resolveMargins: nonsensical custom values (negative/absurd) fall back to normal rather than writing them', () => {
  assert.deepEqual(resolveMargins('custom', { top: -1, right: 2, bottom: 2, left: 2 }), MARGIN_PRESETS_TWIPS.normal);
  assert.deepEqual(
    resolveMargins('custom', { top: 'not-a-number', right: 2, bottom: 2, left: 2 }),
    MARGIN_PRESETS_TWIPS.normal,
  );
});

// --- resolveLineSpacing ---

test('resolveLineSpacing: known tokens resolve to {line, rule}', () => {
  assert.deepEqual(resolveLineSpacing('single'), { line: 240, rule: 'auto' });
  assert.deepEqual(resolveLineSpacing('double'), { line: 480, rule: 'auto' });
});

test('resolveLineSpacing: "default", unset, and unknown tokens all mean "leave untouched" (null)', () => {
  assert.equal(resolveLineSpacing('default'), null);
  assert.equal(resolveLineSpacing(undefined), null);
  assert.equal(resolveLineSpacing('triple'), null);
});

// --- patchTheme ---

const THEME_FIXTURE =
  '<a:theme><a:themeElements><a:clrScheme>' +
  '<a:accent1><a:srgbClr val="4472C4" /></a:accent1>' +
  '</a:clrScheme><a:fontScheme>' +
  '<a:majorFont><a:latin typeface="Aptos Display" /></a:majorFont>' +
  '<a:minorFont><a:latin typeface="Aptos" /></a:minorFont>' +
  '</a:fontScheme></a:themeElements></a:theme>';

test('patchTheme: each field is independently optional', () => {
  const out = patchTheme(THEME_FIXTURE, { headingFont: 'Georgia' });
  assert.ok(out.includes('<a:majorFont><a:latin typeface="Georgia" />'));
  assert.ok(out.includes('<a:minorFont><a:latin typeface="Aptos" />'), 'body font must stay untouched');
  assert.ok(out.includes('val="4472C4"'), 'accent color must stay untouched');
});

test('patchTheme: escapes XML-significant characters in a free-text font name (rule #2)', () => {
  const out = patchTheme(THEME_FIXTURE, { headingFont: 'Evil"/><a:hack/>' });
  assert.ok(!out.includes('<a:hack/>'), 'unescaped input must not inject a sibling element');
  assert.ok(out.includes('Evil&quot;/&gt;&lt;a:hack/&gt;'));
});

test('patchTheme: an invalid accent color (not 6 hex digits) is ignored, not written verbatim', () => {
  const out = patchTheme(THEME_FIXTURE, { accentColor: 'not-a-color' });
  assert.ok(out.includes('val="4472C4"'), 'original color must be preserved on invalid input');
});

test('patchTheme: a valid accent color is uppercased', () => {
  const out = patchTheme(THEME_FIXTURE, { accentColor: 'ff0000' });
  assert.ok(out.includes('val="FF0000"'));
});

// --- patchStyles ---

const STYLES_FIXTURE =
  '<w:styles>' +
  '<w:style w:styleId="Heading1"><w:rPr><w:sz w:val="32" /></w:rPr></w:style>' +
  '<w:docDefaults>' +
  '<w:rPrDefault><w:rPr><w:sz w:val="22" /><w:szCs w:val="22" /></w:rPr></w:rPrDefault>' +
  '<w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="259" w:lineRule="auto" /></w:pPr></w:pPrDefault>' +
  '</w:docDefaults>' +
  '</w:styles>';

test('patchStyles: font size only touches docDefaults, not an unrelated style\'s own w:sz', () => {
  const out = patchStyles(STYLES_FIXTURE, { fontSizeHalfPt: 26 });
  assert.ok(out.includes('<w:sz w:val="32" />'), 'Heading1 own size must stay untouched');
  const docDefaults = out.match(/<w:docDefaults>[\s\S]*?<\/w:docDefaults>/)[0];
  assert.ok(docDefaults.includes('<w:sz w:val="26" />'));
  assert.ok(docDefaults.includes('<w:szCs w:val="26" />'));
});

test('patchStyles: line spacing preserves w:after while changing w:line/w:lineRule', () => {
  const out = patchStyles(STYLES_FIXTURE, { lineSpacing: { line: 480, rule: 'auto' } });
  assert.ok(out.includes('<w:spacing w:after="160" w:line="480" w:lineRule="auto" />'));
});

test('patchStyles: justify "both"/"right"/"center" insert w:jc, "left"/undefined is a no-op', () => {
  for (const justify of ['both', 'right', 'center']) {
    const out = patchStyles(STYLES_FIXTURE, { justify });
    assert.ok(out.includes(`<w:jc w:val="${justify}" />`));
  }
  const untouched = patchStyles(STYLES_FIXTURE, { justify: 'left' });
  assert.equal(untouched, STYLES_FIXTURE);
});

test('patchStyles: no options is a byte-identical no-op', () => {
  assert.equal(patchStyles(STYLES_FIXTURE, {}), STYLES_FIXTURE);
});

const STYLES_FIXTURE_ACCENT_TABLE =
  '<w:styles>' +
  '<w:style w:type="paragraph" w:styleId="Heading1"><w:rPr><w:color w:val="4472C4" w:themeColor="accent1"/></w:rPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Title"><w:rPr><w:color w:val="2E5395" w:themeColor="accent1" w:themeShade="B5"/></w:rPr></w:style>' +
  '<w:style w:type="character" w:styleId="Hyperlink"><w:rPr><w:color w:val="4472C4" w:themeColor="accent1"/></w:rPr></w:style>' +
  '<w:style w:type="table" w:default="1" w:styleId="Table">' +
  '<w:tblStylePr w:type="firstRow"><w:tcPr><w:tcBorders><w:bottom w:val="single"/></w:tcBorders></w:tcPr></w:tblStylePr>' +
  '</w:style>' +
  '</w:styles>';

test('patchStyles: accentColor rewrites every themeColor="accent1" literal fallback, including shaded variants', () => {
  const out = patchStyles(STYLES_FIXTURE_ACCENT_TABLE, { accentColor: 'ff00aa' });
  const matches = [...out.matchAll(/w:themeColor="accent1"/g)];
  assert.equal(matches.length, 3, 'Heading1 + Title + Hyperlink should all still reference accent1');
  assert.ok(!out.includes('4472C4'), 'plain accent1 fallbacks must be replaced');
  assert.ok(!out.includes('2E5395'), 'shaded accent1 fallback must be replaced too (flattened, not re-shaded)');
  assert.ok((out.match(/w:val="FF00AA"/g) || []).length === 3, 'all 3 colors rewritten to the new accent, uppercased');
});

test('patchStyles: an invalid accentColor leaves themeColor="accent1" fallbacks untouched', () => {
  const out = patchStyles(STYLES_FIXTURE_ACCENT_TABLE, { accentColor: 'nope' });
  assert.ok(out.includes('4472C4'));
});

test('patchStyles: tableHeaderColor adds w:shd to the Table style\'s firstRow tcPr without disturbing tcBorders', () => {
  const out = patchStyles(STYLES_FIXTURE_ACCENT_TABLE, { tableHeaderColor: 'abcdef' });
  assert.match(out, /<w:shd w:val="clear" w:color="auto" w:fill="ABCDEF"\/>/);
  assert.ok(out.includes('<w:tcBorders><w:bottom w:val="single"/></w:tcBorders>'), 'existing borders must survive');
});

test('patchStyles: tableHeaderColor puts w:shd before w:vAlign, the schema order inside w:tcPr', () => {
  const styles = STYLES_FIXTURE_ACCENT_TABLE.replace('</w:tcBorders></w:tcPr>', '</w:tcBorders><w:vAlign w:val="bottom"/></w:tcPr>');
  const out = patchStyles(styles, { tableHeaderColor: 'abcdef' });
  assert.ok(
    out.includes('</w:tcBorders><w:shd w:val="clear" w:color="auto" w:fill="ABCDEF"/><w:vAlign w:val="bottom"/></w:tcPr>'),
    out,
  );
});

test('patchStyles: the bundled reference.docx Table style takes a header colour in schema order', () => {
  const stylesXml = new AdmZip(REFERENCE_DOC).readAsText('word/styles.xml');
  const out = patchStyles(stylesXml, { tableHeaderColor: 'abcdef' });
  assert.match(out, /<\/w:tcBorders>\s*<w:shd w:val="clear" w:color="auto" w:fill="ABCDEF"\/>\s*<w:vAlign w:val="bottom"\/>/);
});

test('patchStyles: tableHeaderColor replaces (not duplicates) an existing w:shd', () => {
  const once = patchStyles(STYLES_FIXTURE_ACCENT_TABLE, { tableHeaderColor: '111111' });
  const twice = patchStyles(once, { tableHeaderColor: '222222' });
  assert.equal((twice.match(/<w:shd\b/g) || []).length, 1);
  assert.ok(twice.includes('w:fill="222222"'));
  assert.ok(!twice.includes('w:fill="111111"'));
});

// --- patchSectPr ---

const DOCUMENT_FIXTURE = '<w:document><w:body><w:p/><w:sectPr /></w:body></w:document>';

test('patchSectPr: no pgSize and no margins is a no-op', () => {
  assert.equal(patchSectPr(DOCUMENT_FIXTURE, {}), DOCUMENT_FIXTURE);
});

test('patchSectPr: writes pgSz/pgMar from whichever of pgSize/margins was given, defaulting the other', () => {
  const out = patchSectPr(DOCUMENT_FIXTURE, { pgSize: { w: 100, h: 200, orientation: 'portrait' }, margins: null });
  assert.match(out, /<w:pgSz w:w="100" w:h="200"\/>/);
  assert.match(out, new RegExp(`w:top="${MARGIN_PRESETS_TWIPS.normal.top}"`));
});

test('patchSectPr: landscape adds w:orient="landscape"', () => {
  const out = patchSectPr(DOCUMENT_FIXTURE, { pgSize: { w: 200, h: 100, orientation: 'landscape' } });
  assert.match(out, /<w:pgSz w:w="200" w:h="100" w:orient="landscape"\/>/);
});

test('patchSectPr: a reference alone (no pgSize/margins) still produces a full sectPr with A4/normal defaults', () => {
  const out = patchSectPr(DOCUMENT_FIXTURE, { references: [{ kind: 'footer', type: 'default', rId: 'rId9' }] });
  assert.match(out, /<w:footerReference w:type="default" r:id="rId9"\/>/);
  assert.match(out, new RegExp(`w:top="${MARGIN_PRESETS_TWIPS.normal.top}"`));
});

test('patchSectPr: references are the first children of sectPr, before pgSz; titlePg after pgMar (schema order)', () => {
  const out = patchSectPr(DOCUMENT_FIXTURE, {
    pgSize: { w: 100, h: 200, orientation: 'portrait' },
    references: [
      { kind: 'header', type: 'default', rId: 'rId4' },
      { kind: 'footer', type: 'first', rId: 'rId5' },
    ],
    titlePage: true,
  });
  const sectPr = out.match(/<w:sectPr>.*<\/w:sectPr>/)[0];
  assert.match(sectPr, /^<w:sectPr><w:headerReference w:type="default" r:id="rId4"\/><w:footerReference w:type="first" r:id="rId5"\/><w:pgSz /);
  assert.match(sectPr, /<w:pgMar [^>]*\/><w:titlePg\/><\/w:sectPr>$/);
});

// --- patchRelsForPart / patchContentTypesForPart (spec §1.13, then ADR 0021) ---

const RELS_FIXTURE =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Type=".../styles" Id="rId2" Target="styles.xml" />' +
  '</Relationships>';

test('patchRelsForPart: adds a header or footer relationship with the smallest unused rId, never external', () => {
  const { xml, rId } = patchRelsForPart(RELS_FIXTURE, 'header', 'header1.xml');
  assert.equal(rId, 'rId3');
  assert.match(xml, /relationships\/header" Id="rId3" Target="header1\.xml" \/>/);
  assert.ok(!xml.includes('External'));
});

test('patchRelsForFooter: skips past a much higher pre-existing rId (e.g. a decorative external hyperlink)', () => {
  const withHighId = RELS_FIXTURE.replace(
    '</Relationships>',
    '<Relationship Type=".../hyperlink" Id="rId30" Target="http://example.com" TargetMode="External" /></Relationships>',
  );
  const { rId } = patchRelsForPart(withHighId, 'footer', 'footer1.xml');
  assert.equal(rId, 'rId31');
});

const CONTENT_TYPES_FIXTURE =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="xml" ContentType="application/xml" />' +
  '</Types>';

test('patchContentTypesForPart: declares /word/footer1.xml', () => {
  const out = patchContentTypesForPart(CONTENT_TYPES_FIXTURE, 'word/footer1.xml', 'footer');
  assert.match(out, /PartName="\/word\/footer1\.xml" ContentType="application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.footer\+xml"/);
});

test('patchContentTypesForPart: idempotent — does not duplicate an existing declaration', () => {
  const once = patchContentTypesForPart(CONTENT_TYPES_FIXTURE, 'word/header2.xml', 'header');
  assert.match(once, /PartName="\/word\/header2\.xml" ContentType="[^"]*header\+xml"/);
  assert.equal(patchContentTypesForPart(once, 'word/header2.xml', 'header'), once);
});

// --- patchSettings (spec §1.10/§2.2, "Lot 3" — applied to the *final*
// generated .docx's settings.xml by postprocess.mjs, not to the reference
// doc; see that module's tests for the integration path) ---

const SETTINGS_FIXTURE = '<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"></w:settings>';

test('patchSettings: adds w:updateFields when toc is true', () => {
  const out = patchSettings(SETTINGS_FIXTURE, { toc: true });
  assert.match(out, /<w:settings[^>]*><w:updateFields w:val="true" \/><\/w:settings>/);
});

test('patchSettings: puts w:updateFields where the schema orders it, not first', () => {
  // The order Pandoc writes (3.14): zoom ... savePreviewPicture, then rsids, themeFontLang ... listSeparator.
  const settings =
    '<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:zoom w:percent="100" />' +
    '<w:defaultTabStop w:val="720" /><w:savePreviewPicture /><w:rsids></w:rsids><w:themeFontLang w:val="en-US" />' +
    '<w:decimalSymbol w:val="." /></w:settings>';
  const out = patchSettings(settings, { toc: true });
  assert.match(out, /<w:savePreviewPicture \/><w:updateFields w:val="true" \/><w:rsids>/);
  // m:mathPr also comes after it
  const withMath = '<w:settings><w:zoom w:percent="100" /><m:mathPr><m:mathFont m:val="Cambria Math"/></m:mathPr></w:settings>';
  assert.match(patchSettings(withMath, { toc: true }), /<w:zoom w:percent="100" \/><w:updateFields w:val="true" \/><m:mathPr>/);
});

test('patchSettings: no-op when toc is false/unset', () => {
  assert.equal(patchSettings(SETTINGS_FIXTURE, { toc: false }), SETTINGS_FIXTURE);
  assert.equal(patchSettings(SETTINGS_FIXTURE, {}), SETTINGS_FIXTURE);
});

test('patchSettings: idempotent — does not duplicate an existing w:updateFields', () => {
  const once = patchSettings(SETTINGS_FIXTURE, { toc: true });
  assert.equal(patchSettings(once, { toc: true }), once);
});

// --- resolveMaxDrawingExtentEmu ---

test('resolveMaxDrawingExtentEmu: a header or footer from the front matter pins the page to A4, as the sectPr it writes', () => {
  const a4 = resolveMaxDrawingExtentEmu({ pageSize: 'A4' });
  assert.deepEqual(resolveMaxDrawingExtentEmu({ headerFooter: headerFooterPlan({ headertext: 'Rapport' }).plan }), a4);
  assert.deepEqual(resolveMaxDrawingExtentEmu({ headerFooter: headerFooterPlan({ 'page-numbering': '1 / 1' }).plan }), a4);
  // A title page alone writes no part and no sectPr: the page is not pinned.
  assert.equal(resolveMaxDrawingExtentEmu({ headerFooter: headerFooterPlan({ titlepage: true }).plan }), null);
  // The plan wins over the page-number setting it was made from: `none` writes no footer.
  assert.equal(resolveMaxDrawingExtentEmu({ footerPageNumber: true, headerFooter: headerFooterPlan({ 'page-numbering': 'none' }, { footerPageNumber: true }).plan }), null);
});

test('resolveMaxDrawingExtentEmu: null when no page option is set', () => {
  assert.equal(resolveMaxDrawingExtentEmu({}), null);
  assert.equal(resolveMaxDrawingExtentEmu({ headingFont: 'Georgia' }), null);
});

test('resolveMaxDrawingExtentEmu: shrinks when margins widen, for the same page format', () => {
  const wide = resolveMaxDrawingExtentEmu({ pageSize: 'A4', margins: 'wide' });
  const narrow = resolveMaxDrawingExtentEmu({ pageSize: 'A4', margins: 'narrow' });
  assert.ok(wide.cx < narrow.cx, 'wide margins must leave less usable width than narrow margins');
});

test('resolveMaxDrawingExtentEmu: the height leaves 0.75in for a heading above a page-tall diagram', () => {
  // A4 (11906 x 16838 twips), normal 1in margins: 9026 x 13958 twips of text area, 635 EMU per twip.
  assert.deepEqual(resolveMaxDrawingExtentEmu({ pageSize: 'A4' }), { cx: 9026 * 635, cy: 13958 * 635 - 685800 });
});

// --- buildReferenceDoc (integration: real unzip/zip round-trip) ---

test('buildReferenceDoc: returns null (no-op) when every option is unset', () => {
  assert.equal(buildReferenceDoc(REFERENCE_DOC, {}), null);
});

test('buildReferenceDoc: patches only the parts the given options touch, round-tripped through a real zip', () => {
  const result = buildReferenceDoc(REFERENCE_DOC, {
    pageSize: 'Letter',
    orientation: 'landscape',
    margins: 'narrow',
    headingFont: 'Georgia',
    bodyFont: 'Verdana',
    fontSizePt: 13,
    lineSpacing: '1.5',
    justify: 'both',
    accentColor: 'ff0000',
  });
  try {
    assert.ok(result.path.endsWith('.docx'));
    const documentXml = execFileSync('unzip', ['-p', result.path, 'word/document.xml'], { encoding: 'utf8' });
    assert.match(documentXml, /<w:pgSz w:w="15840" w:h="12240" w:orient="landscape"\/>/);
    assert.match(documentXml, /w:top="720" w:right="720" w:bottom="720" w:left="720"/);

    const themeXml = execFileSync('unzip', ['-p', result.path, 'word/theme/theme1.xml'], { encoding: 'utf8' });
    assert.ok(themeXml.includes('<a:latin typeface="Georgia" />'));
    assert.ok(themeXml.includes('<a:latin typeface="Verdana" />'));
    assert.ok(themeXml.includes('val="FF0000"'));

    const stylesXml = execFileSync('unzip', ['-p', result.path, 'word/styles.xml'], { encoding: 'utf8' });
    assert.ok(stylesXml.includes('<w:sz w:val="26" />'));
    assert.ok(stylesXml.includes('w:line="360"'));
    assert.ok(stylesXml.includes('<w:jc w:val="both" />'));
  } finally {
    rmSync(result.dir, { recursive: true, force: true });
  }
});

test('buildReferenceDoc: a single unrelated option (e.g. only fontSize) leaves the page size/theme parts untouched', () => {
  const result = buildReferenceDoc(REFERENCE_DOC, { fontSizePt: 9 });
  try {
    const documentXml = execFileSync('unzip', ['-p', result.path, 'word/document.xml'], { encoding: 'utf8' });
    assert.match(documentXml, /<w:sectPr \/>/, 'sectPr must stay untouched when no page option was given');
    const stylesXml = execFileSync('unzip', ['-p', result.path, 'word/styles.xml'], { encoding: 'utf8' });
    assert.ok(stylesXml.includes('<w:sz w:val="18" />'));
  } finally {
    rmSync(result.dir, { recursive: true, force: true });
  }
});

test('buildReferenceDoc: footerPageNumber adds the footer part + relationship + content-type + sectPr reference, all consistent', () => {
  const result = buildReferenceDoc(REFERENCE_DOC, { footerPageNumber: true });
  try {
    const listing = execFileSync('unzip', ['-l', result.path], { encoding: 'utf8' });
    assert.ok(listing.includes('word/footer1.xml'), 'the footer part must be a new zip entry');

    // Not execFileSync('unzip', ...) like every other read in this file: on
    // Windows, unzip's own glob-escaping for the literal brackets in
    // `[Content_Types].xml` behaves differently than on Unix and fails to
    // match the entry at all ("filename not matched") — found 2026-09-08 by
    // the first real Windows CI run. adm-zip reads by exact entry name, no
    // glob involved, so it isn't affected by that platform divergence.
    const contentTypes = new AdmZip(result.path).readFile('[Content_Types].xml').toString('utf8');
    assert.ok(contentTypes.includes('/word/footer1.xml'));

    const rels = execFileSync('unzip', ['-p', result.path, 'word/_rels/document.xml.rels'], { encoding: 'utf8' });
    const relMatch = rels.match(/Id="(rId\d+)" Target="footer1\.xml"/);
    assert.ok(relMatch, 'expected a relationship pointing at footer1.xml');

    const documentXml = execFileSync('unzip', ['-p', result.path, 'word/document.xml'], { encoding: 'utf8' });
    assert.ok(
      documentXml.includes(`<w:footerReference w:type="default" r:id="${relMatch[1]}"/>`),
      'sectPr must reference the same rId the relationship was minted with',
    );
  } finally {
    rmSync(result.dir, { recursive: true, force: true });
  }
});

test('buildReferenceDoc: a header, footer and title page plan adds four parts, their relationships and content types, and titlePg', () => {
  const headerFooter = {
    header: { left: 'Report', middle: '', right: 'Confidential' },
    footer: null,
    number: { format: '', total: true },
    titlePage: true,
    rtl: false,
    language: 'en',
  };
  const result = buildReferenceDoc(REFERENCE_DOC, { headerFooter });
  try {
    const zip = new AdmZip(result.path);
    const rels = zip.readAsText('word/_rels/document.xml.rels');
    const contentTypes = zip.readAsText('[Content_Types].xml');
    const sectPr = zip.readAsText('word/document.xml').match(/<w:sectPr>.*<\/w:sectPr>/)[0];
    for (const [name, kind, type] of [['header1', 'header', 'default'], ['footer1', 'footer', 'default'], ['header2', 'header', 'first'], ['footer2', 'footer', 'first']]) {
      assert.ok(zip.getEntry(`word/${name}.xml`), name);
      const rId = rels.match(new RegExp(`Id="(rId\\d+)" Target="${name}\\.xml"`))[1];
      assert.ok(sectPr.includes(`<w:${kind}Reference w:type="${type}" r:id="${rId}"/>`), name);
      assert.ok(contentTypes.includes(`/word/${name}.xml`), name);
    }
    assert.ok(sectPr.includes('<w:titlePg/>'));
    assert.ok(!rels.includes('footer1.xml" TargetMode'), 'no external relationship');
    assert.match(zip.readAsText('word/footer1.xml'), / NUMPAGES /);
  } finally {
    rmSync(result.dir, { recursive: true, force: true });
  }
});

test('buildReferenceDoc: landscapeTables alone (no pageSize/orientation/margins) still writes an explicit A4/normal sectPr', () => {
  // Lot 5 (spec §1.9/§2.3): the Lua filter's "return to portrait" paragraphs
  // need a concrete page size/margins to agree with — leaving the reference
  // doc's own sectPr empty here would let it fall back to whatever Letter/A4
  // default Pandoc/LibreOffice happen to resolve locally, which would then
  // disagree with the filter's own A4/normal fallback (found manually
  // testing this lot end to end: the non-table sections of the document
  // silently switched page size around the landscape table).
  const result = buildReferenceDoc(REFERENCE_DOC, { landscapeTables: true });
  try {
    const documentXml = execFileSync('unzip', ['-p', result.path, 'word/document.xml'], { encoding: 'utf8' });
    assert.match(documentXml, /<w:pgSz w:w="11906" w:h="16838"\/>/, 'must default to A4 portrait, not stay empty');
    assert.match(documentXml, /<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/, 'must default to the "normal" margin preset');
  } finally {
    rmSync(result.dir, { recursive: true, force: true });
  }
});

test('bundled reference.docx: hand-written, no external relationship, no sample content', () => {
  const zip = new AdmZip(REFERENCE_DOC);
  for (const entry of zip.getEntries()) {
    if (entry.entryName.endsWith('.rels')) {
      assert.ok(!entry.getData().toString('utf8').includes('External'), `${entry.entryName} must not reference anything outside the package`);
    }
  }
  assert.match(zip.readAsText('word/document.xml'), /<w:sectPr\s*\/>/, 'the empty sectPr patchSectPr fills');
  assert.match(zip.readAsText('word/theme/theme1.xml'), /<a:accent1><a:srgbClr val="[0-9A-F]{6}"\/><\/a:accent1>/);
});
