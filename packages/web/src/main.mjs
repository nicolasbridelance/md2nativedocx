/**
 * The page: the editor, the engine's status and the conversion's steps. All the work happens in the
 * worker (worker.mjs); this side only shows what is going on, so the page never freezes.
 */

import { MESSAGES, languageOfTag, preferredLanguage } from './i18n.mjs';
import { EXAMPLES } from './examples.mjs';
import { pageById } from './site-pages.mjs';
import { PANDOC_RELEASE } from './pandoc-release.mjs';
import { suggestedFormat } from './format-choice.mjs';
import { documentLanguageTag } from '../../cli/src/documentLanguage.mjs';

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const editor = /** @type {HTMLTextAreaElement} */ ($('markdown'));
const convertButton = /** @type {HTMLButtonElement} */ ($('convert'));
const engineProgress = /** @type {HTMLProgressElement} */ ($('engine-progress'));
const engineAction = /** @type {HTMLButtonElement} */ ($('engine-action'));
const download = /** @type {HTMLAnchorElement} */ ($('download'));
const options = {
  smartArt: /** @type {HTMLInputElement} */ ($('opt-smartart')),
  nativeCharts: /** @type {HTMLInputElement} */ ($('opt-charts')),
  toc: /** @type {HTMLInputElement} */ ($('opt-toc')),
};
/** The document language: empty for the browser's, else a tag the person typed (`.docx` and `.odt`). */
const languageInput = /** @type {HTMLInputElement} */ ($('opt-lang'));
const formatInputs = /** @type {HTMLInputElement[]} */ ([...document.querySelectorAll('input[name="format"]')]);
/** Which options mean something for each format (a deck has no SmartArt, charts or table of contents). */
const OPTIONS_FOR = { docx: ['smartArt', 'nativeCharts', 'toc'], odt: ['toc'], pptx: [] };
const MIME = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text',
};

// --- per-viewer conveniences in localStorage (a draft per page, the options, the language picked) ---

const store = {
  get(key) {
    try {
      return localStorage.getItem(`md2nativedocx.${key}`);
    } catch {
      return null; // storage blocked (private window, site data off): the page works without it
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`md2nativedocx.${key}`, value);
    } catch {
      // same as above: nothing is remembered, nothing breaks
    }
  },
};

// The page's language is its address's (/fr/… is French, /zh/… Chinese), written into the HTML by the build.
const lang = languageOfTag(document.documentElement.lang) ?? 'en';
const page = pageById(document.body.dataset.page);
const t = { ...MESSAGES[lang], ...page.text[lang] };
const languageMenu = /** @type {HTMLDetailsElement} */ ($('lang-menu'));
/** This page in each language, from the menu the build wrote. @type {Map<string, HTMLAnchorElement>} */
const languageLinks = new Map(
  /** @type {HTMLAnchorElement[]} */ ([...languageMenu.querySelectorAll('a[data-lang]')]).map((a) => [a.dataset.lang ?? '', a]),
);

// A reader of another language landing on an English page goes to its twin in that language: someone who
// picked it on this site before, or whose browser asks for it and who has not picked a language here yet.
// Only from English, so a link in any other language shared with anyone stays in that language, and a
// crawler (which reads in English) never sees a page redirect.
const picked = store.get('lang');
const wanted = picked !== null && languageLinks.has(picked) ? picked : preferredLanguage();
const redirecting = lang === 'en' && wanted !== 'en';
if (redirecting) location.replace(/** @type {HTMLAnchorElement} */ (languageLinks.get(wanted)).href);
for (const [code, link] of languageLinks) link.addEventListener('click', () => store.set('lang', code));
// The menu closes as menus do: Escape, or a click anywhere else.
languageMenu.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !languageMenu.open) return;
  languageMenu.open = false;
  languageMenu.querySelector('summary')?.focus();
});
document.addEventListener('click', (event) => {
  if (languageMenu.open && !languageMenu.contains(/** @type {Node} */ (event.target))) languageMenu.open = false;
});
/** Each page keeps its own draft, so a page reached from a search opens on its own example. */
const DRAFT_KEY = page.id === 'markdown-to-word' ? 'draft' : `draft.${page.id}`;

// --- state ---------------------------------------------------------------------------------------

/** @type {{ phase: string, loaded?: number, total?: number, ms?: number, reason?: string }} */
let engine = { phase: 'idle' };
/** @type {null | { id: number, format: Format, step: string, done?: number, total?: number, waiting: boolean }} total stays undefined until the diagrams are counted */
let job = null;
let nextJobId = 1;
let sourceName = '';
let downloadUrl = '';
/** The last Word conversion's clipboard form. @type {{ html: string, text: string } | null} */
let copyContent = null;
/** @typedef {'docx' | 'pptx' | 'odt'} Format */
/** The format the person picked on this visit, or the page's own (Mermaid → PowerPoint…); until then the page suggests one from the text. @type {Format | null} */
let chosenFormat = page.format;

// Next to app.js at the site's root, whichever page loaded it.
const worker = new Worker(new URL('worker.js', import.meta.url), { type: 'module' });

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

/** @returns {Format} */
function currentFormat() {
  return chosenFormat ?? suggestedFormat(editor.value);
}

function renderFormat() {
  const format = currentFormat();
  for (const input of formatInputs) input.checked = input.value === format;
  $('convert-box').dataset.format = format;
  if (!convertButton.disabled) convertButton.textContent = t.convertTo[format];
  const note = $('format-note');
  note.textContent = t.formatNote[format];
  note.hidden = !t.formatNote[format];
  for (const [key, input] of Object.entries(options)) input.disabled = !OPTIONS_FOR[format].includes(key);
  languageInput.disabled = format === 'pptx';
}

for (const input of formatInputs) {
  input.addEventListener('change', () => {
    chosenFormat = /** @type {Format} */ (input.value);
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
      const loaded = engine.loaded ?? 0;
      const total = engine.total ?? PANDOC_RELEASE.wasmBytes;
      status.textContent = engine.phase === 'cache' ? t.engineCache : t.engineDownload(mb(loaded, 1), mb(total, 1));
      engineProgress.hidden = false;
      engineProgress.value = Math.round((loaded / total) * 100);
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
}

function startEngine() {
  engine = { phase: 'download', loaded: 0, total: PANDOC_RELEASE.wasmBytes };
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

function convert() {
  const markdown = editor.value;
  const result = $('result');
  result.hidden = false;
  const status = $('result-status');
  status.className = 'status';
  download.hidden = true;
  $('open-hint').hidden = true;
  $('copy-word').hidden = true;
  copyContent = null;
  $('warnings').hidden = true;
  if (!markdown.trim()) {
    $('steps').replaceChildren();
    status.textContent = t.emptyInput;
    job = null;
    return;
  }
  if (engine.phase === 'failed' || engine.phase === 'idle' || engine.phase === 'saveData') startEngine();
  status.textContent = '';
  const format = currentFormat();
  job = { id: nextJobId++, format, step: 'read', done: 0, total: undefined, waiting: engine.phase !== 'ready' };
  convertButton.disabled = true;
  convertButton.textContent = job.waiting ? t.convertQueued : t.converting;
  renderJob();
  worker.postMessage({
    type: 'convert',
    id: job.id,
    markdown,
    options: {
      format,
      title: outputName(''),
      smartArt: options.smartArt.checked,
      nativeCharts: options.nativeCharts.checked,
      toc: options.toc.checked,
      ...(format === 'pptx' ? {} : { lang: documentLanguage() }),
    },
  });
  if (window.matchMedia('(max-width: 860px)').matches) result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function finishJob() {
  convertButton.disabled = false;
  convertButton.textContent = t.convertTo[currentFormat()];
}

/**
 * A file name for the result: the opened file's, else the document's title or first heading.
 * @param {string} extension With its dot, or empty for the bare name.
 */
function outputName(extension) {
  let base = sourceName.replace(/\.[^.]+$/, '');
  if (!base) {
    const text = editor.value;
    const title = /^---\s*\n[\s\S]*?^title:\s*["']?(.+?)["']?\s*$/m.exec(text)?.[1] ?? /^#\s+(.+)$/m.exec(text)?.[1] ?? '';
    base = title;
  }
  // Letters and digits of any script stay as they are (Отчёт, 版本回顾, Procédure); spaces and punctuation,
  // which some systems refuse in a file name, become hyphens.
  base = base.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}_.-]+/gu, '-').replace(/^[-.]+|[-.]+$/g, '');
  base = [...base].slice(0, 60).join('');
  return `${base || 'document'}${extension}`;
}

worker.onmessage = (event) => {
  const message = event.data;
  if (message.type === 'engine') {
    engine = { ...engine, ...message };
    renderEngine();
    if (message.phase === 'ready' && job?.waiting) {
      job.waiting = false;
      convertButton.textContent = t.converting;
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
    convertButton.textContent = t.converting;
    renderJob();
  } else if (message.type === 'done' && job && message.id === job.id) {
    job.step = 'done';
    renderJob();
    finishJob();
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    const format = /** @type {Format} */ (message.format);
    downloadUrl = URL.createObjectURL(new Blob([message.document], { type: MIME[format] }));
    const name = outputName(`.${format}`);
    download.href = downloadUrl;
    download.download = name;
    download.textContent = t.download(name);
    download.hidden = false;
    $('open-hint').textContent = t.openIn[format];
    $('open-hint').hidden = false;
    copyContent = message.copy ?? null;
    $('copy-word').hidden = !copyContent;
    $('copy-status').textContent = t.copyHint;
    const status = $('result-status');
    status.className = 'status ok';
    status.textContent = t.done((message.ms / 1000).toLocaleString(lang, { maximumFractionDigits: 1 }), message.diagrams);
    const warnings = /** @type {string[]} */ (message.warnings);
    $('warnings').hidden = warnings.length === 0;
    $('warnings-title').textContent = t.warningsTitle(warnings.length);
    $('warnings-list').replaceChildren(...warnings.map((w) => Object.assign(document.createElement('li'), { textContent: w })));
    download.focus();
  } else if (message.type === 'failed' && job && message.id === job.id) {
    finishJob();
    $('steps').replaceChildren();
    const status = $('result-status');
    status.className = 'status error';
    status.textContent = `${t.failed} ${message.message}`;
    job = null;
  }
};

worker.onerror = (event) => {
  event.preventDefault();
  engine = { phase: 'failed', reason: 'internal' };
  renderEngine();
  finishJob();
};

// --- copy for Word ---------------------------------------------------------------------------------

/**
 * Puts the last Word conversion on the clipboard as HTML (diagrams as VML shapes) and as plain text (the
 * Markdown). Written within the click, so the browser treats it as the person's own copy.
 */
async function copyForWord() {
  if (!copyContent) return;
  const status = $('copy-status');
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob([copyContent.html], { type: 'text/html' }),
        'text/plain': new Blob([copyContent.text], { type: 'text/plain' }),
      }),
    ]);
    status.textContent = t.copied;
  } catch (err) {
    status.textContent = t.copyRefused(err instanceof Error ? err.message : String(err));
  }
}
$('copy-button').addEventListener('click', copyForWord);

// --- editor --------------------------------------------------------------------------------------

function renderEditorMeta() {
  $('source-name').textContent = sourceName ? t.loadedFrom(sourceName) : '';
  $('char-count').textContent = editor.value ? t.charCount(editor.value.length) : '';
}

let saveTimer = 0;
editor.addEventListener('input', () => {
  renderEditorMeta();
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    store.set(DRAFT_KEY, editor.value);
    if (!chosenFormat) renderFormat();
  }, 400);
});

function setText(text, name = '') {
  editor.value = text;
  sourceName = name;
  store.set(DRAFT_KEY, text);
  renderEditorMeta();
  if (!convertButton.disabled) renderFormat();
}

/** @param {File} file */
async function openFile(file) {
  setText(await file.text(), file.name);
  editor.focus();
}

const fileInput = /** @type {HTMLInputElement} */ ($('file-input'));
$('open-file').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (file) openFile(file);
  fileInput.value = '';
});
$('load-example').addEventListener('click', () => setText(EXAMPLES[page.id][lang]));
$('clear').addEventListener('click', () => {
  setText('');
  editor.focus();
});

const wrap = $('editor-wrap');
wrap.addEventListener('dragover', (event) => {
  if (!event.dataTransfer?.types.includes('Files')) return;
  event.preventDefault();
  wrap.classList.add('dragging');
});
wrap.addEventListener('dragleave', () => wrap.classList.remove('dragging'));
wrap.addEventListener('drop', (event) => {
  wrap.classList.remove('dragging');
  const file = event.dataTransfer?.files?.[0];
  if (!file) return;
  event.preventDefault();
  openFile(file);
});

// --- options -----------------------------------------------------------------------------------------

for (const [key, input] of Object.entries(options)) {
  const saved = store.get(`option.${key}`);
  if (saved === 'true' || saved === 'false') input.checked = saved === 'true';
  input.addEventListener('change', () => store.set(`option.${key}`, String(input.checked)));
}
languageInput.value = store.get('option.lang') ?? '';
languageInput.addEventListener('input', () => {
  store.set('option.lang', languageInput.value.trim());
  renderLanguageOption();
});

convertButton.addEventListener('click', convert);
editor.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !convertButton.disabled) convert();
});
engineAction.addEventListener('click', startEngine);

// --- start -------------------------------------------------------------------------------------------

// A page making way for its twin in another language does nothing more: above all, it saves no draft the
// other page would then open on.
if (!redirecting) {
  // First visit: the example, so there is something to convert; afterwards, the last draft (even empty).
  setText(store.get(DRAFT_KEY) ?? EXAMPLES[page.id][lang]);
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
