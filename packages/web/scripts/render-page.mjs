// Writes one page of the site: a converter page from src/index.html (its language's text in every data-text
// element, its own heading, questions and format), a tool page from src/tool.html or a text page
// (commitments, enterprise, privacy, terms, legal, support) from src/text-page.html, with the links to its
// other languages (hreflang, the language menu) and to the other pages. Search engines read this HTML as
// served, so each page carries its own language's words, not the English copy a script would replace.
import { LANGUAGE_INFO, MESSAGES } from '../src/i18n.mjs';
import { LANGUAGES, PAGES, rootFrom } from '../src/site-pages.mjs';
import { TOOLS } from '../src/tools.mjs';
import { TEXT_PAGES } from '../src/text-pages.mjs';
import { assistantArt, terminalArt, wordAddInArt } from './tool-art.mjs';
import { converterArt, converterHeroBody, drawioAsk, fileNote, homeHeroBody, homeHeroShot, homeShowcase, howBand, videoBand, videoOf } from './page-parts.mjs';

/** @typedef {import('../src/site-pages.mjs').Page} Page */
/** @typedef {import('../src/site-pages.mjs').Language} Language */
/** @typedef {import('../src/tools.mjs').Tool} Tool */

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
 * The badge icons: drawn here, no store's or vendor's logo. `soon` is a page waiting for its tool.
 * @type {Record<string, string>}
 */
const BADGE_ICONS = {
  marketplace: '<path d="M8 6 3 11l5 5M14 6l5 5-5 5"/>',
  openvsx: '<path d="M8 6 3 11l5 5M14 6l5 5-5 5M12.5 4.5l-3 13"/>',
  npm: '<path d="M3.5 7 11 3l7.5 4v8L11 19l-7.5-4z M3.5 7 11 11l7.5-4 M11 11v8"/>',
  source: '<path d="M6 7.5v7 M16 10.5c0 3.5-10 1.5-10 4 M8 5.5a2 2 0 1 1-4 0a2 2 0 1 1 4 0 M8 16.5a2 2 0 1 1-4 0a2 2 0 1 1 4 0 M18 8.5a2 2 0 1 1-4 0a2 2 0 1 1 4 0"/>',
  obsidian: '<path d="M8 4.5H5v13h3 M14 4.5h3v13h-3 M9 11h4"/>',
  archive: '<path d="M11 3v10 M7 9.5l4 4 4-4 M4 15.5v3h14v-3"/>',
  soon: '<path d="M6 2.5h7l4 4V19.5H6z M13 2.5v4h4 M8.5 11h6 M8.5 14h6 M8.5 17h4"/>',
  manifest: '<path d="M6 2.5h7l4 4V19.5H6z M13 2.5v4h4 M10 11l-2 2.5 2 2.5 M13 11l2 2.5-2 2.5"/>',
};

/**
 * One "Get it on…" badge.
 * @param {{ icon: string, kicker: string, name: string, href: string, download?: string }} badge
 */
function badge({ icon, kicker, name, href, download }) {
  const save = download ? ` download="${escapeHtml(download)}"` : '';
  return `        <li><a class="badge" data-store="${icon}"${save} href="${href}"><svg viewBox="0 0 22 22" width="22" height="22" aria-hidden="true" focusable="false">${BADGE_ICONS[icon]}</svg><span><small>${escapeHtml(kicker)}</small> <strong>${escapeHtml(name)}</strong></span></a></li>`;
}

/** The most a page's <title> may hold: past it, search engines cut the end (site-pages.test.mjs checks each page). */
export const TITLE_LIMIT = 65;
/** The most a page's description may hold, for the same reason. */
export const DESCRIPTION_LIMIT = 160;

/**
 * The page's <title>: what the page does first, since that is what people search for and what a search engine keeps
 * when it cuts; the site's name after it when there is room (og:site_name and WebSite give it on every page).
 * @param {string} title
 */
export function pageTitle(title) {
  const named = `${title} | md2nativedocx`;
  return [...named].length <= TITLE_LIMIT ? named : title;
}

/**
 * A page's links to its own twins: hreflang alternates, and the language menu (each name in its own language).
 * @param {Record<Language, string>} paths
 * @param {Language} lang
 * @param {string} siteUrl
 * @param {(target: string) => string} href
 */
function languageParts(paths, lang, siteUrl, href) {
  const alternates = [
    ...LANGUAGES.map((l) => `  <link rel="alternate" hreflang="${LANGUAGE_INFO[l].tag}" href="${siteUrl}${paths[l]}">`),
    `  <link rel="alternate" hreflang="x-default" href="${siteUrl}${paths.en}">`,
  ].join('\n');
  const languageLinks = LANGUAGES.map((l) => {
    const { tag, name } = LANGUAGE_INFO[l];
    const current = l === lang ? ' aria-current="page"' : '';
    return `          <li><a href="${href(paths[l])}" hreflang="${tag}" lang="${tag}" data-lang="${l}"${current}>${escapeHtml(name)}</a></li>`;
  }).join('\n');
  return { alternates, languageLinks };
}

/**
 * Tiles to the tools, the converter's home page and the npm packages, except the page they are on.
 * @param {Language} lang
 * @param {(target: string) => string} href
 * @param {{ converter: boolean, except?: Tool }} what converter: lead with a tile to the converter.
 */
function toolTiles(lang, href, { converter, except }) {
  const t = MESSAGES[lang];
  const tile = (/** @type {string} */ link, /** @type {string} */ title, /** @type {string} */ text) =>
    `      <li><a href="${link}"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(text)}</span></a></li>`;
  return [
    ...(converter ? [tile(href(PAGES[0]?.path[lang] ?? ''), t.converterTile, t.converterTileText)] : []),
    ...TOOLS.filter((tool) => tool !== except).map((tool) => tile(href(tool.path[lang]), tool.text[lang].catalog, tool.text[lang].catalogText)),
  ].join('\n');
}

/** The data-text key of each text page's footer link. */
const FOOTER_KEYS = { commitments: 'footerCommitments', enterprise: 'footerEnterprise', privacy: 'footerPrivacy', terms: 'footerTerms', legal: 'footerLegal', support: 'footerSupport' };

/**
 * The footer's links to the text pages, on every page of the site: the store asks a privacy policy, terms
 * and support to be one click from the add-in's pages, and a reader of any page may look for them.
 * @param {Language} lang
 * @param {(target: string) => string} href
 */
function textLinks(lang, href) {
  return TEXT_PAGES.map((p) => `<a href="${href(p.path[lang])}" data-text="${FOOTER_KEYS[p.id]}"></a>`).join(' · ');
}

/**
 * The footer's last line: who makes md2nativedocx, with the link to the studio's site.
 * @param {Language} lang
 */
function madeBy(lang) {
  return escapeHtml(MESSAGES[lang].footerMadeBy).replace('{studio}', '<a href="https://ennead-studio.fr/">Ennead Studio</a>');
}

/**
 * Fills the {{fields}} of a template, then the data-text elements from `t`.
 * @param {string} template
 * @param {Record<string, string>} fields Raw HTML, already escaped where it holds text.
 * @param {Record<string, unknown>} t
 * @param {Language} lang
 */
function fill(template, fields, t, lang) {
  let html = template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!(name in fields)) throw new Error(`site: unknown field {{${name}}} in the template`);
    return fields[name];
  });
  html = html.replace(/(<(\w+)\b[^>]*\sdata-text="(\w+)"[^>]*>)(<\/\2>)/g, (_, open, _tag, key, close) => {
    const value = t[key];
    if (typeof value !== 'string') throw new Error(`site: no text "${key}" in ${lang}`);
    return open + escapeHtml(value) + close;
  });
  return html;
}

/**
 * @param {string} template src/index.html
 * @param {Page} page
 * @param {Language} lang
 * @param {{ siteUrl: string, pandocVersion: string, pandocFolder: string }} site siteUrl ends with '/'.
 * @returns {string}
 */
export function renderPage(template, page, lang, { siteUrl, pandocVersion, pandocFolder }) {
  const t = pageMessages(page, lang);
  const path = page.path[lang];
  const root = rootFrom(path);
  const href = (/** @type {string} */ target) => (root + target) || './';
  const home = page === PAGES[0];
  const drawio = page.source === 'drawio';

  const questions = page.faq.map((key) => {
    const q = t[/** @type {keyof typeof t} */ (`faq${key}Q`)];
    const a = t[/** @type {keyof typeof t} */ (`faq${key}A`)];
    if (typeof q !== 'string' || typeof a !== 'string') throw new Error(`site: no question "${key}" in ${lang}`);
    return { q, a };
  });
  const faq = questions.map(({ q, a }) => `      <div><dt>${escapeHtml(q)}</dt><dd>${escapeHtml(a)}</dd></div>`).join('\n');
  const catalog = PAGES.filter((p) => p !== page)
    .map((p) => `      <li><a href="${href(p.path[lang])}"><strong>${escapeHtml(p.text[lang].catalog)}</strong><span>${escapeHtml(p.text[lang].catalogText)}</span></a></li>`)
    .join('\n');
  // Under the heading, a badge per store, each leading to the tool's page on this site rather than to the
  // store: that page says what the tool does before anyone installs it, and links the stores itself. The
  // tools for integrators and agents keep to their tile (Store.toolPageOnly).
  const getIt = TOOLS.flatMap((tool) =>
    tool.stores.length > 0
      ? tool.stores.filter((store) => !store.toolPageOnly).map((store) => badge({ icon: store.id, kicker: store.kicker ?? t.getItOn, name: store.name, href: href(tool.path[lang]) }))
      : [badge({ icon: 'soon', kicker: t.comingSoonTo, name: tool.text[lang].badge ?? '', href: href(tool.path[lang]) })],
  ).join('\n');

  return fill(
    template,
    {
      lang: LANGUAGE_INFO[lang].tag,
      dir: LANGUAGE_INFO[lang].dir,
      title: escapeHtml(pageTitle(t.title)),
      description: escapeHtml(t.description),
      url: `${siteUrl}${path}`,
      ...languageParts(page.path, lang, siteUrl, href),
      ogLocale: LANGUAGE_INFO[lang].ogLocale,
      ogImageAlt: escapeHtml(t.ogImageAlt),
      root,
      home: href(PAGES[0]?.path[lang] ?? ''),
      page: page.id,
      languageName: escapeHtml(LANGUAGE_INFO[lang].name),
      // The home page shows the promise and unfolds the converter; a conversion page shows the converter first.
      heroBody: home ? homeHeroBody(lang, href, escapeHtml) : converterHeroBody(getIt),
      // The drawing's Mermaid source, with the words of its boxes.
      heroVisual: home
        ? homeHeroShot(lang, root, escapeHtml)
        : converterArt(drawio ? { drawio } : { code1: escapeHtml(`  A[${t.heroDraft}] --> B{${t.heroReview}}`), code2: escapeHtml(`  B --> C[${t.heroPublish}]`) }),
      layoutClass: home ? ' fold' : drawio ? ' drawing' : '',
      // The note about an opened file has one place: under the editor, or in the draw.io page's own panel.
      editorNote: drawio ? '' : fileNote(),
      drawioAsk: drawio ? drawioAsk(escapeHtml(t.catalog), `${href(PAGES[0]?.path[lang] ?? '')}#convert`) : '',
      video: videoBand(page.id, lang, root),
      showcase: home ? homeShowcase(lang, root, escapeHtml) : howBand(),
      downloadLabel: escapeHtml(t.downloadAs[page.format ?? 'docx']),
      footerPandoc: escapeHtml(t.footerPandoc(pandocVersion)),
      pandocVersion,
      pandocFolder,
      faq,
      catalog,
      elsewhere: toolTiles(lang, href, { converter: false }),
      textLinks: textLinks(lang, href),
      madeBy: madeBy(lang),
      structuredData: structuredData({ url: `${siteUrl}${path}`, lang, name: pageTitle(t.title), description: t.description, questions, website: home ? siteUrl : undefined, video: videoData(page.id, lang, siteUrl, t) }),
    },
    t,
    lang,
  );
}

/**
 * The page's video for search engines (schema.org VideoObject), or undefined.
 * @param {string} pageId
 * @param {Language} lang
 * @param {string} siteUrl
 * @param {{ videoTitle: string, videoText: string }} t
 */
function videoData(pageId, lang, siteUrl, t) {
  const video = videoOf(pageId, lang);
  if (!video) return undefined;
  return {
    '@type': 'VideoObject',
    name: t.videoTitle,
    description: t.videoText,
    thumbnailUrl: `${siteUrl}${video.poster}`,
    contentUrl: `${siteUrl}${video.src}`,
    uploadDate: video.uploadDate,
    duration: video.duration,
    inLanguage: lang === 'fr' ? 'fr' : 'en',
  };
}

/**
 * The page described for search engines and AI assistants (schema.org JSON-LD): a free web application, and
 * the page's questions with their answers, the same words the reader sees. The home page also names the site
 * (WebSite, what a search engine shows as the site's name) and where its source code is. Every `<` is written as <,
 * so no text can close the script element.
 * @param {{ url: string, lang: Language, name: string, description: string, questions: { q: string, a: string }[], website?: string, video?: object }} page
 */
function structuredData({ url, lang, name, description, questions, website, video }) {
  const tag = LANGUAGE_INFO[lang].tag;
  const graph = [
    {
      '@type': 'WebApplication',
      ...freeSoftware({ url, tag, name, description }),
      operatingSystem: 'Any (web browser)',
      browserRequirements: 'Requires JavaScript and WebAssembly',
      // The repository only: a converter page links the stores through the tool pages, never directly.
      sameAs: ['https://github.com/nicolasbridelance/md2nativedocx'],
    },
    ...(website
      ? [
          { '@type': 'WebSite', '@id': `${website}#website`, name: 'md2nativedocx', alternateName: ['md2nativedocx.com', 'md to native docx'], url: website },
          {
            '@type': 'SoftwareSourceCode',
            '@id': `${website}#source`,
            name: 'md2nativedocx',
            codeRepository: 'https://github.com/nicolasbridelance/md2nativedocx',
            programmingLanguage: 'TypeScript',
            license: 'https://creativecommons.org/publicdomain/zero/1.0/',
            author: { '@type': 'Organization', '@id': 'https://ennead-studio.fr/#studio', name: 'Ennead Studio', url: 'https://ennead-studio.fr/' },
          },
        ]
      : []),
    ...(video ? [video] : []),
    ...(questions.length > 0
      ? [{
          '@type': 'FAQPage',
          '@id': `${url}#faq`,
          inLanguage: tag,
          mainEntity: questions.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
        }]
      : []),
  ];
  return jsonLd(graph);
}

/** @param {{ url: string, tag: string, name: string, description: string }} page What every form of the project says of itself. */
function freeSoftware({ url, tag, name, description }) {
  return {
    '@id': `${url}#app`,
    name,
    url,
    description,
    inLanguage: tag,
    applicationCategory: 'BusinessApplication',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    license: 'https://creativecommons.org/publicdomain/zero/1.0/',
  };
}

/** @param {object[]} graph */
function jsonLd(graph) {
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
  return `  <script type="application/ld+json">${json}</script>`;
}

/**
 * A tool page described the same way: a free program, and the stores and registries that carry it.
 * @param {Tool} tool
 * @param {Language} lang
 * @param {string} siteUrl
 */
function toolData(tool, lang, siteUrl) {
  const { title, description } = tool.text[lang];
  const sameAs = tool.stores.filter((store) => !store.download).map((store) => store.href).filter((href) => href.startsWith('https://'));
  return jsonLd([
    {
      '@type': 'SoftwareApplication',
      ...freeSoftware({ url: `${siteUrl}${tool.path[lang]}`, tag: LANGUAGE_INFO[lang].tag, name: pageTitle(title), description }),
      ...(sameAs.length > 0 ? { sameAs } : {}),
    },
  ]);
}

/**
 * @param {string} template src/tool.html
 * @param {Tool} tool
 * @param {Language} lang
 * @param {{ siteUrl: string }} site siteUrl ends with '/'.
 * @returns {string}
 */
export function renderToolPage(template, tool, lang, { siteUrl }) {
  const own = tool.text[lang];
  const t = { ...MESSAGES[lang], ...own };
  const path = tool.path[lang];
  const root = rootFrom(path);
  const href = (/** @type {string} */ target) => (root + target) || './';

  // Here the badges lead to the stores themselves; a tool in no store yet points to its progress instead.
  const stores = tool.stores.length > 0
    ? tool.stores.map((store) => badge({ icon: store.id, kicker: store.kicker ?? t.getItOn, name: store.name, href: store.href, download: store.download })).join('\n')
    : `        <li><a class="secondary follow" href="https://github.com/nicolasbridelance/md2nativedocx">${escapeHtml(t.followGithub)}</a></li>`;
  const art = tool.art;
  const visual = tool.image
    ? `    <figure class="tool-shot"><img src="${root}${tool.image.src}" width="${tool.image.width}" height="${tool.image.height}" alt="${escapeHtml(own.imageAlt ?? '')}"></figure>`
    : art?.kind === 'word'
      ? wordAddInArt(own, escapeHtml)
      : art?.kind === 'assistant'
        ? assistantArt(own, art, escapeHtml)
        : art?.kind === 'terminal'
          ? terminalArt(art.lines, escapeHtml)
          : '';

  return fill(
    template,
    {
      lang: LANGUAGE_INFO[lang].tag,
      dir: LANGUAGE_INFO[lang].dir,
      title: escapeHtml(pageTitle(own.title)),
      description: escapeHtml(own.description),
      url: `${siteUrl}${path}`,
      ...languageParts(tool.path, lang, siteUrl, href),
      ogLocale: LANGUAGE_INFO[lang].ogLocale,
      ogImageAlt: escapeHtml(t.ogImageAlt),
      root,
      home: href(PAGES[0]?.path[lang] ?? ''),
      tool: tool.id,
      structuredData: toolData(tool, lang, siteUrl),
      languageName: escapeHtml(LANGUAGE_INFO[lang].name),
      status: own.status ? `      <p class="tool-status">${escapeHtml(own.status)}</p>` : '',
      stores,
      visual,
      features: own.features.map((f) => `      <li><h3>${escapeHtml(f.title)}</h3><p>${escapeHtml(f.text)}</p></li>`).join('\n'),
      chat: own.chat
        ? `    <section class="band how" aria-labelledby="chat-title">
      <h2 id="chat-title">${escapeHtml(own.chat.title)}</h2>
      <ol class="how-steps">
${own.chat.steps.map((s) => `      <li><p>${escapeHtml(s)}</p></li>`).join('\n')}
      </ol>
    </section>
`
        : '',
      steps: own.steps.map((s) => `      <li><p>${escapeHtml(s)}</p></li>`).join('\n'),
      snippet: tool.snippet ? `    <pre class="tool-snippet"><code>${escapeHtml(tool.snippet)}</code></pre>` : '',
      others: toolTiles(lang, href, { converter: true, except: tool }),
      textLinks: textLinks(lang, href),
      madeBy: madeBy(lang),
    },
    t,
    lang,
  );
}

/**
 * @param {string} template src/text-page.html
 * @param {import('../src/text-pages.mjs').TextPage} page
 * @param {Language} lang
 * @param {{ siteUrl: string }} site siteUrl ends with '/'.
 * @returns {string}
 */
export function renderTextPage(template, page, lang, { siteUrl }) {
  const own = page.text[lang];
  const t = { ...MESSAGES[lang], ...own };
  const path = page.path[lang];
  const root = rootFrom(path);
  const href = (/** @type {string} */ target) => (root + target) || './';

  // One band per group, each paragraph a card, as the tool pages show what a tool does.
  const sections = own.sections
    .map((section, i) =>
      [
        `  <section class="band features" aria-labelledby="${page.id}-${i + 1}">`,
        `    <h2 id="${page.id}-${i + 1}">${escapeHtml(section.title)}</h2>`,
        '    <ul class="feature-list">',
        ...section.items.map((item, j) => {
          // What the paragraph rests on, below it (text-pages.mjs, references). The labels are file and package names:
          // left to right on the Arabic page too, or the @ of @md2nativedocx/cli goes to its end.
          const refs = (page.references[i]?.[j] ?? []).map((ref) => `<li><a dir="ltr" href="${escapeHtml(ref.href)}">${escapeHtml(ref.label)}</a></li>`);
          const list = refs.length > 0 ? `<ul class="refs">${refs.join('')}</ul>` : '';
          return `      <li><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p>${list}</li>`;
        }),
        '    </ul>',
        '  </section>',
      ].join('\n'),
    )
    .join('\n\n');

  return fill(
    template,
    {
      lang: LANGUAGE_INFO[lang].tag,
      dir: LANGUAGE_INFO[lang].dir,
      title: escapeHtml(pageTitle(own.title)),
      description: escapeHtml(own.description),
      url: `${siteUrl}${path}`,
      ...languageParts(page.path, lang, siteUrl, href),
      ogLocale: LANGUAGE_INFO[lang].ogLocale,
      ogImageAlt: escapeHtml(t.ogImageAlt),
      root,
      home: href(PAGES[0]?.path[lang] ?? ''),
      page: page.id,
      languageName: escapeHtml(LANGUAGE_INFO[lang].name),
      // A policy's date, written the language's own way.
      updated: page.updated
        ? `      <p class="updated">${escapeHtml(t.updatedOn(new Intl.DateTimeFormat(LANGUAGE_INFO[lang].tag, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(page.updated))))}</p>`
        : '',
      sections,
      others: toolTiles(lang, href, { converter: true }),
      textLinks: textLinks(lang, href),
      madeBy: madeBy(lang),
    },
    t,
    lang,
  );
}

/**
 * The sitemap, each page listing its languages (the hreflang annotations, as Google reads them there too).
 * No date here: scripts/changed-pages.mjs adds each page's lastmod when the site is deployed.
 * @param {string} siteUrl
 */
export function renderSitemap(siteUrl) {
  const urls = [...PAGES, ...TOOLS, ...TEXT_PAGES].flatMap(({ path }) =>
    LANGUAGES.map((lang) =>
      [
        `  <url><loc>${siteUrl}${path[lang]}</loc>`,
        ...LANGUAGES.map((l) => `    <xhtml:link rel="alternate" hreflang="${LANGUAGE_INFO[l].tag}" href="${siteUrl}${path[l]}"/>`),
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}${path.en}"/>`,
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
