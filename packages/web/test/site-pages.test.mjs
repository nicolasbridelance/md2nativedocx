import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LANGUAGES, PAGES, rootFrom } from '../src/site-pages.mjs';
import { EXAMPLES } from '../src/examples.mjs';
import { MESSAGES } from '../src/i18n.mjs';
import { renderPage, renderSitemap } from '../scripts/render-page.mjs';

const SITE = 'https://example.test/site/';
const template = readFileSync(fileURLToPath(new URL('../src/index.html', import.meta.url)), 'utf8');
const render = (page, lang) => renderPage(template, page, lang, { siteUrl: SITE, pandocVersion: '9.9' });

test('every page has an address per language, none shared, and an example in each language', () => {
  const paths = PAGES.flatMap((page) => LANGUAGES.map((lang) => page.path[lang]));
  assert.equal(new Set(paths).size, paths.length);
  for (const path of paths) assert.match(path, /^(?:[a-z0-9-]+\/)*$/);
  for (const page of PAGES) for (const lang of LANGUAGES) assert.ok(EXAMPLES[page.id]?.[lang], `${page.id} ${lang}`);
  assert.equal(PAGES[0]?.path.en, '', 'the first page is the home page');
});

test('the shared texts and each page’s own exist in both languages, with the same keys', () => {
  assert.deepEqual(Object.keys(MESSAGES.fr).sort(), Object.keys(MESSAGES.en).sort());
  const own = new Set(['title', 'description', 'titleLead', 'titleAccent', 'tagline', 'catalog', 'catalogText']);
  for (const page of PAGES) {
    assert.deepEqual(Object.keys(page.text.fr).sort(), Object.keys(page.text.en).sort(), page.id);
    // Any other key replaces a shared text, so it must name one: a typo would silently change nothing.
    for (const key of Object.keys(page.text.en)) if (!own.has(key)) assert.ok(key in MESSAGES.en, `${page.id}: ${key}`);
  }
});

test('rootFrom climbs one folder per path segment', () => {
  assert.equal(rootFrom(''), '');
  assert.equal(rootFrom('fr/'), '../');
  assert.equal(rootFrom('fr/mermaid-vers-word/'), '../../');
});

for (const page of PAGES) {
  for (const lang of LANGUAGES) {
    test(`${page.id} (${lang}): its language, its own heading and questions, every field filled`, () => {
      const html = render(page, lang);
      assert.doesNotMatch(html, /\{\{\w+\}\}/);
      assert.doesNotMatch(html, /data-text="\w+"[^>]*><\//, 'an empty data-text element');
      assert.match(html, new RegExp(`<html lang="${lang}">`));
      assert.ok(html.includes(`<link rel="canonical" href="${SITE}${page.path[lang]}">`));
      for (const l of LANGUAGES) assert.ok(html.includes(`hreflang="${l}" href="${SITE}${page.path[l]}"`), `alternate ${l}`);
      assert.ok(html.includes(`hreflang="x-default" href="${SITE}${page.path.en}"`));
      const root = rootFrom(page.path[lang]);
      assert.ok(html.includes(`<script type="module" src="${root}app.js"></script>`));
      assert.ok(html.includes(`href="${root}styles.css"`));
      assert.ok(html.includes(`<body data-page="${page.id}">`));
      assert.equal((html.match(/<dt>/g) ?? []).length, page.faq.length);
      // The French page links to the English one and the other way round.
      const other = LANGUAGES.find((l) => l !== lang);
      assert.ok(html.includes(`id="lang-switch" href="${`${root}${page.path[other]}` || './'}" hreflang="${other}"`));
      // Every other page is linked once, none twice, not itself.
      for (const p of PAGES) {
        const href = `${root}${p.path[lang]}` || './';
        const links = html.split(`<li><a href="${href}">`).length - 1;
        assert.equal(links, p === page ? 0 : 1, `link to ${p.id}`);
      }
      assert.ok(html.includes(`<span class="accent" data-text="titleAccent">${page.text[lang].titleAccent}</span>`));
      assert.ok(html.includes(`<title>md2nativedocx: ${page.text[lang].title}</title>`));
    });
  }
}

test('text is escaped on its way into the HTML', () => {
  const page = { ...PAGES[0], text: { ...PAGES[0].text, en: { ...PAGES[0].text.en, tagline: '<b>"x" & y</b>' } } };
  const html = render(page, 'en');
  assert.ok(html.includes('&lt;b&gt;&quot;x&quot; &amp; y&lt;/b&gt;'));
  assert.ok(!html.includes('<b>"x"'));
});

test('the sitemap lists every page in every language, each with its alternates', () => {
  const xml = renderSitemap(SITE, '2026-12-05');
  assert.equal((xml.match(/<loc>/g) ?? []).length, PAGES.length * LANGUAGES.length);
  assert.equal((xml.match(/hreflang="x-default"/g) ?? []).length, PAGES.length * LANGUAGES.length);
  for (const page of PAGES) for (const lang of LANGUAGES) assert.ok(xml.includes(`<loc>${SITE}${page.path[lang]}</loc>`));
});
