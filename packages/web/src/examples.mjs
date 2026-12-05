/**
 * The example each page loads (site-pages.mjs), in each language: it produces what that page announces.
 * The examples themselves are in each language's file (src/lang/).
 */
import { examplesOf } from './i18n.mjs';
import { PAGES } from './site-pages.mjs';

/** Keyed by page id (site-pages.mjs), then by language. */
export const EXAMPLES = Object.fromEntries(PAGES.map((page) => [page.id, examplesOf(page.id)]));
