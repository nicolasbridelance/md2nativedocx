// Writes one page of the site from src/index.html: its language's text in every data-text element, its
// own heading, questions and format, the links to its other languages (hreflang, the language menu) and
// to the other pages. Search engines read this HTML as served, so each page carries its own language's
// words, not the English copy a script would replace.
import { LANGUAGE_INFO, MESSAGES } from '../src/i18n.mjs';
import { LANGUAGES, PAGES, rootFrom } from '../src/site-pages.mjs';

/** @typedef {import('../src/site-pages.mjs').Page} Page */
/** @typedef {import('../src/site-pages.mjs').Language} Language */

/** @param {string} text */
export function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * The page's text in one language: the shared messages, overridden by the page's own heading and tagline.
 * @param {Page} page
 * @param {Language} lang
 */
export function pageMessages(page, lang) {
  return { ...MESSAGES[lang], ...page.text[lang] };
}

/**
 * @param {string} template src/index.html
 * @param {Page} page
 * @param {Language} lang
 * @param {{ siteUrl: string, pandocVersion: string }} site siteUrl ends with '/'.
 * @returns {string}
 */
export function renderPage(template, page, lang, { siteUrl, pandocVersion }) {
  const t = pageMessages(page, lang);
  const path = page.path[lang];
  const root = rootFrom(path);
  const href = (/** @type {string} */ target) => (root + target) || './';

  const alternates = [
    ...LANGUAGES.map((l) => `  <link rel="alternate" hreflang="${LANGUAGE_INFO[l].tag}" href="${siteUrl}${page.path[l]}">`),
    `  <link rel="alternate" hreflang="x-default" href="${siteUrl}${page.path.en}">`,
  ].join('\n');
  const faq = page.faq
    .map((key) => {
      const q = t[/** @type {keyof typeof t} */ (`faq${key}Q`)];
      const a = t[/** @type {keyof typeof t} */ (`faq${key}A`)];
      if (typeof q !== 'string' || typeof a !== 'string') throw new Error(`site: no question "${key}" in ${lang}`);
      return `      <div><dt>${escapeHtml(q)}</dt><dd>${escapeHtml(a)}</dd></div>`;
    })
    .join('\n');
  const catalog = PAGES.filter((p) => p !== page)
    .map((p) => `      <li><a href="${href(p.path[lang])}"><strong>${escapeHtml(p.text[lang].catalog)}</strong><span>${escapeHtml(p.text[lang].catalogText)}</span></a></li>`)
    .join('\n');
  // The language menu: this page in every language, each name written in its own language.
  const languageLinks = LANGUAGES.map((l) => {
    const { tag, name } = LANGUAGE_INFO[l];
    const current = l === lang ? ' aria-current="page"' : '';
    return `          <li><a href="${href(page.path[l])}" hreflang="${tag}" lang="${tag}" data-lang="${l}"${current}>${escapeHtml(name)}</a></li>`;
  }).join('\n');

  /** @type {Record<string, string>} Raw HTML, already escaped where it holds text. */
  const fields = {
    lang: LANGUAGE_INFO[lang].tag,
    title: escapeHtml(`md2nativedocx: ${t.title}`),
    description: escapeHtml(t.description),
    url: `${siteUrl}${path}`,
    alternates,
    ogLocale: LANGUAGE_INFO[lang].ogLocale,
    ogImageAlt: escapeHtml(t.ogImageAlt),
    root,
    home: href(PAGES[0]?.path[lang] ?? ''),
    page: page.id,
    languageName: escapeHtml(LANGUAGE_INFO[lang].name),
    languageLinks,
    // The drawing's Mermaid source, with the words of its boxes.
    heroCode1: escapeHtml(`  A[${t.heroDraft}] --> B{${t.heroReview}}`),
    heroCode2: escapeHtml(`  B --> C[${t.heroPublish}]`),
    convertLabel: escapeHtml(t.convertTo[page.format ?? 'docx']),
    footerPandoc: escapeHtml(t.footerPandoc(pandocVersion)),
    pandocVersion,
    faq,
    catalog,
  };
  let html = template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!(name in fields)) throw new Error(`site: unknown field {{${name}}} in index.html`);
    return fields[name];
  });
  html = html.replace(/(<(\w+)\b[^>]*\sdata-text="(\w+)"[^>]*>)(<\/\2>)/g, (_, open, _tag, key, close) => {
    const value = t[/** @type {keyof typeof t} */ (key)];
    if (typeof value !== 'string') throw new Error(`site: no text "${key}" in ${lang}`);
    return open + escapeHtml(value) + close;
  });
  return html;
}

/**
 * The sitemap, each page listing its languages (the hreflang annotations, as Google reads them there too).
 * @param {string} siteUrl
 * @param {string} lastmod YYYY-MM-DD
 */
export function renderSitemap(siteUrl, lastmod) {
  const urls = PAGES.flatMap((page) =>
    LANGUAGES.map((lang) =>
      [
        `  <url><loc>${siteUrl}${page.path[lang]}</loc><lastmod>${lastmod}</lastmod>`,
        ...LANGUAGES.map((l) => `    <xhtml:link rel="alternate" hreflang="${LANGUAGE_INFO[l].tag}" href="${siteUrl}${page.path[l]}"/>`),
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}${page.path.en}"/>`,
        '  </url>',
      ].join('\n'),
    ),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
