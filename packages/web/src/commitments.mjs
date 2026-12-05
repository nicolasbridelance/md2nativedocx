/**
 * The site's commitments page: what the project checks before anything ships, the standards it reads and
 * writes, what it never puts in a document, and what happens when something is wrong. One page in every
 * language, written by scripts/build.mjs from src/commitments.html; its words are in src/lang/
 * (commitmentsText), next to the converter's.
 *
 * Every sentence there is a promise the code and CI keep today (AGENTS.md, TESTING.md): a commitment the
 * project stops keeping comes off this page in the same change.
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

/** @type {{ id: 'commitments', path: Record<Language, string>, text: Record<Language, CommitmentsText> }} */
export const COMMITMENTS = {
  id: 'commitments',
  path: { en: 'commitments/', fr: 'fr/engagements/', de: 'de/grundsaetze/', es: 'es/compromisos/', ru: 'ru/commitments/', zh: 'zh/commitments/' },
  text: /** @type {Record<Language, CommitmentsText>} */ (commitmentsTextOf()),
};

export { LANGUAGES };
