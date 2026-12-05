/**
 * The script of a tool page (VS Code extension, Word add-in) and of the commitments page: only the top
 * bar's language menu. No engine, no worker: these pages convert nothing.
 */

import { languageOfTag } from './i18n.mjs';
import { setUpLanguageMenu } from './site-nav.mjs';

setUpLanguageMenu(languageOfTag(document.documentElement.lang) ?? 'en');
