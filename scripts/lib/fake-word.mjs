/**
 * Just enough of Office.js for the Word add-in's pane to run in a plain browser: a document that can be read, and
 * that takes an insertion or, protected, refuses it. For looking at the pane (ui-judge.mjs), not for testing what it
 * does to a document: only a real Word says that (TESTING.md).
 */

import { readFileSync } from 'node:fs';
import { flatOpcFromPackage } from '../../packages/word-addin/src/flat-opc.mjs';
import { openZip } from '../../packages/web/src/zip.mjs';

/** Where the pane loads Office.js from, to be answered with {@link fakeOfficeScript}. */
export const OFFICE_URL = 'https://appsforoffice.microsoft.com/*';

/**
 * @param {string} docx The document open in this Word.
 * @param {{ lang: string, isProtected?: boolean }} options `lang`: Word's display language.
 * @returns {Promise<string>} The script that stands for Office.js.
 */
export async function fakeOfficeScript(docx, options) {
  const { pkg, bytes } = await openZip(new Uint8Array(readFileSync(docx)));
  return `(${install})(${JSON.stringify({ ...options, ooxml: flatOpcFromPackage(pkg, bytes) })});`;
}

/** Runs in the page. */
function install({ lang, isProtected, ooxml }) {
  let refused = false;
  // What the pane reads, by property name, wherever it is in Word's object model; the rest is another such object.
  const values = {
    type: 'MainDoc', isNullObject: true, isEmpty: false, items: [], text: 'Text', protectionType: isProtected ? 'AllowOnlyReading' : 'NoProtection',
    pageWidth: 595, pageHeight: 842, leftMargin: 71, rightMargin: 71, topMargin: 71, bottomMargin: 71, gutter: 0, gutterPosition: 'Left',
    getOoxml: () => ({ value: ooxml }),
    insertOoxml: () => {
      refused = !!isProtected;
      return any;
    },
    sync: async () => {
      if (!refused) return;
      refused = false;
      throw Object.assign(new Error('GeneralException'), { code: 'GeneralException' });
    },
  };
  const any = new Proxy(() => {}, {
    get: (_, name) => (typeof name === 'symbol' || name === 'then' ? undefined : Object.hasOwn(values, name) ? values[name] : any),
    apply: () => any,
  });
  const run = async (...args) => args.at(-1)(any);
  window.Word = new Proxy({}, { get: (_, name) => (name === 'run' ? run : any) });
  window.Office = {
    onReady: (ready) => void addEventListener('DOMContentLoaded', () => ready()),
    actions: { associate() {} },
    addin: { showAsTaskpane: async () => {}, hide: async () => {} },
    EventType: {},
    PlatformType: { OfficeOnline: 'OfficeOnline' },
    context: {
      displayLanguage: lang, contentLanguage: lang, platform: 'PC', diagnostics: { host: 'Word', platform: 'PC', version: '16.0' },
      // No event on paragraphs (WordApi 1.6): nothing changes in this document.
      requirements: { isSetSupported: (set, version = '1.1') => (set === 'WordApi' || set === 'WordApiDesktop') && Number(version) <= 1.4 },
      document: { url: 'C:\\Documents\\Report.docx', addHandlerAsync() {} },
      ui: { openBrowserWindow: (url) => window.open(url) },
    },
  };
}
