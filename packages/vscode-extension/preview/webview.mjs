/**
 * The script of the live preview's webview (previewPanel.ts builds the page; bundled into
 * dist/preview/webview.js by scripts/bundle-preview.mjs). The page itself is the site's (preview-page.mjs,
 * preview.css): this side only passes messages between it and the extension.
 *
 * From the extension: `sections` / `whole` (the HTML the engine wrote), `placeholder` (a line in place of the
 * document), `scroll` (the editor moved), `document` (the URI previewed, kept in the webview's state so VS Code
 * can restore the panel when it starts again). To the extension: `ready`, `need-whole` (a kept section is gone),
 * `top` (the preview was scrolled), `reveal` (a click on a place in it), `open` (a link out of the document).
 *
 * The preview is read-only (UX_SPEC.md, Phase 2.5): nothing here changes the Markdown or the drawing.
 */

import { createPreviewPage } from '../../web/src/preview-page.mjs';

/** The room around the page, in CSS pixels. */
const PAGE_GUTTER = 24;
/** A scroll made by the editor is not echoed back for this long (ms). */
const ECHO_GUARD = 180;

// @ts-expect-error -- provided by VS Code inside a webview
const vscode = acquireVsCodeApi();
const element = /** @type {HTMLElement} */ (document.getElementById('page'));
let lines = 1;
const page = createPreviewPage(document, element, () => lines);
/** When the editor last moved the preview. */
let movedByEditor = 0;

const fit = () => page.fit(document.documentElement.clientWidth - PAGE_GUTTER);
new ResizeObserver(fit).observe(document.documentElement);
new ResizeObserver(() => page.settle()).observe(element);
fit();

window.addEventListener('message', (event) => {
  const message = event.data;
  if (typeof message?.lines === 'number') lines = message.lines;
  if (message?.type === 'sections') {
    if (!page.showSections(message.sections)) vscode.postMessage({ type: 'need-whole' });
  } else if (message?.type === 'whole') {
    page.showWhole(message.html);
  } else if (message?.type === 'placeholder') {
    page.placeholder(String(message.text), Boolean(message.error));
  } else if (message?.type === 'document' && typeof message.uri === 'string') {
    vscode.setState({ uri: message.uri });
  } else if (message?.type === 'scroll') {
    movedByEditor = performance.now();
    page.scrollToLine(Number(message.line), message.mark ? 1 / 3 : 0, Boolean(message.mark));
  }
});

window.addEventListener('scroll', () => {
  if (performance.now() - movedByEditor < ECHO_GUARD) return;
  const line = page.lineAtTop();
  if (line !== null) vscode.postMessage({ type: 'top', line });
});

document.addEventListener('click', (event) => {
  const target = /** @type {Element} */ (event.target);
  const link = target.closest?.('a');
  if (link) {
    event.preventDefault();
    const href = link.getAttribute('href') ?? '';
    // A link inside the document (a footnote, a reference) moves the preview; one out of it is the editor's to open.
    if (href.startsWith('#')) document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView({ block: 'center' });
    else if (/^https?:\/\//i.test(href)) vscode.postMessage({ type: 'open', href });
    return;
  }
  const line = page.lineOfY(event.clientY + window.scrollY);
  if (line !== null) vscode.postMessage({ type: 'reveal', line });
});

vscode.postMessage({ type: 'ready' });
