// The parts of a converter page that differ between the home page and the conversion pages (src/index.html):
// the hero under the heading, its picture, and the bands under the converter. The home page shows the promise
// first and unfolds the converter on request (audit-site-2026-12.md §8 and §9, mockup C); the conversion pages,
// where people arrive to convert, keep the converter right under their heading.
import { homeTextOf } from '../src/i18n.mjs';
import { FEATURES, HERO, PANDOC, shownIn } from '../src/home-showcase.mjs';
import { TOOLS } from '../src/tools.mjs';
import { ENTERPRISE } from '../src/text-pages.mjs';

/** @typedef {import('../src/site-pages.mjs').Language} Language */
/** @typedef {(text: string) => string} Escape */

/**
 * A conversion page's hero: its promises, then a badge per store.
 * @param {string} getIt The badges' list items.
 */
export function converterHeroBody(getIt) {
  return `        <ul class="proof">
          <li data-text="proofShapes"></li>
          <li data-text="proofSmartArt"></li>
          <li class="privacy" data-text="privacy"></li>
        </ul>
        <!-- The tools, each badge leading to its page on this site (src/tools.mjs). -->
        <ul class="get-it">
${getIt}
        </ul>`;
}

/**
 * What happened to the Word document or the draw.io file just opened (main.mjs, showWordNote): under the editor, or in the
 * draw.io page's panel, whose first download is then the page's main button.
 * @param {{ drawioFirst?: boolean }} [options]
 */
export function fileNote({ drawioFirst = false } = {}) {
  const main = drawioFirst ? 'primary' : 'secondary';
  return `        <!-- A Word document read into the editor, or a draw.io file to convert: what happened, what changed on the way, its pictures to save, and the choice to go on above 50 MB. -->
        <div class="docx-note" id="docx-note" role="status" aria-live="polite" hidden>
          <p class="status" id="docx-status"></p>
          <ul id="docx-notes" hidden></ul>
          <!-- The Markdown as it stands in the editor: a .md, or a .zip with the document's pictures beside it. -->
          <button type="button" class="secondary" id="docx-save" hidden></button>
          <button type="button" class="secondary" id="docx-anyway" data-text="docxOpenAnyway" hidden></button>
          <!-- A draw.io file (ADR 0017): not text to edit, so its two documents are offered here. -->
          <button type="button" class="${main}" id="drawio-docx" hidden></button>
          <button type="button" class="secondary" id="drawio-odt" hidden></button>
        </div>`;
}

/**
 * The draw.io page's panel, in place of the editor (styles.css, ".layout.drawing"): the file to choose or drop, an example,
 * and the way to the converter for whoever has Markdown.
 * @param {string} title The page's name in the list of conversions, escaped.
 * @param {string} converter The converter's address on the home page.
 */
export function drawioAsk(title, converter) {
  return `      <section class="drawio-ask" id="drawio-ask" aria-labelledby="drawio-ask-title">
        <h2 id="drawio-ask-title"><bdi dir="ltr">${title}</bdi></h2>
        <p data-text="drawioChoose"></p>
        <div class="drawio-actions">
          <button type="button" class="primary" id="drawio-choose" data-text="drawioChooseButton"></button>
          <button type="button" class="secondary" id="drawio-try" data-text="drawioTry"></button>
        </div>
        <input type="file" id="drawio-input" accept=".drawio" hidden>
${fileNote({ drawioFirst: true })}
        <a class="link-button" href="${converter}" data-text="docxBack"></a>
      </section>
`;
}

/** The source of the picture on the pages that start from a text: a Mermaid block. @param {string} code1 @param {string} code2 */
const mermaidSource = (code1, code2) => `          <text class="art-code-name" x="16" y="172">report.md</text>
          <text class="art-code-text dim" x="16" y="198">\`\`\`mermaid</text>
          <text class="art-code-text" x="16" y="215">flowchart TD</text>
          <text class="art-code-text" x="16" y="232">${code1}</text>
          <text class="art-code-text" x="16" y="249">${code2}</text>
          <text class="art-code-text dim" x="16" y="266">\`\`\`</text>`;

/** The source of the picture on the draw.io page: the same three shapes on a drawing's canvas. */
const DRAWIO_SOURCE = `          <text class="art-code-name" x="16" y="172">report.drawio</text>
          <rect class="art-page" x="12" y="183" width="190" height="91" rx="6"/>
          <rect class="art-node" x="22" y="217" width="40" height="24" rx="4"/>
          <path class="art-edge" d="M62 229 H80" marker-end="url(#art-tip)"/>
          <polygon class="art-node decision" points="107,208 131,229 107,250 83,229"/>
          <path class="art-edge" d="M131 229 H149" marker-end="url(#art-tip)"/>
          <rect class="art-node" x="152" y="217" width="40" height="24" rx="4"/>`;

/**
 * A conversion page's picture: its source , a Mermaid block or a draw.io file, becoming a Word page whose shapes can be selected
 * and edited. Colours come from styles.css (classes only: the CSP allows no inline style).
 * @param {{ drawio: true } | { drawio?: false, code1: string, code2: string }} source The Mermaid block's two lines, escaped.
 */
export function converterArt(source) {
  return `      <!-- The source becoming a Word page whose shapes can be selected and edited. Colours come from
           styles.css (classes only: the CSP allows no inline style). -->
      <figure class="hero-art" aria-hidden="true">
        <svg viewBox="0 0 460 316" width="460" height="316" focusable="false">
          <defs>
            <marker id="art-tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" class="art-tip"/>
            </marker>
            <marker id="art-flow-tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" class="art-flow-tip"/>
            </marker>
          </defs>

          <rect class="art-page" x="150" y="6" width="300" height="304" rx="10"/>
          <rect class="art-line strong" x="232" y="30" width="130" height="9" rx="4.5"/>
          <rect class="art-line" x="232" y="50" width="196" height="5" rx="2.5"/>
          <rect class="art-line" x="232" y="61" width="168" height="5" rx="2.5"/>

          <rect class="art-node" x="300" y="88" width="90" height="32" rx="6"/>
          <text class="art-label" x="345" y="104" data-text="heroDraft"></text>
          <path class="art-edge" d="M345 120 V141" marker-end="url(#art-tip)"/>
          <polygon class="art-node decision" points="345,144 393,166 345,188 297,166"/>
          <text class="art-label" x="345" y="166" data-text="heroReview"></text>
          <path class="art-edge" d="M345 188 V211" marker-end="url(#art-tip)"/>
          <rect class="art-node" x="300" y="214" width="90" height="32" rx="6"/>
          <text class="art-label" x="345" y="230" data-text="heroPublish"></text>

          <rect class="art-selection" x="296" y="210" width="98" height="40"/>
          <g class="art-handle">
            <circle cx="296" cy="210" r="3.5"/><circle cx="345" cy="210" r="3.5"/><circle cx="394" cy="210" r="3.5"/>
            <circle cx="296" cy="230" r="3.5"/><circle cx="394" cy="230" r="3.5"/>
            <circle cx="296" cy="250" r="3.5"/><circle cx="345" cy="250" r="3.5"/><circle cx="394" cy="250" r="3.5"/>
          </g>
          <path class="art-cursor" d="M376 238 l0 17 l4.5 -4 l3 7 l2.6 -1.1 l-3 -6.9 l6 0 z"/>

          <rect class="art-line" x="232" y="272" width="196" height="5" rx="2.5"/>
          <rect class="art-line" x="232" y="283" width="140" height="5" rx="2.5"/>

          <path class="art-flow" d="M150 146 C 150 106, 220 104, 292 104" marker-end="url(#art-flow-tip)"/>

          <rect class="art-code" x="0" y="150" width="214" height="136" rx="12"/>
${source.drawio ? DRAWIO_SOURCE : mermaidSource(source.code1, source.code2)}
        </svg>
      </figure>`;
}

/** A conversion page's "How it works", under the converter. */
export function howBand() {
  return `    <section class="band how" aria-labelledby="how-title">
      <h2 id="how-title" data-text="howTitle"></h2>
      <ol class="how-steps">
        <li><h3 data-text="how1Title"></h3><p data-text="how1Text"></p></li>
        <li><h3 data-text="how2Title"></h3><p data-text="how2Text"></p></li>
        <li><h3 data-text="how3Title"></h3><p data-text="how3Text"></p></li>
      </ol>
    </section>
`;
}

/** The pages that show the video of a diagram edited in Word (PAGES ids). */
const VIDEO_PAGES = ['markdown-to-word', 'mermaid-to-word'];

/**
 * The video a page shows, in French on the French pages and in English elsewhere, or undefined. Made by
 * docs/showcase/edit-src/, copied by build.mjs.
 * @param {string} pageId
 * @param {Language} lang
 */
export function videoOf(pageId, lang) {
  if (!VIDEO_PAGES.includes(pageId)) return undefined;
  const name = `video/edit-in-word-${lang === 'fr' ? 'fr' : 'en'}`;
  return { src: `${name}.mp4`, poster: `${name}.jpg`, width: 1920, height: 1080, duration: 'PT18S', uploadDate: '2026-12-23T00:00:00Z' };
}

/**
 * The band of that video: played only when asked (nothing but its still image is loaded before), silent, and
 * told in the page's language by the paragraph under its title, its text alternative.
 * @param {string} pageId
 * @param {Language} lang
 * @param {string} root
 */
export function videoBand(pageId, lang, root) {
  const video = videoOf(pageId, lang);
  if (!video) return '';
  return `    <section class="band video-band" aria-labelledby="video-title">
      <h2 id="video-title" data-text="videoTitle"></h2>
      <p class="band-intro" id="video-text" data-text="videoText"></p>
      <video controls muted playsinline preload="none" poster="${root}${video.poster}" width="${video.width}" height="${video.height}" aria-labelledby="video-title" aria-describedby="video-text"><source src="${root}${video.src}" type="video/mp4"></video>
    </section>
`;
}

/**
 * The tool pages the home page's hero names, by the placeholder of homeText.alsoIn.
 * @type {Record<string, string>}
 */
const ALSO_IN = { word: 'word-add-in', vscode: 'vscode-extension', obsidian: 'obsidian-plugin', cli: 'command-line', agents: 'skill' };

/**
 * The home page's hero, under its heading: the two ways into the converter (they unfold it, main.mjs), the
 * privacy line, and the tools in one sentence.
 * @param {Language} lang
 * @param {(target: string) => string} href
 * @param {Escape} escape
 */
export function homeHeroBody(lang, href, escape) {
  const h = homeTextOf(lang);
  const also = h.alsoIn.split(/(\{\w+\})/).map((part) => {
    const key = /^\{(\w+)\}$/.exec(part)?.[1];
    if (!key) return escape(part);
    const tool = TOOLS.find((t) => t.id === ALSO_IN[key]);
    const name = h.alsoInNames[/** @type {keyof typeof h.alsoInNames} */ (key)];
    if (!tool || !name) throw new Error(`site: no tool for {${key}} in homeText.alsoIn (${lang})`);
    return `<a href="${href(tool.path[lang])}">${escape(name)}</a>`;
  }).join('');
  return `        <p class="hero-actions">
          <a class="primary hero-button" href="#convert" data-open="convert" aria-controls="convert" aria-expanded="false">${escape(h.convert)}</a>
          <a class="secondary hero-button" href="#convert" data-open="docx" aria-controls="convert" aria-expanded="false">${escape(h.wordToMarkdown)}</a>
        </p>
        <p class="hero-privacy"><span data-text="privacy"></span> <a href="${href(ENTERPRISE.path[lang])}#enterprise-1">${escape(h.privacyProof)}</a></p>
        <p class="hero-also">${also}</p>`;
}

/**
 * The Markdown of a frame, lightly marked: headings, fences, front matter and the diagram's type in the aqua, the
 * lines left out ("…") dimmed. Always left to right, in French like the capture it made.
 * @param {string} markdown
 * @param {Escape} escape
 */
function source(markdown, escape) {
  let fenced = false;
  const lines = markdown.split('\n').map((line) => {
    const text = escape(line);
    if (/^(```|---$)/.test(line)) {
      if (line.startsWith('```')) fenced = !fenced;
      return `<span class="md-mark">${text}</span>`;
    }
    if (line.trim() === '…') return `<span class="md-dim">${text}</span>`;
    if (!fenced && /^#{1,6} /.test(line)) return `<span class="md-mark">${text}</span>`;
    // A diagram's first line names its type: flowchart, pie, xychart-beta…
    if (fenced && /^[a-z][\w-]*( |$)/.test(line)) {
      const [type] = line.split(' ');
      return `<span class="md-mark">${escape(type ?? '')}</span>${escape(line.slice((type ?? '').length))}`;
    }
    return text;
  });
  return `<pre class="md-source" lang="fr" dir="ltr"><code>${lines.join('\n')}</code></pre>`;
}

/**
 * The stamp on what no other Markdown to Word converter we tried does (audit §7): ONLY WITH over the icon,
 * MD2NATIVEDOCX under it, in every language, like a seal; its name for screen readers is the page's language.
 * The two arcs have ids of their own per stamp, ids being unique in the page.
 * @param {string} id
 * @param {string} label
 * @param {string} root
 * @param {Escape} escape
 */
function stamp(id, label, root, escape) {
  return `<svg class="stamp" viewBox="0 0 120 120" width="112" height="112" role="img" aria-label="${escape(label)}" focusable="false">`
    + `<defs><path id="stamp-top-${id}" d="M18 60 a42 42 0 0 1 84 0"/><path id="stamp-under-${id}" d="M19 60 a41 41 0 0 0 82 0"/></defs>`
    + '<circle class="stamp-disc" cx="60" cy="60" r="57"/><circle class="stamp-line" cx="60" cy="60" r="52"/><circle class="stamp-line" cx="60" cy="60" r="31"/>'
    + '<circle class="stamp-pip" cx="17" cy="60" r="1.8"/><circle class="stamp-pip" cx="103" cy="60" r="1.8"/>'
    + `<text class="stamp-text" aria-hidden="true"><textPath href="#stamp-top-${id}" startOffset="50%" text-anchor="middle">ONLY WITH</textPath></text>`
    + `<text class="stamp-text under" aria-hidden="true"><textPath href="#stamp-under-${id}" startOffset="50%" text-anchor="middle" dominant-baseline="hanging">MD2NATIVEDOCX</textPath></text>`
    + `<image href="${root}icon.svg" x="41" y="41" width="38" height="38"/></svg>`;
}

/**
 * One frame: the Markdown, an arrow, the capture of what it became with the line that names its application.
 * @param {import('../src/home-showcase.mjs').Frame & { back?: true }} frame
 * @param {{ alt: string, where: string, app: string }} words
 * @param {{ lang: Language, root: string, escape: Escape, stampLabel?: string, stampId?: string, lead?: boolean, after?: string }} options
 *   lead: the hero's capture, loaded first; after: HTML put after the caption's words (the hero's Try it).
 */
function frame(framed, words, { lang, root, escape, stampLabel, stampId, lead, after = '' }) {
  const { app, back } = framed;
  const { file, markdown, capture } = shownIn(framed, lang);
  const loading = lead ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"';
  return `<div class="frame${back ? ' back' : ''}">
          <div class="frame-md"><p class="frame-file">${escape(file)}</p>${source(markdown, escape)}</div>
          <span class="frame-arrow" aria-hidden="true"></span>
          <figure class="frame-out" data-app="${app}">
            <img src="${root}${capture.src}" width="${capture.width}" height="${capture.height}" alt="${escape(words.alt)}" ${loading}>
            <figcaption><strong>${escape(words.app)}</strong>${escape(words.where)}${after}</figcaption>
          </figure>${stampLabel && stampId ? `\n          ${stamp(stampId, stampLabel, root, escape)}` : ''}
        </div>`;
}

/**
 * The home page's picture, under its heading: the flowchart's Markdown and the real Word, one box selected.
 * @param {Language} lang
 * @param {string} root
 * @param {Escape} escape
 */
export function homeHeroShot(lang, root, escape) {
  const h = homeTextOf(lang);
  const tryIt = ` <a class="try" href="#convert" data-try="shapes" aria-controls="convert">${escape(h.tryIt)}</a>`;
  return `      ${frame(HERO, { alt: h.heroShotAlt, where: h.heroWhere, app: h.apps[HERO.app] }, { lang, root, escape, lead: true, after: tryIt })}`;
}

/**
 * The home page's showcase, under the folded converter: the features, one frame each under its tab (main.mjs makes
 * the tabs work; without it, the frames follow one another and the tabs stay hidden), then what Pandoc writes.
 * Each one leads to an example in the converter (data-try, main.mjs).
 * @param {Language} lang
 * @param {string} root
 * @param {Escape} escape
 */
export function homeShowcase(lang, root, escape) {
  const h = homeTextOf(lang);
  const tabs = FEATURES.map((f) => `        <button type="button" role="tab" id="tab-${f.id}" aria-controls="feature-${f.id}" aria-selected="false" tabindex="-1">${escape(h.features[f.id].tab)}</button>`).join('\n');
  const features = FEATURES.map((f) => {
    const text = h.features[f.id];
    const titleId = `feature-${f.id}-title`;
    const action = 'try' in f.action
      ? `<a class="try" href="#convert" data-try="${f.action.try}" aria-controls="convert" aria-describedby="${titleId}">${escape(h.tryIt)}</a>`
      : `<a class="try" href="#convert" data-open="docx" aria-controls="convert" aria-describedby="${titleId}">${escape(h.openDocx)}</a>`;
    return `      <article class="feature" id="feature-${f.id}" aria-labelledby="${titleId}">
        ${frame(f, { alt: text.alt, where: text.where, app: h.apps[f.app] }, { lang, root, escape, stampLabel: f.stamp ? h.stamp : undefined, stampId: f.id })}
        <div class="feature-caption">
          <div><h3 id="${titleId}">${escape(text.title)}</h3><p>${escape(text.text)}</p></div>
          <p class="feature-action">${action}</p>
        </div>
      </article>`;
  }).join('\n');

  return `    <section class="band showcase" aria-labelledby="get-title">
      <h2 id="get-title">${escape(h.getTitle)}</h2>
      <p class="band-intro">${escape(h.getIntro)}</p>
      <div class="tabs" role="tablist" aria-labelledby="get-title" hidden>
${tabs}
      </div>
${features}
    </section>

    <section class="band pandoc-band" aria-labelledby="pandoc-title">
      <h2 id="pandoc-title">${escape(h.pandocTitle)}</h2>
      <p class="band-intro">${escape(h.pandocIntro)}</p>
      ${frame(PANDOC, { alt: h.pandocAlt, where: h.pandocWhere, app: h.apps[PANDOC.app] }, { lang, root, escape })}
      <div class="feature-caption">
        <p>${escape(h.pandocText)} <a href="https://pandoc.org/">pandoc.org</a></p>
        <p class="feature-action"><a class="try" href="#convert" data-try="pandoc" aria-controls="convert" aria-describedby="pandoc-title">${escape(h.tryIt)}</a></p>
      </div>
    </section>
`;
}
