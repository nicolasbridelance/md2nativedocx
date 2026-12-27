/**
 * The example each page loads (site-pages.mjs), in each language: it produces what that page announces.
 * The examples themselves are in each language's file (src/lang/). The draw.io page has none here: its example is a
 * file, not a text (drawio-example.mjs).
 */
import { examplesOf } from './i18n.mjs';
import { PAGES } from './site-pages.mjs';

/** Keyed by page id (site-pages.mjs), then by language. */
export const EXAMPLES = Object.fromEntries(PAGES.filter((page) => page.source !== 'drawio').map((page) => [page.id, examplesOf(page.id)]));
