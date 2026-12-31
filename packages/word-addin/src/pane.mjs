/* global Office Word */
/**
 * The add-in's pane (ADR 0008, UX_SPEC Part 2) and its shared runtime (UX_SPEC §2.13, lot 3): one page,
 * loaded once and kept, that every ribbon button, the right-click item and the keyboard shortcuts reach as
 * a command (manifest.xml, shortcuts.json; `COMMANDS` below). A command shows the pane, which gives it the
 * focus and with it the clipboard (spike 5), then picks the view and acts:
 *
 *   - `paste`: Paste Markdown, in place of the selection taken at that moment. Only this command pastes on
 *     its own (D4): not Settings, the Add-ins menu, Word reloading the pane.
 *   - `copy`: Copy as Markdown, from the ribbon or the right-click menu (D5): the selection to Markdown
 *     (Word → Markdown, ADR 0014, `packages/cli/src/word/word-markdown.mjs` in the same worker), then to the
 *     clipboard.
 *   - `cut`: Cut as Markdown: the same, then the selection is removed from the document, only once the
 *     Markdown is on the clipboard.
 *   - `save`: Save as .md, from the ".md file" menu: the whole document to Markdown, then to a file the
 *     person chooses in the system's Save As dialog (a download where the pane has none). It waits for its
 *     button: the dialog needs a click.
 *   - `open`, `insert`: a .md file opened in a new document, or inserted at the cursor.
 *   - `settings`: diagram options and the pane's appearance (§2.8, D9).
 *
 * A diagram selected in Word can be opened in the diagram editor (diagram-editor.mjs, UX_SPEC §2.16): its Mermaid
 * or PlantUML text, kept in the document when it was pasted (ADR 0016), and the button that draws it again in place.
 *
 * The pane has one section per direction, each named by it and with one gesture (UX_SPEC §2.4): Markdown →
 * Word, a box that takes a paste (Ctrl+V) or a dropped .md file and puts it at the cursor; Word → Markdown,
 * the whole document's Markdown beside the page (D11), the cursor's line marked and kept in view, a click
 * on a line taking Word's cursor to its paragraph (live-map.mjs), with one "Copy all" button; the line typed in
 * follows the typing (live-edit.mjs), the whole is reconciled when the typing stops. Each action's
 * receipt (card, notes, feedback) sits under the section of its direction.
 *
 * Ctrl+Shift+Alt+V, C and X run paste, copy and cut. Started with the pane closed, a shortcut closes it
 * again when all went well and there is nothing to read, which gives the focus back to the document; when
 * there is something to say (a note, an error) the pane stays open.
 *
 * The conversion is the browser converter's (packages/web/src/worker.mjs: pandoc.wasm, the core and the
 * CLI's post-processing, in a worker served next to this pane); the `.docx` it writes becomes the flat OPC
 * document `insertOoxml()` takes (flat-opc.mjs). Diagrams are sized for the text area of the section the
 * selection is in (page-extent.mjs), and body text and captions take the document's own Normal and Caption
 * styles (destination-styles.mjs). Nothing leaves the computer.
 */

import { openZip } from '../../web/src/zip.mjs';
import { flatOpcFromPackage } from './flat-opc.mjs';
import { withFreshLists } from './fresh-lists.mjs';
import { createDiagramEditor } from './diagram-editor.mjs';
import { isStructuredHtml } from '../../cli/src/word/word-clipboard.mjs';
import { newSourceId, withSourceControls } from '../../cli/src/word/diagram-source.mjs';
import { holdsDrawing, withFreshDrawingIds, withParagraphLook, withRoomAfterDiagram } from './diagram-ooxml.mjs';
import { SourceStore, canKeepSources, selectedControl, selectedPlace, sourcePartsXml } from './diagram-store.mjs';
import { withDestinationStyles } from './destination-styles.mjs';
import { documentLanguage } from './destination-language.mjs';
import { drawingExtentFromPageSetup, drawingExtentInCell } from './page-extent.mjs';
import { ICON_STYLES, SMARTART_STYLES, THEMES, DEFAULTS, loadSettings, saveSettings } from './settings.mjs';
import { checkResult, markdownFileName, savedLine, summary, textFor, wayBackNotes } from './pane-text.mjs';
import { lineOfParagraph, mapParagraphs, paragraphOfLine } from './live-map.mjs';
import { exactLine, lineDelta, literalLines, splicedLine } from './live-edit.mjs';
import { feedbackIssueUrl } from '../../web/src/feedback-report.mjs';
import { BUILD_INFO } from '../../web/src/build-info.mjs';

/** Where "Help" leads: the converter's site, whose page explains the tool and links the manual. */
const HELP_URL = 'https://md2nativedocx.com/';
const ADDIN_VERSION = '0.1.0';

class ConversionError extends Error {
  /** @param {string} message @param {string} [reason] the engine's failure reason, when it is one */
  constructor(message, reason) {
    super(message);
    this.name = 'ConversionError';
    this.reason = reason;
  }
}

/**
 * Word content the way back would not read (ADR 0014), as the worker reported it: too large (`size`), the
 * person may then go on when `canOverride`; or refused for what it holds (`content`), with no way round.
 */
class RefusalError extends Error {
  /** @param {{ message: string, refusal: 'size' | 'content', size?: number, limit?: number, canOverride?: boolean, reason?: string }} m */
  constructor(m) {
    super(m.message);
    this.name = 'RefusalError';
    this.refusal = m.refusal;
    this.size = m.size ?? 0;
    this.limit = m.limit ?? 0;
    this.canOverride = m.canOverride === true;
  }
}

/** The selection is outside the document's body (header, footer, note, text box): no paste there (§2.10). */
class PlacementError extends Error {
  /** @param {string} bodyType Word.BodyType of the selection */
  constructor(bodyType) {
    super(`selection in a ${bodyType} body`);
    this.name = 'PlacementError';
  }
}

/**
 * Where a paste may go: the document's body and its table cells. Elsewhere Word refuses, and does so
 * before the insertion, at the page setup read (verified in Word 2026-12-04, cursor in a header).
 */
const PASTE_BODIES = new Set(['MainDoc', 'TableCell']);

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const mb = (bytes) => (bytes / 1e6).toFixed(0);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** @type {ReturnType<typeof textFor>} */
let t = textFor(undefined);
/** @type {import('./settings.mjs').Settings} */
let settings = { ...DEFAULTS };
const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return null; // storage blocked: settings and first-run flags hold for this pane only
  }
})();
const flag = {
  get: (name) => { try { return storage?.getItem(`md2nativedocx.word.${name}`) === '1'; } catch { return false; } },
  set: (name) => { try { storage?.setItem(`md2nativedocx.word.${name}`, '1'); } catch { /* not kept: shown again next time, harmless */ } },
};

// --- The converter's worker ---------------------------------------------------------------------------

// At the root of the site this pane is served under (/word/).
const worker = new Worker(new URL('../worker.js', document.baseURI), { type: 'module' });
/** @type {Map<number, { resolve: (r: any) => void, reject: (e: Error) => void }>} */
const pending = new Map();
let nextId = 1;
/** @type {{ ready: boolean, version?: string, failed?: { reason: string, message: string } }} */
const engine = { ready: false };
/** The action waiting on the engine, to show its first-use download in the card. */
let waiting = /** @type {null | import('./pane-text.mjs').Action} */ (null);

worker.onmessage = (event) => {
  const m = event.data;
  if (m.type === 'engine') {
    if (m.phase === 'download') {
      $('engine').textContent = t.engineFirst(mb(m.loaded), mb(m.total));
      if (waiting) showCard('busy', t.engineFirst(mb(m.loaded), mb(m.total)), { progress: m.loaded / m.total });
    } else if (m.phase === 'ready') {
      engine.ready = true;
      engine.version = m.pandocVersion;
      $('engine').textContent = t.engineReady(m.pandocVersion);
      scheduleLive();
      // Shown, the live block's first conversion warms the reading itself; hidden, nothing will before an action.
      if (!liveWanted()) warmUp(true);
    } else {
      $('engine').textContent = t.engineLoading;
    }
  } else if (m.type === 'engine-failed') {
    engine.failed = { reason: m.reason, message: m.message };
    $('engine').textContent = '';
    for (const job of pending.values()) job.reject(new ConversionError(m.message, m.reason));
    pending.clear();
  } else if (m.type === 'progress') {
    if (m.step === 'diagrams' && m.total && waiting) showCard('busy', t.progress(t.verbs[waiting].busy, m.done, m.total), { progress: m.done / m.total });
  } else if (m.type === 'done' || m.type === 'markdown' || m.type === 'diagram' || m.type === 'diagram-source' || m.type === 'word-check' || m.type === 'failed') {
    const job = pending.get(m.id);
    if (!job) return;
    pending.delete(m.id);
    if (m.type !== 'failed') job.resolve(m);
    else if (m.refusal) job.reject(new RefusalError(m));
    else job.reject(new ConversionError(m.message));
  }
};
worker.onerror = (event) => {
  // The worker itself failed to load or crashed: every waiting conversion fails with its message.
  for (const job of pending.values()) job.reject(new ConversionError(event.message || 'worker error'));
  pending.clear();
};

/**
 * One request to the worker, settled by its answer of the same id. A failed start is retried: the worker
 * forgets the failure on a new "start".
 * @param {Record<string, unknown>} message
 * @returns {Promise<any>}
 */
function ask(message) {
  if (engine.failed) {
    engine.failed = undefined;
    worker.postMessage({ type: 'start' });
  }
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker.postMessage({ ...message, id });
  });
}

/** How the settings ask for diagrams to be drawn. */
const drawOptions = () => ({ smartArt: settings.smartArt, smartArtStyle: settings.smartArtStyle, nativeCharts: settings.nativeCharts });

/**
 * @param {string} markdown
 * @param {{ cx: number, cy: number } | null} drawingExtent
 * @param {{ lang?: string, destinationLang?: string, markSources?: boolean, diagramSource?: boolean }} [language] A BCP 47
 *   tag: `lang` for a new document, unless the Markdown sets one; `destinationLang` for a paste, the destination
 *   document's, whatever the Markdown says (the engine's options of the same names). `markSources`: each diagram's
 *   text in the result's `sources`, marked in the document for insertAt. `diagramSource`: each diagram's text in the
 *   `.docx` itself, for a new document (ADR 0018). Neither: no text kept.
 * @returns {Promise<{ document: Uint8Array, warnings: string[], diagrams: number, sources?: string[], types: Record<string, number>, kinds?: import('./pane-text.mjs').DiagramKinds, ms: number }>}
 */
function convert(markdown, drawingExtent, language = {}) {
  const options = {
    format: 'docx',
    clipboardCopy: false, // the pane inserts the .docx itself
    ...drawOptions(),
    ...(language.markSources ? { markSources: true } : { diagramSource: Boolean(language.diagramSource) }),
    ...(drawingExtent ? { drawingExtent } : {}),
    ...(language.lang ? { lang: language.lang } : {}),
    ...(language.destinationLang ? { destinationLang: language.destinationLang } : {}),
  };
  return ask({ type: 'convert', markdown, options });
}

/**
 * Word content, as the flat OPC `getOoxml()` gives, to Markdown in the worker (word-markdown.mjs, under
 * ADR 0014's limits).
 * @param {string} flatOpc
 * @param {boolean} allowLarge The person chose to go on above the size asked about.
 * @param {boolean} [paragraphs] The live Markdown's reading of the whole document: also the text of each
 *   body paragraph, as Word counts them, and the sections read kept in the worker for its next reading.
 * @param {string[]} [sourceParts] The XML of the document's kept-source parts (`sourcePartsXml()`): each diagram then
 *   comes back as the text the document keeps for it (ADR 0018), brought up to date with what was changed in Word.
 * @param {boolean} [whole] With `sourceParts`, the whole document, not a passage: its language, header, footer and page
 *   number are written as front matter, and one it cannot say is counted (word-front-matter.mjs). `getOoxml()` gives the
 *   headers but not the document's properties: the language is its text's (destination-language.mjs).
 * @returns {Promise<{ markdown: string, report: import('../../cli/src/word/word-markdown.mjs').WordMarkdownReport, paragraphs?: string[], ms: number }>}
 */
function toMarkdown(flatOpc, allowLarge, paragraphs = false, sourceParts = undefined, whole = false) {
  return ask({ type: 'to-markdown', flatOpc, allowLarge, paragraphs, ...(sourceParts ? { sourceParts, whole, textLanguage: documentLanguage(flatOpc) } : {}) });
}

// --- Word ---------------------------------------------------------------------------------------------

/**
 * The selection as a flat OPC document, or null when nothing is selected. Read when the person clicks: the
 * content copied is what was selected then. With `track`, the selection itself is also kept, tracked, for
 * a cut to remove it later even if the person has clicked elsewhere in the meantime.
 *
 * A selection that covers the whole text of its last paragraph but stops before its paragraph mark (a
 * drag to the end of a line does) is read up to that mark: Word keeps a paragraph's properties in its mark,
 * and without it `getOoxml()` gives that paragraph as bare text (16.0.20625: the last item of a list lost
 * its bullet, a heading its level). A selection ending inside a paragraph's text is read as it is.
 *
 * A cut removes the selection as the person made it, not the range read: Word's own Cut of the same
 * selection leaves the last paragraph's mark, and so does this one.
 * @param {boolean} track
 * @returns {Promise<{ flatOpc: string, selection: Word.Range | null } | null>}
 */
async function selectionOoxml(track) {
  return Word.run(async (context) => {
    const selection = context.document.getSelection();
    const read = await rangeToRead(context, selection);
    if (read === null) return null;
    const ooxml = read.getOoxml();
    if (track) context.trackedObjects.add(selection);
    await context.sync();
    return { flatOpc: ooxml.value, selection: track ? selection : null };
  });
}

/**
 * The range to read for a selection (see selectionOoxml): null when it is collapsed, the selection up to
 * its last paragraph's mark when it covers that paragraph's whole text, else the selection itself. Without
 * WordApi 1.3 (isEmpty, compareLocationWith) the selection as it is.
 * @param {Word.RequestContext} context
 * @param {Word.Range} selection
 * @returns {Promise<Word.Range | null>}
 */
async function rangeToRead(context, selection) {
  if (!Office.context.requirements.isSetSupported('WordApi', '1.3')) return selection;
  selection.load('isEmpty');
  await context.sync();
  // Word throws GeneralException on getOoxml() of a collapsed selection (16.0.20625, see destinationLanguage).
  if (selection.isEmpty) return null;
  const last = selection.paragraphs.getLast();
  const relation = selection.compareLocationWith(last.getRange('Content'));
  await context.sync();
  return relation.value === 'Equal' || relation.value === 'ContainsEnd' ? selection.expandTo(last.getRange('Whole')) : selection;
}

/** Removes a tracked selection from the document (a cut), and stops tracking it. */
async function removeSelection(selection) {
  await Word.run(selection, async (context) => {
    selection.delete();
    context.trackedObjects.remove(selection);
    await context.sync();
  });
}

/**
 * The selection at the moment of the click, tracked so the content lands there even if the person clicks
 * elsewhere during the conversion (§2.4), and the place it gives a diagram ({@link placeOf}).
 * @returns {Promise<{ target: Word.Range, extent: { cx: number, cy: number } | null, pageKnown: boolean }>}
 */
async function captureTarget() {
  return Word.run(async (context) => {
    const target = context.document.getSelection();
    // Range.parentBody
    if (Office.context.requirements.isSetSupported('WordApi', '1.3')) {
      const body = target.parentBody.load('type');
      await context.sync();
      if (!PASTE_BODIES.has(body.type)) throw new PlacementError(body.type);
    }
    context.trackedObjects.add(target);
    return { target, ...(await placeOf(target, context)) };
  });
}

/**
 * The room a diagram has at `range`, in EMU: the text area of its section (its narrowest column when it has
 * several; in a table cell, the cell less its padding). The page setup needs WordApiDesktop 1.3 (current Word
 * for Windows and Mac); elsewhere the core's default applies, the bundled reference.docx's Letter page, and a
 * note says so (`pageKnown`). The cell needs WordApi 1.3.
 * @param {Word.Range} range
 * @param {Word.RequestContext} context
 * @returns {Promise<{ extent: { cx: number, cy: number } | null, pageKnown: boolean }>}
 */
async function placeOf(range, context) {
  let page = null;
  let columns = null;
  if (Office.context.requirements.isSetSupported('WordApiDesktop', '1.3')) {
    page = range.sections.getFirst().pageSetup;
    page.load('pageWidth,pageHeight,leftMargin,rightMargin,topMargin,bottomMargin,gutter,gutterPosition');
    columns = page.textColumns.load('items/width');
  }
  let cell = null;
  let padding = null;
  if (Office.context.requirements.isSetSupported('WordApi', '1.3')) {
    // The innermost cell when tables are nested: the one the drawing lands in.
    cell = range.parentTableCellOrNullObject.load('columnWidth');
    padding = { left: cell.getCellPadding(Word.CellPaddingLocation.left), right: cell.getCellPadding(Word.CellPaddingLocation.right) };
  }
  await context.sync();
  const pageExtent = page && columns ? drawingExtentFromPageSetup(page, columns.items.map((column) => column.width)) : null;
  const extent =
    cell && padding && !cell.isNullObject
      ? drawingExtentInCell(pageExtent, { width: cell.columnWidth, paddingLeft: padding.left.value, paddingRight: padding.right.value })
      : pageExtent;
  return { extent, pageKnown: pageExtent !== null };
}

/**
 * The language of the document `target` is in (`destination-language.mjs`), so the pasted content is in
 * it; Word's editing language when Word does not give the OOXML of `target`'s paragraph.
 * @param {Word.Range} target A tracked range.
 * @returns {Promise<string | undefined>}
 */
async function destinationLanguage(target) {
  try {
    const language = await Word.run(target, async (context) => {
      // Not target.getOoxml(): Word 16.0.20625 throws GeneralException for a collapsed selection.
      const ooxml = target.paragraphs.getFirst().getOoxml();
      await context.sync();
      return documentLanguage(ooxml.value);
    });
    return language ?? Office.context.contentLanguage;
  } catch {
    // The paragraph could not be read: the language Word types new text in instead.
    return Office.context.contentLanguage;
  }
}

/**
 * The converted `.docx` as what Word inserts, in the document's own styles.
 * @param {Uint8Array} docx
 * @param {(documentXml: string) => string} change What to change in its body.
 */
async function insertable(docx, change) {
  const archive = await openZip(docx);
  const pkg = withDestinationStyles(archive.pkg);
  const readText = (/** @type {string} */ name) => {
    const text = pkg.readText(name);
    if (name === 'word/document.xml') return withFreshDrawingIds(change(text));
    return name === 'word/numbering.xml' ? withFreshLists(text) : text;
  };
  return flatOpcFromPackage({ ...pkg, readText }, archive.bytes);
}

/** The diagrams' texts kept in this document (ADR 0016). */
const store = new SourceStore();
const keepsSources = () => settings.keepSources && canKeepSources();

/**
 * Puts the converted `.docx` in place of `target`, then the cursor after it, as a Ctrl+V does; with the texts
 * of its diagrams (`sources`), each in the document under the id its drawing's control has.
 * @param {Word.Range} target @param {Uint8Array} docx @param {string[]} [sources]
 */
async function insertAt(target, docx, sources = []) {
  const ids = sources.map(newSourceId);
  const flat = await insertable(docx, (xml) => withRoomAfterDiagram(withSourceControls(xml, (key) => ids[Number(key)])));
  await Word.run(target, async (context) => {
    sources.forEach((source, i) => store.add(context, ids[i], source));
    const inserted = target.insertOoxml(flat, Word.InsertLocation.replace);
    inserted.select(Word.SelectionMode.end);
    context.trackedObjects.remove(target);
    await context.sync();
  });
}

/** Forgets a tracked selection that will not be used (failed conversion). */
async function release(target) {
  try {
    await Word.run(target, async (context) => {
      context.trackedObjects.remove(target);
      await context.sync();
    });
  } catch {
    // Already released or its context gone: nothing left to free.
  }
}

/** @param {Uint8Array} bytes */
function base64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

// --- Status card --------------------------------------------------------------------------------------

/**
 * @param {'idle' | 'busy' | 'ok' | 'error' | 'info'} state
 * @param {string} text
 * @param {{ progress?: number, actions?: Array<{ label: string, run: () => void }> }} [extra]
 */
function showCard(state, text, extra = {}) {
  $('card').dataset.state = state;
  $('card').hidden = state === 'idle'; // nothing to say yet: the section's own words say what to do
  $('card-text').textContent = text;
  $('card-details').hidden = true;
  const bar = /** @type {HTMLProgressElement} */ ($('card-progress'));
  bar.hidden = extra.progress === undefined;
  if (extra.progress !== undefined) bar.value = extra.progress;
  const actions = $('card-actions');
  actions.replaceChildren(...(extra.actions ?? []).map(({ label, run }) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn secondary', textContent: label });
    b.addEventListener('click', run);
    return b;
  }));
  actions.hidden = !extra.actions?.length;
  // Under the editor in a short pane, the card would be out of sight just when it has something to say.
  if (shown === 'diagram' && state !== 'idle') $('card').scrollIntoView({ block: 'nearest' });
}

/** @param {string[]} notes @param {boolean} [open] Shown at once: they are what the person asked for. */
function showNotes(notes, open = false) {
  $('notes-list').replaceChildren(...notes.map((n) => Object.assign(document.createElement('li'), { textContent: n })));
  $('notes-summary').textContent = t.notes(notes.length);
  /** @type {HTMLDetailsElement} */ ($('notes')).open = open;
  $('notes').hidden = notes.length === 0;
}

/** An error's name, Office code and message on one line. */
function errorLine(error) {
  return `${error?.name ?? 'Error'}${error?.code ? ` [${error.code}]` : ''}: ${error?.message ?? String(error)}`;
}

/** For a ticket: versions, platform, the error. Never the person's content. */
function technicalDetails(error) {
  const diag = Office.context.diagnostics;
  return [
    `md2nativedocx Word add-in ${ADDIN_VERSION}`,
    `Word ${diag?.version ?? '?'} (${diag?.platform ?? '?'})`,
    `Engine: ${engine.version ? `Pandoc ${engine.version}` : 'not ready'}`,
    `Error: ${errorLine(error)}`,
    error?.debugInfo ? `Debug: ${JSON.stringify(error.debugInfo)}` : '',
    error?.stack ? `Stack:\n${error.stack}` : '',
  ].filter(Boolean).join('\n');
}

async function copyDetails(error) {
  if (await writeClipboard(technicalDetails(error))) {
    showCard('error', `${$('card-text').textContent} ${t.detailsCopied}`, { actions: [] });
  } else {
    // The clipboard refused: the details in the card, selected, for a Ctrl+C.
    const box = /** @type {HTMLTextAreaElement} */ ($('card-details'));
    box.value = technicalDetails(error);
    box.hidden = false;
    box.focus();
    box.select();
  }
}

/**
 * The card for a failure (§2.10): what happened, then one action.
 * @param {unknown} err
 * @param {import('./pane-text.mjs').Action} action
 * @param {() => void} retry
 * @param {boolean} [locked] The document is under Restrict Editing (isProtected())
 */
function showFailure(err, action, retry, locked = false) {
  const error = /** @type {any} */ (err);
  const details = { label: t.copyDetails, run: () => void copyDetails(error) };
  const again = [{ label: t.retry, run: retry }];
  if (error instanceof ConversionError && error.reason === 'network') return showCard('error', t.engineNetwork, { actions: [{ label: t.retry, run: retry }] });
  if (error instanceof ConversionError && error.reason === 'integrity') return showCard('error', t.engineIntegrity, { actions: [{ label: t.retry, run: retry }, details] });
  if (error instanceof ConversionError && error.reason === 'unsupported') return showCard('error', t.engineUnsupported, { actions: [details] });
  // Checked in Word 2026-12-04: a protected document and a cursor outside the body both come back as
  // GeneralException, so they are recognised by `locked` (isProtected) and PlacementError. The documented
  // codes are kept for the hosts that raise them.
  if (locked || error?.code === 'AccessDenied') return showCard('error', t.protectedDoc);
  if (error instanceof PlacementError) return showCard('error', t.refusedHere, { actions: again });
  if (error?.code === 'InvalidArgument' || error?.code === 'NotAllowed') return showCard('error', t.refusedHere, { actions: again });
  if (error instanceof RefusalError) return showRefusal(error);
  const facts = feedbackFacts(action, { types: {}, warnings: [], error: errorLine(error) });
  const report = { label: t.feedbackProblem, run: () => openInBrowser(feedbackIssueUrl({ ...facts, verdict: 'problem' }, feedbackText())) };
  return showCard('error', t.failed(action, error?.message ?? String(error)), { actions: [details, report] });
}

/** In MB as the limits are set (word-markdown.mjs: 50 and 200 × 1024 × 1024). */
const mib = (n) => Math.round(n / (1024 * 1024));

/**
 * The card for content the way back refused (ADR 0014): above the size asked about, the choice to go on;
 * above the hard limit or for what it holds, the reason, and nothing to override it.
 * @param {RefusalError} error
 */
function showRefusal(error) {
  // Save as .md and the check read the whole document, Copy and Cut the selection: each card names what it read.
  const whole = wayBack === 'save' || wayBack === 'check';
  if (error.refusal === 'size' && error.canOverride) {
    return showCard('info', (whole ? t.docTooLarge : t.tooLarge)(mib(error.size)), { actions: [{ label: t.convertAnyway, run: () => void runWayBack(true) }] });
  }
  if (error.refusal === 'size') return showCard('error', (whole ? t.docTooLargeNever : t.tooLargeNever)(mib(error.size), mib(error.limit)));
  return showCard('error', whole ? t.docUnreadable : t.unreadable, { actions: [{ label: t.copyDetails, run: () => void copyDetails(error) }] });
}

/**
 * Whether the document is under Restrict Editing. Word reports an insertion into a protected document
 * only as a GeneralException of insertOoxml (verified in Word 2026-12-04), so the pane asks for the
 * cause once the insertion has failed. Without WordApiDesktop 1.4 the answer is unknown: false.
 * @returns {Promise<boolean>}
 */
async function isProtected() {
  if (!Office.context.requirements.isSetSupported('WordApiDesktop', '1.4')) return false;
  try {
    return await Word.run(async (context) => {
      const doc = context.document;
      doc.load('protectionType');
      await context.sync();
      return doc.protectionType !== 'NoProtection';
    });
  } catch {
    // Asked only to word the failure better: the original error is still shown when this fails.
    return false;
  }
}

// --- Feedback -----------------------------------------------------------------------------------------

/** The last conversion, for the Yes and No thumbs and "Report a problem"; null hides them. @type {Omit<import('../../web/src/feedback-report.mjs').FeedbackFacts, 'verdict'> | null} */
let lastConversion = null;

/**
 * What the feedback issue says about a conversion here: never the document (feedback-report.mjs).
 * @param {import('./pane-text.mjs').Action} action
 * @param {Pick<import('../../web/src/feedback-report.mjs').FeedbackFacts, 'types' | 'warnings'> & Partial<import('../../web/src/feedback-report.mjs').FeedbackFacts>} facts
 */
function feedbackFacts(action, facts) {
  const diag = Office.context.diagnostics;
  return {
    ...facts,
    surface: /** @type {const} */ ('word-addin'),
    action,
    format: action === 'copy' || action === 'cut' || action === 'save' || action === 'check' ? /** @type {const} */ ('md') : /** @type {const} */ ('docx'),
    versions: { ...BUILD_INFO, pandoc: engine.version ?? 'not ready' },
    environment: `Word ${diag?.version ?? '?'} (${diag?.platform ?? '?'}), add-in ${ADDIN_VERSION}, ${navigator.userAgent}`,
  };
}

function feedbackText() {
  return { commentPrompt: t.feedbackComment, notesCaution: t.feedbackNotesCaution };
}

/** @param {Omit<import('../../web/src/feedback-report.mjs').FeedbackFacts, 'verdict'> | null} facts */
function showFeedback(facts) {
  lastConversion = facts;
  $('feedback').hidden = !facts;
}

/** @param {import('../../web/src/feedback-report.mjs').Verdict} verdict */
function sendFeedback(verdict) {
  if (lastConversion) openInBrowser(feedbackIssueUrl({ ...lastConversion, verdict }, feedbackText()));
}

/** In the person's browser: Word's own window when the host offers it (desktop), else a new tab. */
function openInBrowser(url) {
  if (Office.context.ui?.openBrowserWindow) Office.context.ui.openBrowserWindow(url);
  else window.open(url, '_blank', 'noopener');
}

// --- Actions ------------------------------------------------------------------------------------------

let busy = false;
/** The diagram editor (UX_SPEC §2.16), made at the start. @type {ReturnType<typeof createDiagramEditor> | null} */
let diagrams = null;

function setBusy(value) {
  busy = value;
  // Every way to start another action, so none looks clickable while it would do nothing.
  for (const id of ['entry', 'file-input', 'live-copy', 'live-save', 'live-check', 'diagram-edit', 'remove-sources']) /** @type {HTMLButtonElement} */ ($(id)).disabled = value;
  for (const input of /** @type {NodeListOf<HTMLInputElement>} */ (document.querySelectorAll('input[name="file-mode"]'))) input.disabled = value;
  diagrams?.refreshButton();
  if (value) return;
  // The action may have changed the document, the selection or the diagram open in the editor.
  scheduleLive();
  void refreshBanner();
}

/**
 * Converts `markdown` and puts it in place of the selection taken now (paste, insert).
 * @param {string} markdown
 * @param {'paste' | 'insert'} action
 */
async function convertInPlace(markdown, action) {
  if (busy) return;
  setBusy(true);
  waiting = action;
  placeResult('to-word');
  $('notes').hidden = true;
  showFeedback(null);
  showCard('busy', t.verbs[action].busy);
  /** @type {Word.Range | null} */
  let target = null;
  try {
    const captured = await captureTarget();
    target = captured.target;
    const result = await convert(markdown, captured.extent, { destinationLang: await destinationLanguage(target), markSources: keepsSources() });
    showCard('busy', t.verbs[action].busy);
    await insertAt(target, result.document, result.sources);
    target = null;
    showCard('ok', summary(t, action, result.kinds, result.diagrams));
    const notes = [...(captured.pageKnown || !result.diagrams ? [] : [t.letterAssumed]), ...result.warnings];
    showNotes(notes);
    showFeedback(feedbackFacts(action, { types: result.types, kinds: result.kinds, warnings: notes, ms: result.ms }));
  } catch (err) {
    if (target) await release(target);
    showFailure(err, action, () => void convertInPlace(markdown, action), await isProtected());
  } finally {
    waiting = null;
    setBusy(false);
  }
}

/** Converts `markdown` into a new Word document, opened next to this one (D3). */
async function openAsDocument(markdown) {
  if (busy) return;
  setBusy(true);
  waiting = 'open';
  placeResult('to-word');
  $('notes').hidden = true;
  showFeedback(null);
  showCard('busy', t.verbs.open.busy);
  try {
    // No drawing extent: the new document has the project's template and its page, as the CLI's export.
    // Word's editing language, as a document made with File > New would have; the engine keeps only a tag.
    // The new document carries its diagrams' text in its own package, as one the CLI writes (ADR 0018): no
    // Office.js call is needed for it, only the person's setting.
    const result = await convert(markdown, null, { lang: Office.context.contentLanguage, diagramSource: settings.keepSources });
    try {
      await Word.run(async (context) => {
        context.application.createDocument(base64(result.document)).open();
        await context.sync();
      });
    } catch (err) {
      // Never falls back to inserting into the current document (D3).
      showCard('error', t.openFailed, { actions: [{ label: t.copyDetails, run: () => void copyDetails(err) }] });
      return;
    }
    showCard('ok', summary(t, 'open', result.kinds, result.diagrams));
    showNotes(result.warnings);
    showFeedback(feedbackFacts('open', { types: result.types, kinds: result.kinds, warnings: result.warnings, ms: result.ms }));
  } catch (err) {
    showFailure(err, 'open', () => void openAsDocument(markdown));
  } finally {
    waiting = null;
    setBusy(false);
  }
}

/**
 * Paste Markdown from the ribbon: reads the clipboard and puts its Markdown at the cursor. When the pane
 * cannot read it, the card points to the Markdown → Word box, without an error (§2.10): no focus (the
 * command's showAsTaskpane() did not bring it, or the person clicked back into the document; window.focus()
 * does not take it, verified in Word 2026-12-04), permission refused, or Word on the web, where the pane
 * never reads the clipboard (verified 2026-12-06 with the pane clicked by hand: nothing was pasted).
 */
async function pasteClipboard() {
  if (busy) return;
  placeResult('to-word');
  if (!document.hasFocus() || Office.context.platform === Office.PlatformType.OfficeOnline) {
    pointToEntry();
    return;
  }
  if (!flag.get('clipboardAsked')) {
    showCard('info', t.clipboardAsk);
    flag.set('clipboardAsked');
  }
  let text;
  try {
    text = await clipboardText();
  } catch {
    // Permission refused (§2.9): the box takes over, without an error.
    pointToEntry();
    return;
  }
  if (!text.trim()) {
    showCard('error', t.emptyClipboard, { actions: [{ label: t.retry, run: () => void pasteClipboard() }] });
    return;
  }
  await convertInPlace(await pastedMarkdown(await clipboardHtml(), text), 'paste');
}

/**
 * The clipboard's plain text. The first time, the click on "Allow" takes the focus from the pane, and the reading just
 * allowed is refused for that reason alone (seen in Word, 2026-12-29): the pane takes the focus back and reads again.
 */
async function clipboardText() {
  try {
    return await navigator.clipboard.readText();
  } catch (err) {
    const { state } = await navigator.permissions.query({ name: /** @type {PermissionName} */ ('clipboard-read') });
    if (state !== 'granted' || document.hasFocus()) throw err;
    await showPane();
    return navigator.clipboard.readText();
  }
}

/** The clipboard's HTML, or '' when it has none or the pane may not read it: its plain text is then what is pasted. */
async function clipboardHtml() {
  try {
    const item = (await navigator.clipboard.read()).find(({ types }) => types.includes('text/html'));
    return item ? await (await item.getType('text/html')).text() : '';
  } catch {
    return '';
  }
}

/**
 * What to convert of a paste: the plain text, or the Markdown of its HTML when that text has lost the headings, tables or
 * diagrams of the page it comes from, as an AI assistant's answer has (ADR 0014 §D). HTML that cannot be read
 * leaves the plain text.
 * @param {string} html @param {string} plain
 */
async function pastedMarkdown(html, plain) {
  if (busy || !isStructuredHtml(html, plain)) return plain;
  setBusy(true);
  showCard('busy', t.verbs.paste.busy);
  try {
    return (await ask({ type: 'clipboard-to-markdown', html, plain })).markdown || plain;
  } catch {
    return plain;
  } finally {
    setBusy(false);
  }
}

/** The clipboard could not be read: the card says to paste into the box, which takes the focus if it can. */
function pointToEntry() {
  showCard('info', t.pasteInEntry);
  $('entry').focus();
}

/**
 * The last Word → Markdown command: Copy as Markdown, Cut as Markdown, or Save as .md from the ".md file"
 * menu. Its card's buttons ("Convert anyway", the click Word asks for) run it again.
 * @type {'copy' | 'cut' | 'save' | 'check'}
 */
let wayBack = 'copy';

/** "Convert anyway" above the size asked about, and the card's button when the clipboard needs a click. */
const runWayBack = (allowLarge = false) => (wayBack === 'save' ? saveAsMarkdown(allowLarge) : wayBack === 'check' ? checkDocument(allowLarge) : copyAsMarkdown(allowLarge));

/**
 * Copy (or Cut) as Markdown (UX_SPEC §2.13, lot 2 brought forward; ADR 0014): the selection taken now,
 * converted in the worker, written to the clipboard as text. When Word does not let the pane write there,
 * the Markdown is shown selected, for a Ctrl+C. Nothing it did not keep as it was goes unsaid: the notes
 * list it. A cut removes the selection only once the Markdown is on the clipboard: never content gone
 * from the document without being anywhere else.
 * @param {boolean} [allowLarge] The person chose "Convert anyway" above the size asked about.
 */
async function copyAsMarkdown(allowLarge = false) {
  if (busy) return;
  const action = wayBack;
  placeResult('to-md');
  if (!document.hasFocus()) {
    // As for Paste: without the focus the clipboard cannot be written. A click in the pane gives it.
    showCard('info', action === 'cut' ? t.clickToCut : t.clickToCopy, { actions: [{ label: t.verbs[action].button, run: () => void copyAsMarkdown() }] });
    return;
  }
  setBusy(true);
  waiting = action;
  $('notes').hidden = true;
  showFeedback(null);
  showCard('busy', t.verbs[action].busy);
  /** @type {Word.Range | null} */
  let selection = null;
  try {
    const taken = await selectionOoxml(action === 'cut');
    if (taken === null) {
      showCard('info', t.emptySelection);
      return;
    }
    selection = taken.selection;
    const result = await toMarkdown(taken.flatOpc, allowLarge, false, await sourcePartsXml());
    const notes = wayBackNotes(t, result.report);
    const written = await writeClipboard(result.markdown);
    if (!written) {
      // Focus lost during the conversion, or writing refused: the Markdown is there to copy by hand, and
      // a cut leaves the selection where it is.
      showByHand(result.markdown, t.copyOutLabel, action === 'cut' ? t.cutByHand : t.copyByHand);
    }
    if (written && selection) {
      const removing = selection;
      selection = null; // removed or failed, either way no longer to release
      try {
        await removeSelection(removing);
        showCard('ok', summary(t, 'cut', undefined, 0));
      } catch {
        // Restrict Editing, a content control locked against deletion: the Markdown is copied all the same.
        showCard('info', t.cutKept);
      }
    } else if (written) {
      showCard('ok', summary(t, 'copy', undefined, 0));
    }
    showNotes(notes);
    showFeedback(feedbackFacts(action, { types: {}, warnings: wayBackNotes(t, result.report, { quoting: false }), ms: result.ms }));
  } catch (err) {
    showFailure(err, action, () => void copyAsMarkdown(allowLarge));
  } finally {
    if (selection) await release(selection);
    waiting = null;
    setBusy(false);
  }
}

/** The whole document as a flat OPC document, as `getOoxml()` gives it. */
async function documentOoxml() {
  return Word.run(async (context) => {
    const ooxml = context.document.body.getOoxml();
    await context.sync();
    return ooxml.value;
  });
}

/**
 * Save as .md (UX_SPEC §2.3, lot 2): the whole document converted first, then written to a file. The save
 * dialog comes after the conversion, not before: Chromium creates the file as soon as the person confirms
 * the dialog, and a conversion that failed then would leave an empty file behind.
 * @param {boolean} [allowLarge] The person chose "Convert anyway" above the size asked about.
 */
async function saveAsMarkdown(allowLarge = false) {
  if (busy) return;
  placeResult('to-md');
  setBusy(true);
  waiting = 'save';
  $('notes').hidden = true;
  showFeedback(null);
  showCard('busy', t.verbs.save.busy);
  try {
    const result = await toMarkdown(await documentOoxml(), allowLarge, false, await sourcePartsXml(), true);
    if (!result.markdown.trim()) {
      showCard('info', t.emptyDocument);
      return;
    }
    const notes = wayBackNotes(t, result.report);
    const name = markdownFileName(Office.context.document.url, result.markdown, t.untitled);
    showNotes(notes);
    showFeedback(feedbackFacts('save', { types: {}, warnings: wayBackNotes(t, result.report, { quoting: false }), ms: result.ms }));
    await writeMarkdownFile(result.markdown, name);
  } catch (err) {
    showFailure(err, 'save', () => void saveAsMarkdown(allowLarge));
  } finally {
    waiting = null;
    setBusy(false);
  }
}

/**
 * Says whether Markdown keeps all of the document (ADR 0023 §C), as the command line's `--check` does of a file, and
 * otherwise what it does not and where. Nothing is written.
 * @param {boolean} [allowLarge] The person chose "Convert anyway" above the size asked about.
 */
async function checkDocument(allowLarge = false) {
  if (busy) return;
  placeResult('to-md');
  setBusy(true);
  waiting = 'check';
  $('notes').hidden = true;
  showFeedback(null);
  showCard('busy', t.verbs.check.busy);
  try {
    const flatOpc = await documentOoxml();
    const check = await ask({ type: 'check-word', flatOpc, allowLarge, sourceParts: await sourcePartsXml(), textLanguage: documentLanguage(flatOpc) });
    if (check.empty) {
      showCard('info', t.live.empty);
      return;
    }
    const { kept, message, notes } = checkResult(t, check);
    showCard(kept ? 'ok' : 'info', message);
    showNotes(notes, true);
  } catch (err) {
    showFailure(err, 'check', () => void checkDocument(allowLarge));
  } finally {
    waiting = null;
    setBusy(false);
  }
}

/**
 * Writes the Markdown to a file. The system's Save As dialog where the pane has it (`showSaveFilePicker`:
 * Word for Windows, verified 2026-12-05 in 16.0.20625); it needs the click that started the save to be
 * recent, so after a long conversion (the engine's first download) one more click asks for it. Elsewhere
 * (Word on the web, where the pane is a frame of another site and Chromium refuses it the dialog) a download; and where the pane cannot even download, the Markdown to copy by hand. Never "Saved" for a
 * file that was not written.
 * @param {string} markdown
 * @param {string} name
 */
async function writeMarkdownFile(markdown, name) {
  if (canChooseFile()) {
    if (navigator.userActivation && !navigator.userActivation.isActive) {
      showCard('info', t.saveChoose, { actions: [{ label: t.verbs.save.button, run: () => void pickAndWrite(markdown, name) }] });
      return;
    }
    await pickAndWrite(markdown, name);
    return;
  }
  if ('download' in HTMLAnchorElement.prototype) {
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000); // after the download has read it
    showCard('ok', savedLine(t, name, true));
    return;
  }
  showByHand(markdown, t.documentOutLabel, t.saveByHand);
}

/**
 * Whether the pane may open the Save As dialog. Chromium has the function in every frame but refuses the call in a
 * frame inside another site's page, as the pane is in Word on the web (seen in Chrome, 2026-12-28).
 * `ancestorOrigins` exists wherever the function does.
 */
function canChooseFile() {
  return typeof (/** @type {any} */ (window).showSaveFilePicker) === 'function'
    && [...(location.ancestorOrigins ?? [])].every((origin) => origin === location.origin);
}

/** The Save As dialog is open: Chromium refuses a second one, so a double click must not ask for it. */
let choosingFile = false;

/**
 * The Save As dialog, then the file written. Cancelling the dialog writes nothing and says so; a refusal
 * other than a cancel (a policy, a folder the browser protects) falls back to the Markdown by hand.
 * @param {string} markdown
 * @param {string} name
 */
async function pickAndWrite(markdown, name) {
  if (choosingFile) return;
  choosingFile = true;
  let handle;
  try {
    handle = await /** @type {any} */ (window).showSaveFilePicker({
      suggestedName: name,
      types: [{ description: 'Markdown', accept: { 'text/markdown': ['.md'] } }],
    });
  } catch (err) {
    if (/** @type {any} */ (err)?.name === 'AbortError') {
      showCard('info', t.saveCancelled, { actions: [{ label: t.verbs.save.button, run: () => void pickAndWrite(markdown, name) }] });
      return;
    }
    showByHand(markdown, t.documentOutLabel, t.saveByHand);
    return;
  } finally {
    choosingFile = false;
  }
  try {
    const writable = await handle.createWritable();
    await writable.write(markdown);
    await writable.close();
    showCard('ok', savedLine(t, handle.name, false));
  } catch (err) {
    showFailure(err, 'save', () => void pickAndWrite(markdown, name));
  }
}

/**
 * Puts text on the clipboard; false when nothing was written (the caller then shows it for a Ctrl+C).
 * The Clipboard API first. Where the host's permissions policy refuses it to the pane's frame (Word on the
 * web in Edge does not delegate `clipboard-write` to the pane, where it does in Chrome; seen 2026-12-07),
 * the copy command on a text area made for it: that policy does not cover it, but it needs a recent click,
 * so after a long conversion it fails too, and says so by returning false.
 * @param {string} text
 * @returns {Promise<boolean>}
 */
async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Refused (policy, focus): the copy command below is the other way in.
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.readOnly = true;
  area.setAttribute('aria-hidden', 'true');
  area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;';
  const previous = document.activeElement;
  document.body.append(area);
  area.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    // Some engines throw rather than return false when copying is not allowed: the same answer.
  }
  area.remove();
  if (previous instanceof HTMLElement) previous.focus();
  return copied;
}

/**
 * The Markdown shown selected in the Word → Markdown frame, for a Ctrl+C, when it could not go where it was
 * meant to: plain text in place of the live lines (a selection across them would lose the blank lines), kept
 * until Word's selection or content changes (`unpinLive`).
 * @param {string} markdown
 * @param {string} label What the frame holds now.
 * @param {string} message
 */
function showByHand(markdown, label, message) {
  const out = /** @type {HTMLTextAreaElement} */ ($('out-text'));
  live.pinned = true;
  out.value = markdown;
  out.hidden = false;
  $('live-text').hidden = true;
  $('live-copy').hidden = true;
  $('live-readonly').hidden = false;
  $('live-hint').textContent = label;
  placeResult('to-md');
  showCard('info', message);
  out.focus();
  out.select();
}

/** Back from the Markdown shown by hand to the document's live Markdown. */
function unpinLive() {
  if (!live.pinned) return;
  live.pinned = false;
  const out = /** @type {HTMLTextAreaElement} */ ($('out-text'));
  out.hidden = true;
  out.value = '';
  scheduleLive();
}

/**
 * Markdown that came into the box (a paste, a drop): at the cursor, or in a new document when the Open
 * command chose that.
 * @param {string} text
 * @param {'paste' | 'insert'} action
 */
function enter(text, action) {
  if (busy || !text.trim()) return;
  if (!$('file-mode').hidden && fileMode() === 'open') void openAsDocument(text);
  else void convertInPlace(text, action);
}

/** @param {File} file */
async function takeFile(file) {
  const text = await file.text();
  if (!text.trim() || text.includes('\u0000')) {
    placeResult('to-word');
    showCard('error', t.fileNotText);
    return;
  }
  enter(text, 'insert');
}

// --- Views ---------------------------------------------------------------------------------------------

const canOpen = () => Office.context.requirements.isSetSupported('WordApi', '1.3');
const fileMode = () => /** @type {'open' | 'insert'} */ ((/** @type {HTMLInputElement | null} */ (document.querySelector('input[name="file-mode"]:checked')))?.value ?? 'insert');

/** The view on screen. @type {'main' | 'diagram' | 'settings'} */
let shown = 'main';
/** The view Settings goes back to. @type {'main' | 'diagram'} */
let behindSettings = 'main';

/** @param {'main' | 'diagram' | 'settings'} view */
function showView(view) {
  const main = view === 'main';
  if (view === 'settings' && shown !== 'settings') {
    behindSettings = shown;
    $('remove-sources-result').textContent = '';
  }
  shown = view;
  if (view === 'diagram') placeResult('diagram');
  else if (main && $('result').parentElement === $('diagram-result')) placeResult('to-word');
  $('to-word').hidden = !main;
  $('live').hidden = !main;
  $('result').hidden = view === 'settings';
  $('view-diagram').hidden = view !== 'diagram';
  $('view-settings').hidden = view !== 'settings';
  $('nav-settings').hidden = view === 'settings';
  $('welcome').hidden = !main || flag.get('welcomed');
  void refreshBanner();
  scheduleLive();
}

/**
 * Puts the card, its notes and the feedback line under the section of the action's direction.
 * @param {'to-word' | 'to-md' | 'diagram'} where
 */
function placeResult(where) {
  const slot = $(`${where}-result`);
  if ($('result').parentElement !== slot) slot.append($('result'));
}

/**
 * Sets the last Word → Markdown command, for the card's buttons that run it again.
 * @param {'copy' | 'cut' | 'save' | 'check'} mode
 */
function setWayBack(mode) {
  wayBack = mode;
}

/** Clears the last action's card, notes, thanks and Markdown shown by hand: a new command starts afresh. */
function clearResult() {
  showCard('idle', '');
  $('notes').hidden = true;
  showFeedback(null);
  unpinLive();
}

/**
 * Where the box's Markdown goes, shown by the Open and Insert commands only: at the cursor otherwise.
 * @param {'open' | 'insert' | null} mode null hides the choice.
 */
function setFileMode(mode) {
  // Without "New document" (no WordApi 1.3, D3) there is nothing to choose: the Markdown goes to the cursor.
  $('file-mode').hidden = mode === null || !canOpen();
  const chosen = mode ?? 'insert';
  /** @type {HTMLInputElement} */ (document.querySelector(`input[name="file-mode"][value="${chosen}"]`)).checked = true;
  setEntryWords(chosen);
}

/** The box's words follow where its Markdown goes. @param {'open' | 'insert'} mode */
function setEntryWords(mode) {
  /** @type {HTMLTextAreaElement} */ ($('entry')).placeholder = mode === 'open' ? t.entryOpen : t.entry;
  $('entry').setAttribute('aria-label', mode === 'open' ? t.entryOpen : t.entry);
}

// --- Diagrams of the document (UX_SPEC §2.16, ADR 0016) --------------------------------------------------

/** Quiet time after a change before the texts kept are matched with the drawings left. */
const TIDY_DELAY_MS = 2000;
let tidyTimer = 0;
/** Which selection the banner was last asked about: an answer about an older one is dropped. */
let bannerSeq = 0;

/**
 * Whether a diagram the editor can open is selected: in one of our controls, or, with no text kept, a paragraph
 * that holds nothing but a drawing. Only a paragraph without text is asked for its content, to keep following the
 * cursor cheap.
 * @returns {Promise<{ key: number | null } | null>}
 */
async function selectedDiagram() {
  return Word.run(async (context) => {
    const selection = await selectedPlace(context);
    const ours = await selectedControl(context, selection);
    if (ours === 'several') return null;
    if (ours) return { key: ours.key };
    const paragraph = selection.paragraphs.getFirst();
    paragraph.load('text');
    await context.sync();
    if (paragraph.text.trim()) return null;
    const ooxml = paragraph.getRange('Whole').getOoxml();
    await context.sync();
    return holdsDrawing(ooxml.value) ? { key: null } : null;
  });
}

/**
 * The banner: an edit left half done, from the main view; or the diagram selected in Word, unless it is the one open
 * in the editor (one without a control cannot be told from it there, and is not offered).
 */
async function refreshBanner() {
  if (!diagrams) return;
  const seq = ++bannerSeq;
  const show = (/** @type {boolean} */ on) => {
    const resume = shown === 'main' && diagrams?.pending();
    $('diagram-banner').hidden = !(on || resume);
    $('diagram-banner-text').textContent = resume ? t.diagram.pending : t.diagram.selected;
    $('diagram-edit').textContent = resume ? t.diagram.resume : t.diagram.edit;
  };
  if (shown === 'settings') return show(false);
  if (shown === 'main' && diagrams.pending()) return show(true);
  try {
    if (document.visibilityState !== 'visible') return;
    const selected = await selectedDiagram();
    if (seq !== bannerSeq) return;
    show(selected !== null && (shown === 'main' || (selected.key !== null && selected.key !== diagrams.current())));
  } catch {
    // A selection Word does not read now (a dialog open, a header): nothing to offer.
    if (seq === bannerSeq) show(false);
  }
}

/** After a change in the document (a drawing deleted, an Undo): its texts follow its drawings, once things are quiet. */
function scheduleTidy() {
  clearTimeout(tidyTimer);
  if (store.known.size === 0) return; // no text kept in this document, nor seen in it
  tidyTimer = window.setTimeout(() => {
    if (busy) return scheduleTidy();
    Word.run((context) => store.tidy(context)).catch(() => {
      // The document is protected or closing: the next change tries again.
    });
  }, TIDY_DELAY_MS);
}

async function removeSources() {
  if (busy) return;
  setBusy(true);
  try {
    const removed = await Word.run((context) => store.removeAll(context, diagrams?.current() ?? null));
    $('remove-sources-result').textContent = t.diagram.removed(removed);
  } catch {
    $('remove-sources-result').textContent = t.diagram.removeFailed;
  } finally {
    setBusy(false);
  }
}

function startDiagrams() {
  for (const id of ['row-keep-sources', 'row-remove-sources']) $(id).hidden = !canKeepSources();
  if (!canKeepSources()) return; // an older Word: diagrams are pasted as before, and edited in Word only
  diagrams = createDiagramEditor({
    $,
    t: () => t,
    ask,
    placeOf,
    languageOf: (flatOpc) => documentLanguage(flatOpc) ?? Office.context.contentLanguage,
    convert,
    flatOpc: (docx, { look }) => insertable(docx, (xml) => withParagraphLook(xml, look)),
    store,
    keepsSources,
    drawOptions,
    showCard,
    showNotes,
    fail: async (err, retry) => showFailure(err, 'update', retry, await isProtected()),
    isBusy: () => busy,
    setBusy,
    showView,
  });
  $('diagram-edit').addEventListener('click', () => {
    $('diagram-banner').hidden = true;
    if (shown === 'main' && diagrams?.pending()) return showView('diagram');
    clearResult();
    diagrams?.open();
  });
  $('remove-sources').addEventListener('click', () => void removeSources());
  // The texts already there: known from now on, so that one whose drawing is deleted leaves the document with it.
  Word.run((context) => store.tidy(context)).catch(() => {
    // Word is not ready to give them: they are read when a diagram is opened.
  });
}

// --- Live Markdown (UX_SPEC §2.4, D11) ------------------------------------------------------------------

/** Quiet time after a paragraph was added or removed (or the block shown) before the Markdown is redone, at the least. */
const LIVE_DOCUMENT_DELAY_MS = 800;
/**
 * Quiet time after typing before the whole document is read again: the line typed in already follows the
 * typing ({@link updateParagraphs}), the whole reading only reconciles what a single line cannot show
 * (numbering, notes, cross-references, a paragraph Pandoc writes differently in context).
 */
const LIVE_RECONCILE_DELAY_MS = 3000;
/**
 * Word is frozen while it hands the document over (`getOoxml()`: ~0.45 s for 53 pages, 16.0.20625). The quiet
 * time is also at least this many times the last hand-over: someone typing with pauses shorter than that never
 * has Word freeze under their fingers, and with longer ones Word spends at most a fifth of the time on it.
 */
const LIVE_READ_SPACING = 4;
/** Quiet time after the last selection change before the cursor's line is marked. */
const LIVE_CURSOR_DELAY_MS = 150;
/** More paragraphs changed at once than this (a replace all, a paste): the reconciliation does it. */
const LIVE_LINE_UPDATES_MAX = 3;
/**
 * Above this much Word content (the flat OPC's characters, pictures included), the live block points to
 * Save as .md instead of converting: a conversion holds the worker, and an action clicked meanwhile waits
 * behind it. Well under ADR 0014's first limit (50 MB), so the live block never asks the size question.
 */
const LIVE_MAX_CHARS = 5_000_000;
let documentTimer = 0;
let cursorTimer = 0;
/**
 * One refresh at a time: a change during a refresh asks for another once it is done, instead of a second
 * hand-over by Word and a second conversion queued in the worker (where a click on Paste would wait behind them).
 */
const refresh = { running: false, again: false, lastReadMs: 0, done: 0 };
/**
 * The Markdown shown, as lines (`rows`) and whole; the line each of the document's paragraphs became
 * (live-map.mjs) and the text that line was written from (`texts`); the lines that are not Markdown text (`literal`:
 * front matter, code blocks); whether a
 * paragraph was added or removed since (`moved`: the paragraphs' lines no longer known until the next refresh).
 */
const live = {
  markdown: '',
  rows: /** @type {string[]} */ ([]),
  lines: /** @type {number[]} */ ([]),
  texts: /** @type {string[]} */ ([]),
  literal: /** @type {Set<number>} */ (new Set()),
  moved: false,
  here: -1,
  pinned: false,
};

/**
 * Converting is worth it only when the block can be seen and the engine is up, between actions, and not
 * while it holds Markdown shown by hand for a Ctrl+C.
 */
const liveWanted = () => !$('live').hidden && document.visibilityState === 'visible' && engine.ready && !busy && !live.pinned;

/**
 * The document changed, or the block came into view: its Markdown is redone once things are quiet.
 * @param {number} [quiet] The quiet time asked for: shorter when the paragraphs moved, whatever is asked.
 */
function scheduleLive(quiet = LIVE_DOCUMENT_DELAY_MS) {
  clearTimeout(documentTimer);
  if (refresh.running) {
    refresh.again = true;
    return;
  }
  const delay = Math.max(live.moved ? LIVE_DOCUMENT_DELAY_MS : quiet, LIVE_READ_SPACING * refresh.lastReadMs);
  documentTimer = window.setTimeout(() => void refreshLive(), delay);
}

/** The selection moved: the cursor's line is marked once things are quiet. */
function scheduleCursor() {
  unpinLive(); // back in the document: the Markdown shown by hand gives way to the document's
  clearTimeout(cursorTimer);
  cursorTimer = window.setTimeout(() => { void followCursor(); void refreshBanner(); }, LIVE_CURSOR_DELAY_MS);
}

let warmed = false;
/**
 * Pandoc's first run after the start is slow (~2.5 s on its own, measured 2026-12-09, while the browser
 * compiles it fully), whatever its size: done once, at a quiet time, so that the person's first action does
 * not pay for it. The live block's first reading warms the reading; this warms the rest.
 * @param {boolean} read Also the reading of a Word document (nothing has read one yet).
 */
function warmUp(read) {
  if (warmed) return;
  warmed = true;
  worker.postMessage({ type: 'warm', read });
}

/** @param {string} hint Shown alone, in place of the Markdown. */
function showLiveHint(hint) {
  Object.assign(live, { markdown: '', rows: [], lines: [], texts: [], literal: new Set(), here: -1 });
  $('live-text').replaceChildren();
  $('live-text').hidden = true;
  $('live-copy').hidden = true;
  $('live-readonly').hidden = true;
  $('live-hint').textContent = hint;
}

/** @param {string} line */
function lineElement(line) {
  const div = Object.assign(document.createElement('div'), { className: 'ln', textContent: line });
  div.setAttribute('role', 'listitem');
  return div;
}

/**
 * Shows the document's Markdown: only the lines that differ from those shown are replaced, so the box neither
 * jumps nor flickers, and a long document costs no more than the lines that changed.
 * @param {string} markdown
 * @param {string[]} paragraphs Each body paragraph's text, as the Markdown was written from it.
 * @param {string} notes What the Markdown does not keep as it was, as Copy as Markdown's notes say it.
 */
function showLiveMarkdown(markdown, paragraphs, notes) {
  const box = $('live-text');
  const rows = markdown.split('\n');
  const { start, removed, added } = lineDelta(box.hidden ? [] : live.rows, rows);
  if (box.hidden) box.replaceChildren();
  box.querySelector('.ln.here')?.classList.remove('here');
  for (let i = 0; i < removed; i++) box.children[start]?.remove();
  box.insertBefore(fragmentOf(added), box.children[start] ?? null);
  box.hidden = false;
  Object.assign(live, { markdown, rows, lines: mapParagraphs(paragraphs, markdown), texts: paragraphs, literal: literalLines(rows), moved: false, here: -1 });
  $('live-copy').hidden = false;
  $('live-readonly').hidden = false;
  $('live-hint').textContent = notes;
}

/** @param {string[]} lines */
function fragmentOf(lines) {
  const fragment = document.createDocumentFragment();
  fragment.append(...lines.map(lineElement));
  return fragment;
}

/**
 * Reads the document from Word and redoes its Markdown. Word hands over only the flat OPC: the paragraphs'
 * texts, which find each paragraph's line, are read from it in the worker (word-paragraphs.mjs), because
 * asking Word for them froze it twice as long as `getOoxml()` itself (~0.85 s for 53 pages, 16.0.20625).
 * The worker reads again only the sections of the document that changed (word-read-cache.mjs).
 */
async function refreshLive() {
  if (!liveWanted()) return;
  refresh.running = true;
  refresh.again = false;
  try {
    const started = performance.now();
    const flatOpc = await Word.run(async (context) => {
      const ooxml = context.document.body.getOoxml();
      await context.sync();
      return ooxml.value;
    });
    refresh.lastReadMs = performance.now() - started;
    if (flatOpc.length > LIVE_MAX_CHARS) return showLiveHint(t.live.tooLarge);
    // With the kept diagram texts and the front matter, as Save as .md: "Copy all" copies what is shown.
    const result = await toMarkdown(flatOpc, false, true, await sourcePartsXml(), true);
    refresh.done++;
    const markdown = result.markdown.replace(/\s+$/, '');
    if (!markdown) return showLiveHint(t.live.empty);
    showLiveMarkdown(markdown, result.paragraphs ?? [], wayBackNotes(t, result.report).join(' '));
    await followCursor();
  } catch {
    // A document Word will not give now (closing, a dialog open) or content the way back refuses: the
    // block says so, and the next change tries again. Nothing else depends on it.
    showLiveHint(t.live.unavailable);
  } finally {
    refresh.running = false;
    warmUp(false);
    if (refresh.again) scheduleLive();
  }
}

/**
 * The line a paragraph can be brought up to date on, alone: its own (no other paragraph shares it, as
 * the cells of a table row do), not code, not a table row; -1 otherwise.
 * @param {number} index
 */
function ownLine(index) {
  const line = live.lines[index] ?? -1;
  if (line < 0 || live.literal.has(line) || /^\s*\|/.test(live.rows[line] ?? '|')) return -1;
  if (live.lines.some((other, j) => other === line && j !== index)) return -1;
  return line;
}

/** @param {number} line @param {string} text */
function setRow(line, text) {
  live.rows[line] = text;
  live.markdown = live.rows.join('\n');
  const div = $('live-text').children[line];
  if (div) div.textContent = text;
}

/** Paragraphs Word said changed, not yet brought up to date; and whether that is under way. */
const lineUpdates = { ids: /** @type {Set<string>} */ (new Set()), running: false, seq: 0, latest: /** @type {Map<number, number>} */ (new Map()) };

/**
 * Brings the lines of the paragraphs Word says changed up to date, without reading the whole document:
 * each paragraph's text is read (a small read, Word is not held), the change made in its line at once
 * (live-edit.mjs `splicedLine`), then the paragraph alone goes through Pandoc and its exact line replaces
 * that (`exactLine`). A paragraph this cannot do exactly is left to the reconciliation.
 * @param {string[]} ids The paragraphs' `uniqueLocalId`s, as the event gives them.
 */
async function updateParagraphs(ids) {
  for (const id of ids) lineUpdates.ids.add(id);
  if (lineUpdates.running) return;
  lineUpdates.running = true;
  try {
    while (lineUpdates.ids.size) {
      const batch = [...lineUpdates.ids];
      lineUpdates.ids.clear();
      if (!live.markdown || live.moved || !liveWanted() || batch.length > LIVE_LINE_UPDATES_MAX) continue;
      for (const id of batch) await updateParagraph(id);
    }
  } finally {
    lineUpdates.running = false;
  }
}

/** @param {string} id */
async function updateParagraph(id) {
  const seq = ++lineUpdates.seq;
  const generation = refresh.done;
  try {
    const exact = await Word.run(async (context) => {
      const paragraph = context.document.getParagraphByUniqueLocalId(id);
      paragraph.load('text');
      // The paragraph's index in the body, counted as followCursor counts the cursor's.
      const before = context.document.body.getRange('Start').expandTo(paragraph.getRange('Whole')).paragraphs;
      before.load('$none');
      await context.sync();
      const index = before.items.length - 1;
      const line = ownLine(index);
      if (line < 0 || live.moved) return null;
      lineUpdates.latest.set(index, seq);
      const spliced = splicedLine(live.rows[line], live.texts[index] ?? '', paragraph.text);
      if (spliced !== null) {
        setRow(line, spliced);
        live.texts[index] = paragraph.text;
      }
      const ooxml = paragraph.getOoxml();
      await context.sync();
      return { index, line, text: paragraph.text, ooxml: ooxml.value };
    });
    if (!exact) return;
    const { markdown } = await toMarkdown(exact.ooxml, false);
    // Applied only if nothing newer came: no later change to this paragraph, no reading of the whole since.
    if (lineUpdates.latest.get(exact.index) !== seq || refresh.done !== generation || live.moved) return;
    const row = exactLine(live.rows[exact.line], markdown);
    if (row === null) return;
    setRow(exact.line, row);
    live.texts[exact.index] = exact.text;
  } catch {
    // The paragraph is gone, or Word would not give it now: the reconciliation brings the line up to date.
  }
}

/**
 * Marks the line of the paragraph the cursor is in and scrolls it into view: the paragraph's index is the
 * number of paragraphs from the start of the body to the end of that paragraph, less one. Counting only up
 * to the cursor misses its paragraph when the cursor is at its very start (16.0.20625).
 */
async function followCursor() {
  if (!live.markdown || !liveWanted()) return;
  try {
    const index = await Word.run(async (context) => {
      const body = context.document.body;
      const here = context.document.getSelection().paragraphs.getFirst().getRange('Whole');
      const before = body.getRange('Start').expandTo(here).paragraphs;
      before.load('$none');
      await context.sync();
      return before.items.length - 1;
    });
    const line = lineOfParagraph(live.lines, index);
    if (line === live.here) return;
    const box = $('live-text');
    box.querySelector('.ln.here')?.classList.remove('here');
    live.here = line;
    const div = /** @type {HTMLElement | undefined} */ (box.children[line]);
    if (!div) return;
    div.classList.add('here');
    const top = div.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + div.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top - box.clientHeight / 3;
  } catch {
    // The selection is somewhere Word does not count from the body (a header, a note): nothing to mark.
  }
}

/** A click on a line: the cursor to the start of its paragraph in Word, which scrolls there. */
async function goToLine(event) {
  const div = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (event.target).closest('.ln'));
  if (!div || busy) return;
  const index = paragraphOfLine(live.lines, Array.prototype.indexOf.call($('live-text').children, div));
  if (index < 0) return;
  try {
    await Word.run(async (context) => {
      const paragraphs = context.document.body.paragraphs;
      paragraphs.load('$none');
      await context.sync();
      paragraphs.items[index]?.getRange('Start').select();
      await context.sync();
    });
  } catch {
    // The document changed under the click (a paragraph gone): the next refresh lines things up again.
  }
}

/**
 * The live block's "Copy all": the whole document's Markdown to the clipboard (the ribbon's Copy as Markdown
 * takes the selection); when Word refuses, selected for a Ctrl+C.
 */
async function copyLive() {
  clearResult();
  if (await writeClipboard(live.markdown)) {
    $('live-copy-label').textContent = t.live.copied;
    setTimeout(() => { $('live-copy-label').textContent = t.live.copy; }, 1500);
  } else {
    // Writing refused (the focus elsewhere, the click too long ago): the Markdown selected, for a Ctrl+C.
    showByHand(live.markdown, t.documentOutLabel, t.copyByHand);
  }
}

/**
 * Follows the document: each selection change marks the cursor's line; where Word signals changes to
 * paragraphs (WordApi 1.6), a changed paragraph's line follows at once and the whole is reconciled once the
 * typing stops; a paragraph added or removed moves the lines after it, so the whole is redone sooner.
 * Without those events, the Markdown is redone when the pane is shown again and after each action of the pane.
 */
function followDocument() {
  Office.context.document.addHandlerAsync(Office.EventType.DocumentSelectionChanged, scheduleCursor);
  if (Office.context.requirements.isSetSupported('WordApi', '1.6')) {
    /** @param {{ uniqueLocalIds?: string[] }} event */
    const changed = async (event) => {
      unpinLive();
      scheduleTidy();
      scheduleLive(LIVE_RECONCILE_DELAY_MS);
      void updateParagraphs(event.uniqueLocalIds ?? []);
    };
    const moved = async () => {
      unpinLive();
      scheduleTidy();
      live.moved = true;
      scheduleLive();
    };
    Word.run(async (context) => {
      context.document.onParagraphChanged.add(changed);
      context.document.onParagraphAdded.add(moved);
      context.document.onParagraphDeleted.add(moved);
      await context.sync();
    }).catch(() => {
      // Not offered in this Word after all: the Markdown is redone on showing the pane and after actions.
    });
  }
  document.addEventListener('visibilitychange', scheduleLive);
  $('live-copy-label').textContent = t.live.copy;
  $('live-readonly').textContent = t.live.readOnly;
  $('live-copy').addEventListener('click', () => void copyLive());
  // Save as .md, as the ribbon's: the click is the gesture the save dialog needs.
  $('live-save-label').textContent = t.verbs.save.button;
  $('live-save').addEventListener('click', () => { setWayBack('save'); void saveAsMarkdown(); });
  $('live-check').textContent = t.verbs.check.button;
  $('live-check').addEventListener('click', () => { setWayBack('check'); unpinLive(); void checkDocument(); });
  $('live-text').addEventListener('click', (event) => void goToLine(event));
}

// --- Appearance ---------------------------------------------------------------------------------------

/** Points every `img[data-icon]` at the chosen style's SVG, 16 px at 1x and 32 px at 2x. */
function applyIcons() {
  for (const img of /** @type {NodeListOf<HTMLImageElement>} */ (document.querySelectorAll('img[data-icon]'))) {
    const name = img.dataset.icon;
    const style = img.dataset.style ?? settings.iconStyle;
    img.src = `assets/icons/pane/${style}-${name}-16.svg`;
    img.srcset = `assets/icons/pane/${style}-${name}-32.svg 2x`;
  }
}

/** Relative luminance of a `#rrggbb` colour, 0 (black) to 1 (white). */
function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Light, dark, or Word's own: Word's Office theme rather than Windows' (§2.11), its pane colours laid over
 * ours so the pane sits in Word like its own; Windows' scheme when Word gives no theme.
 */
function applyTheme() {
  const root = document.documentElement;
  for (const p of ['--bg', '--text']) root.style.removeProperty(p);
  if (settings.theme !== 'word') {
    root.dataset.theme = settings.theme;
    return;
  }
  const theme = Office.context.officeTheme;
  const bg = theme?.bodyBackgroundColor;
  const fg = theme?.bodyForegroundColor;
  const lum = luminance(bg);
  if (!theme || lum === null) {
    root.dataset.theme = 'auto';
    return;
  }
  root.dataset.theme = (theme.isDarkTheme ?? lum < 0.4) ? 'dark' : 'light';
  // Word's colours, checked like any value that reaches a style: a #rrggbb colour or nothing.
  root.style.setProperty('--bg', bg);
  if (luminance(fg) !== null) root.style.setProperty('--text', fg);
}

function persist() {
  $('not-saved').hidden = saveSettings(storage, settings);
}

// --- Settings view ------------------------------------------------------------------------------------

function renderSettings() {
  const smartArt = /** @type {HTMLInputElement} */ ($('opt-smartart'));
  const style = /** @type {HTMLSelectElement} */ ($('opt-style'));
  const charts = /** @type {HTMLInputElement} */ ($('opt-charts'));
  smartArt.checked = settings.smartArt;
  style.value = settings.smartArtStyle;
  style.disabled = !settings.smartArt;
  charts.checked = settings.nativeCharts;
  /** @type {HTMLInputElement} */ ($('opt-keep-sources')).checked = settings.keepSources;
  for (const input of /** @type {NodeListOf<HTMLInputElement>} */ (document.querySelectorAll('input[name="theme"]'))) input.checked = input.value === settings.theme;
  for (const input of /** @type {NodeListOf<HTMLInputElement>} */ (document.querySelectorAll('input[name="icons"]'))) input.checked = input.value === settings.iconStyle;
}

function buildSettings() {
  const style = /** @type {HTMLSelectElement} */ ($('opt-style'));
  style.replaceChildren(...SMARTART_STYLES.map((s) => Object.assign(document.createElement('option'), { value: s, textContent: t.smartArtStyles[s] })));

  $('opt-theme').replaceChildren(...THEMES.map((value) => {
    const label = document.createElement('label');
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'theme', value });
    const span = Object.assign(document.createElement('span'), { textContent: t.themes[value] });
    label.append(input, span);
    return label;
  }));

  $('opt-icons').replaceChildren(...ICON_STYLES.map((value) => {
    const label = Object.assign(document.createElement('label'), { className: 'tile', title: t.iconStyles[value].hint });
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'icons', value });
    input.setAttribute('aria-describedby', 's-icons-note');
    const span = document.createElement('span');
    const icons = Object.assign(document.createElement('span'), { className: 'tile-icons' });
    for (const name of ['paste', 'file', 'settings']) {
      const img = Object.assign(document.createElement('img'), { className: 'ico', alt: '' });
      img.dataset.icon = name;
      img.dataset.style = value; // each tile shows its own style, whatever is chosen
      icons.append(img);
    }
    span.append(icons, Object.assign(document.createElement('strong'), { textContent: t.iconStyles[value].name }), Object.assign(document.createElement('small'), { textContent: t.iconStyles[value].hint }));
    label.append(input, span);
    return label;
  }));

  $('opt-smartart').addEventListener('change', (e) => { settings.smartArt = /** @type {HTMLInputElement} */ (e.target).checked; renderSettings(); persist(); });
  style.addEventListener('change', () => { settings.smartArtStyle = /** @type {any} */ (style.value); persist(); });
  $('opt-charts').addEventListener('change', (e) => { settings.nativeCharts = /** @type {HTMLInputElement} */ (e.target).checked; persist(); });
  $('opt-keep-sources').addEventListener('change', (e) => { settings.keepSources = /** @type {HTMLInputElement} */ (e.target).checked; persist(); });
  $('opt-theme').addEventListener('change', (e) => { settings.theme = /** @type {any} */ (/** @type {HTMLInputElement} */ (e.target).value); applyTheme(); persist(); });
  $('opt-icons').addEventListener('change', (e) => { settings.iconStyle = /** @type {any} */ (/** @type {HTMLInputElement} */ (e.target).value); applyIcons(); persist(); });
  $('reset').addEventListener('click', () => { settings = { ...DEFAULTS }; renderSettings(); applyTheme(); applyIcons(); persist(); });
}

// --- Start --------------------------------------------------------------------------------------------

function fillText() {
  document.documentElement.lang = t.lang;
  const text = {
    'welcome-title': t.welcomeTitle, 'welcome-done': t.welcomeDone,
    'file-open-label': t.fileOpen, 'file-insert-label': t.fileInsert, 'file-choose': t.fileChoose,
    'back-label': t.back, 's-diagrams': t.sectionDiagrams, 's-smartart': t.smartArt, 's-smartart-hint': t.smartArtHint,
    's-style': t.smartArtStyle, 's-charts': t.charts, 's-charts-hint': t.chartsHint, 's-look': t.sectionLook,
    's-theme': t.theme, 's-icons': t.iconStyle, 's-icons-note': t.iconRibbonNote, reset: t.reset, 'not-saved': t.notSaved,
    'diagram-back-label': t.back, 'diagram-title': t.diagram.title, 'diagram-update': t.verbs.update.button, 'diagram-layout-lost': t.diagram.layoutLost,
    's-keep-sources': t.diagram.keep, 's-keep-sources-hint': t.diagram.keepHint, 'remove-sources': t.diagram.remove,
    'nav-settings': t.settings, 'nav-help': t.help,
    'feedback-question': t.feedbackQuestion, 'feedback-good-text': t.feedbackGood, 'feedback-bad-text': t.feedbackBad, 'feedback-problem': t.feedbackProblem,
  };
  for (const [id, value] of Object.entries(text)) $(id).textContent = value;
  for (const id of ['feedback-good', 'feedback-bad', 'feedback-problem']) $(id).title = t.feedbackHint;
  $('diagram-source').setAttribute('aria-label', t.diagram.source);
  /** @type {HTMLTextAreaElement} */ ($('diagram-source')).placeholder = t.diagram.placeholder;
  /** @type {HTMLIFrameElement} */ ($('diagram-preview')).title = t.diagram.preview;
  $('welcome-steps').replaceChildren(...t.welcomeSteps.map((s) => Object.assign(document.createElement('li'), { textContent: s })));
}

function wire() {
  const entry = /** @type {HTMLTextAreaElement} */ ($('entry'));
  entry.addEventListener('paste', (event) => {
    event.preventDefault(); // the Markdown goes into the document, not into the box
    if (busy) return;
    const plain = event.clipboardData?.getData('text/plain') ?? '';
    placeResult('to-word');
    void pastedMarkdown(event.clipboardData?.getData('text/html') ?? '', plain).then((markdown) => enter(markdown, 'paste'));
  });
  // Not an editor (§2.4): typing, deleting and the like do nothing; a paste or a drop is taken above.
  entry.addEventListener('beforeinput', (event) => event.preventDefault());
  entry.addEventListener('dragover', (e) => { e.preventDefault(); entry.classList.add('over'); });
  entry.addEventListener('dragleave', () => entry.classList.remove('over'));
  entry.addEventListener('drop', (e) => {
    e.preventDefault();
    entry.classList.remove('over');
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      if (!busy) void takeFile(file);
    } else {
      enter(e.dataTransfer?.getData('text/plain') ?? '', 'paste');
    }
  });

  $('welcome-done').addEventListener('click', () => { flag.set('welcomed'); $('welcome').hidden = true; });
  $('nav-settings').addEventListener('click', () => showView('settings'));
  $('back').addEventListener('click', () => showView(behindSettings));
  $('nav-help').addEventListener('click', () => openInBrowser(HELP_URL));
  for (const verdict of /** @type {const} */ (['good', 'bad', 'problem'])) $(`feedback-${verdict}`).addEventListener('click', () => sendFeedback(verdict));

  $('file-mode').addEventListener('change', () => setEntryWords(fileMode()));
  const input = /** @type {HTMLInputElement} */ ($('file-input'));
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.value = ''; // the same file can be chosen again
    if (file) void takeFile(file);
  });
}

// --- Commands -----------------------------------------------------------------------------------------

/**
 * Shows the pane and waits, up to a second, for it to have the focus: Word gives the clipboard to a page
 * only then, and `showAsTaskpane()` is what gives it the focus (spike 5, 2026-12-05; `window.focus()` and
 * focusing a field do not). Without the focus, each action says which button to click.
 */
async function showPane() {
  await Office.addin.showAsTaskpane();
  for (let i = 0; i < 20 && !document.hasFocus(); i++) await sleep(50);
}

/** All went well and there is nothing to read: a shortcut may close the pane it opened. */
const nothingToSay = () => $('card').dataset.state === 'ok' && $('notes').hidden;

/**
 * What each command does once the pane is shown. Open and Insert wait in the Markdown → Word section: the
 * file chooser needs a click in the pane. Save converts at once; the card asks for the click the Save As
 * dialog needs when the command's own is too old (writeMarkdownFile).
 * @type {Record<'paste' | 'copy' | 'cut' | 'save' | 'open' | 'insert' | 'settings', () => Promise<void> | void>}
 */
const COMMANDS = {
  paste: () => { showView('main'); setFileMode(null); return pasteClipboard(); },
  copy: () => { setWayBack('copy'); showView('main'); return copyAsMarkdown(); },
  cut: () => { setWayBack('cut'); showView('main'); return copyAsMarkdown(); },
  save: () => { setWayBack('save'); showView('main'); return saveAsMarkdown(); },
  open: () => { showView('main'); setFileMode(canOpen() ? 'open' : 'insert'); $('entry').focus(); },
  insert: () => { showView('main'); setFileMode('insert'); $('entry').focus(); },
  settings: () => showView('settings'),
};

/**
 * Runs a command from the ribbon, the right-click menu or a keyboard shortcut.
 * @param {keyof typeof COMMANDS} name
 * @param {boolean} shortcut Started by a key: the pane closes again when it was closed and has nothing to say.
 * @param {{ completed?: () => void } | undefined} event A ribbon command's, to tell Word it was taken.
 */
async function runCommand(name, shortcut, event) {
  const wasShown = document.visibilityState === 'visible';
  try {
    await showPane();
  } catch {
    // The pane cannot be shown: nothing to say it in, and acting unseen on the clipboard or the document
    // would be worse. The command does nothing; the button or key can be tried again.
    event?.completed?.();
    return;
  }
  event?.completed?.();
  if (busy) return; // the card already says what is under way
  if (name !== 'settings') clearResult();
  await COMMANDS[name]();
  if (shortcut && !wasShown && nothingToSay()) await Office.addin.hide();
}

/** Ribbon and right-click ids (manifest.xml), then shortcut ids (shortcuts.json). */
function associateCommands() {
  for (const name of /** @type {Array<keyof typeof COMMANDS>} */ (Object.keys(COMMANDS))) {
    Office.actions.associate(name, (event) => void runCommand(name, false, event));
  }
  for (const name of /** @type {const} */ (['paste', 'copy', 'cut'])) {
    Office.actions.associate(`${name}Shortcut`, () => void runCommand(name, true, undefined));
  }
}

Office.onReady(() => {
  t = textFor(Office.context.displayLanguage);
  settings = loadSettings(storage);
  fillText();
  buildSettings();
  renderSettings();
  applyTheme();
  applyIcons();
  wire();
  startDiagrams();

  setFileMode(null);
  showLiveHint(t.engineLoading);
  followDocument();
  worker.postMessage({ type: 'start' });
  // Opened from the Add-ins menu, or loaded hidden for a command that runs next: idle (D4).
  showView('main');
  associateCommands();
});
