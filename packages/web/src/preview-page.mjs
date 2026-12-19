/**
 * The preview's page: the Word document drawn by preview-engine.mjs, shown in a document of its own, and the
 * positions that keep it at the same place as the Markdown. Shared by the site (live-preview.mjs, which drives
 * the frame of preview.html from the page around it) and the VS Code extension (its webview's script).
 *
 * - Sections arrive as HTML keyed by their text (`data-key`); a section already shown is kept as it is, so a
 *   long document follows the typing as a short one does.
 * - Each section carries its first line in the Markdown (`data-line`); between two, positions are
 *   interpolated, both ways (`yOfLine`, `lineOfY`).
 * - The page is fitted to the width it has (`pageFit`), zoomed out as a reader zooms out in Word.
 *
 * The HTML comes from the person's Markdown, through Pandoc and the converter: raw HTML and images are already
 * out (preview-engine.mjs). It is parsed here inside the preview's own document, under that document's policy
 * (no script in the site's frame, only the extension's own script in VS Code).
 */

/** The page's own width (8.5 in) in CSS pixels. */
const PAGE_WIDTH = 816;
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

/**
 * @typedef {object} PreviewPage
 * @property {(room: number) => void} fit Fits the page to `room` CSS pixels (gutter excluded).
 * @property {() => void} settle Gives back the height a zoomed-out page no longer takes; call when it grows.
 * @property {(text: string, error?: boolean) => void} placeholder A line in place of the document.
 * @property {(text: string, detail: string, percent?: number | null) => void} progress A step in place of the
 *   document: its text, a bar when `percent` is given (0 to 100; `null` for a step of unknown length) and a
 *   line of detail when not empty.
 * @property {(sections: Array<{ key: string, line: number, html?: string }>) => boolean} showSections
 *   Shows the sections, drawing those with HTML and keeping the others; `false`, and nothing changed, when one
 *   without HTML is no longer at hand (the caller then asks for the whole document).
 * @property {(html: string) => void} showWhole Shows the whole document (preview-engine.mjs's `whole`).
 * @property {() => string[]} keys The keys of the sections shown.
 * @property {(line: number) => { y: number, element: HTMLElement } | null} yOfLine The position of a Markdown
 *   line in the document, between the sections around it.
 * @property {(y: number) => number | null} lineOfY The Markdown line shown at a position: `yOfLine`'s inverse.
 * @property {() => number | null} lineAtTop The Markdown line at the top of the view.
 * @property {(line: number, ratio: number, mark: boolean) => void} scrollToLine Puts `line` at `ratio` of the
 *   view's height; briefly marks its section when `mark`.
 */

/**
 * @param {Document} doc The preview's document.
 * @param {HTMLElement} page Its page element (`.page`, preview.css).
 * @param {() => number} lineCount The Markdown's number of lines: where the last section ends.
 * @param {() => number} [topInset] Height at the top of the view covered by something that stays there (the
 *   VS Code preview's bar), in CSS pixels: the document's top is below it.
 * @param {(content: DocumentFragment) => void} [prepare] Last changes to a piece of the document before it is shown.
 * @returns {PreviewPage}
 */
export function createPreviewPage(doc, page, lineCount, topInset = () => 0, prepare = () => {}) {
  const win = /** @type {Window & typeof globalThis} */ (doc.defaultView);
  /** Elements of sections drawn before, by key, kept one more round in case a newer text needs them back. */
  let retired = new Map();
  let zoom = 1;

  function settle() {
    if (zoom === 1) page.style.removeProperty('margin-bottom');
    else page.style.marginBottom = `${-Math.round(page.offsetHeight * (1 - zoom))}px`;
  }

  /** The sections on the page, by key. */
  function sectionElements() {
    /** @type {Map<string, HTMLElement>} */
    const out = new Map();
    for (const chunk of page.children) {
      const key = /** @type {HTMLElement} */ (chunk).dataset.key;
      if (key) out.set(key, /** @type {HTMLElement} */ (chunk));
    }
    return out;
  }

  function parse(html) {
    const template = doc.createElement('template');
    template.innerHTML = html;
    prepare(template.content);
    return template.content;
  }

  /** A section as one element keyed like it: its HTML may hold its footnotes after it. */
  function chunk(key, content) {
    const element = doc.createElement('div');
    element.className = 'md2n-chunk';
    element.dataset.key = key;
    element.append(content);
    return element;
  }

  /** Section tops in the document, with their first line, in order. */
  function anchors() {
    return [...page.querySelectorAll('.md2n-section[data-line]')].map((element) => {
      const box = element.getBoundingClientRect();
      return { line: Number(/** @type {HTMLElement} */ (element).dataset.line), top: box.top + win.scrollY, bottom: box.bottom + win.scrollY, element: /** @type {HTMLElement} */ (element) };
    });
  }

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

  const lineAtTop = () => lineOfY(win.scrollY + topInset());

  function scrollToLine(line, ratio, mark) {
    const at = yOfLine(line);
    if (!at) return;
    const inset = topInset();
    win.scrollTo({ top: Math.max(at.y - inset - (win.innerHeight - inset) * ratio, 0) });
    if (mark) {
      at.element.classList.add('md2n-here');
      win.setTimeout(() => at.element.classList.remove('md2n-here'), 50);
    }
  }

  /** Changes the page without moving what the person is looking at. */
  function keepPlace(change) {
    const line = lineAtTop();
    change();
    if (line !== null) scrollToLine(line, 0, false);
  }

  return {
    /*
     * Shrunk by a transform, not by CSS `zoom`: measured 2026-12-11 in Chromium and Firefox at zoom 0.75, the
     * shapes shrank to 75 % but the text of their `foreignObject` was laid out in a narrower box than that, so
     * "Demande de fusion" wrapped onto two lines where Word keeps one. A transform shrinks what the page draws
     * at 100 %, as Word does when it zooms out; it leaves the unshrunk height in the flow, which `settle`
     * gives back.
     */
    fit(room) {
      const fitted = pageFit(room);
      zoom = fitted.zoom;
      page.style.setProperty('--page-zoom', String(zoom));
      if (fitted.width === null) page.style.removeProperty('--page-width');
      else page.style.setProperty('--page-width', `${fitted.width}px`);
      settle();
    },
    settle,
    placeholder(text, error = false) {
      const p = doc.createElement('p');
      p.className = error ? 'placeholder error' : 'placeholder';
      p.textContent = text;
      page.replaceChildren(p);
      retired = new Map();
    },
    progress(text, detail, percent) {
      const lead = doc.createElement('p');
      lead.className = 'placeholder placeholder-lead';
      lead.textContent = text;
      /** @type {HTMLElement[]} */
      const parts = [lead];
      if (percent !== undefined) {
        const bar = doc.createElement('progress');
        bar.className = 'placeholder-progress';
        bar.max = 100;
        if (percent !== null) bar.value = percent; // without a value: a step of unknown length
        bar.setAttribute('aria-hidden', 'true'); // the page's own status says the same to a screen reader
        parts.push(bar);
      }
      if (detail) {
        const line = doc.createElement('p');
        line.className = 'placeholder placeholder-detail';
        line.textContent = detail;
        parts.push(line);
      }
      page.replaceChildren(...parts);
      retired = new Map();
    },
    showSections(sections) {
      const current = sectionElements();
      /** @type {HTMLElement[]} */
      const next = [];
      for (const section of sections) {
        const element = section.html !== undefined ? chunk(section.key, parse(section.html)) : (current.get(section.key) ?? retired.get(section.key));
        if (!element) return false;
        next.push(element);
      }
      retired = current;
      keepPlace(() => page.replaceChildren(...next));
      return true;
    },
    showWhole(html) {
      /** @type {Node[]} */
      const next = [];
      for (const node of [...parse(html).childNodes]) {
        const key = node instanceof win.HTMLElement ? node.dataset.key : undefined;
        next.push(key ? chunk(key, node) : node); // without a key: the footnotes, after every section
      }
      retired = sectionElements();
      keepPlace(() => page.replaceChildren(...next));
    },
    keys: () => [...sectionElements().keys()],
    yOfLine,
    lineOfY,
    lineAtTop,
    scrollToLine,
  };
}
