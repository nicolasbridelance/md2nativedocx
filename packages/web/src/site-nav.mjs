/**
 * What every page of the site does with its top bar, converter or tool page alike: remember the language
 * picked in the language menu, send a reader of another language from an English page to its twin, and
 * close the menu as menus close.
 */

import { preferredLanguage } from './i18n.mjs';

/** Per-viewer conveniences in localStorage (a draft per page, the options, the language picked). */
export const store = {
  /** @param {string} key */
  get(key) {
    try {
      return localStorage.getItem(`md2nativedocx.${key}`);
    } catch {
      return null; // storage blocked (private window, site data off): the page works without it
    }
  },
  /** @param {string} key @param {string} value */
  set(key, value) {
    try {
      localStorage.setItem(`md2nativedocx.${key}`, value);
    } catch {
      // same as above: nothing is remembered, nothing breaks
    }
  },
};

/**
 * Wires the language menu the build wrote (`#lang-menu`) and redirects when the reader wants another
 * language than this English page's.
 * @param {string} lang The page's language (site-pages.mjs Language).
 * @returns {boolean} true when the page is being left for its twin in another language.
 */
export function setUpLanguageMenu(lang) {
  const menu = /** @type {HTMLDetailsElement} */ (document.getElementById('lang-menu'));
  /** This page in each language. @type {Map<string, HTMLAnchorElement>} */
  const links = new Map(
    /** @type {HTMLAnchorElement[]} */ ([...menu.querySelectorAll('a[data-lang]')]).map((a) => [a.dataset.lang ?? '', a]),
  );

  // A reader of another language landing on an English page goes to its twin in that language: someone who
  // picked it on this site before, or whose browser asks for it and who has not picked a language here yet.
  // Only from English, so a link in any other language shared with anyone stays in that language, and a
  // crawler (which reads in English) never sees a page redirect.
  const picked = store.get('lang');
  const wanted = picked !== null && links.has(picked) ? picked : preferredLanguage();
  const redirecting = lang === 'en' && wanted !== 'en';
  if (redirecting) location.replace(/** @type {HTMLAnchorElement} */ (links.get(wanted)).href);
  for (const [code, link] of links) link.addEventListener('click', () => store.set('lang', code));

  // The menu closes as menus do: Escape, or a click anywhere else.
  menu.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menu.open) return;
    menu.open = false;
    menu.querySelector('summary')?.focus();
  });
  document.addEventListener('click', (event) => {
    if (menu.open && !menu.contains(/** @type {Node} */ (event.target))) menu.open = false;
  });
  return redirecting;
}
