import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildConfigPanelHtml, escapeHtmlAttr, escapeHtmlText, stripLightMarkdown, type ConfigState } from '../../src/configPanelHtml';

function baseState(overrides: Partial<ConfigState> = {}): ConfigState {
  return {
    pageSize: 'A4',
    orientation: 'portrait',
    margins: 'normal',
    marginsCustomTop: 2.5,
    marginsCustomRight: 2.5,
    marginsCustomBottom: 2.5,
    marginsCustomLeft: 2.5,
    footerPageNumber: false,
    landscapeTables: false,
    landscapeDiagrams: false,
    headingFont: '',
    bodyFont: '',
    fontSize: 11,
    lineSpacing: 'default',
    justify: 'left',
    accentColor: '',
    tableHeaderColor: '',
    tocEnabled: false,
    tocDepth: 3,
    emojiForceColorFont: true,
    wordCompatibilityCheckEnabled: true,
    sandboxEnabled: false,
    documentLanguage: '',
    referenceDocument: '',
    outputDirectory: '',
    timestampExports: true,
    smartArtEnabled: true,
    smartArtStyle: 'colorful',
    nativeChartsEnabled: true,
    pptxShowSource: false,
    diagramSourceEnabled: true,
    scope: 'user',
    ...overrides,
  };
}

const describe = (key: string) => `description for ${key}`;

/** The class list of the row whose description names `settingPath`. */
function rowClasses(html: string, settingPath: string): string[] {
  const match = new RegExp(`<div class="(row[^"]*)" title="description for ${settingPath.replace(/\./g, '\\.')}"`).exec(html);
  assert.ok(match, `expected a row for ${settingPath}`);
  return match[1]!.split(' ');
}

test('escapeHtmlAttr escapes the 5 XML/HTML-significant characters', () => {
  assert.equal(escapeHtmlAttr(`"><script>&'`), '&quot;&gt;&lt;script&gt;&amp;&#39;');
});

test('escapeHtmlText escapes & < > but leaves quotes alone (text content, not an attribute)', () => {
  assert.equal(escapeHtmlText(`a & b < c > d "e" 'f'`), `a &amp; b &lt; c &gt; d "e" 'f'`);
});

test('stripLightMarkdown strips code spans, #setting# references, and markdown links', () => {
  assert.equal(stripLightMarkdown('Use `--toc` and `#md2nativedocx.toc.depth#` — see [docs](https://x)'), 'Use --toc and md2nativedocx.toc.depth — see docs');
});

test('buildConfigPanelHtml renders all 7 groups, Diagrams first', () => {
  const html = buildConfigPanelHtml(baseState(), describe, 'nonce123');
  assert.ok(html.indexOf('<span class="title">Diagrams</span>') < html.indexOf('<span class="title">Page layout</span>'));
  for (const heading of ['Diagrams', 'Page layout', 'Typography', 'Document structure', 'Emoji', 'Output', 'Advanced']) {
    assert.ok(html.includes(heading), `missing group heading: ${heading}`);
  }
});

test('buildConfigPanelHtml includes the CSP with the given nonce and no external resources', () => {
  const html = buildConfigPanelHtml(baseState(), describe, 'abc123');
  assert.match(html, /Content-Security-Policy/);
  assert.ok(html.includes(`script-src 'nonce-abc123'`));
  assert.ok(!html.includes('http://') && !html.includes('https://'), 'must not reference any external resource');
});

test('buildConfigPanelHtml escapes a free-text font/color value (XSS safety)', () => {
  const html = buildConfigPanelHtml(baseState({ headingFont: `"><script>alert(1)</script>` }), describe, 'n');
  assert.ok(!html.includes('<script>alert(1)</script>'), 'unescaped input must not inject a script tag');
  assert.ok(html.includes('&quot;&gt;&lt;script&gt;'));
});

test('buildConfigPanelHtml greys out Lot 1 layout/typography rows when a custom reference document is set, but not TOC/emoji', () => {
  const html = buildConfigPanelHtml(baseState({ referenceDocument: '/path/to/custom.docx' }), describe, 'n');
  assert.ok(rowClasses(html, 'layout.pageSize').includes('greyed'), 'layout.pageSize must be greyed when a custom reference doc is set');
  assert.ok(!rowClasses(html, 'toc.enabled').includes('greyed'), 'toc.enabled must stay active regardless of a custom reference doc');
  assert.ok(html.includes('class="notice"'), 'a notice says why the layout settings are greyed');
  assert.ok(html.includes('/path/to/custom.docx'), 'the effective reference document path must be shown');
});

test('buildConfigPanelHtml includes the Lot 5 landscape tables row, greyed with the rest of Lot 1 when a custom reference doc is set', () => {
  const html = buildConfigPanelHtml(baseState({ referenceDocument: '/path/to/custom.docx' }), describe, 'n');
  assert.ok(rowClasses(html, 'layout.landscapeTables').includes('greyed'));
  assert.ok(rowClasses(html, 'layout.landscapeDiagrams').includes('greyed'));
});

test('buildConfigPanelHtml does not grey anything out when no custom reference document is set', () => {
  const html = buildConfigPanelHtml(baseState(), describe, 'n');
  assert.ok(!html.includes('class="row greyed"'), 'no row should be greyed when referenceDocument is empty');
  assert.ok(!/class="row[^"]* greyed"/.test(html), 'no row (including custom-margins) should be greyed');
});

test('buildConfigPanelHtml reflects the current value of every control', () => {
  const html = buildConfigPanelHtml(
    baseState({ pageSize: 'Letter', orientation: 'landscape', fontSize: 13, tocDepth: 4, headingFont: 'Georgia' }),
    describe,
    'n',
  );
  assert.match(html, /data-key="layout\.pageSize" value="Letter" checked/);
  assert.match(html, /data-key="layout\.orientation" value="landscape" checked/);
  assert.match(html, /data-key="typography\.fontSize" value="13"/);
  assert.match(html, /data-key="toc\.depth" value="4" data-num checked/);
  assert.match(html, /data-key="typography\.headingFont" value="Georgia"/);
});

test('buildConfigPanelHtml hides the custom-margins grid unless margins is "custom"', () => {
  const hidden = buildConfigPanelHtml(baseState({ margins: 'normal' }), describe, 'n');
  const shown = buildConfigPanelHtml(baseState({ margins: 'custom' }), describe, 'n');
  assert.match(hidden, /class="row stacked custom-margins hidden/);
  assert.doesNotMatch(shown, /custom-margins hidden/);
});

test('buildConfigPanelHtml reflects the scope toggle', () => {
  const html = buildConfigPanelHtml(baseState({ scope: 'workspace' }), describe, 'n');
  assert.match(html, /value="workspace" checked/);
});

// --- 2026-09-06 redesign: macros, collapsible groups, reset, font/color pickers ---

test('buildConfigPanelHtml renders each group as a closed <details> with its own reset button', () => {
  const html = buildConfigPanelHtml(baseState(), describe, 'n');
  const detailsCount = (html.match(/<details class="group" data-group="\w+">/g) || []).length;
  assert.equal(detailsCount, 7, 'one <details> per group, none pre-opened (the page script reopens the remembered ones)');
  assert.ok(!/<details[^>]* open/.test(html), 'groups must be closed in the HTML');
  assert.equal((html.match(/class="link-btn reset-btn/g) || []).length, 7, 'one reset button per group');
  assert.ok(html.includes('id="reset-all"'), 'a global reset-all button must exist');
});

test('buildConfigPanelHtml includes A3 in the page size options and right/center in justify', () => {
  const html = buildConfigPanelHtml(baseState(), describe, 'n');
  assert.match(html, /data-key="layout\.pageSize" value="A3"/);
  assert.match(html, /data-key="typography\.justify" value="right"/);
  assert.match(html, /data-key="typography\.justify" value="center"/);
});

test('buildConfigPanelHtml includes the font preset macro, pre-selecting a match and falling back to custom', () => {
  const matched = buildConfigPanelHtml(baseState({ headingFont: 'Cambria', bodyFont: 'Calibri' }), describe, 'n');
  assert.match(matched, /<option value="word2007"[^>]* selected>/);
  const custom = buildConfigPanelHtml(baseState({ headingFont: 'Papyrus', bodyFont: '' }), describe, 'n');
  assert.match(custom, /<option value="custom" selected>/);
});

test('buildConfigPanelHtml includes the page preset macro, pre-selecting a match and falling back to custom', () => {
  const matched = buildConfigPanelHtml(
    baseState({ pageSize: 'A3', orientation: 'landscape', margins: 'normal' }),
    describe,
    'n',
  );
  assert.match(matched, /<option value="presentation-a3"[^>]* selected>/);
  const custom = buildConfigPanelHtml(baseState({ pageSize: 'Legal', orientation: 'landscape', margins: 'wide' }), describe, 'n');
  assert.match(custom, /id="page-preset"[^>]*>[\s\S]*?<option value="custom" selected>/);
});

test('buildConfigPanelHtml shows the manual font field only when the value is not a curated choice', () => {
  const known = buildConfigPanelHtml(baseState({ headingFont: 'Georgia' }), describe, 'n');
  const knownStart = known.indexOf('data-choice-target="typography.headingFont"');
  assert.match(known.slice(knownStart, knownStart + 900), /class="manual-font hidden"/, 'a curated font value should hide the manual input');

  const custom = buildConfigPanelHtml(baseState({ headingFont: 'Papyrus' }), describe, 'n');
  const customStart = custom.indexOf('data-choice-target="typography.headingFont"');
  const customSlice = custom.slice(customStart, customStart + 900);
  assert.match(customSlice, /<option value="__custom__" selected>/);
  assert.match(customSlice, /class="manual-font"\/>/, 'an uncurated value should show the manual input (no "hidden" class)');
});

test('buildConfigPanelHtml renders tableHeaderColor as a color row with swatches, escaping the hex value', () => {
  const html = buildConfigPanelHtml(baseState({ tableHeaderColor: 'abcdef' }), describe, 'n');
  assert.match(html, /data-key="typography\.tableHeaderColor" value="abcdef"/);
  assert.match(html, /data-color-for="typography\.tableHeaderColor" value="#abcdef"/);
  assert.ok(html.includes('data-swatch-for="typography.tableHeaderColor"'));
});

test('buildConfigPanelHtml includes a "Browse…" button for referenceDocument', () => {
  const html = buildConfigPanelHtml(baseState(), describe, 'n');
  assert.ok(html.includes('id="browse-reference-doc"'));
});

test('every tooltip is produced via the injected describe() function (single source of truth, spec §3.2)', () => {
  const calledWith: string[] = [];
  const spy = (key: string) => {
    calledWith.push(key);
    return `d(${key})`;
  };
  const html = buildConfigPanelHtml(baseState(), spy, 'n');
  assert.ok(calledWith.includes('layout.pageSize'));
  assert.ok(calledWith.includes('typography.accentColor'));
  assert.ok(calledWith.includes('toc.enabled'));
  assert.ok(html.includes('title="d(layout.pageSize)"'));
});

test('Diagrams section reflects the SmartArt / chart / PowerPoint settings; dependent controls are disabled when their switch is off', () => {
  const on = buildConfigPanelHtml(baseState({ smartArtStyle: 'intense', pptxShowSource: true }), describe, 'n');
  assert.match(on, /data-key="smartArt\.enabled"[^>]* checked/);
  assert.match(on, /<option value="intense" selected>/);
  assert.match(on, /data-key="pptx\.showSource"[^>]* checked/);
  const off = buildConfigPanelHtml(baseState({ smartArtEnabled: false, nativeChartsEnabled: false }), describe, 'n');
  assert.match(off, /<select data-key="smartArt\.style" disabled>/);
  assert.doesNotMatch(off, /data-key="nativeCharts\.enabled"[^>]* checked/, 'charts off');
});

test('Output section holds the output folder and the custom template, escaped', () => {
  const html = buildConfigPanelHtml(baseState({ outputDirectory: 'out"<x>' }), describe, 'n');
  assert.match(html, /data-key="outputDirectory" value="out&quot;&lt;x&gt;"/);
  assert.ok(html.indexOf('data-key="outputDirectory"') < html.indexOf('data-key="referenceDocument"'));
});

test('every visible label goes through the injected translate function (the panel follows the editor language)', () => {
  const t = (message: string) => `«${message}»`;
  const html = buildConfigPanelHtml(baseState(), describe, 'n', t);
  const labels = [...html.matchAll(/<label(?: class="small")?>([^<]*)<\/label>/g)].map((m) => m[1]!.trim()).filter((l) => l !== '');
  assert.ok(labels.length > 20);
  for (const label of labels) assert.match(label, /^«.*»$/, `untranslated label: ${label}`);
  for (const span of [...html.matchAll(/<span class="title">([^<]*)<\/span>/g)].map((m) => m[1]!)) assert.match(span, /^«.*»$/);
  for (const seg of [...html.matchAll(/<label class="seg">[^]*?<span>([^<]*)<\/span>/g)].map((m) => m[1]!)) {
    if (!/^(A3|A4|Letter|Legal|\d)$/.test(seg)) assert.match(seg, /^«.*»$/, `untranslated choice: ${seg}`);
  }
  assert.ok(!/[àéèù]/.test(html.replace(/<script[\s\S]*<\/script>/, '')), 'no French text hard-coded outside translations');
});

// --- 2026-11-30 overhaul: changed settings, hints, search ---

test('a setting changed from its default marks its row, and its section counts it', () => {
  const html = buildConfigPanelHtml(baseState({ accentColor: '70AD47', tocEnabled: true }), describe, 'n');
  assert.ok(rowClasses(html, 'typography.accentColor').includes('modified'));
  assert.ok(rowClasses(html, 'toc.enabled').includes('modified'));
  assert.ok(!rowClasses(html, 'toc.depth').includes('modified'));
  assert.match(html, /data-group="typography">[^]*?<span class="badge"[^>]*>1<\/span>/);
  const clean = buildConfigPanelHtml(baseState(), describe, 'n');
  assert.ok(!clean.includes('class="badge"'), 'nothing changed, no count');
  assert.ok(!/class="row[^"]*modified/.test(clean));
});

test('custom margins mark their row when one side differs from the default', () => {
  const html = buildConfigPanelHtml(baseState({ margins: 'custom', marginsCustomLeft: 4 }), describe, 'n');
  assert.ok(rowClasses(html, 'layout.marginsCustomTop').includes('modified'));
});

test('each row shows the first sentence of its description, an abbreviation does not end it', () => {
  const long = (key: string) => (key === 'typography.accentColor' ? 'Theme accent colour, without # (e.g. 2E7D32). Applies to headings.' : `About ${key}.`);
  const html = buildConfigPanelHtml(baseState(), long, 'n');
  assert.ok(html.includes('<span class="hint">Theme accent colour, without # (e.g. 2E7D32).</span>'));
});

test('each row carries its label and description, accent-free and lower-case, for the search box', () => {
  const html = buildConfigPanelHtml(baseState(), (key) => (key === 'layout.landscapeTables' ? 'Section en Paysage dédiée' : ''), 'n');
  assert.match(html, /data-search="tables in their own landscape section section en paysage dediee"/);
  assert.ok(html.includes('id="search"') && html.includes('id="no-match"'));
});

test('the page remembers open sections, scroll, search and focus across re-renders (webview state)', () => {
  const html = buildConfigPanelHtml(baseState(), describe, 'n');
  assert.ok(html.includes('vscode.getState()') && html.includes('vscode.setState(ui)'));
});

test('the document language is a text field in Advanced, empty meaning VS Code’s, escaped and marked once set', () => {
  const unset = buildConfigPanelHtml(baseState(), describe, 'n');
  assert.match(unset, /<input type="text" data-key="document\.language" value="" placeholder="\(VS Code&#39;s language\)"/);
  const set = buildConfigPanelHtml(baseState({ documentLanguage: 'fr-FR"><b>' }), describe, 'n');
  assert.ok(set.includes('value="fr-FR&quot;&gt;&lt;b&gt;"'));
  assert.ok(!set.includes('fr-FR"><b>'));
  assert.match(set, /class="row stacked modified"[^>]*title="description for document\.language"/);
});
