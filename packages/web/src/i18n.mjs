/**
 * The site's languages, the six of the VS Code extension, and Arabic, written right to left. Each one's words live in its own file under
 * src/lang/ (the texts every page shares, each page's own, each page's example, each tool page's, the text pages'); every
 * page exists in every language at its own address (site-pages.mjs, tools.mjs). The build writes the texts
 * into the HTML, and main.mjs uses the rest for what it shows while it works.
 */

import * as en from './lang/en.mjs';
import * as fr from './lang/fr.mjs';
import * as de from './lang/de.mjs';
import * as es from './lang/es.mjs';
import * as ru from './lang/ru.mjs';
import * as zh from './lang/zh.mjs';
import * as ar from './lang/ar.mjs';

/** @typedef {'en' | 'fr' | 'de' | 'es' | 'ru' | 'zh' | 'ar'} Language */

/** English first: it is the x-default, the home page at the site's root, and what crawlers read. @type {Language[]} */
export const LANGUAGES = ['en', 'fr', 'de', 'es', 'ru', 'zh', 'ar'];

/**
 * How each language is written in the page: its BCP 47 tag (<html lang>, hreflang), its own name for the
 * language menu, its Open Graph locale and its direction (<html dir>). Chinese is Simplified, as in the extension
 * (zh-cn). Arabic is Modern Standard Arabic, the tag without a region, and the only language read right to left.
 * @type {Record<Language, { tag: string, name: string, ogLocale: string, dir: 'ltr' | 'rtl' }>}
 */
export const LANGUAGE_INFO = {
  en: { tag: 'en', name: 'English', ogLocale: 'en_US', dir: 'ltr' },
  fr: { tag: 'fr', name: 'Français', ogLocale: 'fr_FR', dir: 'ltr' },
  de: { tag: 'de', name: 'Deutsch', ogLocale: 'de_DE', dir: 'ltr' },
  es: { tag: 'es', name: 'Español', ogLocale: 'es_ES', dir: 'ltr' },
  ru: { tag: 'ru', name: 'Русский', ogLocale: 'ru_RU', dir: 'ltr' },
  zh: { tag: 'zh-CN', name: '简体中文', ogLocale: 'zh_CN', dir: 'ltr' },
  ar: { tag: 'ar', name: 'العربية', ogLocale: 'ar_AR', dir: 'rtl' },
};

const FILES = { en, fr, de, es, ru, zh, ar };

/** @type {Record<Language, import('./lang/en.mjs').Messages>} */
export const MESSAGES = { en: en.messages, fr: fr.messages, de: de.messages, es: es.messages, ru: ru.messages, zh: zh.messages, ar: ar.messages };

/**
 * One page's own text in every language.
 * @param {string} id A page id (site-pages.mjs).
 * @returns {Record<Language, Record<string, string>>}
 */
export function pageTextOf(id) {
  return /** @type {Record<Language, Record<string, string>>} */ (Object.fromEntries(LANGUAGES.map((l) => [l, FILES[l].pageText[/** @type {keyof typeof en.pageText} */ (id)]])));
}

/**
 * One tool page's own text in every language.
 * @param {string} id A tool id (tools.mjs).
 * @returns {Record<Language, import('./tools.mjs').ToolText>}
 */
export function toolTextOf(id) {
  return /** @type {Record<Language, import('./tools.mjs').ToolText>} */ (Object.fromEntries(LANGUAGES.map((l) => [l, FILES[l].toolText[/** @type {keyof typeof en.toolText} */ (id)]])));
}

/**
 * The commitments page's text in every language.
 * @returns {Record<Language, import('./text-pages.mjs').TextPageText>}
 */
export function commitmentsTextOf() {
  return /** @type {Record<Language, import('./text-pages.mjs').TextPageText>} */ (Object.fromEntries(LANGUAGES.map((l) => [l, FILES[l].commitmentsText])));
}

/**
 * One text page's text in every language: the enterprise page, the privacy policy, the terms of use, the legal notice or the support page.
 * @param {'enterprise' | 'privacy' | 'terms' | 'legal' | 'support'} id
 * @returns {Record<Language, import('./text-pages.mjs').TextPageText>}
 */
export function policyTextOf(id) {
  return /** @type {Record<Language, import('./text-pages.mjs').TextPageText>} */ (Object.fromEntries(LANGUAGES.map((l) => [l, FILES[l].policyText[id]])));
}

/**
 * One page's example in every language.
 * @param {string} id A page id (site-pages.mjs).
 * @returns {Record<Language, string>}
 */
export function examplesOf(id) {
  return /** @type {Record<Language, string>} */ (Object.fromEntries(LANGUAGES.map((l) => [l, FILES[l].examples[/** @type {keyof typeof en.examples} */ (id)]])));
}

/**
 * One of the home page's own examples, loaded by a "Try it" button (home-showcase.mjs), in every language.
 * @param {'shapes' | 'smartart' | 'charts' | 'pandoc' | 'document'} id
 * @returns {Record<Language, string>}
 */
export function tryExamplesOf(id) {
  return /** @type {Record<Language, string>} */ (Object.fromEntries(LANGUAGES.map((l) => [l, FILES[l].tryExamples[id]])));
}

/**
 * The labels of the draw.io → Word page's example (drawio-example.mjs) in one language.
 * @param {Language} lang
 * @returns {import('./lang/en.mjs').DrawioExample}
 */
export function drawioExampleOf(lang) {
  return FILES[lang].drawioExample;
}

/**
 * The home page's showcase text (home-showcase.mjs) in one language.
 * @param {Language} lang
 * @returns {import('./lang/en.mjs').HomeText}
 */
export function homeTextOf(lang) {
  return FILES[lang].homeText;
}

/**
 * The site's language for a browser's language tag, or null when it has none of the seven. Chinese
 * means Simplified Chinese: a reader asking for Traditional (zh-TW, zh-HK, zh-Hant) is not sent to it.
 * @param {string} tag e.g. `de-AT`, `zh-Hans-CN`
 * @returns {Language | null}
 */
export function languageOfTag(tag) {
  const parts = String(tag).toLowerCase().split('-');
  const base = parts[0];
  if (base === 'zh') return parts.some((p) => p === 'hant' || p === 'tw' || p === 'hk' || p === 'mo') ? null : 'zh';
  return LANGUAGES.find((l) => l === base) ?? null;
}

/** The browser's preferred language among the site's. */
export function preferredLanguage() {
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of languages) {
    const lang = languageOfTag(tag);
    if (lang) return lang;
  }
  return 'en';
}
