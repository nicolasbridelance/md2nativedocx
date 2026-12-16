/**
 * The site's text pages: the commitments page (commitments.mjs), and the privacy policy, terms of use and
 * support pages the Microsoft store asks of a Word add-in, which hold for every form of md2nativedocx.
 * Each is one page in every language, written by scripts/build.mjs from src/text-page.html: a heading, then
 * groups of titled paragraphs. Their words are in src/lang/ (commitmentsText, policyText).
 *
 * The privacy policy and the terms say what the code does today (AGENTS.md, Security table): a change to
 * what md2nativedocx sends, stores or downloads changes them in the same commit, with a new date.
 *
 * Under a paragraph, its references: the record, license or page it rests on, one or two at most, so a
 * reader can check it there. Proper names, the same in every language.
 */

import { LANGUAGES, policyTextOf } from './i18n.mjs';
import { COMMITMENTS } from './commitments.mjs';

/** @typedef {import('./i18n.mjs').Language} Language */
/**
 * @typedef {object} TextItem
 * @property {string} title
 * @property {string} text
 */
/**
 * @typedef {object} TextPageText
 * @property {string} title The <title> after "md2nativedocx: ", and the link-preview title.
 * @property {string} description The search-result snippet.
 * @property {string} titleLead
 * @property {string} titleAccent
 * @property {string} tagline
 * @property {{ title: string, items: TextItem[] }[]} sections
 */
/**
 * @typedef {object} Reference
 * @property {string} label A proper name (a license, a project, a record), the same in every language.
 * @property {string} href
 */
/**
 * @typedef {object} TextPage
 * @property {'commitments' | 'privacy' | 'terms' | 'support'} id
 * @property {Record<Language, string>} path
 * @property {Record<Language, TextPageText>} text
 * @property {Reference[][][]} references Each paragraph's, in the order of the sections and their items
 *   (the test holds the two shapes together).
 * @property {string} [updated] YYYY-MM-DD: the date of the text's last change, shown under the heading
 *   (a policy says when it last changed).
 */

const REPO = 'https://github.com/nicolasbridelance/md2nativedocx';
const ISSUES = { label: 'GitHub Issues', href: `${REPO}/issues` };
const SECURITY = { label: 'SECURITY.md', href: `${REPO}/blob/main/SECURITY.md` };
const HISTORY = { label: 'History of this page', href: `${REPO}/commits/main/packages/web/src/lang/en.mjs` };
const CC0 = { label: 'CC0 1.0 Universal', href: 'https://creativecommons.org/publicdomain/zero/1.0/legalcode' };

/** @type {TextPage} */
export const PRIVACY = {
  id: 'privacy',
  path: { en: 'privacy/', fr: 'fr/confidentialite/', de: 'de/datenschutz/', es: 'es/privacidad/', ru: 'ru/privacy/', zh: 'zh/privacy/', ar: 'ar/privacy/' },
  text: /** @type {Record<Language, TextPageText>} */ (policyTextOf('privacy')),
  updated: '2026-12-13',
  references: [
    [[], [{ label: 'Source code', href: REPO }], [], []],
    [
      [{ label: 'GitHub General Privacy Statement', href: 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement' }],
      [{ label: 'Microsoft Privacy Statement', href: 'https://www.microsoft.com/privacy/privacystatement' }],
      [
        { label: 'Pandoc releases', href: 'https://github.com/jgm/pandoc/releases' },
        { label: '.NET downloads', href: 'https://dotnet.microsoft.com/download' },
      ],
      [{ label: 'Pandoc User’s Guide: --sandbox', href: 'https://pandoc.org/MANUAL.html#option--sandbox' }],
    ],
    [[ISSUES], [SECURITY]],
    [[HISTORY], [ISSUES]],
  ],
};

/** @type {TextPage} */
export const TERMS = {
  id: 'terms',
  path: { en: 'terms/', fr: 'fr/conditions/', de: 'de/nutzungsbedingungen/', es: 'es/condiciones/', ru: 'ru/terms/', zh: 'zh/terms/', ar: 'ar/terms/' },
  text: /** @type {Record<Language, TextPageText>} */ (policyTextOf('terms')),
  updated: '2026-12-05',
  references: [
    [[CC0], []],
    [
      [{ label: 'Pandoc: COPYING', href: 'https://github.com/jgm/pandoc/blob/main/COPYING.md' }],
      [{ label: 'Microsoft Services Agreement', href: 'https://www.microsoft.com/servicesagreement' }],
      [],
    ],
    [[CC0], []],
    [[], [HISTORY]],
  ],
};

/** @type {TextPage} */
export const SUPPORT = {
  id: 'support',
  path: { en: 'support/', fr: 'fr/assistance/', de: 'de/hilfe/', es: 'es/soporte/', ru: 'ru/support/', zh: 'zh/support/', ar: 'ar/support/' },
  text: /** @type {Record<Language, TextPageText>} */ (policyTextOf('support')),
  references: [
    [
      [{ label: 'Manuel utilisateur', href: `${REPO}/blob/main/docs/manual/manuel-utilisateur.md` }],
      [{ label: 'docs/coverage.md', href: `${REPO}/blob/main/docs/coverage.md` }],
      [ISSUES],
    ],
    [[{ label: 'New issue', href: `${REPO}/issues/new/choose` }], [], []],
    [[SECURITY, { label: 'Report a vulnerability', href: `${REPO}/security/advisories/new` }]],
  ],
};

/** Every text page, in the order of the footer's links. @type {TextPage[]} */
export const TEXT_PAGES = [COMMITMENTS, PRIVACY, TERMS, SUPPORT];

export { LANGUAGES };
