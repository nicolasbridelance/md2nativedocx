/**
 * The home page's showcase (audit-site-2026-12.md §7, mockup B2; order of docs/specs/inventaire-fonctions.md §7):
 * what a document becomes, one feature at a time, each with its capture of the real Word, PowerPoint or LibreOffice
 * (assets/showcase/, made by docs/showcase/site/) and a "Try it" button that loads an example into the converter.
 * The words are in each language's file (homeText, tryExamples); scripts/render-page.mjs writes the sections and
 * main.mjs answers the buttons.
 */

import { examplesOf, tryExamplesOf } from './i18n.mjs';

/** @typedef {import('./i18n.mjs').Language} Language */
/** @typedef {'docx' | 'pptx' | 'odt'} Format */

/**
 * A capture served from assets/showcase/, with its size so the page keeps its place before it loads.
 * @typedef {{ src: string, width: number, height: number }} Capture
 */

/**
 * One feature of the showcase. `stamp`: what no other Markdown to Word converter we tried does (audit §7: each one
 * checked and dated before it goes live). `action`: the example it loads, or the Word document it asks for.
 * @typedef {object} Feature
 * @property {'shapes' | 'smartart' | 'charts' | 'revisions' | 'figures' | 'back' | 'pptx' | 'odt'} id
 *   Also its key in each language's homeText.features.
 * @property {'get' | 'working' | 'formats'} group The section it belongs to.
 * @property {Capture | null} capture null: the way back, drawn from a capture and its Markdown (render-page.mjs).
 * @property {boolean} stamp
 * @property {{ try: TryId } | { openDocx: true }} action
 */

/** @typedef {'shapes' | 'smartart' | 'charts' | 'pandoc' | 'document' | 'pptx' | 'odt'} TryId */

const shot = (/** @type {string} */ name, /** @type {number} */ width, /** @type {number} */ height) => ({ src: `showcase/${name}.webp`, width, height });

/** @type {Feature[]} */
export const FEATURES = [
  { id: 'shapes', group: 'get', capture: shot('word-shapes', 1400, 535), stamp: false, action: { try: 'shapes' } },
  { id: 'smartart', group: 'get', capture: shot('word-smartart', 1200, 699), stamp: true, action: { try: 'smartart' } },
  { id: 'charts', group: 'get', capture: shot('word-chart', 1200, 555), stamp: true, action: { try: 'charts' } },
  { id: 'revisions', group: 'working', capture: shot('word-revisions', 1200, 774), stamp: false, action: { try: 'document' } },
  { id: 'figures', group: 'working', capture: shot('word-figure-lists', 1200, 455), stamp: false, action: { try: 'document' } },
  { id: 'back', group: 'working', capture: null, stamp: true, action: { openDocx: true } },
  { id: 'pptx', group: 'formats', capture: shot('powerpoint-slide', 1400, 709), stamp: true, action: { try: 'pptx' } },
  { id: 'odt', group: 'formats', capture: shot('libreoffice-shapes', 1100, 813), stamp: true, action: { try: 'odt' } },
];

/** The hero's capture: Word, one box of a flowchart selected. */
export const HERO_CAPTURE = shot('word-shapes', 1400, 535);

/**
 * What Pandoc writes, each with the Markdown that made it. The captures come from docs/showcase/site/pandoc.md,
 * which is French, and so is the Markdown shown beside them: it is the text of the capture, in every language.
 * @type {Array<{ id: 'equation' | 'table' | 'citations' | 'footnote', capture: Capture, markdown: string }>}
 */
export const PANDOC_ITEMS = [
  {
    id: 'equation',
    capture: shot('pandoc-equation', 500, 190),
    markdown: '$$C = \\sum_{k=1}^{n} \\frac{q_k \\, p_k}{(1 + r)^k}$$',
  },
  {
    id: 'table',
    capture: shot('pandoc-table', 600, 307),
    markdown: '| Poste    | Année 1  | Année 2 | Variation |\n|:---------|---------:|--------:|----------:|\n| Matériel | 12 000 € | 4 000 € |     −67 % |\n| Licences |  3 500 € | 3 600 € |      +3 % |\n\n: Budget sur deux ans',
  },
  {
    id: 'citations',
    capture: shot('pandoc-citations', 840, 120),
    markdown: 'posée dès la première étude [@knuth]\n\nselon les principes de @lamport\n\n# Références',
  },
  {
    id: 'footnote',
    capture: shot('pandoc-footnote', 750, 60),
    markdown: 'suit la formule habituelle[^1]\n\n[^1]: Avec $r$ le taux d’actualisation, $q_k$ et\n    $p_k$ la quantité et le prix de l’année $k$.',
  },
];

/**
 * The way back's Markdown: the start of the flowchart in the capture (docs/showcase/wow-src/formes.md), as it
 * comes back from Word.
 */
export const BACK_MARKDOWN = '```mermaid\nflowchart LR\n  user([Clients]) --> fw{Pare-feu}\n  fw -->|Bloqué| log[Journal sécurité]\n  fw -->|Autorisé| lb[Répartiteur]\n  lb --> app1\n  …\n```';

/**
 * The example a "Try it" button loads and the format it picks, always: the text alone could suggest another
 * (headings and diagrams only read as slides, format-choice.mjs), and each one shows a format's feature. Three are the
 * examples of the conversion pages, the others the home page's own.
 * @type {Record<TryId, { examples: Record<Language, string>, format: Format }>}
 */
export const TRIES = {
  shapes: { examples: examplesOf('mermaid-to-word'), format: 'docx' },
  smartart: { examples: tryExamplesOf('smartart'), format: 'docx' },
  charts: { examples: tryExamplesOf('charts'), format: 'docx' },
  pandoc: { examples: tryExamplesOf('pandoc'), format: 'docx' },
  document: { examples: tryExamplesOf('document'), format: 'docx' },
  pptx: { examples: examplesOf('mermaid-to-powerpoint'), format: 'pptx' },
  odt: { examples: examplesOf('markdown-to-libreoffice'), format: 'odt' },
};
