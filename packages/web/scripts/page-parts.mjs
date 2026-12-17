// The parts of a converter page that differ between the home page and the conversion pages (src/index.html):
// the hero under the heading, its picture, and the bands under the converter. The home page shows the promise
// first and unfolds the converter on request (audit-site-2026-12.md §7 and §8, mockup B2); the conversion pages,
// where people arrive to convert, keep the converter right under their heading.
import { homeTextOf } from '../src/i18n.mjs';
import { BACK_MARKDOWN, FEATURES, HERO_CAPTURE, PANDOC_ITEMS } from '../src/home-showcase.mjs';
import { TOOLS } from '../src/tools.mjs';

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
 * A conversion page's picture: Mermaid source becoming a Word page whose shapes can be selected and edited.
 * Colours come from styles.css (classes only: the CSP allows no inline style).
 * @param {string} code1 The source's first line, escaped.
 * @param {string} code2 Its second line, escaped.
 */
export function converterArt(code1, code2) {
  return `      <!-- Mermaid source becoming a Word page whose shapes can be selected and edited. Colours come from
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
          <text class="art-code-name" x="16" y="172">report.md</text>
          <text class="art-code-text dim" x="16" y="198">\`\`\`mermaid</text>
          <text class="art-code-text" x="16" y="215">flowchart TD</text>
          <text class="art-code-text" x="16" y="232">${code1}</text>
          <text class="art-code-text" x="16" y="249">${code2}</text>
          <text class="art-code-text dim" x="16" y="266">\`\`\`</text>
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

/**
 * The tool pages the home page's hero names, by the placeholder of homeText.alsoIn.
 * @type {Record<string, string>}
 */
const ALSO_IN = { word: 'word-add-in', vscode: 'vscode-extension', cli: 'command-line', agents: 'skill' };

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
        <p class="hero-privacy" data-text="privacy"></p>
        <p class="hero-also">${also}</p>`;
}

/**
 * The home page's picture: the real Word, one box of a flowchart selected.
 * @param {Language} lang
 * @param {string} root
 * @param {Escape} escape
 */
export function homeHeroShot(lang, root, escape) {
  const h = homeTextOf(lang);
  const { src, width, height } = HERO_CAPTURE;
  return `      <figure class="hero-shot">
        <img src="${root}${src}" width="${width}" height="${height}" alt="${escape(h.heroShotAlt)}" fetchpriority="high">
        <figcaption>${escape(h.heroShotTag)}</figcaption>
      </figure>`;
}

/**
 * The stamp on what no other Markdown to Word converter we tried does: the project's icon in a ring of words.
 * The ring is a path of its own per stamp, ids being unique in the page.
 * @param {string} id
 * @param {string} label
 * @param {string} root
 * @param {Escape} escape
 */
function stamp(id, label, root, escape) {
  const ring = `${label} · md2nativedocx · `;
  return `<svg class="stamp" viewBox="0 0 120 120" width="104" height="104" role="img" aria-label="${escape(label)}" focusable="false">`
    + `<defs><path id="stamp-ring-${id}" d="M60 60 m-43 0 a43 43 0 1 1 86 0 a43 43 0 1 1 -86 0"/></defs>`
    + '<circle class="stamp-disc" cx="60" cy="60" r="57"/><circle class="stamp-line" cx="60" cy="60" r="52"/><circle class="stamp-line" cx="60" cy="60" r="33"/>'
    // Spread around the whole ring, except Arabic, whose joined letters spacing would pull apart.
    + `<text class="stamp-text"><textPath href="#stamp-ring-${id}"${/\p{Script=Arabic}/u.test(label) ? '' : ' textLength="268" lengthAdjust="spacing"'}>${escape(ring.toUpperCase())}</textPath></text>`
    + `<image href="${root}icon.svg" x="42" y="42" width="36" height="36"/></svg>`;
}

/**
 * Markdown shown beside a capture: always left to right, in the language it is written in.
 * @param {string} markdown
 * @param {Escape} escape
 */
const source = (markdown, escape) => `<pre class="md-source" lang="fr" dir="ltr"><code>${escape(markdown)}</code></pre>`;

/**
 * The home page's showcase, under the converter: what you get, what Pandoc writes, the working document,
 * the other formats. Each feature leads to an example in the converter (data-try, main.mjs).
 * @param {Language} lang
 * @param {string} root
 * @param {Escape} escape
 */
export function homeShowcase(lang, root, escape) {
  const h = homeTextOf(lang);
  let n = 0;
  const feature = (/** @type {import('../src/home-showcase.mjs').Feature} */ f) => {
    n += 1;
    const text = h.features[f.id];
    const titleId = `feature-${f.id}-title`;
    const action = 'try' in f.action
      ? `<a class="secondary try" href="#convert" data-try="${f.action.try}" aria-controls="convert" aria-describedby="${titleId}">${escape(h.tryIt)}</a>`
      : `<a class="secondary try" href="#convert" data-open="docx" aria-controls="convert" aria-describedby="${titleId}">${escape(h.openDocx)}</a>`;
    const mark = f.stamp ? stamp(f.id, h.stamp, root, escape) : '';
    const picture = f.capture
      ? `<img src="${root}${f.capture.src}" width="${f.capture.width}" height="${f.capture.height}" alt="${escape(text.alt)}" loading="lazy" decoding="async">`
      : `<img class="back-word" src="${root}${HERO_CAPTURE.src}" width="${HERO_CAPTURE.width}" height="${HERO_CAPTURE.height}" alt="${escape(text.alt)}" loading="lazy" decoding="async"><span class="back-arrow" aria-hidden="true">→</span>${source(BACK_MARKDOWN, escape)}`;
    return `      <article class="feature${n % 2 === 0 ? ' flip' : ''}${f.capture ? '' : ' back'}" id="feature-${f.id}">
        <div class="feature-text">
          <p class="feature-kicker"><span>${String(n).padStart(2, '0')}</span> ${escape(text.kicker)}</p>
          <h3 id="${titleId}">${escape(text.title)}</h3>
          <p>${escape(text.text)}</p>
          <p class="feature-action">${action}</p>
        </div>
        <figure class="feature-shot${f.stamp ? ' stamped' : ''}">${mark}${picture}</figure>
      </article>`;
  };
  const group = (/** @type {string} */ id) => FEATURES.filter((f) => f.group === id).map(feature).join('\n');
  const legend = stamp('legend', h.stamp, root, escape);

  const pandoc = PANDOC_ITEMS.map((item) => `        <li>
          <h3>${escape(h.pandocItems[item.id].title)}</h3>
          ${source(item.markdown, escape)}
          <img src="${root}${item.capture.src}" width="${item.capture.width}" height="${item.capture.height}" alt="${escape(h.pandocItems[item.id].alt)}" loading="lazy" decoding="async">
        </li>`).join('\n');

  return `    <section class="band showcase" aria-labelledby="get-title">
      <h2 id="get-title">${escape(h.getTitle)}</h2>
      <p class="band-intro">${escape(h.getIntro)}</p>
      <p class="stamp-legend">${legend}<span>${escape(h.stampLegend)}</span></p>
${group('get')}
    </section>

    <section class="band pandoc-band" aria-labelledby="pandoc-title">
      <h2 id="pandoc-title">${escape(h.pandocTitle)}</h2>
      <p class="band-intro">${escape(h.pandocText)} <a href="https://pandoc.org/">pandoc.org</a></p>
      <ul class="pandoc-grid">
${pandoc}
      </ul>
      <p class="feature-action"><a class="secondary try" href="#convert" data-try="pandoc" aria-controls="convert" aria-describedby="pandoc-title">${escape(h.tryIt)}</a></p>
    </section>

    <section class="band showcase" aria-labelledby="working-title">
      <h2 id="working-title">${escape(h.workingTitle)}</h2>
      <p class="band-intro">${escape(h.workingText)}</p>
${group('working')}
    </section>

    <section class="band showcase" aria-labelledby="formats-title">
      <h2 id="formats-title">${escape(h.formatsTitle)}</h2>
${group('formats')}
    </section>
`;
}
