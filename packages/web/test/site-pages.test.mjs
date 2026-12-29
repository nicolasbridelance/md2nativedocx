import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LANGUAGES, PAGES, rootFrom } from '../src/site-pages.mjs';
import { EXAMPLES } from '../src/examples.mjs';
import { drawioExample } from '../src/drawio-example.mjs';
import { drawioExampleOf } from '../src/i18n.mjs';
import { LANGUAGE_INFO, MESSAGES, languageOfTag } from '../src/i18n.mjs';
import { DESCRIPTION_LIMIT, TITLE_LIMIT, pageTitle, renderPage, renderSitemap, renderTextPage, renderToolPage } from '../scripts/render-page.mjs';
import { TOOLS } from '../src/tools.mjs';
import { COMMITMENTS } from '../src/commitments.mjs';
import { TEXT_PAGES } from '../src/text-pages.mjs';
import { MERMAID_CONFORMANCE } from '../src/mermaid-conformance.mjs';
import { FEATURES, HERO, PANDOC, TRIES, shownIn } from '../src/home-showcase.mjs';
import { homeTextOf } from '../src/i18n.mjs';

const SITE = 'https://example.test/site/';
const template = readFileSync(fileURLToPath(new URL('../src/index.html', import.meta.url)), 'utf8');
const render = (page, lang) => renderPage(template, page, lang, { siteUrl: SITE, pandocVersion: '9.9', pandocFolder: 'pandoc/9.9' });
const toolTemplate = readFileSync(fileURLToPath(new URL('../src/tool.html', import.meta.url)), 'utf8');
const renderTool = (tool, lang) => renderToolPage(toolTemplate, tool, lang, { siteUrl: SITE });
const textTemplate = readFileSync(fileURLToPath(new URL('../src/text-page.html', import.meta.url)), 'utf8');
const renderText = (page, lang) => renderTextPage(textTemplate, page, lang, { siteUrl: SITE });

/** A value's shape: its keys, and theirs for nested objects (convertTo, formatNote…), functions as such. */
const shape = (value) =>
  typeof value === 'function' ? 'function'
  : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, shape(value[k])]))
  : typeof value;

test('the six languages of the VS Code extension and Arabic, English first', () => {
  assert.deepEqual(LANGUAGES, ['en', 'fr', 'de', 'es', 'ru', 'zh', 'ar']);
  for (const lang of LANGUAGES) assert.equal(MESSAGES[lang].lang, lang);
  // Arabic alone reads right to left.
  assert.deepEqual(LANGUAGES.filter((lang) => LANGUAGE_INFO[lang].dir === 'rtl'), ['ar']);
  assert.ok(LANGUAGES.every((lang) => ['ltr', 'rtl'].includes(LANGUAGE_INFO[lang].dir)));
});

test('the Arabic pages read right to left, their examples too', () => {
  for (const page of PAGES) {
    const html = render(page, 'ar');
    assert.match(html, /<html lang="ar" dir="rtl">/, page.id);
    assert.match(render(page, 'fr'), /<html lang="fr" dir="ltr">/, page.id);
    // An example with prose sets dir: rtl, without which Word lays Arabic paragraphs out left to right.
    const example = EXAMPLES[page.id]?.ar ?? ''; // the draw.io page's is a file
    if (/^#|^\|/m.test(example) && page.format !== 'pptx') assert.match(example, /^---\n(?:.*\n)*?dir: rtl\n/, page.id);
  }
  // A file extension in Arabic text keeps its dot in front (a left-to-right mark before it).
  for (const text of [MESSAGES.ar.openFile, MESSAGES.ar.downloadAs.docx]) assert.doesNotMatch(text, /[^\u200e]\.(?:md|docx)\b/, text);
  // …and is never followed by a full stop, which the bidirectional algorithm would put on the wrong side of it.
  const arabic = JSON.stringify([PAGES.map((p) => p.text.ar), TOOLS.map((t) => t.text.ar)]);
  assert.doesNotMatch(arabic, /\u200e\.[A-Za-z]+[.:;!?]/);
});

test('every page has an address per language, none shared, and an example in each language', () => {
  const paths = PAGES.flatMap((page) => LANGUAGES.map((lang) => page.path[lang]));
  assert.equal(new Set(paths).size, paths.length);
  for (const path of paths) assert.match(path, /^(?:[a-z0-9-]+\/)*$/);
  for (const page of PAGES) {
    for (const lang of LANGUAGES) {
      assert.ok(page.source === 'drawio' ? drawioExample(lang).xml : EXAMPLES[page.id]?.[lang], `${page.id} ${lang}`);
      // Each language's pages live in its own folder, so a crawler sees one tree per language.
      if (lang !== 'en') assert.ok(page.path[lang].startsWith(`${lang}/`), `${page.id} ${lang}`);
    }
  }
  assert.equal(PAGES[0]?.path.en, '', 'the first page is the home page');
  // The tool pages too, and none at a converter page's address.
  const toolPaths = [...TOOLS, COMMITMENTS].flatMap((tool) => LANGUAGES.map((lang) => tool.path[lang]));
  assert.equal(new Set([...paths, ...toolPaths]).size, paths.length + toolPaths.length);
  for (const tool of [...TOOLS, COMMITMENTS]) {
    for (const lang of LANGUAGES) {
      assert.match(tool.path[lang], /^(?:[a-z0-9-]+\/)+$/);
      if (lang !== 'en') assert.ok(tool.path[lang].startsWith(`${lang}/`), `${tool.id} ${lang}`);
    }
  }
});

test('the shared texts and each page’s own exist in every language, with the same keys', () => {
  for (const lang of LANGUAGES) assert.deepEqual(shape(MESSAGES[lang]), shape(MESSAGES.en), lang);
  const own = new Set(['title', 'description', 'titleLead', 'titleAccent', 'tagline', 'catalog', 'catalogText']);
  for (const page of PAGES) {
    for (const lang of LANGUAGES) assert.deepEqual(Object.keys(page.text[lang]).sort(), Object.keys(page.text.en).sort(), `${page.id} ${lang}`);
    // Any other key replaces a shared text, so it must name one: a typo would silently change nothing.
    for (const key of Object.keys(page.text.en)) if (!own.has(key)) assert.ok(key in MESSAGES.en, `${page.id}: ${key}`);
  }
  // A tool page's text: same keys, same number of features and steps, in every language.
  for (const tool of TOOLS) for (const lang of LANGUAGES) assert.deepEqual(shape(tool.text[lang]), shape(tool.text.en), `${tool.id} ${lang}`);
  // A text page: the same sections, each with as many paragraphs, in every language.
  const counts = (/** @type {import('../src/text-pages.mjs').TextPageText} */ text) => text.sections.map((section) => section.items.length);
  for (const page of TEXT_PAGES) {
    for (const lang of LANGUAGES) {
      assert.deepEqual(shape(page.text[lang]), shape(page.text.en), `${page.id} ${lang}`);
      assert.deepEqual(counts(page.text[lang]), counts(page.text.en), `${page.id} ${lang}`);
    }
    // Each paragraph's references, item for item, as https links to a page outside this site, or the contact address.
    assert.deepEqual(page.references.map((refs) => refs.length), counts(page.text.en), `${page.id} references`);
    for (const ref of page.references.flat(2)) assert.match(ref.href, /^(?:https:\/\/[^/]+\/|mailto:[^@\s]+@[^@\s]+$)/, ref.label);
  }
});

test('the home page’s showcase and its examples exist in every language, with the same keys', () => {
  for (const lang of LANGUAGES) assert.deepEqual(shape(homeTextOf(lang)), shape(homeTextOf('en')), lang);
  for (const [id, { examples }] of Object.entries(TRIES)) {
    for (const lang of LANGUAGES) {
      assert.ok(examples[lang], `${id} ${lang}`);
      // Arabic prose is laid out right to left only with dir: rtl (see the page examples above).
      if (lang === 'ar' && /^#/m.test(examples[lang]) && TRIES[/** @type {keyof typeof TRIES} */ (id)].format !== 'pptx') assert.match(examples[lang], /^---\n(?:.*\n)*?dir: rtl\n/, id);
    }
  }
  // Each placeholder of the hero's sentence names a tool, and every language uses all four.
  for (const lang of LANGUAGES) {
    const h = homeTextOf(lang);
    assert.deepEqual((h.alsoIn.match(/\{\w+\}/g) ?? []).sort(), ['{agents}', '{cli}', '{obsidian}', '{vscode}', '{word}'], lang);
  }
});

test('the draw.io page’s example has the same labels in every language, escaped in its file', () => {
  for (const lang of LANGUAGES) {
    const labels = drawioExampleOf(lang);
    assert.deepEqual(shape(labels), shape(drawioExampleOf('en')), lang);
    assert.match(labels.file, /^[a-z]+\.drawio$/);
    const { name, xml } = drawioExample(lang);
    assert.equal(name, labels.file);
    assert.equal((xml.match(/<diagram /g) ?? []).length, 2, lang);
    assert.doesNotMatch(xml.replace(/<[^<>]*>/g, ''), /\S/, `${lang}: a label broke out of its attribute`);
  }
});

test('every page of the site has an address of its own, in every language', () => {
  const paths = [...PAGES, ...TOOLS, ...TEXT_PAGES].flatMap((p) => LANGUAGES.map((lang) => p.path[lang]));
  assert.equal(new Set(paths).size, paths.length);
  for (const page of TEXT_PAGES) for (const lang of LANGUAGES) assert.match(page.path[lang], lang === 'en' ? /^[a-z-]+\/$/ : new RegExp(`^${lang}/[a-z-]+/$`), `${page.id} ${lang}`);
});

test('the counting texts agree with their number in every language', () => {
  assert.equal(MESSAGES.ru.done('1,2', 1), 'Готово за 1,2 с, 1 диаграмма.');
  assert.equal(MESSAGES.ru.done('1,2', 3), 'Готово за 1,2 с, 3 диаграммы.');
  assert.equal(MESSAGES.ru.done('1,2', 5), 'Готово за 1,2 с, 5 диаграмм.');
  assert.equal(MESSAGES.ru.done('1,2', 11), 'Готово за 1,2 с, 11 диаграмм.');
  assert.equal(MESSAGES.ru.done('1,2', 21), 'Готово за 1,2 с, 21 диаграмма.');
  assert.equal(MESSAGES.de.warningsTitle(1), '1 Hinweis zu dieser Konvertierung');
  assert.equal(MESSAGES.de.warningsTitle(2), '2 Hinweise zu dieser Konvertierung');
  for (const lang of LANGUAGES) assert.doesNotMatch(MESSAGES[lang].done('1', 0), /\d+\D+\d/, `${lang}: no diagram count without diagrams`);
});

test('a browser language leads to one of the seven, Traditional Chinese to none', () => {
  assert.equal(languageOfTag('de-AT'), 'de');
  assert.equal(languageOfTag('es-419'), 'es');
  assert.equal(languageOfTag('zh-CN'), 'zh');
  assert.equal(languageOfTag('zh-Hans-SG'), 'zh');
  assert.equal(languageOfTag('zh'), 'zh');
  assert.equal(languageOfTag('zh-TW'), null);
  assert.equal(languageOfTag('zh-Hant-HK'), null);
  assert.equal(languageOfTag('ar-SA'), 'ar');
  assert.equal(languageOfTag('ar-MA'), 'ar');
  assert.equal(languageOfTag('it-IT'), null);
  for (const lang of LANGUAGES) assert.equal(languageOfTag(LANGUAGE_INFO[lang].tag), lang, 'each page’s own <html lang> reads back');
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
      const { tag } = LANGUAGE_INFO[lang];
      assert.doesNotMatch(html, /\{\{\w+\}\}/);
      assert.doesNotMatch(html, /data-text="\w+"[^>]*><\//, 'an empty data-text element');
      assert.match(html, new RegExp(`<html lang="${tag}" dir="${LANGUAGE_INFO[lang].dir}">`));
      assert.ok(html.includes(`<link rel="canonical" href="${SITE}${page.path[lang]}">`));
      for (const l of LANGUAGES) assert.ok(html.includes(`hreflang="${LANGUAGE_INFO[l].tag}" href="${SITE}${page.path[l]}"`), `alternate ${l}`);
      assert.ok(html.includes(`hreflang="x-default" href="${SITE}${page.path.en}"`));
      const root = rootFrom(page.path[lang]);
      assert.ok(html.includes(`<script type="module" src="${root}app.js"></script>`));
      assert.ok(html.includes(`href="${root}styles.css"`));
      assert.ok(html.includes(`<body data-page="${page.id}">`));
      assert.equal((html.match(/<dt>/g) ?? []).length, page.faq.length);
      // The language menu links this page in every language, the current one marked.
      for (const l of LANGUAGES) {
        const { tag: lTag, name } = LANGUAGE_INFO[l];
        const current = l === lang ? ' aria-current="page"' : '';
        assert.ok(html.includes(`<a href="${`${root}${page.path[l]}` || './'}" hreflang="${lTag}" lang="${lTag}" data-lang="${l}"${current}>${name}</a>`), `menu ${l}`);
      }
      // Every other page is linked once, none twice, not itself.
      for (const p of PAGES) {
        const href = `${root}${p.path[lang]}` || './';
        const links = html.split(`<li><a href="${href}">`).length - 1;
        assert.equal(links, p === page ? 0 : 1, `link to ${p.id}`);
      }
      assert.ok(html.includes(`<span class="accent" data-text="titleAccent">${page.text[lang].titleAccent}</span>`));
      assert.ok(html.includes(`<title>${pageTitle(page.text[lang].title)}</title>`));
      const t = MESSAGES[lang];
      assert.ok(html.includes(`<meta property="og:image:alt" content="${t.ogImageAlt}">`));
      if (page === PAGES[0]) {
        // The home page: the promise and its captures first, the converter folded under the heading.
        assert.ok(html.includes('<div class="layout fold" id="convert">'));
        // French captures on the French page, English ones on every other.
        for (const f of [HERO, ...FEATURES, PANDOC]) assert.ok(html.includes(`<img src="${root}${shownIn(f, lang).capture.src}"`), f.app);
        assert.equal(/showcase\/en\//.test(html), lang !== 'fr');
        for (const f of FEATURES) {
          assert.ok(html.includes(`id="feature-${f.id}"`), f.id);
          assert.ok(html.includes(`role="tab" id="tab-${f.id}" aria-controls="feature-${f.id}"`), `tab ${f.id}`);
        }
        // A stamp on each feature that earns one, and no sentence to explain it (audit §9).
        assert.equal(html.split('<svg class="stamp"').length - 1, FEATURES.filter((f) => f.stamp).length);
        assert.doesNotMatch(html, /stamp-legend/);
        for (const id of Object.keys(TRIES)) assert.ok(html.includes(`data-try="${id}"`), `try ${id}`);
        assert.ok(html.includes('href="https://pandoc.org/"'), 'Pandoc credited by name, with its link');
        assert.doesNotMatch(html, /class="band how"|class="hero-art"/);
        // Each capture says what it shows.
        const captures = html.match(/<img [^>]*showcase\/[^>]*>/g) ?? [];
        assert.ok(captures.length >= FEATURES.length);
        for (const img of captures) assert.match(img, /\balt="[^"]+"/, img);
      } else {
        // The drawing beside the heading speaks the page's language, boxes and source alike.
        assert.ok(html.includes(`data-text="heroReview">${t.heroReview}</text>`));
        const drawio = page.source === 'drawio';
        assert.equal(html.includes(`>  A[${t.heroDraft}] --&gt; B{${t.heroReview}}</text>`), !drawio);
        assert.ok(html.includes(`<div class="layout${drawio ? ' drawing' : ''}" id="convert">`));
        // The draw.io page asks for its file; everywhere, the note about an opened file is there once.
        assert.equal(html.includes('id="drawio-ask"'), drawio);
        assert.equal(html.split('id="docx-note"').length - 1, 1);
        assert.doesNotMatch(html, /data-try=/);
      }
    });
  }
}

test('a converter page leads to each tool’s page on this site, a tool page to the stores', () => {
  const html = render(PAGES[1], 'fr');
  const root = rootFrom(PAGES[1].path.fr);
  for (const tool of TOOLS) {
    const badges = html.split(`<a class="badge" data-store="`).slice(1).map((b) => b.slice(0, b.indexOf('</a>'))).filter((b) => b.includes(`href="${root}${tool.path.fr}"`));
    // A tool in no store yet has its "coming soon" badge; the tools for integrators and agents, none.
    const shown = tool.stores.length === 0 ? 1 : tool.stores.filter((store) => !store.toolPageOnly).length;
    assert.equal(badges.length, shown, tool.id);
    assert.ok(html.includes(`<li><a href="${root}${tool.path.fr}"><strong>${tool.text.fr.catalog}</strong>`), `${tool.id} tile`);
  }
  assert.doesNotMatch(html, /marketplace\.visualstudio\.com|open-vsx\.org/, 'the stores are linked from the tool pages only');
  const vscode = renderTool(TOOLS.find((t) => t.id === 'vscode-extension'), 'fr');
  for (const store of TOOLS[0].stores) assert.ok(vscode.includes(`href="${store.href}"`), store.name);
});

for (const tool of TOOLS) {
  for (const lang of LANGUAGES) {
    test(`tool ${tool.id} (${lang}): its language, its own heading, every field filled`, () => {
      const html = renderTool(tool, lang);
      const { tag } = LANGUAGE_INFO[lang];
      const root = rootFrom(tool.path[lang]);
      assert.doesNotMatch(html, /\{\{\w+\}\}/);
      assert.doesNotMatch(html, /data-text="\w+"[^>]*><\//, 'an empty data-text element');
      assert.match(html, new RegExp(`<html lang="${tag}" dir="${LANGUAGE_INFO[lang].dir}">`));
      assert.ok(html.includes(`<link rel="canonical" href="${SITE}${tool.path[lang]}">`));
      for (const l of LANGUAGES) assert.ok(html.includes(`hreflang="${LANGUAGE_INFO[l].tag}" href="${SITE}${tool.path[l]}"`), `alternate ${l}`);
      assert.ok(html.includes(`<script type="module" src="${root}tool.js"></script>`));
      assert.ok(html.includes(`<title>${pageTitle(tool.text[lang].title)}</title>`));
      const [app] = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)?.[1] ?? '{}')['@graph'];
      assert.equal(app['@type'], 'SoftwareApplication');
      assert.equal(app.url, `${SITE}${tool.path[lang]}`);
      assert.equal((html.match(/<h3>/g) ?? []).length, tool.text[lang].features.length);
      // The converter and the other tools, never itself.
      assert.ok(html.includes(`<li><a href="${`${root}${PAGES[0].path[lang]}` || './'}"><strong>`), 'converter tile');
      for (const other of TOOLS) assert.equal(html.includes(`<li><a href="${root}${other.path[lang]}">`), other !== tool, other.id);
      // What to paste or run, escaped, on the page of a tool that has some only.
      assert.equal(html.includes('<pre class="tool-snippet"><code>'), tool.snippet !== undefined);
      // The skill page first says how to add it in an assistant's chat.
      assert.equal(html.includes('id="chat-title"'), tool.id === 'skill');
      if (tool.id === 'mcp-server') assert.ok(html.includes('<pre class="tool-snippet"><code>{\n  &quot;mcpServers&quot;'));
      // A badge per store, leading to the store, under its own first line when it has one.
      for (const store of tool.stores) {
        assert.ok(html.includes(`href="${store.href}"><svg`), store.name);
        if (store.kicker) assert.ok(html.includes(`<small>${store.kicker}</small> <strong>${store.name}</strong>`), store.name);
      }
      // A drawing when there is no recording.
      assert.equal(html.includes('<figure class="hero-art"'), tool.image === null && tool.art !== undefined);
    });
  }
}

for (const page of TEXT_PAGES) {
  for (const lang of LANGUAGES) {
    test(`${page.id} (${lang}): its language, every section, every field filled, linked from every page`, () => {
      const html = renderText(page, lang);
      const text = page.text[lang];
      const root = rootFrom(page.path[lang]);
      assert.doesNotMatch(html, /\{\{\w+\}\}/);
      assert.doesNotMatch(html, /data-text="\w+"[^>]*><\//, 'an empty data-text element');
      assert.match(html, new RegExp(`<html lang="${LANGUAGE_INFO[lang].tag}" dir="${LANGUAGE_INFO[lang].dir}">`));
      assert.ok(html.includes(`<body data-page="${page.id}">`));
      assert.ok(html.includes(`<link rel="canonical" href="${SITE}${page.path[lang]}">`));
      for (const l of LANGUAGES) assert.ok(html.includes(`hreflang="${LANGUAGE_INFO[l].tag}" href="${SITE}${page.path[l]}"`), `alternate ${l}`);
      assert.ok(html.includes(`<script type="module" src="${root}tool.js"></script>`));
      assert.ok(html.includes(`<title>${pageTitle(text.title)}</title>`));
      assert.equal((html.match(/<h3>/g) ?? []).length, text.sections.flatMap((s) => s.items).length);
      // A policy says when it last changed, in the page's language.
      assert.equal(html.includes('<p class="updated">'), Boolean(page.updated));
      if (page.updated) assert.ok(html.includes(new Intl.DateTimeFormat(LANGUAGE_INFO[lang].tag, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(page.updated))));
      assert.ok(html.includes(`<li><a href="${`${root}${PAGES[0].path[lang]}` || './'}"><strong>`), 'converter tile');
      for (const tool of TOOLS) assert.ok(html.includes(`<li><a href="${root}${tool.path[lang]}">`), tool.id);
      // The footer of every page of the site links it.
      const key = /** @type {const} */ ({ commitments: 'footerCommitments', enterprise: 'footerEnterprise', privacy: 'footerPrivacy', terms: 'footerTerms', legal: 'footerLegal', support: 'footerSupport' })[page.id];
      const link = (/** @type {string} */ from) => `<a href="${rootFrom(from)}${page.path[lang]}" data-text="${key}">${MESSAGES[lang][key]}</a>`;
      for (const p of PAGES) assert.ok(render(p, lang).includes(link(p.path[lang])), p.id);
      for (const tool of TOOLS) assert.ok(renderTool(tool, lang).includes(link(tool.path[lang])), tool.id);
      for (const other of TEXT_PAGES) assert.ok(renderText(other, lang).includes(link(other.path[lang])), other.id);
      // …and says who makes the site, with a link to the studio.
      assert.ok(MESSAGES[lang].footerMadeBy.includes('{studio}'));
      for (const footer of [html, render(PAGES[0], lang), renderTool(TOOLS[0], lang)]) assert.match(footer, /<p>[^<{]*<a href="https:\/\/ennead-studio\.fr\/">Ennead Studio<\/a>[^<{]*<\/p>/);
    });
  }
}

test('the commitments page quotes the Mermaid figures the core’s CI locks', () => {
  const corpus = (/** @type {string} */ name) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../../test-corpus/mermaid-official/${name}`, import.meta.url)), 'utf8'));
  const examples = corpus('examples.json');
  assert.equal(`mermaid@${MERMAID_CONFORMANCE.version}`, examples.tag);
  assert.equal(MERMAID_CONFORMANCE.examples, Object.values(examples.pages).flat().length);
  assert.equal(MERMAID_CONFORMANCE.clean, corpus('expected-clean.json').clean.length);
  for (const lang of LANGUAGES) {
    const said = COMMITMENTS.text[lang].sections.flatMap((s) => s.items).map((i) => i.text).join(' ');
    for (const n of [MERMAID_CONFORMANCE.examples, MERMAID_CONFORMANCE.clean]) assert.ok(said.includes(String(n)), `${lang}: ${n}`);
  }
});

test('the tool and text pages keep the converter pages’ security policy', () => {
  const policy = (/** @type {string} */ html) => html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)?.[1];
  assert.ok(policy(template));
  // The converter pages alone show a video, the site's own.
  const withoutVideo = policy(template)?.replace(" media-src 'self';", '');
  assert.equal(policy(toolTemplate), withoutVideo);
  assert.equal(policy(textTemplate), withoutVideo);
});

test('the home and Mermaid to Word pages show the video, in French on the French ones, and load it only when played', () => {
  for (const page of PAGES) {
    for (const lang of LANGUAGES) {
      const html = render(page, lang);
      const shown = ['markdown-to-word', 'mermaid-to-word'].includes(page.id);
      assert.equal(html.includes('<video'), shown, `${page.id} ${lang}`);
      assert.equal(html.includes('"VideoObject"'), shown, `${page.id} ${lang}`);
      if (!shown) continue;
      assert.ok(html.includes(`src="${rootFrom(page.path[lang])}video/edit-in-word-${lang === 'fr' ? 'fr' : 'en'}.mp4"`), `${page.id} ${lang}`);
      assert.match(html, /<video[^>]* preload="none"/);
      assert.doesNotMatch(html, /<video[^>]* autoplay/);
    }
  }
});

test('the drawing’s source line fits its box in every language', () => {
  // The box leaves 27 monospace cells after its margin (12 px type in a 214-unit box); a CJK character takes two.
  for (const lang of LANGUAGES) {
    const t = MESSAGES[lang];
    const line = `  A[${t.heroDraft}] --> B{${t.heroReview}}`;
    const cells = [...line].reduce((n, ch) => n + (/[　-鿿＀-￯]/.test(ch) ? 2 : 1), 0);
    assert.ok(cells <= 27, `${lang}: "${line}" takes ${cells} cells`);
  }
});

test('text is escaped on its way into the HTML', () => {
  const page = { ...PAGES[0], text: { ...PAGES[0].text, en: { ...PAGES[0].text.en, tagline: '<b>"x" & y</b>' } } };
  const html = render(page, 'en');
  assert.ok(html.includes('&lt;b&gt;&quot;x&quot; &amp; y&lt;/b&gt;'));
  assert.ok(!html.includes('<b>"x"'));
});

test('each converter page describes itself as JSON-LD, its questions as the reader sees them', () => {
  const jsonLd = (/** @type {string} */ html) => {
    const found = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
    assert.ok(found, 'no JSON-LD block');
    return JSON.parse(found[1]);
  };
  for (const page of PAGES) {
    for (const lang of LANGUAGES) {
      const data = jsonLd(render(page, lang));
      const app = data['@graph'].find((node) => node['@type'] === 'WebApplication');
      assert.equal(app.url, `${SITE}${page.path[lang]}`);
      assert.equal(app.inLanguage, LANGUAGE_INFO[lang].tag);
      const site = data['@graph'].find((node) => node['@type'] === 'WebSite');
      assert.equal(site?.url, page === PAGES[0] ? SITE : undefined, `${page.id} ${lang}: only the home page names the site`);
      const faq = data['@graph'].find((node) => node['@type'] === 'FAQPage');
      assert.equal(faq?.mainEntity.length ?? 0, page.faq.length, `${page.id} ${lang}`);
    }
  }
  // A question that tries to close the script element stays inside it.
  const hostile = { ...PAGES[0], text: { ...PAGES[0].text, en: { ...PAGES[0].text.en, description: '</script><script>alert(1)</script>' } } };
  const html = render(hostile, 'en');
  assert.ok(!html.includes('</script><script>alert(1)'));
  assert.equal(jsonLd(html)['@graph'][0].description, '</script><script>alert(1)</script>');
});

test('titles and descriptions fit what search engines show, and no two pages share one', () => {
  for (const lang of LANGUAGES) {
    const texts = [...PAGES, ...TOOLS, ...TEXT_PAGES].map((page) => page.text[lang]);
    for (const { title, description } of texts) {
      assert.ok([...pageTitle(title)].length <= TITLE_LIMIT, `${lang}: ${title}`);
      assert.ok([...description].length <= DESCRIPTION_LIMIT, `${lang}: ${description}`);
    }
    assert.equal(new Set(texts.map((t) => t.title)).size, texts.length, lang);
    assert.equal(new Set(texts.map((t) => t.description)).size, texts.length, lang);
  }
});

test('the sitemap lists every page, tool page and text page in every language, each with its alternates', () => {
  const xml = renderSitemap(SITE);
  assert.doesNotMatch(xml, /<lastmod\b/);
  const all = [...PAGES, ...TOOLS, ...TEXT_PAGES];
  assert.equal((xml.match(/<loc>/g) ?? []).length, all.length * LANGUAGES.length);
  assert.equal((xml.match(/hreflang="x-default"/g) ?? []).length, all.length * LANGUAGES.length);
  assert.equal((xml.match(/hreflang="zh-CN"/g) ?? []).length, all.length * LANGUAGES.length);
  for (const { path } of all) for (const lang of LANGUAGES) assert.ok(xml.includes(`<loc>${SITE}${path[lang]}</loc>`));
});
