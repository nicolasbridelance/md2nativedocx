/**
 * "Load an example" on the pages whose example is Mermaid in Word, PowerPoint or PDF: each click draws another of six
 * colourful sample documents, which together use every Mermaid type the engine draws, and none comes back before
 * the person has seen them all. The documents are in each language's file (src/lang/samples/); the other pages
 * (.odt, PlantUML) keep their own example, the one thing they announce.
 */

import { LANGUAGES } from './i18n.mjs';
import * as en from './lang/samples/en.mjs';
import * as fr from './lang/samples/fr.mjs';
import * as de from './lang/samples/de.mjs';
import * as es from './lang/samples/es.mjs';
import * as ru from './lang/samples/ru.mjs';
import * as zh from './lang/samples/zh.mjs';
import * as ar from './lang/samples/ar.mjs';

const FILES = { en, fr, de, es, ru, zh, ar };

/** The sample documents in each language, in the same order everywhere. @type {Record<import('./i18n.mjs').Language, string[]>} */
export const SAMPLES = /** @type {Record<import('./i18n.mjs').Language, string[]>} */ (Object.fromEntries(LANGUAGES.map((l) => [l, FILES[l].samples])));

/** The pages (site-pages.mjs ids) whose "Load an example" draws a sample document. */
export const SAMPLE_PAGES = ['markdown-to-word', 'mermaid-to-word', 'mermaid-to-powerpoint', 'markdown-to-pdf'];

/**
 * The next sample to show, and what is left to draw after it. The documents not yet shown are drawn in a random
 * order; once all are seen a new round starts with all of them, never opening on the one just shown.
 * @param {number[]} left Indexes not shown yet in this round (anything else, such as a stored value gone stale, starts a new round).
 * @param {number} count How many samples there are.
 * @param {number | null} last The index shown last, if any.
 * @param {() => number} [random] A number in [0, 1), Math.random by default.
 * @returns {{ index: number, left: number[] }}
 */
export function drawSample(left, count, last, random = Math.random) {
  let pool = left.filter((i, at) => Number.isInteger(i) && i >= 0 && i < count && left.indexOf(i) === at);
  // A new round holds them all; only its first draw avoids the one just shown.
  const fresh = pool.length === 0;
  if (fresh) pool = [...Array(count).keys()];
  const candidates = fresh && count > 1 ? pool.filter((i) => i !== last) : pool;
  const index = /** @type {number} */ (candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))]);
  return { index, left: pool.filter((i) => i !== index) };
}
