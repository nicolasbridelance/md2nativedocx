/**
 * The document language: the BCP 47 tag Pandoc writes as the document's default language, which Word checks
 * spelling and grammar in. Shared by `convert()` and the browser converter, which also serves the Word add-in.
 *
 * A tag without a region is completed with its likely one (`fr` → `fr-FR`, `zh` → `zh-CN`, `zh-Hant` →
 * `zh-TW`): Word reads `zh` as English (LanguageID 1033, checked in Word 16.0.20625 on 2026-12-05), and
 * VS Code and some browsers give exactly such tags. A tag that has a region is kept as written, only its case
 * normalised.
 */

/** Letters and digits, hyphen-separated, as Office, VS Code and browsers give them. */
const LANGUAGE_TAG = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$/;

/**
 * The tag to write for `value`, or `undefined` when `value` is not a language tag.
 * @param {unknown} value
 * @returns {string | undefined}
 */
export function documentLanguageTag(value) {
  if (typeof value !== 'string') return undefined;
  const tag = value.trim();
  if (!LANGUAGE_TAG.test(tag)) return undefined;
  let locale;
  try {
    locale = new Intl.Locale(tag);
  } catch {
    // Well formed for the pattern, not for BCP 47 (`en-a`): not a tag.
    return undefined;
  }
  if (locale.region) return locale.toString();
  const likely = locale.maximize();
  return likely.region ? `${likely.language}-${likely.region}` : locale.toString();
}

/**
 * Languages written right to left in their usual script (BCP 47 primary subtags, lower case): Arabic and its
 * spoken varieties, Hebrew (with `iw`, its former code), Yiddish (with `ji`), Persian and Dari, Urdu, Pashto,
 * Sindhi, Uyghur, Dhivehi, Central Kurdish, Syriac, Kashmiri, Western Punjabi, Baluchi, Mazanderani, Gilaki,
 * Northern Luri, N'Ko. `packages/pandoc-filter/md2nativedocx.lua` holds the same list (`RTL_LANGUAGES`), so the
 * live preview and the document agree: keep the two in step (a test compares them).
 */
export const RTL_LANGUAGES = Object.freeze([
  'ar', 'arz', 'ary', 'aeb', 'arq', 'apc', 'acm', 'ajp', 'he', 'iw', 'yi', 'ji', 'fa', 'prs', 'ur', 'ps', 'sd', 'ug',
  'dv', 'ckb', 'syr', 'ks', 'pnb', 'bal', 'mzn', 'glk', 'lrc', 'nqo',
]);

/** Scripts written right to left (ISO 15924, lower case), for a tag that names its script; `RTL_SCRIPTS` in the Lua filter. */
export const RTL_SCRIPTS = Object.freeze(['arab', 'hebr', 'syrc', 'thaa', 'nkoo', 'adlm', 'rohg', 'mand', 'samr']);

/**
 * Whether a document whose `lang:` is `value` reads right to left: the tag's script when it names one
 * (`az-Arab` yes, `ar-Latn` no), else its language. Only the language the Markdown itself declares is meant
 * here, never a default the tool supplies: a document in English opened in an Arabic browser stays left to right.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isRightToLeftLanguage(value) {
  if (typeof value !== 'string') return false;
  const [language = '', second = ''] = value.trim().toLowerCase().split(/[-_]/);
  if (!/^[a-z]{2,3}$/.test(language)) return false;
  if (/^[a-z]{4}$/.test(second)) return RTL_SCRIPTS.includes(second);
  return RTL_LANGUAGES.includes(language);
}
