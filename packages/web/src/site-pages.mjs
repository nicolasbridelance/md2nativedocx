/**
 * The site's pages: one converter, several ways in. Each page is the same converter with its own heading,
 * example (examples.mjs), output format and questions, at its own address in each of the site's languages,
 * so a search for "Mermaid to PowerPoint" lands on a page that does exactly that.
 *
 * scripts/build.mjs writes one HTML file per page and language from src/index.html; main.mjs reads the
 * page's id and language from <body data-page> and <html lang>. A page here promises only what its example
 * produces: scripts/check-examples.mjs converts every example in its page's format and fails otherwise.
 * The words are in src/lang/, one file per language.
 */

import { LANGUAGES, pageTextOf } from './i18n.mjs';

export { LANGUAGES };

/** @typedef {import('./i18n.mjs').Language} Language */
/** @typedef {'docx' | 'pptx' | 'odt' | 'drawio' | 'pdf'} Format The engine's four, and the PDF the browser prints from the preview (ADR 0022). */
/**
 * @typedef {object} PageText
 * @property {string} title The <title> (render-page.mjs adds the site's name when it fits), and the link-preview title.
 * @property {string} description The search-result snippet and link-preview description.
 * @property {string} titleLead The heading's first line.
 * @property {string} titleAccent The heading's coloured second line.
 * @property {string} tagline The paragraph under the heading.
 * @property {string} catalog The page's name in the list of conversions ("Mermaid → PowerPoint").
 * @property {string} catalogText One line under that name.
 * Any other key of the shared messages may follow, replaced on this page only: a page whose format is not
 * Word says what it gives in its own terms (the promises under the heading, "How it works").
 */
/**
 * @typedef {object} Page
 * @property {string} id Also the key of its example in EXAMPLES and of its text in each language file.
 * @property {'drawio'} [source] What the page converts when it is not a text: a draw.io file (ADR 0017), asked for in place
 *   of the editor. Its example is a file too (drawio-example.mjs), and it writes a .docx or a .odt.
 * @property {Record<Language, string>} path Below the site's root, '' or ending with '/'. The words of a
 *   path are the language's own where a search in it uses them (fr, de, es), English otherwise (ru, zh).
 * @property {Format | null} format The format offered first; null lets the text decide (format-choice.mjs).
 * @property {string[]} faq Question keys, in order: `faq${key}Q` and `faq${key}A` in the messages.
 * @property {Record<Language, PageText>} text
 */

/**
 * @param {Omit<Page, 'text'>} page
 * @returns {Page}
 */
const withText = (page) => ({ ...page, text: /** @type {Record<Language, PageText>} */ (pageTextOf(page.id)) });

/** @type {Page[]} */
export const PAGES = [
  withText({
    id: 'markdown-to-word',
    path: { en: '', fr: 'fr/', de: 'de/', es: 'es/', ru: 'ru/', zh: 'zh/', ar: 'ar/' },
    format: null,
    faq: ['Native', 'Types', 'One', 'Private', 'Open', 'Formats', 'Document'],
  }),
  withText({
    id: 'mermaid-to-word',
    path: { en: 'mermaid-to-word/', fr: 'fr/mermaid-vers-word/', de: 'de/mermaid-in-word/', es: 'es/mermaid-a-word/', ru: 'ru/mermaid-to-word/', zh: 'zh/mermaid-to-word/', ar: 'ar/mermaid-to-word/' },
    format: 'docx',
    faq: ['Edit', 'Ways', 'Paste', 'One', 'Types', 'Private', 'Open'],
  }),
  withText({
    id: 'plantuml-to-word',
    path: { en: 'plantuml-to-word/', fr: 'fr/plantuml-vers-word/', de: 'de/plantuml-in-word/', es: 'es/plantuml-a-word/', ru: 'ru/plantuml-to-word/', zh: 'zh/plantuml-to-word/', ar: 'ar/plantuml-to-word/' },
    format: 'docx',
    faq: ['PlantUml', 'PlantUmlTypes', 'Paste', 'Private'],
  }),
  withText({
    id: 'drawio-to-word',
    source: 'drawio',
    path: { en: 'drawio-to-word/', fr: 'fr/drawio-vers-word/', de: 'de/drawio-in-word/', es: 'es/drawio-a-word/', ru: 'ru/drawio-to-word/', zh: 'zh/drawio-to-word/', ar: 'ar/drawio-to-word/' },
    format: 'docx',
    faq: ['Drawio', 'DrawioKept', 'DrawioPages', 'DrawioInto', 'Private', 'Open'],
  }),
  withText({
    id: 'mermaid-to-powerpoint',
    path: { en: 'mermaid-to-powerpoint/', fr: 'fr/mermaid-vers-powerpoint/', de: 'de/mermaid-in-powerpoint/', es: 'es/mermaid-a-powerpoint/', ru: 'ru/mermaid-to-powerpoint/', zh: 'zh/mermaid-to-powerpoint/', ar: 'ar/mermaid-to-powerpoint/' },
    format: 'pptx',
    faq: ['Slides', 'Types', 'Private'],
  }),
  withText({
    id: 'markdown-to-libreoffice',
    path: { en: 'markdown-to-libreoffice/', fr: 'fr/markdown-vers-libreoffice/', de: 'de/markdown-in-libreoffice/', es: 'es/markdown-a-libreoffice/', ru: 'ru/markdown-to-libreoffice/', zh: 'zh/markdown-to-libreoffice/', ar: 'ar/markdown-to-libreoffice/' },
    format: 'odt',
    faq: ['Odt', 'Document', 'Private'],
  }),
  withText({
    id: 'markdown-to-pdf',
    path: { en: 'markdown-to-pdf/', fr: 'fr/markdown-vers-pdf/', de: 'de/markdown-in-pdf/', es: 'es/markdown-a-pdf/', ru: 'ru/markdown-to-pdf/', zh: 'zh/markdown-to-pdf/', ar: 'ar/markdown-to-pdf/' },
    format: 'pdf',
    faq: ['Pdf', 'Document', 'Private'],
  }),
];

/**
 * The page with this id.
 * @param {string | undefined} id
 * @returns {Page}
 */
export function pageById(id) {
  return PAGES.find((page) => page.id === id) ?? /** @type {Page} */ (PAGES[0]);
}

/**
 * From a page at `path` back to the site's root: '' at the root, '../' one folder down, and so on.
 * @param {string} path
 */
export function rootFrom(path) {
  return '../'.repeat(path.split('/').length - 1);
}
