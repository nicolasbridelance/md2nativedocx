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
