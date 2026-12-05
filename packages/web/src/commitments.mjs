/**
 * The site's commitments page: what the project checks before anything ships, the standards it reads and
 * writes, what it never puts in a document, and what happens when something is wrong. One page in every
 * language, written by scripts/build.mjs from src/commitments.html; its words are in src/lang/
 * (commitmentsText), next to the converter's.
 *
 * Every sentence there is a promise the code and CI keep today (AGENTS.md, TESTING.md): a commitment the
 * project stops keeping comes off this page in the same change.
 *
 * Under a commitment, its references (REFERENCES): the standard, tool or record it rests on, one or two at
 * most, so a reader can check it there. Proper names, the same in every language.
 */

import { LANGUAGES, commitmentsTextOf } from './i18n.mjs';

/** @typedef {import('./i18n.mjs').Language} Language */
/**
 * @typedef {object} Commitment
 * @property {string} title
 * @property {string} text
 */
/**
 * @typedef {object} CommitmentsText
 * @property {string} title The <title> after "md2nativedocx: ", and the link-preview title.
 * @property {string} description The search-result snippet.
 * @property {string} titleLead
 * @property {string} titleAccent
 * @property {string} tagline
 * @property {{ title: string, items: Commitment[] }[]} sections
 */

/**
 * @typedef {object} Reference
 * @property {string} label A proper name (a standard, a project, a record), the same in every language.
 * @property {string} href
 */

/**
 * The references of each commitment, in the order of CommitmentsText.sections and of their items (the test
 * holds the two shapes together). Only what the commitment rests on: the standard a file follows, the tool
 * that checks it, the record of an attack; never a link for its own sake.
 * @type {Reference[][][]}
 */
export const REFERENCES = [
  [
    [
      { label: 'Open XML SDK', href: 'https://github.com/dotnet/Open-XML-SDK' },
      { label: 'ODF Toolkit', href: 'https://github.com/tdf/odftoolkit' },
    ],
    [],
    [{ label: 'GitHub Actions: ci.yml', href: 'https://github.com/nicolasbridelance/md2nativedocx/blob/main/.github/workflows/ci.yml' }],
    [{ label: 'fast-check', href: 'https://fast-check.dev/' }],
  ],
  [
    [
      { label: 'Pandoc User’s Guide: Pandoc’s Markdown', href: 'https://pandoc.org/MANUAL.html#pandocs-markdown' },
      { label: 'jgm/pandoc', href: 'https://github.com/jgm/pandoc' },
    ],
    [
      { label: 'Mermaid', href: 'https://mermaid.js.org/' },
      { label: 'mermaid-js/mermaid', href: 'https://github.com/mermaid-js/mermaid' },
    ],
    [
      { label: 'ECMA-376 (ISO/IEC 29500)', href: 'https://ecma-international.org/publications-and-standards/standards/ecma-376/' },
      { label: 'OASIS OpenDocument 1.3', href: 'https://docs.oasis-open.org/office/OpenDocument/v1.3/' },
    ],
    [{ label: 'Unicode UAX #11: East Asian Width', href: 'https://www.unicode.org/reports/tr11/' }],
  ],
  [
    [{ label: 'Content Security Policy (MDN)', href: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP' }],
    [{ label: 'CVE-2022-30190 (Follina)', href: 'https://www.cve.org/CVERecord?id=CVE-2022-30190' }],
    [
      { label: 'Pandoc releases', href: 'https://github.com/jgm/pandoc/releases' },
      { label: 'PlantUML preprocessing', href: 'https://plantuml.com/preprocessing' },
    ],
    [
      { label: 'CC0 1.0', href: 'https://creativecommons.org/publicdomain/zero/1.0/' },
      { label: 'npm provenance', href: 'https://docs.npmjs.com/generating-provenance-statements' },
    ],
  ],
  [
    [],
    [{ label: 'GitHub Issues', href: 'https://github.com/nicolasbridelance/md2nativedocx/issues' }],
  ],
];

/** @type {{ id: 'commitments', path: Record<Language, string>, text: Record<Language, CommitmentsText> }} */
export const COMMITMENTS = {
  id: 'commitments',
  path: { en: 'commitments/', fr: 'fr/engagements/', de: 'de/grundsaetze/', es: 'es/compromisos/', ru: 'ru/commitments/', zh: 'zh/commitments/' },
  text: /** @type {Record<Language, CommitmentsText>} */ (commitmentsTextOf()),
};

export { LANGUAGES };
