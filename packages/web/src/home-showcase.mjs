/**
 * The home page's showcase (audit-site-2026-12.md §9, mockup C): one frame for the whole page, the Markdown on one
 * side and what it became on the other, a capture of the real Word, PowerPoint or LibreOffice (assets/showcase/,
 * made by docs/showcase/site/, cropped to the document's content). The frame shows the hero's flowchart, then each
 * feature under a tab, then what Pandoc writes. Each one has a "Try it" button that loads an example into the
 * converter. The words are in each language's file (homeText, tryExamples); scripts/page-parts.mjs writes the
 * frames and main.mjs answers the tabs and the buttons.
 *
 * The Markdown beside a capture is an excerpt of the very file that made it (docs/showcase/); "…" marks the lines
 * left out. Two sets of captures: French on the French page, English on every other one (shownIn).
 */

import { examplesOf, tryExamplesOf } from './i18n.mjs';

/** @typedef {import('./i18n.mjs').Language} Language */
/** @typedef {'docx' | 'pptx' | 'odt'} Format */

/**
 * A capture served from assets/showcase/, with its size so the page keeps its place before it loads.
 * @typedef {{ src: string, width: number, height: number }} Capture
 */

/**
 * A Markdown source, its file's name shown above it, and the capture of what it became.
 * @typedef {{ file: string, markdown: string, capture: Capture }} Shown
 */

/**
 * One frame: what it shows, in French and in English, and the application the captures were taken in.
 * @typedef {{ fr: Shown, en: Shown, app: 'word' | 'powerpoint' | 'libreoffice' }} Frame
 */

/**
 * What a frame shows on a page in this language.
 * @param {Frame} frame
 * @param {Language} lang
 * @returns {Shown}
 */
export const shownIn = (frame, lang) => (lang === 'fr' ? frame.fr : frame.en);

/**
 * One feature of the showcase, under its tab. `stamp`: what no other Markdown to Word converter we tried does
 * (audit §7, checked in December 2026). `back`: the frame reads the other way, from Word to Markdown.
 * `action`: the example it loads, or the Word document it asks for.
 * @typedef {Frame & {
 *   id: 'smartart' | 'charts' | 'revisions' | 'figures' | 'back' | 'pptx' | 'odt',
 *   stamp: boolean,
 *   back?: true,
 *   action: { try: TryId } | { openDocx: true },
 * }} Feature
 * `id` is also its key in each language's homeText.features.
 */

/** @typedef {'shapes' | 'smartart' | 'charts' | 'pandoc' | 'document' | 'pptx' | 'odt'} TryId */

const shot = (/** @type {string} */ name, /** @type {number} */ width, /** @type {number} */ height) => ({ src: `showcase/${name}.webp`, width, height });

const FENCE = '```';

/** docs/showcase/wow-src/formes.md and docs/showcase/site/en/shapes.md, their classDef and class lines left out. */
const SHOP_FR = `# Boutique en ligne

${FENCE}mermaid
flowchart LR
  user([Clients]) --> fw{Pare-feu}
  fw -->|Bloqué| log[Journal sécurité]
  fw -->|Autorisé| lb[Répartiteur]
  subgraph cloud [Cloud privé]
    app1[Serveur web 1]
    app2[Serveur web 2]
    db[(Base clients)]
  end
  lb --> app1
  lb --> app2
  app1 --> db
  app2 --> db
  …
${FENCE}`;

const SHOP_EN = `# Online shop

${FENCE}mermaid
flowchart LR
  user([Customers]) --> fw{Firewall}
  fw -->|Blocked| log[Security log]
  fw -->|Allowed| lb[Load balancer]
  subgraph cloud [Private cloud]
    app1[Web server 1]
    app2[Web server 2]
    db[(Customer database)]
  end
  lb --> app1
  lb --> app2
  app1 --> db
  app2 --> db
  …
${FENCE}`;

/** The hero's frame: the flowchart in Word, one box selected. Its button loads the same flowchart, in the page's language,
 * drawn downwards: across, its text would be under 7 pt on the page. */
export const HERO = /** @type {Frame} */ ({
  app: 'word',
  fr: { file: 'formes.md', markdown: SHOP_FR, capture: shot('word-shapes', 1400, 355) },
  en: { file: 'shapes.md', markdown: SHOP_EN, capture: shot('en/word-shapes', 1400, 355) },
});

/** @type {Feature[]} */
export const FEATURES = [
  {
    id: 'smartart', stamp: true, action: { try: 'smartart' }, app: 'word',
    fr: {
      file: 'smartart.md', capture: shot('word-smartart', 740, 580),
      markdown: `# Amélioration continue

${FENCE}mermaid
flowchart LR
  P[Planifier] --> F[Faire]
  F --> V[Vérifier]
  V --> G[Agir]
  G --> P
${FENCE}`,
    },
    en: {
      file: 'smartart.md', capture: shot('en/word-smartart', 740, 580),
      markdown: `# Continuous improvement

${FENCE}mermaid
flowchart LR
  P[Plan] --> D[Do]
  D --> C[Check]
  C --> A[Act]
  A --> P
${FENCE}`,
    },
  },
  {
    id: 'charts', stamp: true, action: { try: 'charts' }, app: 'word',
    fr: {
      file: 'graphiques.md', capture: shot('word-chart', 630, 685),
      markdown: `# Bilan du semestre

${FENCE}mermaid
xychart-beta
  title "Visiteurs du site (milliers)"
  x-axis [jan, fév, mar, avr, mai, juin]
  y-axis "Milliers" 0 --> 60
  bar "Visiteurs" [12, 18, 24, 31, 40, 52]
  line "Objectif" [10, 16, 22, 30, 38, 50]
${FENCE}

${FENCE}mermaid
pie
  title Budget marketing
  "Réseaux sociaux" : 42
  …
${FENCE}`,
    },
    en: {
      file: 'charts.md', capture: shot('en/word-chart', 630, 685),
      markdown: `# Half-year review

${FENCE}mermaid
xychart-beta
  title "Site visitors (thousands)"
  x-axis [Jan, Feb, Mar, Apr, May, Jun]
  y-axis "Thousands" 0 --> 60
  bar "Visitors" [12, 18, 24, 31, 40, 52]
  line "Target" [10, 16, 22, 30, 38, 50]
${FENCE}

${FENCE}mermaid
pie
  title Marketing budget
  "Social media" : 42
  …
${FENCE}`,
    },
  },
  {
    id: 'revisions', stamp: false, action: { try: 'document' }, app: 'word',
    fr: {
      file: 'document.md', capture: shot('word-revisions', 1025, 427),
      markdown: `Chaque demande passe par trois étapes,
décrites à la @fig:circuit. Leur durée
{~~ moyenne ~> médiane ~~} figure au
@tbl:durees{++, mesurée sur le dernier
trimestre++}.

…

> [!IMPORTANT] Délai garanti
> Une demande complète reçoit sa réponse
> en {--sept--}{++cinq++} jours ouvrés au plus.`,
    },
    en: {
      file: 'document.md', capture: shot('en/word-revisions', 1025, 427),
      markdown: `Each request goes through three steps,
shown in @fig:flow. Their
{~~ average ~> median ~~} length is in
@tbl:times{++, measured over the last
quarter++}.

…

> [!IMPORTANT] Guaranteed delay
> A complete request is answered within
> {--seven--}{++five++} working days.`,
    },
  },
  {
    id: 'figures', stamp: false, action: { try: 'document' }, app: 'word',
    fr: {
      file: 'document.md', capture: shot('word-figure-lists', 680, 490),
      markdown: `---
title: Ouverture du service en ligne
lof: true
lot: true
---

# Le circuit d'une demande

… décrites à la @fig:circuit …

${FENCE}{.mermaid #fig:circuit
  caption="Le circuit d'une demande"}
…
${FENCE}

: Durées par étape {#tbl:durees}`,
    },
    en: {
      file: 'document.md', capture: shot('en/word-figure-lists', 680, 490),
      markdown: `---
title: Opening the online service
lof: true
lot: true
---

# How a request flows

… shown in @fig:flow …

${FENCE}{.mermaid #fig:flow
  caption="How a request flows"}
…
${FENCE}

: Length of each step {#tbl:times}`,
    },
  },
  {
    id: 'back', stamp: true, back: true, action: { openDocx: true }, app: 'word',
    fr: {
      file: 'formes.md', capture: shot('word-shapes', 1400, 355),
      markdown: `# Boutique en ligne

${FENCE}mermaid
flowchart LR
  user([Clients]) --> fw{Pare-feu}
  fw -->|Bloqué| log[Journal sécurité]
  fw -->|Autorisé| lb[Répartiteur]
  …
${FENCE}`,
    },
    en: {
      file: 'shapes.md', capture: shot('en/word-shapes', 1400, 355),
      markdown: `# Online shop

${FENCE}mermaid
flowchart LR
  user([Customers]) --> fw{Firewall}
  fw -->|Blocked| log[Security log]
  fw -->|Allowed| lb[Load balancer]
  …
${FENCE}`,
    },
  },
  {
    id: 'pptx', stamp: true, action: { try: 'pptx' }, app: 'powerpoint',
    fr: {
      file: 'formes.md', capture: shot('powerpoint-slide', 1200, 675),
      markdown: `# Boutique en ligne

${FENCE}mermaid
flowchart LR
  user([Clients]) --> fw{Pare-feu}
  fw -->|Bloqué| log[Journal sécurité]
  fw -->|Autorisé| lb[Répartiteur]
  …
${FENCE}`,
    },
    en: {
      file: 'shapes.md', capture: shot('en/powerpoint-slide', 1200, 675),
      markdown: `# Online shop

${FENCE}mermaid
flowchart LR
  user([Customers]) --> fw{Firewall}
  fw -->|Blocked| log[Security log]
  fw -->|Allowed| lb[Load balancer]
  …
${FENCE}`,
    },
  },
  {
    id: 'odt', stamp: true, action: { try: 'odt' }, app: 'libreoffice',
    fr: {
      file: 'odt.md', capture: shot('libreoffice-shapes', 400, 695),
      markdown: `# Traitement d'une commande

${FENCE}mermaid
flowchart TB
  A([Commande reçue]) --> B{En stock ?}
  B -->|oui| C[Préparer le colis]
  B -->|non| D[Commander au fournisseur]
  D --> C
  subgraph envoi [Expédition]
    C --> E[Étiqueter]
    E --> F[Remettre au transporteur]
  end
  F --> G([Client livré])
  …
${FENCE}`,
    },
    en: {
      file: 'odt.md', capture: shot('en/libreoffice-shapes', 400, 695),
      markdown: `# Order processing

${FENCE}mermaid
flowchart TB
  A([Order received]) --> B{In stock?}
  B -->|yes| C[Pack the parcel]
  B -->|no| D[Order from the supplier]
  D --> C
  subgraph shipping [Shipping]
    C --> E[Label it]
    E --> F[Hand to the carrier]
  end
  F --> G([Delivered])
  …
${FENCE}`,
    },
  },
];

/** What Pandoc writes: docs/showcase/site/pandoc.md and en/pandoc.md, the page Word shows. */
export const PANDOC = /** @type {Frame} */ ({
  app: 'word',
  fr: {
    file: 'pandoc.md', capture: shot('pandoc-page', 930, 795),
    markdown: `# Les coûts

Le coût total suit la formule
habituelle[^1], posée dès la
première étude [@knuth] :

$$C = \\sum_{k=1}^{n}
  \\frac{q_k \\, p_k}{(1 + r)^k}$$

| Poste    | Année 1  | Année 2 | …
|:---------|---------:|--------:|
| Matériel | 12 000 € | 4 000 € |
| Licences |  3 500 € | 3 600 € |
…

: Budget sur deux ans`,
  },
  en: {
    file: 'pandoc.md', capture: shot('en/pandoc-page', 930, 714),
    markdown: `# Costs

The total cost follows the usual
formula[^1], set out in the first
study [@knuth]:

$$C = \\sum_{k=1}^{n}
  \\frac{q_k \\, p_k}{(1 + r)^k}$$

| Item     | Year 1 | Year 2 | …
|:---------|-------:|-------:|
| Hardware | 12,000 |  4,000 |
| Licences |  3,500 |  3,600 |
…

: Two-year budget`,
  },
});

/**
 * The example a "Try it" button loads and the format it picks, always: the text alone could suggest another
 * (headings and diagrams only read as slides, format-choice.mjs), and each one shows a format's feature. Two are the
 * examples of the conversion pages, the others the home page's own.
 * @type {Record<TryId, { examples: Record<Language, string>, format: Format }>}
 */
export const TRIES = {
  shapes: { examples: tryExamplesOf('shapes'), format: 'docx' },
  smartart: { examples: tryExamplesOf('smartart'), format: 'docx' },
  charts: { examples: tryExamplesOf('charts'), format: 'docx' },
  pandoc: { examples: tryExamplesOf('pandoc'), format: 'docx' },
  document: { examples: tryExamplesOf('document'), format: 'docx' },
  pptx: { examples: examplesOf('mermaid-to-powerpoint'), format: 'pptx' },
  odt: { examples: examplesOf('markdown-to-libreoffice'), format: 'odt' },
};
