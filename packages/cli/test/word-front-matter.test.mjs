import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { headerFooterParts, headerFooterPlan } from '../src/headerFooter.mjs';
import { frontMatterFromPackage, withoutAbstractTitle } from '../src/word/word-front-matter.mjs';
import { TABLE_WORDS } from '../src/word/word-toc.mjs';

const text = (/** @type {any} */ value) => value.c.map((/** @type {any} */ i) => (i.t === 'Space' ? ' ' : i.c)).join('');
/** Metadata as plain values. @param {any} value @returns {unknown} */
const plain = (value) => (value.t === 'MetaBool' ? value.c : value.t === 'MetaList' ? value.c.map(text) : text(value));

/**
 * What a document whose sections show these headers and footers gives.
 * @param {Array<{ name: string, kind: string, type: string, xml: string }>} parts
 * @param {{ core?: string, custom?: string, body?: string, sections?: string[] }} [more]
 */
function read(parts, { core = '', custom = '', body = '', sections } = {}) {
  const id = (/** @type {string} */ name) => `r${name.replace(/\W/g, '')}`;
  const all = parts.map((p) => `<w:${p.kind}Reference w:type="${p.type}" r:id="${id(p.name)}"/>`).join('');
  const { meta, headersLeft } = frontMatterFromPackage([
    { name: 'word/document.xml', data: `<w:body>${body}${(sections ?? [`${all}<w:titlePg/>`]).map((s) => `<w:sectPr>${s}</w:sectPr>`).join('')}</w:body>` },
    { name: 'word/_rels/document.xml.rels', data: parts.map((p) => `<Relationship Id="${id(p.name)}" Target="${p.name.slice(5)}"/>`).join('') },
    { name: 'docProps/core.xml', data: core },
    { name: 'docProps/custom.xml', data: custom },
    ...parts.map((p) => ({ name: p.name, data: p.xml })),
  ]);
  return { ...Object.fromEntries(Object.entries(meta).map(([key, value]) => [key, plain(value)])), ...(headersLeft ? { headersLeft } : {}) };
}

/** @param {Record<string, unknown>} meta */
const written = (meta) => headerFooterParts(/** @type {any} */ (headerFooterPlan(meta).plan), 9000);
const header = (/** @type {string} */ content, name = 'header1', type = 'default') => ({ name: `word/${name}.xml`, kind: 'header', type, xml: `<w:hdr>${content}</w:hdr>` });
const centred = (/** @type {string} */ runs) => `<w:p><w:pPr><w:pStyle w:val="En-tte"/><w:jc w:val="center"/></w:pPr>${runs}</w:p>`;
const run = (/** @type {string} */ t) => `<w:r><w:t>${t}</w:t></w:r>`;

test('every header and footer the front matter can ask for is read back as it was asked', () => {
  const texts = [undefined, 'One & <two>', ['Left', 'Right'], ['', 'Right'], ['Left', '']];
  for (const lang of ['en', 'fr', 'de', 'es', 'ru', 'zh', 'ar']) {
    for (const headertext of texts) for (const footertext of texts) for (const number of [undefined, '1', 'i', 'I', 'a', 'A', '1 / 1']) {
      const meta = Object.fromEntries(Object.entries({ headertext, footertext, 'page-numbering': number }).filter(([, v]) => v !== undefined));
      if (Object.keys(meta).length) assert.deepEqual(read(written({ ...meta, lang, titlepage: true })), meta, JSON.stringify({ lang, ...meta }));
    }
  }
});

test('without the document properties, the language is the one given for its text', () => {
  const langOf = (/** @type {{ name: string, data: string }[]} */ parts, /** @type {string} */ given) => /** @type {any} */ (frontMatterFromPackage(parts, given).meta).lang;
  assert.equal(text(langOf([], 'fr-FR')), 'fr-FR');
  assert.equal(langOf([], 'en-US'), undefined);
  assert.equal(langOf([], 'fr"\nx: y'), undefined);
  assert.equal(langOf([{ name: 'docProps/core.xml', data: '<cp:coreProperties/>' }], 'fr-FR'), undefined);
});

test('a header with anything else is counted, an empty one is not', () => {
  assert.deepEqual(read([header(centred(`${run('Split')}${run(' by Word')}`))]), { headertext: 'Split by Word' });
  assert.deepEqual(read([header(centred(''))]), {});
  for (const other of [
    centred(run('One')) + centred(run('Two')),
    centred('<w:r><w:drawing><a:blip/></w:drawing></w:r>'),
    `<w:tbl><w:tr><w:tc>${centred(run('Cell'))}</w:tc></w:tr></w:tbl>`,
    `<w:p>${run('On the left')}</w:p>`,
    centred('<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> DATE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>'),
    // A page number in a header: `page-numbering` puts it in the footer.
    centred('<w:fldSimple w:instr=" PAGE "><w:r><w:t>1</w:t></w:r></w:fldSimple>'),
  ]) assert.deepEqual(read([header(other)]), { headersLeft: 1 }, other);
});

test('sections: the same text twice is one header, another is counted; a first page counts when it is shown', () => {
  const [a, b, same] = [header(centred(run('A'))), header(centred(run('B')), 'header2'), header(centred(run('A')), 'header3')];
  const section = (/** @type {string} */ n, type = 'default') => `<w:headerReference w:type="${type}" r:id="rwordheader${n}xml"/>`;
  assert.deepEqual(read([a, b, same], { sections: [section('1'), section('3')] }), { headertext: 'A' });
  assert.deepEqual(read([a, b, same], { sections: [section('1'), section('2')] }), { headertext: 'A', headersLeft: 1 });
  assert.deepEqual(read([a, b, same], { sections: [section('1') + section('2', 'first')] }), { headertext: 'A' });
  assert.deepEqual(read([a, b, same], { sections: [`${section('1')}${section('2', 'first')}<w:titlePg/>`] }), { headertext: 'A', headersLeft: 1 });
});

test('language and direction: only a language tag, and no direction the language already says', () => {
  const core = (/** @type {string} */ lang) => `<cp:coreProperties><dc:language>${lang}</dc:language></cp:coreProperties>`;
  const custom = (/** @type {string} */ dir) => `<property fmtid="{0}" pid="2" name="dir"><vt:lpwstr>${dir}</vt:lpwstr></property>`;
  assert.deepEqual(read([], { core: core('fr-FR') }), { lang: 'fr-FR' });
  assert.deepEqual(read([], { core: core('ar'), custom: custom('rtl') }), { lang: 'ar' });
  assert.deepEqual(read([], { core: core('ar'), custom: custom('ltr') }), { lang: 'ar', dir: 'ltr' });
  assert.deepEqual(read([], { custom: custom('rtl') }), { dir: 'rtl' });
  assert.deepEqual(read([], { core: core('fr&#10;css: x'), custom: custom('x') }), {});
});

test('the title page paragraph is read, as written and as Word saves it', () => {
  const paragraph = (/** @type {string} */ attributes, /** @type {string} */ spacing) => `<w:p${attributes}><w:pPr><w:pageBreakBefore/><w:spacing ${spacing}/></w:pPr></w:p>`;
  assert.deepEqual(read([], { body: paragraph('', 'w:before="0" w:after="0" w:line="20" w:lineRule="exact"') }), { titlepage: true });
  assert.deepEqual(read([], { body: paragraph(' w:rsidR="0010499B"', 'w:after="0" w:line="20" w:lineRule="exact"') }), { titlepage: true });
  assert.deepEqual(read([], { body: paragraph('', 'w:after="0"') }), {});
});

test('the title over the abstract goes, and is kept only when Pandoc would not write it by itself', () => {
  const read = (/** @type {string} */ title, lang = '') => {
    const { parts, title: kept } = withoutAbstractTitle([
      { name: 'word/document.xml', data: `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr>${run('T')}</w:p><w:p w:rsidR="1">\n <w:pPr>\n <w:pStyle w:val="AbstractTitle" />\n </w:pPr>${run(title)}</w:p><w:p>${run('A $& B')}</w:p>` },
      { name: 'docProps/core.xml', data: lang && `<dc:language>${lang}</dc:language>` },
    ]);
    assert.equal(parts[0].data, `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr>${run('T')}</w:p><w:p>${run('A $& B')}</w:p>`);
    return kept && text(kept);
  };
  assert.equal(read('Abstract'), undefined);
  assert.equal(read('Résumé', 'fr-FR'), undefined);
  assert.equal(read('Abstract', 'fr-FR'), undefined);
  assert.equal(read('Résumé'), 'Résumé');
  assert.equal(read('In short', 'fr-FR'), 'In short');
});

test('the words tables are numbered with are those crossrefs.lua writes', () => {
  const lua = readFileSync(new URL('../../pandoc-filter/crossrefs.lua', import.meta.url), 'utf8');
  assert.deepEqual([...lua.matchAll(/\btbl = '([^']+)'/g)].map((m) => m[1]).sort(), [...TABLE_WORDS].sort());
});
