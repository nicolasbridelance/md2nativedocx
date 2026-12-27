/**
 * The site's text pages: the commitments page (commitments.mjs), the enterprise page (how to check that nothing is
 * sent, how to deploy, what IT and legal teams ask, the limits: the essentials of docs/compliance/), and the privacy policy, terms of use and
 * support pages the Microsoft store asks of a Word add-in, which hold for every form of md2nativedocx.
 * The legal notice names the publisher and the host, as French law asks (LCEN, article 1-1); same facts as ennead-studio.fr.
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
 * @property {string} title The <title> (render-page.mjs adds the site's name when it fits), and the link-preview title.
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
 * @property {'commitments' | 'enterprise' | 'privacy' | 'terms' | 'legal' | 'support'} id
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
const STUDIO = { label: 'ennead-studio.fr', href: 'https://ennead-studio.fr/' };
const EMAIL = { label: 'ennead.studio@gmail.com', href: 'mailto:ennead.studio@gmail.com' };
const CC0 = { label: 'CC0 1.0 Universal', href: 'https://creativecommons.org/publicdomain/zero/1.0/legalcode' };

const DOCS = `${REPO}/blob/main/docs/compliance`;
const IT_SECURITY = { label: 'docs/compliance/it-security.md', href: `${DOCS}/it-security.md` };

/**
 * Its first section is what the home page's privacy line links to. "Turn off the network" is proven by
 * scripts/test-site-offline.mjs: run it before changing what the pages load.
 * @type {TextPage}
 */
export const ENTERPRISE = {
  id: 'enterprise',
  path: { en: 'enterprise/', fr: 'fr/entreprise/', de: 'de/unternehmen/', es: 'es/empresas/', ru: 'ru/enterprise/', zh: 'zh/enterprise/', ar: 'ar/enterprise/' },
  text: /** @type {Record<Language, TextPageText>} */ (policyTextOf('enterprise')),
  references: [
    [
      [{ label: 'test-site-offline.mjs', href: `${REPO}/blob/main/scripts/test-site-offline.mjs` }],
      [],
      [{ label: 'Content Security Policy (MDN)', href: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP' }],
      [{ label: 'Source code', href: REPO }, { label: 'npm provenance', href: 'https://docs.npmjs.com/generating-provenance-statements' }],
    ],
    [
      [{ label: 'packages/web', href: `${REPO}/tree/main/packages/web` }],
      [{ label: 'VS Code extension README', href: `${REPO}/blob/main/packages/vscode-extension/README.md` }],
      [{ label: 'manifest.xml', href: 'https://md2nativedocx.com/word/manifest.xml' }, { label: 'Microsoft 365: deploy add-ins', href: 'https://learn.microsoft.com/microsoft-365/admin/manage/manage-deployment-of-add-ins' }],
      [{ label: '@md2nativedocx/cli', href: `${REPO}/blob/main/packages/cli/README.md` }, { label: '@md2nativedocx/mcp', href: `${REPO}/blob/main/packages/mcp/README.md` }],
    ],
    [[CC0, { label: 'docs/compliance/legal.md', href: `${DOCS}/legal.md` }], [], [IT_SECURITY, SECURITY], []],
    [[], [{ label: 'docs/coverage.md', href: `${REPO}/blob/main/docs/coverage.md` }], [ISSUES]],
  ],
};

/** @type {TextPage} */
export const PRIVACY = {
  id: 'privacy',
  path: { en: 'privacy/', fr: 'fr/confidentialite/', de: 'de/datenschutz/', es: 'es/privacidad/', ru: 'ru/privacy/', zh: 'zh/privacy/', ar: 'ar/privacy/' },
  text: /** @type {Record<Language, TextPageText>} */ (policyTextOf('privacy')),
  updated: '2026-12-27',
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
    [[HISTORY], [EMAIL, { label: 'CNIL', href: 'https://www.cnil.fr/' }], [EMAIL, ISSUES]],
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
export const LEGAL = {
  id: 'legal',
  path: { en: 'legal/', fr: 'fr/mentions-legales/', de: 'de/impressum/', es: 'es/aviso-legal/', ru: 'ru/legal/', zh: 'zh/legal/', ar: 'ar/legal/' },
  text: /** @type {Record<Language, TextPageText>} */ (policyTextOf('legal')),
  updated: '2026-12-27',
  references: [
    [[STUDIO], [], [], [], [EMAIL]],
    [[{ label: 'GitHub Support', href: 'https://support.github.com/' }]],
    [[CC0], []],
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
export const TEXT_PAGES = [COMMITMENTS, ENTERPRISE, PRIVACY, TERMS, LEGAL, SUPPORT];

export { LANGUAGES };
