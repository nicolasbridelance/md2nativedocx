/**
 * The live preview on the page: the Word document the Markdown becomes, beside the editor, kept up to date as
 * the person types, and kept at the same place as the editor both ways (preview-engine.mjs does the work, in
 * the worker).
 *
 * - While typing, the worker redraws only the sections whose text changed; the page swaps those in and keeps
 *   the others as they are, so a long document follows the typing as a short one does.
 * - When the person pauses, a document with footnotes, citations or cross-references is drawn once more as a
 *   whole, which numbers them as the `.docx` does.
 * - The editor's caret and scroll move the preview to the same place; a scroll or a click in the preview moves
 *   the editor. Each section carries its first line in the Markdown (`data-line`); between two, positions are
 *   interpolated.
 * - Until the engine has drawn anything, the page's example is shown as drawn when the site was built
 *   (instant-preview.mjs), if the editor holds it: the engine takes a few seconds to download on a first visit.
 *
 * The preview is shown in a frame of its own (preview.html) whose policy allows no script and no request: the
 * HTML comes from the person's Markdown. This side only moves elements Pandoc and the converter wrote, through
 * preview-page.mjs (shared with the VS Code extension), and never follows a link out of the frame by itself.
 */

import { createPreviewPage } from './preview-page.mjs';
import { missingPictures, showPictures } from './pictures.mjs';
import { needsWholeDocument } from './preview-sections.mjs';

/** Typing pauses this long (ms) before the changed sections are redrawn. */
const TYPING_DELAY = 120;
/** And this long before a document numbered across sections is drawn again as a whole. */
const WHOLE_DELAY = 900;
/** A scroll made by the other side is not echoed back for this long (ms). */
const ECHO_GUARD = 180;
/** The room around the page in the frame, in CSS pixels. */
const PAGE_GUTTER = 24;

/** @typedef {'markdown' | 'split' | 'preview'} View */
/**
 * @typedef {object} WaitState The engine's news, while it is on its way.
 * @property {string} text What it is doing.
 * @property {string} [detail] The connection's speed and the time left, when measured.
 * @property {number | null} [percent] How far, 0 to 100; `null` for a step of unknown length; absent: no bar.
 * @property {boolean} [error] It failed: the text says why.
 */

/**
 * @param {object} parts
 * @param {HTMLTextAreaElement} parts.editor
 * @param {HTMLIFrameElement} parts.frame
 * @param {HTMLElement} parts.panel Gets `data-view` for the layout (styles.css).
 * @param {HTMLButtonElement[]} parts.viewButtons Each with `data-view`.
 * @param {Worker} parts.worker
 * @param {Record<string, any>} parts.t The page's texts.
 * @param {() => Record<string, unknown>} parts.options The preview options (SmartArt, language).
 * @param {(markdown: string, options: Record<string, unknown>) => URL | null} parts.instant Where the instant
 *   preview of this text is served, or `null` when there is none for it.
 * @param {() => readonly import('./pictures.mjs').Picture[]} parts.pictures The pictures at hand, as the options name them.
 * @param {(missing: string[]) => void} parts.onMissing Told, after each drawing, the files it could not show.
 * @param {{ get: (key: string) => string | null, set: (key: string, value: string) => void }} parts.store
 */
export function setUpLivePreview({ editor, frame, panel, viewButtons, worker, t, options, store, instant, pictures, onMissing }) {
  /** @type {Document | null} */
  let doc = null;
  /** @type {import('./preview-page.mjs').PreviewPage | null} */
  let page = null;
  let nextId = 1;
  /** The request whose answer is awaited; older answers are dropped. */
  let latestId = 0;
  let typingTimer = 0;
  let wholeTimer = 0;
  /** The text the preview shows (or is being drawn), to skip redrawing the same. */
  let shownText = null;
  /** Whether the engine has drawn anything yet: until then the instant preview may stand in for it. */
  let engineDrew = false;
  /** Whether the instant preview is shown: the engine's news then stays out of the way. */
  let showingInstant = false;
  /** The engine's news while nothing is drawn (main.mjs), kept to show it again once the frame is ready. */
  /** @type {WaitState} */
  let wait = { text: t.previewWaiting };
  /**
   * A print asked for (ADR 0022): the whole document is drawn once more, then printed. `title`: the frame's
   * title meanwhile, which Chrome and Edge propose as the PDF's name.
   * @type {{ id: number, title: string, settle: (printed: boolean) => void } | null}
   */
  let printing = null;
  /** Which side moved last, and when: the other side's scroll events are ignored meanwhile. */
  let echo = { from: '', at: 0 };
  const wide = window.matchMedia('(min-width: 861px)');
  const savedView = store.get('preview.view');
  /** @type {View} */
  let view = savedView === 'markdown' || savedView === 'split' || savedView === 'preview' ? savedView : wide.matches ? 'split' : 'markdown';

  frame.title = t.previewTitle;

  // The preview is reached with Tab, to scroll it with the keyboard. The focus then goes into the frame's
  // document, where the iframe element matches neither :focus nor :focus-within, and this page only sees
  // its own window lose the focus: the frame is marked while it holds the focus, for its outline (styles.css).
  window.addEventListener('blur', () => {
    if (document.activeElement === frame) frame.dataset.focused = '';
  });
  window.addEventListener('focus', () => delete frame.dataset.focused);

  // --- view ------------------------------------------------------------------------------------------

  function setView(next, remember = false) {
    view = next === 'split' && !wide.matches ? 'preview' : next;
    panel.dataset.view = view;
    for (const button of viewButtons) button.setAttribute('aria-pressed', String(button.dataset.view === view));
    if (remember) store.set('preview.view', next);
    if (view !== 'markdown') {
      fit();
      request(shownText === null ? 'whole' : 'sections');
    }
  }
  for (const button of viewButtons) {
    button.hidden = button.dataset.view === 'split' && !wide.matches;
    button.addEventListener('click', () => setView(/** @type {View} */ (button.dataset.view), true));
  }
  wide.addEventListener('change', () => {
    for (const button of viewButtons) button.hidden = button.dataset.view === 'split' && !wide.matches;
    setView(/** @type {View} */ (store.get('preview.view') ?? (wide.matches ? 'split' : 'markdown')));
  });

  /** The page fitted to the frame's width (preview-page.mjs). */
  function fit() {
    page?.fit(frame.clientWidth - PAGE_GUTTER);
  }
  new ResizeObserver(fit).observe(frame);
  const pageHeight = new ResizeObserver(() => page?.settle());
  // The preview as tall as the editor, which the person may resize.
  new ResizeObserver(() => {
    // Hidden (the preview alone), the editor keeps the height it had.
    if (editor.offsetHeight > 0) frame.style.height = `${editor.offsetHeight}px`;
  }).observe(editor);

  // --- requests --------------------------------------------------------------------------------------

  /** @param {'sections' | 'whole'} mode */
  function request(mode) {
    if (view === 'markdown' || !doc) return;
    // Typing meanwhile: what was asked for is no longer the text in the editor.
    endPrint(false);
    const markdown = editor.value;
    if (!markdown.trim()) {
      clearTimeout(wholeTimer);
      latestId = nextId++;
      shownText = markdown;
      placeholder(t.previewEmpty);
      return;
    }
    if (mode === 'sections' && markdown === shownText) return;
    shownText = markdown;
    latestId = nextId++;
    const known = mode === 'sections' && page ? page.keys() : [];
    const sent = options();
    worker.postMessage({ type: 'preview', id: latestId, mode, markdown, options: sent, known });
    if (engineDrew) return;
    showingInstant = false;
    showWait();
    void showInstant(latestId, instant(markdown, sent));
  }

  /**
   * Shows the instant preview while the request `id` waits for the engine, unless the engine answers first.
   * @param {number} id
   * @param {URL | null} url
   */
  async function showInstant(id, url) {
    if (!url) return;
    let html;
    try {
      const response = await fetch(url);
      if (!response.ok) return;
      html = await response.text();
    } catch {
      return; // offline or blocked: the engine's drawing comes when it is ready, as without an instant preview
    }
    if (id !== latestId || engineDrew || !page) return;
    page.showWhole(html);
    showingInstant = true;
  }

  function scheduleWhole() {
    clearTimeout(wholeTimer);
    if (needsWholeDocument(editor.value)) wholeTimer = window.setTimeout(() => request('whole'), WHOLE_DELAY);
  }

  editor.addEventListener('input', () => {
    clearTimeout(typingTimer);
    clearTimeout(wholeTimer);
    typingTimer = window.setTimeout(() => {
      request('sections');
      scheduleWhole();
    }, TYPING_DELAY);
  });

  // --- drawing ---------------------------------------------------------------------------------------

  function placeholder(text, error = false) {
    showingInstant = false;
    page?.placeholder(text, error);
  }

  /** The engine's news in place of the document, while the engine has drawn nothing and no instant preview stands in. */
  function showWait() {
    if (engineDrew || showingInstant || !page || shownText === null || !shownText.trim()) return;
    if (wait.error) page.placeholder(wait.text, true);
    else page.progress(wait.text, wait.detail ?? '', wait.percent);
  }

  /** @param {Array<{ key: string, line: number, html?: string }>} sections */
  function showSections(sections) {
    if (!page || page.showSections(sections)) return;
    // A section shown by an earlier answer and gone since: draw the whole again rather than leave a hole.
    shownText = null;
    request('whole');
  }

  // --- printing (ADR 0022) ---------------------------------------------------------------------------

  /** @param {boolean} printed */
  function endPrint(printed) {
    const ending = printing;
    printing = null;
    ending?.settle(printed);
  }

  /**
   * The browser's print window on the frame's document alone (preview.css has its print styles). A frame the
   * view hides is shown out of sight meanwhile: a hidden frame prints blank in some browsers.
   * @param {string} title
   */
  function printFrame(title) {
    const win = doc?.defaultView;
    if (!doc || !win) return false;
    const hidden = view === 'markdown';
    const ownTitle = doc.title;
    doc.title = title;
    if (hidden) frame.dataset.printing = '';
    const done = () => {
      if (doc) doc.title = ownTitle;
      delete frame.dataset.printing;
    };
    // After the dialog: Chrome's print() returns then, Firefox's at once and says so by this event.
    win.addEventListener('afterprint', done, { once: true });
    // A picture not decoded yet would print as a blank; one that cannot be is left as the browser shows it.
    void Promise.allSettled([...doc.images].map((img) => img.decode())).then(() =>
      requestAnimationFrame(() => {
        win.focus();
        win.print();
      }),
    );
    return true;
  }

  // --- positions -------------------------------------------------------------------------------------

  function lineCount() {
    let n = 1;
    for (let i = editor.value.indexOf('\n'); i >= 0; i = editor.value.indexOf('\n', i + 1)) n += 1;
    return n;
  }

  function caretLine() {
    let n = 0;
    const end = editor.selectionStart;
    for (let i = editor.value.indexOf('\n'); i >= 0 && i < end; i = editor.value.indexOf('\n', i + 1)) n += 1;
    return n;
  }

  /** The editor's top line, estimated from its scroll (wrapped lines make it approximate). */
  function editorTopLine() {
    return editor.scrollHeight > 0 ? (editor.scrollTop / editor.scrollHeight) * lineCount() : 0;
  }

  /** Scrolls the preview so that `line` sits at `ratio` of its height; marks its section when asked. */
  function scrollPreviewTo(line, ratio, mark) {
    if (!page) return;
    echo = { from: 'editor', at: performance.now() };
    page.scrollToLine(line, ratio, mark);
  }

  function scrollEditorTo(line) {
    echo = { from: 'preview', at: performance.now() };
    editor.scrollTop = (line / lineCount()) * editor.scrollHeight;
  }

  // Editor → preview: the caret when the person types or moves it, the scroll when they scroll.
  let lastCaretLine = -1;
  const followCaret = () => {
    if (view === 'markdown') return;
    const line = caretLine();
    if (line === lastCaretLine) return;
    lastCaretLine = line;
    scrollPreviewTo(line, 1 / 3, true);
  };
  editor.addEventListener('keyup', followCaret);
  editor.addEventListener('click', followCaret);
  editor.addEventListener('scroll', () => {
    if (view !== 'split' || (echo.from === 'preview' && performance.now() - echo.at < ECHO_GUARD)) return;
    scrollPreviewTo(editorTopLine(), 0, false);
  });

  // --- the frame -------------------------------------------------------------------------------------

  function attach() {
    doc = frame.contentDocument;
    const element = doc?.getElementById('page');
    const win = doc?.defaultView;
    if (!doc || !element || !win) return;
    page = createPreviewPage(doc, element, lineCount, undefined, (content) => showPictures(content, pictures()));
    doc.documentElement.lang = document.documentElement.lang;
    showingInstant = false;
    page.progress(wait.text, wait.detail ?? '', wait.percent);
    pageHeight.disconnect();
    pageHeight.observe(element);
    fit();
    // Preview → editor: its scroll, and a click on a place in it.
    win.addEventListener('scroll', () => {
      if (view !== 'split' || (echo.from === 'editor' && performance.now() - echo.at < ECHO_GUARD)) return;
      const line = page?.lineAtTop() ?? null;
      if (line !== null) scrollEditorTo(line);
    });
    doc.addEventListener('click', (event) => {
      const target = /** @type {Element} */ (event.target);
      const link = target.closest?.('a');
      if (link) {
        event.preventDefault();
        const href = link.getAttribute('href') ?? '';
        // A link inside the document (a footnote, a reference) moves the preview; one out of it opens apart,
        // without this page as its opener or referrer.
        if (href.startsWith('#')) doc?.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView({ block: 'center' });
        else if (/^https?:\/\//i.test(href)) window.open(href, '_blank', 'noopener,noreferrer');
        return;
      }
      const y = (/** @type {MouseEvent} */ (event)).clientY + win.scrollY;
      const line = page?.lineOfY(y) ?? null;
      if (line === null || view === 'preview') return;
      const offset = editor.value.split('\n', line).join('\n').length + (line > 0 ? 1 : 0);
      editor.focus({ preventScroll: true });
      editor.setSelectionRange(offset, offset);
      lastCaretLine = line;
      scrollEditorTo(Math.max(line - 5, 0));
    });
    setView(view);
  }
  if (frame.contentDocument?.readyState === 'complete' && frame.contentDocument.getElementById('page')) attach();
  frame.addEventListener('load', attach);

  return {
    /**
     * The worker's answer to a preview request, if this is one; `true` when handled.
     * @param {{ type: string, id: number, [key: string]: any }} message
     */
    handle(message) {
      if (message.type !== 'preview' && message.type !== 'preview-failed') return false;
      if (message.id !== latestId) return true; // a newer text is on its way
      engineDrew = true;
      showingInstant = false;
      if (message.type === 'preview-failed') {
        if (!page || page.keys().length === 0) placeholder(t.previewFailed(message.message), true);
        shownText = null;
      } else if (message.mode === 'whole') page?.showWhole(message.html);
      else showSections(message.sections);
      if (doc && message.type === 'preview') onMissing(missingPictures(doc));
      if (printing?.id === message.id) {
        const { title } = printing;
        endPrint(message.type === 'preview' && printFrame(title));
      }
      return true;
    },
    /**
     * What the engine is doing while it is not ready (main.mjs): shown in place of the document as long as the
     * engine has drawn nothing and no instant preview stands in for it.
     * @param {WaitState} state
     */
    waiting(state) {
      wait = state;
      showWait();
    },
    /**
     * Prints the document as the preview draws it (ADR 0022), through the browser's print window, where the
     * person picks a printer or Save as PDF. The whole document is drawn first, numbered as the `.docx` is.
     * @param {string} title The document's name, which the browser proposes for the PDF.
     * @returns {Promise<boolean>} Whether the print window was opened; `false` when there was nothing to print,
     *   the engine failed, or the text changed before it was drawn.
     */
    print(title) {
      endPrint(false);
      const markdown = editor.value;
      if (!doc || !markdown.trim()) return Promise.resolve(false);
      clearTimeout(typingTimer);
      clearTimeout(wholeTimer);
      shownText = markdown;
      latestId = nextId++;
      const id = latestId;
      worker.postMessage({ type: 'preview', id, mode: 'whole', markdown, options: options(), known: [] });
      return new Promise((settle) => (printing = { id, title, settle }));
    },
    /** The whole text changed (a file opened, an example loaded) or an option: draw it all again. */
    refresh() {
      clearTimeout(typingTimer);
      clearTimeout(wholeTimer);
      shownText = null;
      lastCaretLine = -1;
      request('whole');
    },
  };
}
