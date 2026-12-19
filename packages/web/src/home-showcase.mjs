/**
 * The home page's showcase (audit-site-2026-12.md §9, mockup C): one frame for the whole page, the Markdown on one
 * side and what it became on the other, a capture of the real Word, PowerPoint or LibreOffice (assets/showcase/,
 * made by docs/showcase/site/, cropped to the document's content). The frame shows the hero's flowchart, then each
 * feature under a tab, then what Pandoc writes. Each one has a "Try it" button that loads an example into the
 * converter. The words are in each language's file (homeText, tryExamples); scripts/page-parts.mjs writes the
 * frames and main.mjs answers the tabs and the buttons.
 *
 * The Markdown beside a capture is an excerpt of the very file that made it (docs/showcase/), in French like the
 * capture, in every language of the site; "…" marks the lines left out.
 */

import { examplesOf, tryExamplesOf } from './i18n.mjs';

/** @typedef {import('./i18n.mjs').Language} Language */
/** @typedef {'docx' | 'pptx' | 'odt'} Format */

/**
 * A capture served from assets/showcase/, with its size so the page keeps its place before it loads.
 * @typedef {{ src: string, width: number, height: number }} Capture
 */

/**
 * One frame: the Markdown, the capture of what it became, and the application it was taken in.
 * @typedef {object} Frame
 * @property {string} file The Markdown file's name, shown above its text.
 * @property {string} markdown
 * @property {Capture} capture
 * @property {'word' | 'powerpoint' | 'libreoffice'} app
 */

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

/** docs/showcase/wow-src/formes.md, its classDef and class lines left out. */
const SHOP = `# Boutique en ligne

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

/** The hero's frame: the flowchart in Word, one box selected. Its button loads the same flowchart, in the page's language,
 * drawn downwards: across, its text would be under 7 pt on the page. */
export const HERO = /** @type {Frame} */ ({ file: 'formes.md', markdown: SHOP, capture: shot('word-shapes', 1400, 355), app: 'word' });

/** @type {Feature[]} */
export const FEATURES = [
  {
    id: 'smartart', stamp: true, action: { try: 'smartart' }, app: 'word', file: 'smartart.md', capture: shot('word-smartart', 740, 580),
    markdown: `# Amélioration continue

${FENCE}mermaid
flowchart LR
  P[Planifier] --> F[Faire]
  F --> V[Vérifier]
  V --> G[Agir]
  G --> P
${FENCE}`,
  },
  {
    id: 'charts', stamp: true, action: { try: 'charts' }, app: 'word', file: 'graphiques.md', capture: shot('word-chart', 630, 685),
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
  {
    id: 'revisions', stamp: false, action: { try: 'document' }, app: 'word', file: 'document.md', capture: shot('word-revisions', 1025, 427),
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
  {
    id: 'figures', stamp: false, action: { try: 'document' }, app: 'word', file: 'document.md', capture: shot('word-figure-lists', 680, 490),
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
  {
    id: 'back', stamp: true, back: true, action: { openDocx: true }, app: 'word', file: 'formes.md', capture: shot('word-shapes', 1400, 355),
    markdown: `# Boutique en ligne

${FENCE}mermaid
flowchart LR
  user([Clients]) --> fw{Pare-feu}
  fw -->|Bloqué| log[Journal sécurité]
  fw -->|Autorisé| lb[Répartiteur]
  …
${FENCE}`,
  },
  {
    id: 'pptx', stamp: true, action: { try: 'pptx' }, app: 'powerpoint', file: 'formes.md', capture: shot('powerpoint-slide', 1200, 675),
    markdown: `# Boutique en ligne

${FENCE}mermaid
flowchart LR
  user([Clients]) --> fw{Pare-feu}
  fw -->|Bloqué| log[Journal sécurité]
  fw -->|Autorisé| lb[Répartiteur]
  …
${FENCE}`,
  },
  {
    id: 'odt', stamp: true, action: { try: 'odt' }, app: 'libreoffice', file: 'odt.md', capture: shot('libreoffice-shapes', 400, 695),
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
];

/** What Pandoc writes: docs/showcase/site/pandoc.md, the page Word shows. */
export const PANDOC = /** @type {Frame} */ ({
  file: 'pandoc.md',
  app: 'word',
  capture: shot('pandoc-page', 930, 795),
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
