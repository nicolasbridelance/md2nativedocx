/* global Office Word */
/**
 * The "Coller du MD" pane (ADR 0008): the Markdown on the clipboard, diagrams included, inserted at the
 * cursor as Word content with native shapes, SmartArt and charts.
 *
 * Opened by its ribbon button, the pane has the focus, so it reads the clipboard as soon as it loads
 * (spike 1, docs/adr/spikes/spike-word-addin/spike.md); a ribbon function command could not. When the
 * clipboard cannot be read (permission refused, pane opened from the Add-ins menu), the person pastes into
 * a text area instead.
 *
 * The conversion is the browser converter's (packages/web/src/worker.mjs: pandoc.wasm, the core and the
 * CLI's post-processing, in a worker served next to this pane); the `.docx` it writes becomes the flat OPC
 * document `insertOoxml()` takes (flat-opc.mjs). Diagrams are sized for the text area of the section the
 * selection is in (page-extent.mjs), not for the bundled reference.docx's page, and body text and captions
 * take the document's own Normal and Caption styles (destination-styles.mjs). Nothing leaves the computer.
 */

import { openZip } from '../../web/src/zip.mjs';
import { flatOpcFromPackage } from './flat-opc.mjs';
import { withDestinationStyles } from './destination-styles.mjs';
import { drawingExtentFromPageSetup } from './page-extent.mjs';

const fr = {
  intro: 'Colle le Markdown du presse-papiers à la place de la sélection, avec ses schémas Mermaid et PlantUML en formes Word modifiables.',
  paste: 'Coller le presse-papiers',
  manualLabel: 'Le presse-papiers n’est pas lisible ici : collez le Markdown dans cette zone (Ctrl+V).',
  empty: 'Le presse-papiers ne contient pas de texte.',
  converting: 'Conversion…',
  diagrams: (done, total) => `Schémas : ${done} sur ${total}…`,
  inserting: 'Insertion dans le document…',
  done: (n) => (n === 0 ? 'Collé.' : n === 1 ? 'Collé, avec 1 schéma.' : `Collé, avec ${n} schémas.`),
  failed: (message) => `Échec : ${message}`,
  engineDownload: (done, total) => `Moteur de conversion : ${done} sur ${total} Mo téléchargés (une seule fois).`,
  engineCache: 'Chargement du moteur de conversion…',
  engineVerify: 'Vérification du moteur de conversion…',
  engineCompile: 'Préparation du moteur de conversion…',
  engineReady: (version) => `Pandoc ${version}, dans Word : rien n’est envoyé nulle part.`,
  engineFailed: (message) => `Le moteur de conversion n’a pas pu démarrer : ${message}`,
};
const en = {
  intro: 'Pastes the Markdown on the clipboard in place of the selection, its Mermaid and PlantUML diagrams as editable Word shapes.',
  paste: 'Paste the clipboard',
  manualLabel: 'The clipboard cannot be read here: paste the Markdown into this box (Ctrl+V).',
  empty: 'The clipboard holds no text.',
  converting: 'Converting…',
  diagrams: (done, total) => `Diagrams: ${done} of ${total}…`,
  inserting: 'Inserting into the document…',
  done: (n) => (n === 0 ? 'Pasted.' : n === 1 ? 'Pasted, with 1 diagram.' : `Pasted, with ${n} diagrams.`),
  failed: (message) => `Failed: ${message}`,
  engineDownload: (done, total) => `Conversion engine: ${done} of ${total} MB downloaded (only once).`,
  engineCache: 'Loading the conversion engine…',
  engineVerify: 'Checking the conversion engine…',
  engineCompile: 'Preparing the conversion engine…',
  engineReady: (version) => `Pandoc ${version}, inside Word: nothing is sent anywhere.`,
  engineFailed: (message) => `The conversion engine could not start: ${message}`,
};

class ConversionError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'ConversionError';
  }
}

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const mb = (bytes) => (bytes / 1e6).toFixed(1);

// The converter's worker, at the root of the site this pane is served under (/word/).
const worker = new Worker(new URL('../worker.js', document.baseURI), { type: 'module' });
/** @type {Map<number, { resolve: (r: any) => void, reject: (e: Error) => void, total?: number }>} */
const pending = new Map();
let nextId = 1;
let t = fr;

function setStatus(text, error = false) {
  $('status').textContent = text;
  $('status').classList.toggle('error', error);
}

worker.onmessage = (event) => {
  const m = event.data;
  if (m.type === 'engine') {
    const engine = $('engine');
    if (m.phase === 'download') engine.textContent = t.engineDownload(mb(m.loaded), mb(m.total));
    else if (m.phase === 'cache') engine.textContent = t.engineCache;
    else if (m.phase === 'verify') engine.textContent = t.engineVerify;
    else if (m.phase === 'compile') engine.textContent = t.engineCompile;
    else if (m.phase === 'ready') engine.textContent = t.engineReady(m.pandocVersion);
  } else if (m.type === 'engine-failed') {
    $('engine').textContent = t.engineFailed(m.message);
  } else if (m.type === 'progress') {
    if (m.step === 'diagrams' && m.total) setStatus(t.diagrams(m.done, m.total));
  } else if (m.type === 'done' || m.type === 'failed') {
    const job = pending.get(m.id);
    if (!job) return;
    pending.delete(m.id);
    if (m.type === 'done') job.resolve(m);
    else job.reject(new ConversionError(m.message));
  }
};
worker.onerror = (event) => {
  // The worker itself failed to load or crashed: every waiting conversion fails with its message.
  for (const job of pending.values()) job.reject(new ConversionError(event.message || 'worker error'));
  pending.clear();
};

/**
 * @param {string} markdown
 * @param {{ cx: number, cy: number } | null} drawingExtent
 * @returns {Promise<{ document: Uint8Array, warnings: string[], diagrams: number }>}
 */
function convert(markdown, drawingExtent) {
  const id = nextId++;
  // No "Copy for Word" form: the pane inserts the .docx itself.
  const options = { format: 'docx', clipboardCopy: false, ...(drawingExtent ? { drawingExtent } : {}) };
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker.postMessage({ type: 'convert', id, markdown, options });
  });
}

/**
 * The text area of the section the selection is in (its narrowest column when it has several), in EMU. Word's page setup needs WordApiDesktop 1.3
 * (current Word for Windows and Mac); elsewhere the core's default applies, the bundled reference.docx's
 * Letter page, and a diagram may run past narrower margins. The selection's own `getOoxml()` is no help: it
 * carries a default Letter `w:sectPr`, not the section's (spike 2 output, 2026-12-02).
 * @returns {Promise<{ cx: number, cy: number } | null>}
 */
async function sectionDrawingExtent() {
  if (!Office.context.requirements.isSetSupported('WordApiDesktop', '1.3')) return null;
  return Word.run(async (context) => {
    const page = context.document.getSelection().sections.getFirst().pageSetup;
    page.load('pageWidth,pageHeight,leftMargin,rightMargin,topMargin,bottomMargin,gutter,gutterPosition');
    const columns = page.textColumns.load('items/width');
    await context.sync();
    return drawingExtentFromPageSetup(page, columns.items.map((column) => column.width));
  });
}

let busy = false;

/** Converts `markdown` and puts it in place of the selection. */
async function pasteMarkdown(markdown) {
  if (busy) return;
  busy = true;
  /** @type {HTMLButtonElement} */ ($('paste')).disabled = true;
  $('warnings').hidden = true;
  try {
    setStatus(t.converting);
    const result = await convert(markdown, await sectionDrawingExtent());
    setStatus(t.inserting);
    const archive = await openZip(result.document);
    const flat = flatOpcFromPackage(withDestinationStyles(archive.pkg), archive.bytes);
    await Word.run(async (context) => {
      context.document.getSelection().insertOoxml(flat, Word.InsertLocation.replace);
      await context.sync();
    });
    setStatus(t.done(result.diagrams));
    showWarnings(result.warnings);
  } catch (err) {
    setStatus(t.failed(err instanceof Error ? err.message : String(err)), true);
  } finally {
    busy = false;
    /** @type {HTMLButtonElement} */ ($('paste')).disabled = false;
  }
}

/** @param {string[]} warnings */
function showWarnings(warnings) {
  const list = $('warnings');
  list.replaceChildren(...warnings.map((w) => Object.assign(document.createElement('li'), { textContent: w })));
  list.hidden = warnings.length === 0;
}

/** Reads the clipboard; when it cannot, offers the text area instead. */
async function pasteClipboard() {
  let text;
  try {
    text = await navigator.clipboard.readText();
  } catch {
    // Permission refused or no focus (pane opened from the Add-ins menu): the manual paste box takes over.
    $('manual').hidden = false;
    $('manual-text').focus();
    return;
  }
  if (!text.trim()) {
    setStatus(t.empty);
    return;
  }
  await pasteMarkdown(text);
}

Office.onReady(() => {
  t = (Office.context.displayLanguage ?? '').toLowerCase().startsWith('fr') ? fr : en;
  document.documentElement.lang = t === fr ? 'fr' : 'en';
  $('intro').textContent = t.intro;
  $('paste').textContent = t.paste;
  $('manual-label').textContent = t.manualLabel;
  $('paste').addEventListener('click', () => void pasteClipboard());
  $('manual-text').addEventListener('paste', (event) => {
    const text = event.clipboardData?.getData('text/plain') ?? '';
    event.preventDefault(); // the text goes into the document, not into the box
    if (text.trim()) void pasteMarkdown(text);
  });
  /** @type {HTMLButtonElement} */ ($('paste')).disabled = false;
  worker.postMessage({ type: 'start' });
  void pasteClipboard();
});
