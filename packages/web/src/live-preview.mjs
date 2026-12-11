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
 *
 * The preview is shown in a frame of its own (preview.html) whose policy allows no script and no request: the
 * HTML comes from the person's Markdown. This side only moves elements Pandoc and the converter wrote, and
 * never follows a link out of the frame by itself.
 */

import { needsWholeDocument } from './preview-sections.mjs';

/** Typing pauses this long (ms) before the changed sections are redrawn. */
const TYPING_DELAY = 120;
/** And this long before a document numbered across sections is drawn again as a whole. */
const WHOLE_DELAY = 900;
/** A scroll made by the other side is not echoed back for this long (ms). */
const ECHO_GUARD = 180;
/** The page's own width in the frame (8.5 in) and the room around it, in CSS pixels. */
const PAGE_WIDTH = 816;
const PAGE_GUTTER = 24;
/** The page is never zoomed out further: below this, 11 pt body text is too small to read (8 px at 0.5). */
const MIN_ZOOM = 0.75;

/**
 * How the page fits a frame `room` pixels wide. Zoomed out as a reader zooms out in Word, down to `MIN_ZOOM`.
 * In a narrower frame, the page itself gets narrower (its margins in proportion) and the text wraps again,
 * as Word's mobile view does, instead of shrinking past reading size. Diagrams, which cannot reflow, shrink
 * with the page (`max-width: 100%` in preview.css).
 * @param {number} room The frame's inner width, gutter excluded, in CSS pixels.
 * @returns {{ zoom: number, width: number | null }} `width`: the page's width in CSS pixels before the
 *   zoom, or `null` for its own (8.5 in).
 */
export function pageFit(room) {
  if (!(room > 0) || room >= PAGE_WIDTH) return { zoom: 1, width: null };
  const zoom = room / PAGE_WIDTH;
  if (zoom >= MIN_ZOOM) return { zoom, width: null };
  return { zoom: MIN_ZOOM, width: Math.floor(room / MIN_ZOOM) };
}

/** @typedef {'markdown' | 'split' | 'preview'} View */

/**
 * @param {object} parts
 * @param {HTMLTextAreaElement} parts.editor
 * @param {HTMLIFrameElement} parts.frame
 * @param {HTMLElement} parts.panel Gets `data-view` for the layout (styles.css).
 * @param {HTMLButtonElement[]} parts.viewButtons Each with `data-view`.
 * @param {Worker} parts.worker
 * @param {Record<string, any>} parts.t The page's texts.
 * @param {() => Record<string, unknown>} parts.options The preview options (SmartArt, language).
 * @param {{ get: (key: string) => string | null, set: (key: string, value: string) => void }} parts.store
 */
export function setUpLivePreview({ editor, frame, panel, viewButtons, worker, t, options, store }) {
  /** @type {Document | null} */
  let doc = null;
  /** @type {HTMLElement | null} */
  let page = null;
  let nextId = 1;
  /** The request whose answer is awaited; older answers are dropped. */
  let latestId = 0;
  let typingTimer = 0;
  let wholeTimer = 0;
  /** The text the preview shows (or is being drawn), to skip redrawing the same. */
  let shownText = null;
  /** Elements of sections drawn before, by key, kept one more round in case a newer text needs them back. */
  let retired = new Map();
  /** Which side moved last, and when: the other side's scroll events are ignored meanwhile. */
  let echo = { from: '', at: 0 };
  const wide = window.matchMedia('(min-width: 861px)');
  const savedView = store.get('preview.view');
  /** @type {View} */
  let view = savedView === 'markdown' || savedView === 'split' || savedView === 'preview' ? savedView : wide.matches ? 'split' : 'markdown';

  frame.title = t.previewTitle;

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

  /**
   * The page fitted to the frame's width (pageFit). Shrunk by a transform, not by CSS `zoom`: measured
   * 2026-12-11 in Chromium and Firefox at zoom 0.75, the shapes shrank to 75 % but the text of their
   * `foreignObject` was laid out in a narrower box than that, so "Demande de fusion" wrapped onto two lines
   * where Word keeps one. A transform shrinks what the page draws at 100 %, as Word does when it zooms out.
   */
  let zoom = 1;
  function fit() {
    if (!page) return;
    const fitted = pageFit(frame.clientWidth - PAGE_GUTTER);
    zoom = fitted.zoom;
    page.style.setProperty('--page-zoom', String(zoom));
    if (fitted.width === null) page.style.removeProperty('--page-width');
    else page.style.setProperty('--page-width', `${fitted.width}px`);
    settle();
  }
  /** A transform leaves the page's unshrunk height in the flow: give back what the page no longer takes. */
  function settle() {
    if (!page) return;
    if (zoom === 1) page.style.removeProperty('margin-bottom');
    else page.style.marginBottom = `${-Math.round(page.offsetHeight * (1 - zoom))}px`;
  }
  new ResizeObserver(fit).observe(frame);
  const pageHeight = new ResizeObserver(settle);
  // The preview as tall as the editor, which the person may resize.
  new ResizeObserver(() => {
    // Hidden (the preview alone), the editor keeps the height it had.
    if (editor.offsetHeight > 0) frame.style.height = `${editor.offsetHeight}px`;
  }).observe(editor);

  // --- requests --------------------------------------------------------------------------------------

  /** @param {'sections' | 'whole'} mode */
  function request(mode) {
    if (view === 'markdown' || !doc) return;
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
    const known = mode === 'sections' ? [...sectionElements().keys()] : [];
    worker.postMessage({ type: 'preview', id: latestId, mode, markdown, options: options(), known });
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
    if (!page || !doc) return;
    const p = doc.createElement('p');
    p.className = error ? 'placeholder error' : 'placeholder';
    p.textContent = text;
    page.replaceChildren(p);
    retired = new Map();
  }

  /** The sections on the page, by key. */
  function sectionElements() {
    /** @type {Map<string, HTMLElement>} */
    const out = new Map();
    for (const chunk of page?.children ?? []) {
      const key = /** @type {HTMLElement} */ (chunk).dataset.key;
      if (key) out.set(key, /** @type {HTMLElement} */ (chunk));
    }
    return out;
  }

  /** Elements from HTML written by the worker, parsed in the frame (where its policy applies). */
  function parse(html) {
    const template = /** @type {Document} */ (doc).createElement('template');
    template.innerHTML = html;
    return template.content;
  }

  /** A section as one element keyed like it: its HTML may hold its footnotes after it. */
  function chunk(key, html) {
    const element = /** @type {Document} */ (doc).createElement('div');
    element.className = 'md2n-chunk';
    element.dataset.key = key;
    element.append(parse(html));
    return element;
  }

  /** @param {Array<{ key: string, line: number, html?: string }>} sections */
  function showSections(sections) {
    const current = sectionElements();
    /** @type {HTMLElement[]} */
    const next = [];
    for (const section of sections) {
      const element = section.html !== undefined ? chunk(section.key, section.html) : (current.get(section.key) ?? retired.get(section.key));
      if (!element) {
        // Shown by an earlier answer and gone since: draw the whole again rather than leave a hole.
        shownText = null;
        request('whole');
        return;
      }
      next.push(element);
    }
    retired = current;
    keepPlace(() => /** @type {HTMLElement} */ (page).replaceChildren(...next));
  }

  /** The whole document, its sections keyed from their `data-key`. */
  function showWhole(html) {
    const fragment = parse(html);
    /** @type {Node[]} */
    const next = [];
    for (const node of [...fragment.childNodes]) {
      const key = node instanceof (/** @type {Window & typeof globalThis} */ (doc?.defaultView)).HTMLElement ? node.dataset.key : undefined;
      if (key) {
        const element = /** @type {Document} */ (doc).createElement('div');
        element.className = 'md2n-chunk';
        element.dataset.key = key;
        element.append(node);
        next.push(element);
      } else next.push(node); // the footnotes, after every section
    }
    retired = sectionElements();
    keepPlace(() => /** @type {HTMLElement} */ (page).replaceChildren(...next));
  }

  /** Changes the page without moving what the person is looking at. */
  function keepPlace(change) {
    const line = lineAtPreviewTop();
    change();
    if (line !== null) scrollPreviewTo(line, 0, false);
  }

  // --- positions -------------------------------------------------------------------------------------

  /** Section tops in the frame's document, with their first line, in order. */
  function anchors() {
    if (!doc || !page) return [];
    const scrollY = doc.defaultView?.scrollY ?? 0;
    return [...page.querySelectorAll('.md2n-section[data-line]')].map((element) => {
      const box = element.getBoundingClientRect();
      return { line: Number(/** @type {HTMLElement} */ (element).dataset.line), top: box.top + scrollY, bottom: box.bottom + scrollY, element };
    });
  }

  /** The preview position (frame document y) of a Markdown line, between the sections around it. */
  function yOfLine(line) {
    const list = anchors();
    if (list.length === 0) return null;
    let i = list.findIndex((a, k) => a.line <= line && (k === list.length - 1 || /** @type {{ line: number }} */ (list[k + 1]).line > line));
    if (i < 0) i = 0;
    const a = /** @type {(typeof list)[number]} */ (list[i]);
    const endLine = i + 1 < list.length ? /** @type {{ line: number }} */ (list[i + 1]).line : lineCount();
    const span = Math.max(endLine - a.line, 1);
    return { y: a.top + ((line - a.line) / span) * (a.bottom - a.top), element: a.element };
  }

  /** The Markdown line shown at a preview position: the inverse of `yOfLine`. */
  function lineOfY(y) {
    const list = anchors();
    if (list.length === 0) return null;
    let i = list.findIndex((a) => y < a.bottom);
    if (i < 0) i = list.length - 1;
    const a = /** @type {(typeof list)[number]} */ (list[i]);
    const endLine = i + 1 < list.length ? /** @type {{ line: number }} */ (list[i + 1]).line : lineCount();
    const fraction = a.bottom > a.top ? Math.min(Math.max((y - a.top) / (a.bottom - a.top), 0), 1) : 0;
    return Math.round(a.line + fraction * Math.max(endLine - a.line, 1));
  }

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

  function lineAtPreviewTop() {
    return doc?.defaultView ? lineOfY(doc.defaultView.scrollY) : null;
  }

  /** Scrolls the preview so that `line` sits at `ratio` of its height; marks its section when asked. */
  function scrollPreviewTo(line, ratio, mark) {
    const win = doc?.defaultView;
    const at = yOfLine(line);
    if (!win || !at) return;
    echo = { from: 'editor', at: performance.now() };
    win.scrollTo({ top: Math.max(at.y - win.innerHeight * ratio, 0) });
    if (mark) {
      at.element.classList.add('md2n-here');
      window.setTimeout(() => at.element.classList.remove('md2n-here'), 50);
    }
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
    page = doc?.getElementById('page') ?? null;
    const win = doc?.defaultView;
    if (!doc || !page || !win) return;
    doc.documentElement.lang = document.documentElement.lang;
    placeholder(t.previewWaiting);
    pageHeight.disconnect();
    pageHeight.observe(page);
    fit();
    // Preview → editor: its scroll, and a click on a place in it.
    win.addEventListener('scroll', () => {
      if (view !== 'split' || (echo.from === 'editor' && performance.now() - echo.at < ECHO_GUARD)) return;
      const line = lineAtPreviewTop();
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
      const line = lineOfY(y);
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
      if (message.type === 'preview-failed') {
        if (sectionElements().size === 0) placeholder(t.previewFailed(message.message), true);
        shownText = null;
      } else if (message.mode === 'whole') showWhole(message.html);
      else showSections(message.sections);
      return true;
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
