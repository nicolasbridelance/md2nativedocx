/**
 * The plugin's languages: the six of the site and the VS Code extension, each one's words in its own file under
 * src/lang/. The plugin speaks the language Obsidian is set to, and English when Obsidian's is not one of them.
 */

import * as en from './lang/en.mjs';
import * as fr from './lang/fr.mjs';
import * as de from './lang/de.mjs';
import * as es from './lang/es.mjs';
import * as ru from './lang/ru.mjs';
import * as zh from './lang/zh.mjs';

/** @typedef {'en' | 'fr' | 'de' | 'es' | 'ru' | 'zh'} Language */

/** @type {Record<Language, import('./lang/en.mjs').Messages>} */
export const MESSAGES = { en: en.messages, fr: fr.messages, de: de.messages, es: es.messages, ru: ru.messages, zh: zh.messages };

/**
 * The plugin's language for Obsidian's: `fr`, `de-AT` and the like by their first part; Chinese only when it is
 * Simplified (Obsidian's `zh`), since Traditional (`zh-TW`) readers are better served by English than by the
 * other script; anything else, and no setting at all, English.
 * @param {string | null | undefined} obsidianLanguage Obsidian's language code, as `getLanguage()` gives it.
 * @returns {Language}
 */
export function pluginLanguage(obsidianLanguage) {
  const code = (obsidianLanguage ?? '').toLowerCase();
  if (code === 'zh' || code === 'zh-cn' || code === 'zh-hans') return 'zh';
  const base = code.split('-')[0];
  return base === 'fr' || base === 'de' || base === 'es' || base === 'ru' ? base : 'en';
}
