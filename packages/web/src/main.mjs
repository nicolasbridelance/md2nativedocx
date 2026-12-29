/**
 * The page: the editor, the engine's status and the conversion's steps. All the work happens in the
 * worker (worker.mjs); this side only shows what is going on, so the page never freezes.
 */

import { MESSAGES, languageOfTag } from './i18n.mjs';
import { setUpLanguageMenu, store } from './site-nav.mjs';
import { EXAMPLES } from './examples.mjs';
import { drawioExample } from './drawio-example.mjs';
import { SAMPLES, SAMPLE_PAGES, drawSample, exampleMenu } from './samples.mjs';
import { setUpExampleMenu } from './example-menu.mjs';
import { instantPreviewPath, showsInstantPreview } from './instant-preview.mjs';
import { pageById } from './site-pages.mjs';
import { TRIES } from './home-showcase.mjs';
import { PANDOC_RELEASE } from './pandoc-release.mjs';
import { suggestedFormat } from './format-choice.mjs';
import { documentLanguageTag } from '../../cli/src/documentLanguage.mjs';
import { feedbackIssueUrl } from './feedback-report.mjs';
import { BUILD_INFO } from './build-info.mjs';
import { WAY_BACK_NOTES, wayBackNotes } from './way-back-notes.mjs';
import { WORD_FILE_LIMITS } from '../../cli/src/word/docx-file.mjs';
import { setUpLivePreview } from './live-preview.mjs';
import { decoded, droppedFiles, fileNameOf, isMarkdownFile, isPictureFile, mentions, pictureFinder, pictureMarkdown, pictureOf, readPictures } from './pictures.mjs';
import { createDownloadMeter } from './engine-progress.mjs';
import { openedFileText, repairDiagramInput } from './diagram-input.mjs';
import { baseName, cleanFileName, documentTitle, outputFileName } from './file-name.mjs';
import { copyNote } from './copy-notes.mjs';
import { deflatedZip } from './zip.mjs';
import { pastedAt, replaceInEditor, staysPlain } from './word-paste.mjs';
import { isOfficeHtml, isStructuredHtml, officeApp, placedMarkdown } from '../../cli/src/word/word-clipboard.mjs';

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const editor = /** @type {HTMLTextAreaElement} */ ($('markdown'));
const downloadButton = /** @type {HTMLButtonElement} */ ($('download-button'));
const copyButton = /** @type {HTMLButtonElement} */ ($('copy-button'));
const printButton = /** @type {HTMLButtonElement} */ ($('print-button'));
const engineProgress = /** @type {HTMLProgressElement} */ ($('engine-progress'));
const engineAction = /** @type {HTMLButtonElement} */ ($('engine-action'));
const options = {
  smartArt: /** @type {HTMLInputElement} */ ($('opt-smartart')),
  nativeCharts: /** @type {HTMLInputElement} */ ($('opt-charts')),
  diagramSource: /** @type {HTMLInputElement} */ ($('opt-source')),
  toc: /** @type {HTMLInputElement} */ ($('opt-toc')),
};
/** The document language: empty for the browser's, else a tag the person typed (`.docx` and `.odt`). */
const languageInput = /** @type {HTMLInputElement} */ ($('opt-lang'));
const formatInputs = /** @type {HTMLInputElement[]} */ ([...document.querySelectorAll('input[name="format"]')]);
/** Which options mean something for each format (a deck has no SmartArt, charts or table of contents). */
const OPTIONS_FOR = { docx: ['smartArt', 'nativeCharts', 'diagramSource', 'toc'], odt: ['toc'], pptx: [], drawio: [], pdf: ['smartArt'] };
const MIME = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text',
  drawio: 'application/vnd.jgraph.mxfile',
};

// The page's language is its address's (/fr/… is French, /zh/… Chinese), written into the HTML by the build.
const lang = languageOfTag(document.documentElement.lang) ?? 'en';
const page = pageById(document.body.dataset.page);
const t = { ...MESSAGES[lang], ...page.text[lang] };
const redirecting = setUpLanguageMenu(lang);
/** The draw.io page asks for a file in place of the editor, which stays empty and out of sight. */
const drawingPage = page.source === 'drawio';
/** The text the page opens on; the draw.io page's example is a file (drawio-example.mjs). */
const pageExample = drawingPage ? '' : EXAMPLES[page.id][lang];

/** Each page keeps its own draft, so a page reached from a search opens on its own example. */
const DRAFT_KEY = page.id === 'markdown-to-word' ? 'draft' : `draft.${page.id}`;

// --- state ---------------------------------------------------------------------------------------

/** @type {{ phase: string, loaded?: number, total?: number, ms?: number, reason?: string }} */
let engine = { phase: 'idle' };
/** The download's speed and time left, measured from the worker's steps (engine-progress.mjs). */
let downloadMeter = createDownloadMeter();
/** @type {import('./engine-progress.mjs').DownloadView | null} */
let engineDownload = null;
/**
 * A document being prepared, then its steps until the next one. `total` stays undefined until the diagrams are
 * counted; `settle` hands the result to whoever asked for it (the download, or Copy for Word).
 * @typedef {{ id: number, format: Format, markdown: string, version: number, step: string, done?: number, total?: number, waiting: boolean, settle: (made: Made | null) => void }} Job
 */
/** @type {Job | null} */
let job = null;
let nextJobId = 1;
let sourceName = '';
/**
 * A prepared document: its file (an object URL), the name it is saved under and, for Word, its clipboard form.
 * @typedef {{ version: number, format: Format, name: string, url: string, warnings: string[], copy: { html: string, text: string, warnings: string[] } | null, downloaded: boolean }} Made
 */
/** The last document prepared, kept while the text, format and options it was made from stay the same. @type {Made | null} */
let made = null;
/** Bumped on each change to what the document is made from: a prepared one is then out of date. */
let inputVersion = 0;
/** The Word document being read into the editor, if any; the last one opened wins. @type {null | { id: number, file: File }} */
let wordJob = null;
/**
 * The draw.io file at hand (ADR 0017), beside the text in the editor, which it leaves alone: the document being made
 * from it, if any, and those already made, by format.
 * @type {null | { file: File, making: null | { id: number, format: 'docx' | 'odt' }, made: Partial<Record<'docx' | 'odt', { url: string, name: string, warnings: string[] }>> }}
 */
let drawing = null;
/**
 * The pictures at hand for the Markdown in the editor (pictures.mjs): those dropped, and those of the Word document
 * it came from. Kept in this tab only: after a reload, the draft names them without having them.
 * @type {import('./pictures.mjs').Picture[]}
 */
let pictures = [];
/** Changes with them, so that the preview draws their sections again. */
let picturesVersion = 0;
/** What the note under the editor says of them. @type {{ added: number, missing: string[], refused: string[] }} */
let pictureNews = { added: 0, missing: [], refused: [] };
/**
 * The pictures of the Word document in the editor, in the folder its Markdown names: what its `.zip` holds.
 * @type {null | { name: string, folder: string, images: Array<{ name: string, data: Uint8Array }> }}
 */
let wordPictures = null;
/**
 * Office content pasted as plain text, being made into Markdown, by the worker's request: what was pasted, and where.
 * @type {Map<number, { start: number, pasted: string, plain: string, fromWord: boolean, settle: () => void, settled: Promise<void> }>}
 */
const wordPastes = new Map();
/** A document asked for while a paste is being converted: it waits for the Markdown. */
let waitingForPaste = false;
/** What the engine writes. @typedef {'docx' | 'pptx' | 'odt' | 'drawio'} Format */
/** What the page offers: those, and a PDF, which the browser prints from the preview (ADR 0022). @typedef {Format | 'pdf'} Choice */
/** The format the person picked on this visit, or the page's own (Mermaid → PowerPoint…); until then the page suggests one from the text. @type {Choice | null} */
let chosenFormat = page.format;
/** Whether the text may suggest a deck: not one of the site's examples, which show a Word document until the person picks another format. */
let suggestsFormat = true;

// Next to app.js at the site's root, whichever page loaded it.
const worker = new Worker(new URL('worker.js', import.meta.url), { type: 'module' });

// The Word document the Markdown becomes, beside the editor, as the person types.
const preview = setUpLivePreview({
  editor,
  frame: /** @type {HTMLIFrameElement} */ ($('preview-frame')),
  panel: $('editor-panel'),
  viewButtons: /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll('.view-switch button')]),
  worker,
  t,
  // What the .docx gets: SmartArt or shapes, and its language.
  options: () => ({ smartArt: options.smartArt.checked, lang: documentLanguage(), pictures: { paths: pictures.map(({ path }) => path), version: picturesVersion } }),
  pictures: () => pictures,
  onMissing: showMissingPictures,
  store,
  // The page's example, drawn when the site was built, at the site's root like app.js.
  instant: (markdown, previewOptions) =>
    !drawingPage && showsInstantPreview(markdown, pageExample, previewOptions) ? new URL(instantPreviewPath(page.id, lang), import.meta.url) : null,
});

// --- text ----------------------------------------------------------------------------------------

/** The texts the script writes itself; the page's HTML already holds the rest, in its language. */
function applyLanguage() {
  editor.placeholder = t.placeholder;
  $('engine-why-text').textContent = t.engineWhyText(mb(PANDOC_RELEASE.wasmBytes, 1), PANDOC_RELEASE.version);
  renderEngine();
  renderEditorMeta();
  renderFormat();
  renderLanguageOption();
  renderJob();
}

// --- document language ---------------------------------------------------------------------------

/**
 * The browser's first language, as the document's by default: the person converts for themselves, as in the
 * Word add-in, which takes Word's. `en-US` (the template's) if the browser gives none.
 */
function browserDocumentLanguage() {
  return documentLanguageTag(navigator.languages?.[0] ?? navigator.language) ?? 'en-US';
}

/** The language the document gets when the Markdown sets none: the one typed, if it is a tag, else the browser's. */
function documentLanguage() {
  return documentLanguageTag(languageInput.value) ?? browserDocumentLanguage();
}

function renderLanguageOption() {
  const browserTag = browserDocumentLanguage();
  const invalid = languageInput.value.trim() !== '' && documentLanguageTag(languageInput.value) === undefined;
  languageInput.placeholder = browserTag;
  languageInput.setAttribute('aria-invalid', String(invalid));
  $('opt-lang-hint').textContent = invalid ? t.optLangInvalid(browserTag) : t.optLangHint(browserTag);
}

// --- output format -------------------------------------------------------------------------------

/** @returns {Choice} */
function currentFormat() {
  return chosenFormat ?? (suggestsFormat ? suggestedFormat(editor.value) : 'docx');
}

function renderFormat() {
  const format = currentFormat();
  for (const input of formatInputs) input.checked = input.value === format;
  $('convert-box').dataset.format = format;
  renderAction();
  const note = $('format-note');
  // A deck picked from the text alone: said, or the choice would seem to change by itself.
  note.textContent = [chosenFormat === null && format === 'pptx' ? t.formatSuggested : '', t.formatNote[format]].filter(Boolean).join(' ');
  note.hidden = !note.textContent;
  for (const [key, input] of Object.entries(options)) input.disabled = !OPTIONS_FOR[format].includes(key);
  languageInput.disabled = format === 'pptx' || format === 'drawio';
}

for (const input of formatInputs) {
  input.addEventListener('change', () => {
    chosenFormat = /** @type {Choice} */ (input.value);
    inputChanged();
    renderFormat();
  });
}

/** Megabytes with `digits` decimals, in the page's language. */
function mb(bytes, digits = 0) {
  return (bytes / 1e6).toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

// --- engine status -------------------------------------------------------------------------------

function renderEngine() {
  const status = $('engine-status');
  status.className = 'status';
  engineProgress.hidden = true;
  engineAction.hidden = true;
  switch (engine.phase) {
    case 'idle':
      status.textContent = t.engineIdle;
      break;
    case 'saveData':
      status.textContent = t.engineSaveData;
      engineAction.textContent = t.engineLoadNow;
      engineAction.hidden = false;
      break;
    case 'download':
    case 'cache': {
      const percent = engineDownload?.percent ?? 0;
      const wire = engineDownload?.wireTotal ? { done: mb(engineDownload.wireDone ?? 0, 1), total: mb(engineDownload.wireTotal, 1) } : null;
      status.textContent = engine.phase === 'cache' ? t.engineCache : t.engineDownload(percent, wire);
      engineProgress.hidden = false;
      engineProgress.value = percent;
      break;
    }
    case 'verify':
      status.textContent = t.engineVerify;
      engineProgress.hidden = false;
      engineProgress.removeAttribute('value'); // indeterminate
      break;
    case 'compile':
      status.textContent = t.engineCompile;
      engineProgress.hidden = false;
      engineProgress.removeAttribute('value');
      break;
    case 'ready':
      status.textContent = t.engineReady(((engine.ms ?? 0) / 1000).toLocaleString(lang, { maximumFractionDigits: 1 }));
      status.className = 'status ok';
      break;
    case 'failed': {
      const text = { unsupported: t.engineUnsupported, network: t.engineNetwork, integrity: t.engineIntegrity }[engine.reason ?? ''] ?? t.engineInternal;
      status.textContent = text;
      status.className = 'status error';
      if (engine.reason !== 'unsupported') {
        engineAction.textContent = t.retry;
        engineAction.hidden = false;
      }
      break;
    }
  }
  // While the engine is not there yet, the "why" stays open: that is the question people have.
  /** @type {HTMLDetailsElement} */ ($('engine-why')).open = engine.phase !== 'ready' && engine.phase !== 'failed';
  renderPreviewWait(status.textContent, engine.phase === 'failed');
}

/**
 * The same news in the preview, where the eyes are while it waits: how far the engine is, and for a download
 * the connection's speed and the time left, so that what is waited for is plain.
 */
function renderPreviewWait(statusText, failed) {
  if (engine.phase === 'ready') return;
  if (failed) return preview.waiting({ text: statusText, error: true });
  if (engine.phase === 'download' || engine.phase === 'cache') {
    const percent = engineDownload?.percent ?? 0;
    /** @type {string[]} */
    const detail = [];
    if (engineDownload?.bytesPerSecond) detail.push(t.previewSpeed(mb(engineDownload.bytesPerSecond, 1)));
    if (engineDownload?.secondsLeft !== null && engineDownload?.secondsLeft !== undefined) detail.push(t.previewTimeLeft(timeLeft(engineDownload.secondsLeft)));
    const text = engine.phase === 'cache' ? t.previewEngineCache(percent) : t.previewEngineDownload(percent);
    const line = detail.join(' · ');
    // The time left alone starts the line: its first letter goes up ("encore…" → "Encore…").
    return preview.waiting({ text, detail: line.charAt(0).toLocaleUpperCase(lang) + line.slice(1), percent });
  }
  if (engine.phase === 'verify' || engine.phase === 'compile') return preview.waiting({ text: statusText, percent: null });
  if (engine.phase === 'saveData') return preview.waiting({ text: statusText });
}

/** A duration for a person: seconds under a minute, then minutes. */
function timeLeft(seconds) {
  if (seconds < 60) return new Intl.NumberFormat(lang, { style: 'unit', unit: 'second', unitDisplay: 'long' }).format(Math.max(seconds, 1));
  return new Intl.NumberFormat(lang, { style: 'unit', unit: 'minute', unitDisplay: 'long' }).format(Math.ceil(seconds / 60));
}

function startEngine() {
  engine = { phase: 'download', loaded: 0, total: PANDOC_RELEASE.wasmBytes };
  downloadMeter = createDownloadMeter();
  engineDownload = null;
  renderEngine();
  worker.postMessage({ type: 'start' });
}

// --- conversion ----------------------------------------------------------------------------------

const STEPS = ['read', 'diagrams', 'write', 'finish'];

function renderJob() {
  if (!job) return;
  const list = $('steps');
  list.replaceChildren();
  const add = (text, state) => {
    const li = document.createElement('li');
    li.textContent = text;
    if (state) li.className = state;
    list.append(li);
  };
  if (job.waiting) {
    let text = t.stepWait;
    if (engine.phase === 'download' && engine.loaded && engine.total) text = t.stepWaitDownload(Math.round((engine.loaded / engine.total) * 100));
    else if (engine.phase === 'verify' || engine.phase === 'compile' || engine.phase === 'cache') text = t.stepWaitPrepare;
    add(text, 'active');
  }
  const current = job.waiting ? -1 : STEPS.indexOf(job.step);
  STEPS.forEach((step, index) => {
    const state = job?.step === 'done' || index < current ? 'done' : index === current ? 'active' : '';
    const format = job?.format ?? 'docx';
    let text = { read: t.stepRead, write: t.stepWrite[format], finish: t.stepFinish[format] }[step];
    if (step === 'diagrams') text = t.stepDiagrams(job?.done ?? 0, job?.total);
    add(/** @type {string} */ (text), state);
  });
}

/** A document being prepared, still on its steps. */
const preparing = () => waitingForPaste || (job !== null && job.step !== 'done');

/** The prepared document, if nothing it was made from has changed since. */
const upToDate = () => (made?.version === inputVersion ? made : null);

/** The text, the format or an option changed: the document prepared before is not this one any more. */
function inputChanged() {
  inputVersion += 1;
  if (made) URL.revokeObjectURL(made.url);
  made = null;
  renderAction();
}

/**
 * The download button and Copy for Word: what a click does now. While a document is being prepared they
 * are `aria-disabled`, not `disabled`: a disabled button drops the focus to the page, so someone on the
 * keyboard or a screen reader would start again from the top after each click. Their handlers already
 * ignore a click while `preparing()`.
 */
function renderAction() {
  const busy = preparing() || printing;
  downloadButton.setAttribute('aria-disabled', String(busy));
  copyButton.setAttribute('aria-disabled', String(busy));
  printButton.setAttribute('aria-disabled', String(busy));
  if (printing) downloadButton.textContent = t.preparing;
  else if (busy) downloadButton.textContent = waitingForPaste || job?.waiting ? t.preparingQueued : t.preparing;
  else downloadButton.textContent = upToDate()?.downloaded ? t.downloadAgain : t.downloadAs[currentFormat()];
}

/**
 * Prepares the document from the editor's text, showing its steps.
 * @returns {Promise<Made | null>} `null` when there is nothing to prepare or it failed (the page says why).
 */
/** @param {Format} format */
async function prepare(format) {
  if (wordPastes.size > 0) {
    waitingForPaste = true;
    renderAction();
    while (wordPastes.size > 0) await Promise.all([...wordPastes.values()].map((paste) => paste.settled));
    waitingForPaste = false;
    renderAction();
  }
  const markdown = editor.value;
  const result = $('result');
  result.hidden = false;
  const status = $('result-status');
  status.className = 'status';
  for (const id of ['saved-name', 'open-hint', 'into-hint', 'warnings', 'feedback']) $(id).hidden = true;
  $('copy-status').textContent = t.copyHint;
  if (!markdown.trim()) {
    $('steps').replaceChildren();
    status.textContent = t.emptyInput;
    job = null;
    return null;
  }
  if (engine.phase === 'failed' || engine.phase === 'idle' || engine.phase === 'saveData') startEngine();
  status.textContent = '';
  /** @type {(made: Made | null) => void} */
  let settle = () => {};
  const settled = /** @type {Promise<Made | null>} */ (new Promise((resolve) => (settle = resolve)));
  job = { id: nextJobId++, format, markdown, version: inputVersion, step: 'read', done: 0, total: undefined, waiting: engine.phase !== 'ready', settle };
  renderAction();
  renderJob();
  const named = repairDiagramInput(markdown).markdown;
  worker.postMessage({
    type: 'convert',
    id: job.id,
    markdown,
    options: {
      format,
      // A deck's title, in its properties (a lone draw.io page's name): the document's own, else the file's name; the engine's otherwise.
      title: documentTitle(named) || cleanFileName(baseName(sourceName)) || undefined,
      smartArt: options.smartArt.checked,
      nativeCharts: options.nativeCharts.checked,
      diagramSource: options.diagramSource.checked,
      toc: options.toc.checked,
      pictures: pictures.map(({ path, data }) => ({ path, data })),
      ...(format === 'pptx' || format === 'drawio' ? {} : { lang: documentLanguage() }),
    },
  });
  if (window.matchMedia('(max-width: 860px)').matches) result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  return settled;
}

/** Has the browser save a file. @param {string} url @param {string} name */
function saveFile(url, name) {
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
}

/**
 * Saves the prepared document as the browser saves a download. Started by the page once the document is
 * ready, which a browser may block (Safari on iOS can): the button then says "Download again", a click of
 * the person's own.
 * @param {Made} document_
 */
function save(document_) {
  saveFile(document_.url, document_.name);
  document_.downloaded = true;
  $('saved-name').textContent = t.downloaded(document_.name);
  $('saved-name').hidden = false;
  $('open-hint').textContent = t.openIn[document_.format];
  $('open-hint').hidden = false;
  renderAction();
}

/** The button: the document saved, prepared first unless it already is. */
async function download() {
  if (preparing() || printing) return;
  const format = currentFormat();
  if (format === 'pdf') return printDocument();
  const ready = upToDate() ?? (await prepare(format));
  if (ready) save(ready);
}

// --- print and PDF (ADR 0022) ----------------------------------------------------------------------

/** Whether a print waits for the preview to draw the whole document. */
let printing = false;

/**
 * The browser's print window on the document as the preview draws it: a printer, or Save as PDF. The page
 * around it is never printed.
 */
async function printDocument() {
  if (preparing() || printing) return;
  const status = $('result-status');
  if (!editor.value.trim()) {
    $('result').hidden = false;
    $('steps').replaceChildren();
    for (const id of ['saved-name', 'open-hint', 'into-hint', 'warnings', 'feedback']) $(id).hidden = true;
    status.className = 'status';
    status.textContent = t.emptyInput;
    return;
  }
  if (engine.phase === 'failed' || engine.phase === 'idle' || engine.phase === 'saveData') startEngine();
  printing = true;
  renderAction();
  const title = outputFileName({ sourceName, markdown: repairDiagramInput(editor.value).markdown, untitled: t.untitled, extension: '' });
  const printed = await preview.print(title);
  printing = false;
  renderAction();
  if (!printed && engine.phase === 'failed') {
    $('result').hidden = false;
    status.className = 'status error';
    status.textContent = t.printFailed;
  }
}

/** The notes under the result: those of the file, and after a copy those of the copy too. @param {string[]} warnings */
function showWarnings(warnings) {
  $('warnings').hidden = warnings.length === 0;
  $('warnings-title').textContent = t.warningsTitle(warnings.length);
  $('warnings-list').replaceChildren(...warnings.map((w) => Object.assign(document.createElement('li'), { textContent: w })));
}

/** Says why there is nothing to copy (empty text, failed conversion): the page already shows the reason. */
class NothingToCopy extends Error {}

/**
 * Puts the Word document on the clipboard as HTML (diagrams as VML shapes) and as plain text (the Markdown),
 * prepared first unless it already is. Written within the click, the content promised for when it is ready:
 * the browser treats it as the person's own copy even when the engine is still downloading.
 */
async function copyForWord() {
  if (preparing() || currentFormat() !== 'docx') return;
  const ready = upToDate();
  const copy = (ready ? Promise.resolve(ready) : prepare('docx')).then((document_) => {
    if (!document_?.copy) throw new NothingToCopy();
    return document_.copy;
  });
  const status = $('copy-status');
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': copy.then((c) => new Blob([c.html], { type: 'text/html' })),
        'text/plain': copy.then((c) => new Blob([c.text], { type: 'text/plain' })),
      }),
    ]);
    status.textContent = t.copied;
    $('into-hint').hidden = false;
    const copied = await copy;
    if (made?.copy === copied) showWarnings([...made.warnings, ...copied.warnings.map((w) => copyNote(w, t))]);
  } catch (err) {
    if (await copy.then(() => false, (reason) => reason instanceof NothingToCopy)) return; // the page says why
    status.textContent = t.copyRefused(err instanceof Error ? err.message : String(err));
  }
}

worker.onmessage = (event) => {
  const message = event.data;
  if (preview.handle(message)) return;
  if (wordPastes.has(message.id) && (message.type === 'markdown' || message.type === 'failed')) return wordPasteDone(message);
  if (wordJob && message.id === wordJob.id && (message.type === 'markdown' || message.type === 'failed')) {
    wordFileDone(message);
  } else if (drawing?.making && message.id === drawing.making.id && (message.type === 'done' || message.type === 'failed')) {
    drawioDone(message);
  } else if (message.type === 'engine') {
    engine = { ...engine, ...message };
    if (message.phase === 'download' || message.phase === 'cache') engineDownload = downloadMeter.update(message, performance.now());
    renderEngine();
    if (message.phase === 'ready' && job?.waiting) {
      job.waiting = false;
      renderAction();
    }
    if (job) renderJob();
  } else if (message.type === 'engine-failed') {
    engine = { phase: 'failed', reason: message.reason };
    renderEngine();
    // A queued conversion receives its own "failed" message from the worker.
  } else if (message.type === 'progress' && job && message.id === job.id) {
    job.waiting = false;
    job.step = message.step;
    if (message.step === 'diagrams') {
      job.done = message.done;
      job.total = message.total;
    }
    renderAction();
    renderJob();
  } else if (message.type === 'done' && job && message.id === job.id) {
    job.step = 'done';
    renderJob();
    const format = /** @type {Format} */ (message.format);
    if (made) URL.revokeObjectURL(made.url);
    made = {
      version: job.version,
      format,
      name: outputFileName({ sourceName, markdown: repairDiagramInput(job.markdown).markdown, untitled: t.untitled, extension: `.${format}` }),
      url: URL.createObjectURL(new Blob([message.document], { type: MIME[format] })),
      warnings: message.warnings,
      copy: message.copy ?? null,
      downloaded: false,
    };
    const status = $('result-status');
    status.className = 'status ok';
    status.textContent = t.done((message.ms / 1000).toLocaleString(lang, { maximumFractionDigits: 1 }), message.diagrams);
    // Said here too: the preview, which says it as the person types, may be out of view.
    if (message.missingPictures && job.version === inputVersion) showMissingPictures(message.missingPictures);
    const warnings = /** @type {string[]} */ (message.warnings);
    showWarnings(warnings);
    showFeedback({ format, types: message.types ?? {}, kinds: message.kinds, warnings, ms: message.ms });
    job.settle(made);
    renderAction();
  } else if (message.type === 'failed' && job && message.id === job.id) {
    const failed = job;
    $('steps').replaceChildren();
    const status = $('result-status');
    status.className = 'status error';
    status.textContent = `${t.failed} ${message.message}`;
    showFeedback({ format: failed.format, types: {}, warnings: [], error: String(message.message) });
    job = null;
    failed.settle(null);
    renderAction();
  }
};

worker.onerror = (event) => {
  event.preventDefault();
  engine = { phase: 'failed', reason: 'internal' };
  renderEngine();
  forgetPastes();
  if (drawing?.making) drawioDone({ type: 'failed', message: t.engineInternal });
  const lost = preparing() ? job : null;
  if (lost) {
    job = null;
    lost.settle(null);
  }
  renderAction();
};

// --- feedback ------------------------------------------------------------------------------------------

/**
 * Points 👍, 👎 and "Report a problem" at a GitHub issue prefilled with what this conversion was (never the
 * document): plain links, so the page itself sends nothing. After a failure, only the problem link.
 * @param {Omit<import('./feedback-report.mjs').FeedbackFacts, 'verdict' | 'surface' | 'versions' | 'environment'>} facts
 */
function showFeedback(facts) {
  const text = { commentPrompt: t.feedbackComment, notesCaution: t.feedbackNotesCaution };
  const common = { ...facts, surface: /** @type {const} */ ('site'), versions: { ...BUILD_INFO, pandoc: PANDOC_RELEASE.version }, environment: navigator.userAgent };
  const failed = facts.error !== undefined;
  for (const verdict of /** @type {const} */ (['good', 'bad', 'problem'])) {
    const link = /** @type {HTMLAnchorElement} */ ($(`feedback-${verdict}`));
    link.href = feedbackIssueUrl({ ...common, verdict }, text);
    link.hidden = failed && verdict !== 'problem';
  }
  $('feedback-question').hidden = failed;
  $('feedback').hidden = false;
}

// --- editor --------------------------------------------------------------------------------------

/** One of the site's own examples, not changed since it was loaded. @param {string} text */
const isExample = (text) => text === pageExample || SAMPLES[lang].includes(text) || exampleMenu(lang).entries.some((e) => e.text === text) || Object.values(TRIES).some(({ examples }) => examples[lang] === text);

function renderEditorMeta() {
  $('source-name').textContent = sourceName ? t.loadedFrom(sourceName) : isExample(editor.value) ? t.exampleText : '';
  $('char-count').textContent = editor.value ? t.charCount(editor.value.length) : '';
}

let saveTimer = 0;
editor.addEventListener('input', () => {
  if (!editor.value.trim()) suggestsFormat = true; // a text of their own starts here
  inputChanged();
  renderEditorMeta();
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    store.set(DRAFT_KEY, editor.value);
    if (!chosenFormat) renderFormat();
  }, 400);
});

/**
 * Another text in the editor, with the pictures that came with it: the last one's are forgotten.
 * @param {string} text @param {string} [name]
 * @param {{ given?: import('./pictures.mjs').Picture[], refused?: string[], word?: typeof wordPictures }} [more]
 */
function setText(text, name = '', { given = [], refused = [], word = null } = {}) {
  forgetPastes();
  clearTimeout(missingTimer); // what the last text missed
  pictures = given;
  picturesVersion += 1;
  pictureNews = { added: word ? 0 : given.length, missing: [], refused };
  renderPictureNote();
  editor.value = text;
  sourceName = name;
  suggestsFormat = !isExample(text);
  wordPictures = word;
  store.set(DRAFT_KEY, text);
  inputChanged();
  renderEditorMeta();
  preview.refresh();
  renderFormat();
}

/** Shows the panel that asks for a Word document, or gives its place back to the editor. @param {boolean} asking */
function askForWord(asking) {
  if (!$('convert').classList.toggle('asking', asking)) preview.refresh(); // drawn again at its size
}

/**
 * Files chosen or dropped: a Markdown or a Word document takes the editor's place, the pictures go with the Markdown,
 * the one just opened or the one already there. A draw.io file leaves the text as it is.
 * @param {import('./pictures.mjs').DroppedFile[]} files
 */
async function openFiles(files) {
  if (drawingPage) return openOnDrawingPage(files.map(({ file }) => file));
  const images = files.filter(({ file }) => isPictureFile(file.name, file.type));
  const texts = files.filter((file) => !images.includes(file));
  // A folder is dropped for its pictures too: its Markdown never takes the place of a text of the person's own.
  const replaceable = !editor.value.trim() || isExample(editor.value);
  const chosen = texts.find(({ fromFolder }) => !fromFolder) ?? texts.find(({ path, file }) => isMarkdownFile(path) && (replaceable || file.name === sourceName));
  if (chosen) {
    const { file } = chosen;
    askForWord(false);
    if (/\.docx$/i.test(file.name) || file.type === MIME.docx) return openWordFile(file);
    if (/\.drawio$/i.test(file.name)) return openDrawioFile(file);
    hideWordNote();
    const text = openedFileText(await file.text(), file.name);
    const { pictures: given, refused } = await readPictures(namedIn(text, images), 0);
    setText(text, file.name, { given, refused });
    editor.focus();
  } else if (images.length > 0) {
    askForWord(false);
    await addPictures(images);
  }
}

// --- pictures (pictures.mjs) --------------------------------------------------------------------------------

/** Of a whole folder, only the pictures the text names: the others are not even read. @param {string} text @param {import('./pictures.mjs').DroppedFile[]} images */
const namedIn = (text, images) => images.filter(({ path, fromFolder }) => !fromFolder || mentions(text, path));

/** Adds pictures to those of the text in the editor; those it names nowhere are written in it, at the caret. @param {import('./pictures.mjs').DroppedFile[]} images */
async function addPictures(images) {
  const wanted = namedIn(editor.value, images);
  const kept = pictures.filter(({ path }) => !wanted.some((image) => image.path === path));
  const { pictures: given, refused } = await readPictures(wanted, kept.reduce((total, { data }) => total + data.size, 0));
  pictures = [...kept, ...given];
  picturesVersion += 1;
  pictureNews = { ...pictureNews, added: pictures.length - (wordPictures?.images.length ?? 0), refused };
  const fresh = given.filter(({ path }) => !mentions(editor.value, path)).map(({ path }) => path);
  if (fresh.length > 0) {
    const [start, end] = [editor.selectionStart, editor.selectionEnd];
    replaceInEditor(editor, start, end, placedMarkdown(pictureMarkdown(fresh), editor.value.slice(0, start), editor.value.slice(end)));
  }
  inputChanged();
  renderPictureNote();
  preview.refresh();
}

let missingTimer = 0;
/** Once the typing rests: a name being written is not a missing picture. @param {string[]} missing */
function showMissingPictures(missing) {
  clearTimeout(missingTimer);
  missingTimer = window.setTimeout(() => {
    pictureNews = { ...pictureNews, missing };
    renderPictureNote();
  }, 700);
}

/** The line under the editor about the text's pictures: those missing, those there, those refused. */
function renderPictureNote() {
  const { added, refused } = pictureNews;
  const isRefused = pictureFinder(refused);
  const missing = pictureNews.missing.filter((source) => isRefused(source) < 0).map(decoded); // said once, with the reason
  /** Each name on its own side of the text around it, whatever the directions of the two. @param {string[]} names */
  const list = (names) => names.slice(0, 5).map((name) => `\u2068${fileNameOf(name)}\u2069`).join(', ') + (names.length > 5 ? '…' : '');
  const lines = [
    ...(missing.length > 0 ? [t.picturesMissing(missing.length, list(missing))] : added > 0 ? [t.picturesHere(added)] : []),
    ...(refused.length > 0 ? [t.picturesRefused(list(refused))] : []),
  ];
  $('pictures-text').textContent = lines.join(' ');
  $('pictures-add').hidden = missing.length + refused.length === 0;
  $('pictures-note').hidden = lines.length === 0;
}

// --- a Word document into the editor (ADR 0014 §B) --------------------------------------------------------

/** In MB as the limits are set (docx-file.mjs: 50 and 200 × 1024 × 1024). @param {number} n */
const mib = (n) => Math.round(n / (1024 * 1024));

/**
 * The note under the editor about a Word document or a draw.io file.
 * @param {'' | 'ok' | 'error'} kind
 * @param {string} text
 * @param {{ notes?: string[], anyway?: boolean, save?: string, drawio?: boolean }} [more] What the way back changed; the choice
 *   to go on; what the button that saves the Markdown says (none without it); the two documents of a draw.io file.
 */
function showWordNote(kind, text, { notes = [], anyway = false, save = '', drawio = false } = {}) {
  const status = $('docx-status');
  status.className = kind ? `status ${kind}` : 'status';
  status.textContent = text;
  $('docx-notes').replaceChildren(...notes.map((n) => Object.assign(document.createElement('li'), { textContent: n })));
  $('docx-notes').hidden = notes.length === 0;
  $('docx-anyway').hidden = !anyway;
  $('docx-save').textContent = save;
  $('docx-save').hidden = !save;
  for (const format of DRAWIO_TARGETS) $(`drawio-${format}`).hidden = !drawio;
  $('docx-note').hidden = false;
}

function hideWordNote() {
  wordJob = null;
  forgetDrawing();
  $('docx-note').hidden = true;
}

/**
 * Reads a `.docx` into the editor, in the worker: the archive under the counted-decompression limits, then the
 * Word add-in's way to Markdown. Above 50 MB decompressed the person is asked, for this file only.
 * @param {File} file
 * @param {boolean} [allowLarge]
 */
async function openWordFile(file, allowLarge = false) {
  forgetDrawing();
  const id = nextJobId++;
  wordJob = { id, file };
  // The archive's own bytes count too: past the hard limit it is not even loaded into memory. (A ZIP can
  // hold bytes no entry uses, but a Word document never does.)
  if (file.size > WORD_FILE_LIMITS.refuseAbove) return showWordNote('error', t.docxTooLargeNever(mib(WORD_FILE_LIMITS.refuseAbove)));
  showWordNote('', t.docxReading(file.name));
  const bytes = await file.arrayBuffer();
  if (wordJob?.id !== id) return; // another file was opened meanwhile
  worker.postMessage({ type: 'docx-to-markdown', id, bytes, allowLarge, imageFolder: `${wordFileBase(file.name)}-images` }, [bytes]);
}

/** The name of a Word document's Markdown and of its folder of pictures, `report` for `report.docx`. @param {string} name */
const wordFileBase = (name) => cleanFileName(baseName(name)) || cleanFileName(t.untitled) || 'Document';

/** The pictures by their path from the Markdown. @param {NonNullable<typeof wordPictures>} pictures */
const pictureFiles = ({ folder, images }) => Object.fromEntries(images.map(({ name, data }) => [`${folder}/${name}`, data]));

/** Saves the Markdown, changes made in the editor included: a `.md`, or a `.zip` with the document's pictures beside it. */
async function saveMarkdown() {
  const markdown = editor.value;
  const blob = wordPictures
    ? new Blob([await deflatedZip([[`${wordFileBase(wordPictures.name)}.md`, markdown], ...Object.entries(pictureFiles(wordPictures))])], { type: 'application/zip' })
    : new Blob([markdown], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  saveFile(url, outputFileName({ sourceName, markdown, untitled: t.untitled, extension: wordPictures ? '.zip' : '.md' }));
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // once the browser has surely read it
}

/** The worker's answer for the Word document being read. @param {{ type: string, [key: string]: any }} message */
async function wordFileDone(message) {
  const file = /** @type {{ id: number, file: File }} */ (wordJob).file;
  if (message.type === 'markdown') {
    wordJob = null;
    const { images } = message;
    const word = images.length > 0 ? { name: file.name, folder: `${wordFileBase(file.name)}-images`, images } : null;
    const read = await Promise.allSettled(word ? Object.entries(pictureFiles(word)).map(([path, data]) => pictureOf(path, data)) : []);
    if (wordJob) return; // another document was opened meanwhile
    setText(message.markdown, file.name, {
      word,
      given: read.flatMap((picture) => (picture.status === 'fulfilled' ? [picture.value] : [])),
      refused: images.filter((/** @type {unknown} */ _, /** @type {number} */ i) => read[i]?.status === 'rejected').map((/** @type {{ name: string }} */ image) => image.name),
    });
    showWordNote('ok', t.docxDone(file.name), { notes: wayBackNotes({ wayBack: WAY_BACK_NOTES[lang] }, message.report), save: images.length > 0 ? t.docxZip(images.length) : t.docxSave });
    editor.focus();
  } else if (message.refusal === 'size' && message.canOverride) {
    showWordNote('', t.docxTooLarge(mib(message.limit)), { anyway: true });
  } else if (message.refusal === 'size') {
    wordJob = null;
    showWordNote('error', t.docxTooLargeNever(mib(message.limit)));
  } else {
    wordJob = null;
    showWordNote('error', `${message.refusal === 'content' ? t.docxUnreadable : t.docxFailed} ${message.reason ?? message.message}`);
  }
}

// --- a draw.io file to a Word or LibreOffice document (ADR 0017) ------------------------------------------------

/** What a draw.io file can become. */
const DRAWIO_TARGETS = /** @type {const} */ (['docx', 'odt']);

/** The documents made from the draw.io file are out of date: an option changed, or the file did. */
function forgetDrawn() {
  if (!drawing) return;
  for (const made of Object.values(drawing.made)) URL.revokeObjectURL(made.url);
  drawing.made = {};
}

function forgetDrawing() {
  forgetDrawn();
  drawing = null;
}

/** The draw.io page takes a draw.io file and nothing else: another one is named, so the person knows why. @param {File[]} files */
function openOnDrawingPage(files) {
  const file = files.find(({ name }) => /\.drawio$/i.test(name));
  if (file) return openDrawioFile(file);
  if (!files[0]) return;
  hideWordNote();
  showWordNote('error', t.drawioOnly(files[0].name));
}

/** Offers the documents a draw.io file can become. Nothing of it is read before one is asked for. @param {File} file */
function openDrawioFile(file) {
  hideWordNote();
  drawing = { file, making: null, made: {} };
  for (const format of DRAWIO_TARGETS) {
    $(`drawio-${format}`).textContent = t.downloadAs[format];
    $(`drawio-${format}`).removeAttribute('aria-disabled'); // a conversion of the file before this one may be left
  }
  showWordNote('', drawingPage ? t.drawioChosen(file.name) : t.drawioReady(file.name), { drawio: true });
  $('docx-note').scrollIntoView({ block: 'nearest' });
  $('drawio-docx').focus({ preventScroll: true });
}

/** The document asked for, saved again if it was already made. @param {'docx' | 'odt'} format */
function convertDrawing(format) {
  if (!drawing || drawing.making) return;
  if (drawing.made[format]) return saveDrawing(format);
  if (engine.phase === 'failed' || engine.phase === 'idle' || engine.phase === 'saveData') startEngine();
  drawing.making = { id: nextJobId++, format };
  showWordNote('', t.preparing, { drawio: true });
  for (const target of DRAWIO_TARGETS) $(`drawio-${target}`).setAttribute('aria-disabled', 'true');
  worker.postMessage({ type: 'convert-drawio', id: drawing.making.id, file: drawing.file, options: { format, toc: !drawingPage && options.toc.checked, lang: documentLanguage() } });
}

/** The worker's answer for the draw.io file at hand. @param {{ type: string, [key: string]: any }} message */
function drawioDone(message) {
  const current = /** @type {NonNullable<typeof drawing>} */ (drawing);
  const { format } = /** @type {{ format: 'docx' | 'odt' }} */ (current.making);
  current.making = null;
  for (const target of DRAWIO_TARGETS) $(`drawio-${target}`).removeAttribute('aria-disabled');
  if (message.type === 'failed') return showWordNote('error', `${t.drawioFailed} ${message.message}`, { drawio: true });
  current.made[format] = {
    url: URL.createObjectURL(new Blob([message.document], { type: MIME[format] })),
    name: outputFileName({ sourceName: current.file.name, markdown: '', untitled: t.untitled, extension: `.${format}` }),
    warnings: message.warnings,
  };
  saveDrawing(format);
}

/** @param {'docx' | 'odt'} format */
function saveDrawing(format) {
  const made = drawing?.made[format];
  if (!made) return;
  saveFile(made.url, made.name);
  showWordNote('ok', t.downloaded(made.name), { notes: made.warnings, drawio: true });
}

for (const format of DRAWIO_TARGETS) $(`drawio-${format}`).addEventListener('click', () => convertDrawing(format));

// --- Word, Excel or PowerPoint content, or an AI assistant's answer, pasted into the editor (ADR 0014 §D) ------------------------------------------------------

editor.addEventListener('paste', (event) => {
  const html = event.clipboardData?.getData('text/html') ?? '';
  const plain = event.clipboardData?.getData('text/plain') ?? '';
  // A slide, a shape or a chart copied whole: the browser would paste nothing, and say nothing.
  if (!html && !plain && event.clipboardData?.files[0]?.type.startsWith('image/')) return showWordNote('', t.pastePicture);
  if (!isOfficeHtml(html) && !isStructuredHtml(html, plain)) return;
  const start = editor.selectionStart;
  const after = editor.value.length - editor.selectionEnd;
  // The browser's own paste goes on; what it wrote is known once it is done.
  setTimeout(() => {
    const id = nextJobId++;
    let settle = () => {};
    const settled = /** @type {Promise<void>} */ (new Promise((resolve) => (settle = resolve)));
    wordPastes.set(id, { start, pasted: editor.value.slice(start, editor.value.length - after), plain, fromWord: officeApp(html) === 'word', settle, settled });
    if (engine.phase === 'failed' || engine.phase === 'idle' || engine.phase === 'saveData') startEngine();
    hideWordNote();
    showWordNote('', t.pasteReading);
    worker.postMessage({ type: 'clipboard-to-markdown', id, html, plain });
  }, 0);
});

/** Another text is in the editor: what was pasted into the last one stays as it is. */
function forgetPastes() {
  for (const paste of wordPastes.values()) paste.settle();
  wordPastes.clear();
}

/** The worker's answer for a paste: the Markdown takes the place of the plain text. @param {{ type: string, [key: string]: any }} message */
function wordPasteDone(message) {
  const paste = /** @type {NonNullable<ReturnType<typeof wordPastes.get>>} */ (wordPastes.get(message.id));
  wordPastes.delete(message.id);
  if (message.type === 'failed') showWordNote('error', `${t.pasteFailed} ${message.reason ?? message.message}`);
  else if (!message.formatted && staysPlain(paste.plain)) hideWordNote(); // nothing was lost
  else {
    const at = pastedAt(editor.value, paste.pasted, paste.start);
    if (at < 0) showWordNote('', t.pasteChanged);
    else {
      const end = at + paste.pasted.length;
      replaceInEditor(editor, at, end, placedMarkdown(message.markdown, editor.value.slice(0, at), editor.value.slice(end)));
      const { images, drawings } = message.report;
      const notes = wayBackNotes({ wayBack: WAY_BACK_NOTES[lang] }, message.report);
      showWordNote('ok', t.pasteDone, { notes: paste.fromWord && images + drawings > 0 ? [...notes, t.pasteOpenFile] : notes });
    }
  }
  paste.settle();
}

$('docx-anyway').addEventListener('click', () => {
  if (wordJob) openWordFile(wordJob.file, true);
});

$('docx-save').addEventListener('click', () => void saveMarkdown());

const fileInput = /** @type {HTMLInputElement} */ ($('file-input'));
const pictureInput = /** @type {HTMLInputElement} */ ($('pictures-input'));
const docxInput = /** @type {HTMLInputElement} */ ($('docx-input'));
$('open-file').addEventListener('click', () => fileInput.click());
$('docx-choose').addEventListener('click', () => docxInput.click());
$('pictures-add').addEventListener('click', () => pictureInput.click());
$('docx-back').addEventListener('click', () => {
  askForWord(false);
  editor.focus();
});
for (const input of [fileInput, docxInput, pictureInput]) {
  input.addEventListener('change', () => {
    void openFiles([...(input.files ?? [])].map((file) => ({ path: file.name, file, fromFolder: false })));
    input.value = '';
  });
}
if (drawingPage) {
  const drawioInput = /** @type {HTMLInputElement} */ ($('drawio-input'));
  $('drawio-choose').addEventListener('click', () => drawioInput.click());
  drawioInput.addEventListener('change', () => {
    openOnDrawingPage([...(drawioInput.files ?? [])]);
    drawioInput.value = '';
  });
  $('drawio-try').addEventListener('click', () => {
    const { name, xml } = drawioExample(lang);
    openDrawioFile(new File([xml], name, { type: MIME.drawio }));
  });
}
/** @param {string} text */
function loadExample(text) {
  hideWordNote();
  setText(text);
}

if (SAMPLE_PAGES.includes(page.id)) {
  setUpExampleMenu(/** @type {HTMLButtonElement} */ ($('load-example')), exampleMenu(lang), {
    random: () => loadExample(nextExample()),
    pick: (entry) => {
      // Picked by name, it counts as shown: the next random one is another.
      if (entry.index !== null) store.set('samples.last', String(entry.index));
      loadExample(entry.text);
    },
  });
} else {
  $('load-example').addEventListener('click', () => loadExample(nextExample()));
}

/**
 * What "Load an example" puts in the editor: on the pages that draw Mermaid in Word, PowerPoint or PDF, another sample
 * document at each click, none twice before all were shown, on every page and in every language (samples.mjs);
 * elsewhere, the page's own example.
 */
function nextExample() {
  if (!SAMPLE_PAGES.includes(page.id)) return pageExample;
  /** @type {unknown} */
  let left = [];
  try {
    left = JSON.parse(store.get('samples.left') ?? '[]');
  } catch {
    // a stored value that is not JSON (edited by hand, an older page): a new round starts
  }
  const last = Number.parseInt(store.get('samples.last') ?? '', 10);
  const drawn = drawSample(Array.isArray(left) ? left : [], SAMPLES[lang].length, Number.isNaN(last) ? null : last);
  store.set('samples.left', JSON.stringify(drawn.left));
  store.set('samples.last', String(drawn.index));
  return SAMPLES[lang][drawn.index];
}
$('clear').addEventListener('click', () => {
  hideWordNote();
  setText('');
  editor.focus();
});

// --- the home page's converter panel and its showcase (home-showcase.mjs) --------------------------------

/** On the home page, the converter is a panel under the heading, unfolded on request (audit-site-2026-12.md §8). */
const fold = document.querySelector('.layout.fold');

function unfold() {
  if (!fold || fold.classList.contains('open')) return;
  fold.classList.add('open');
  for (const opener of document.querySelectorAll('[data-open][aria-expanded]')) opener.setAttribute('aria-expanded', 'true');
  // Drawn while the panel was out of sight: drawn again now that it has its size.
  preview.refresh();
}

// The hero's buttons and each feature's "Try it": links to #convert, which shows the panel without the script too.
for (const link of /** @type {NodeListOf<HTMLAnchorElement>} */ (document.querySelectorAll('a[data-open], a[data-try]'))) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    const id = /** @type {keyof typeof TRIES | undefined} */ (link.dataset.try);
    if (id && TRIES[id]) {
      hideWordNote();
      chosenFormat = TRIES[id].format;
      setText(TRIES[id].examples[lang]);
    }
    unfold();
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('convert').scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    // Word → Markdown asks for the document right away (still within the click, as browsers require), in front of
    // the panel that says so, which stays for whoever closes the file window.
    askForWord(link.dataset.open === 'docx');
    if (link.dataset.open === 'docx') {
      $('docx-choose').focus({ preventScroll: true });
      docxInput.click();
    } else editor.focus({ preventScroll: true });
  });
}
if (location.hash === '#convert') unfold();

// The showcase's tabs (scripts/page-parts.mjs), as the ARIA tabs pattern has them: one feature at a time, the
// arrows (turned on the Arabic pages), Home and End moving and choosing at once. Without the script the tabs stay
// hidden and every feature shows, one under another.
const tablist = document.querySelector('.showcase [role="tablist"]');
if (tablist) {
  const tabs = /** @type {HTMLButtonElement[]} */ ([...tablist.querySelectorAll('[role="tab"]')]);
  const panels = tabs.map((tab) => $(tab.getAttribute('aria-controls') ?? ''));
  /** @param {number} index @param {boolean} focus */
  const select = (index, focus) => {
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      const panel = panels[i];
      if (panel) panel.hidden = !on;
    });
    if (focus) tabs[index]?.focus();
  };
  tabs.forEach((tab, i) => {
    const panel = panels[i];
    if (panel) {
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
    }
    tab.addEventListener('click', () => select(i, false));
  });
  tablist.addEventListener('keydown', (event) => {
    const key = /** @type {KeyboardEvent} */ (event).key;
    const current = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
    const forward = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const backward = forward === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight';
    /** @type {Record<string, number>} */
    const moves = { [forward]: (current + 1) % tabs.length, [backward]: (current - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 };
    const next = moves[key];
    if (next === undefined) return;
    event.preventDefault();
    select(next, true);
  });
  // A link to one feature (#feature-back…) opens its tab; otherwise the first one.
  const asked = panels.findIndex((panel) => panel && `#${panel.id}` === location.hash);
  select(asked === -1 ? 0 : asked, false);
  tablist.hidden = false;
}

for (const zone of [$('editor-wrap'), $('docx-ask'), ...(drawingPage ? [$('drawio-ask')] : [])]) {
  zone.addEventListener('dragover', (event) => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    zone.classList.add('dragging');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('dragging'));
  zone.addEventListener('drop', (event) => {
    zone.classList.remove('dragging');
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    void droppedFiles(event.dataTransfer).then(openFiles);
  });
}

// --- options -----------------------------------------------------------------------------------------

for (const [key, input] of Object.entries(options)) {
  const saved = store.get(`option.${key}`);
  if (saved === 'true' || saved === 'false') input.checked = saved === 'true';
  input.addEventListener('change', () => {
    store.set(`option.${key}`, String(input.checked));
    inputChanged();
    forgetDrawn();
    if (key === 'smartArt') preview.refresh();
  });
}
languageInput.value = store.get('option.lang') ?? '';
languageInput.addEventListener('input', () => {
  store.set('option.lang', languageInput.value.trim());
  inputChanged();
  forgetDrawn();
  renderLanguageOption();
  preview.refresh();
});

downloadButton.addEventListener('click', () => void download());
copyButton.addEventListener('click', () => void copyForWord());
printButton.addEventListener('click', () => void printDocument());
editor.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void download();
});
engineAction.addEventListener('click', startEngine);

// --- start -------------------------------------------------------------------------------------------

// A page making way for its twin in another language does nothing more: above all, it saves no draft the
// other page would then open on.
if (!redirecting) {
  // First visit: the example, so there is something to convert; afterwards, the last draft (even empty).
  if (!drawingPage) setText(store.get(DRAFT_KEY) ?? pageExample);
  applyLanguage();
  // Start downloading the engine right away (it is what the page is for), unless the browser asks to save
  // data: then the person decides.
  const connection = /** @type {{ saveData?: boolean } | undefined} */ (/** @type {any} */ (navigator).connection); // not in every browser's types
  if (connection?.saveData) {
    engine = { phase: 'saveData' };
    renderEngine();
  } else {
    startEngine();
  }
}
