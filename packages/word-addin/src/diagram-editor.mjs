/* global Word */
/**
 * The pane's diagram editor (UX_SPEC §2.16, ADR 0016): the Mermaid or PlantUML source of the diagram selected in Word,
 * what it draws, and a button that replaces that one drawing.
 *
 * Opening reads the source kept with the drawing, brought up to date with what was done to it in Word since
 * (packages/web/src/word-diagram.mjs). Updating goes the way of a paste: the same conversion, at the size of the
 * place the drawing is in, as one change Word's Undo takes back.
 */

import { idOf, newSourceId } from '../../cli/src/word/diagram-source.mjs';
import { holdsDrawing, holdsText, drawingState, paragraphLook } from './diagram-ooxml.mjs';
import { markControl, selectedControl, selectedPlace } from './diagram-store.mjs';
import { diagramFence } from '../../web/src/diagram-blocks.mjs';

/** Quiet time after typing before the diagram is drawn again. */
const DRAW_DELAY_MS = 250;

/**
 * The drawing being edited.
 * @typedef {object} Edited
 * @property {number | null} key Its content control's id in this document, null when it has none yet.
 * @property {Word.Paragraph | null} paragraph Its paragraph, tracked, when it has no control.
 * @property {string} source The source it was drawn from, as the editor showed it.
 * @property {string} state What it was then (`drawingState`).
 */

/**
 * @param {object} pane What the editor uses of the pane.
 * @param {(id: string) => HTMLElement} pane.$
 * @param {() => import('./pane-text.mjs').PaneText} pane.t
 * @param {(message: object) => Promise<any>} pane.ask One request to the converter's worker.
 * @param {(range: Word.Range, context: Word.RequestContext) => Promise<{ extent: { cx: number, cy: number } | null, pageKnown: boolean }>} pane.placeOf
 * @param {(flatOpc: string) => string | undefined} pane.languageOf The document's language.
 * @param {(markdown: string, extent: { cx: number, cy: number } | null, language: { destinationLang?: string }) => Promise<any>} pane.convert
 * @param {(docx: Uint8Array, change: { look: string }) => Promise<string>} pane.flatOpc
 * @param {import('./diagram-store.mjs').SourceStore} pane.store
 * @param {() => boolean} pane.keepsSources
 * @param {() => Record<string, unknown>} pane.drawOptions
 * @param {(state: 'idle' | 'busy' | 'ok' | 'error' | 'info', text: string, extra?: object) => void} pane.showCard
 * @param {(notes: string[]) => void} pane.showNotes
 * @param {(err: unknown, retry: () => void) => Promise<void>} pane.fail
 * @param {() => boolean} pane.isBusy
 * @param {(value: boolean) => void} pane.setBusy
 * @param {(view: 'main' | 'diagram') => void} pane.showView
 */
export function createDiagramEditor(pane) {
  const { $, ask, store, showCard, showNotes } = pane;
  const text = /** @type {HTMLTextAreaElement} */ ($('diagram-source'));
  const frame = /** @type {HTMLIFrameElement} */ ($('diagram-preview'));
  const update = /** @type {HTMLButtonElement} */ ($('diagram-update'));
  /** @type {Edited | null} */
  let edited = null;
  let drawTimer = 0;
  /** One drawing at a time, the latest source next: typing never queues up behind older versions of itself. */
  const drawing = { running: /** @type {Promise<void> | null} */ (null), again: false };
  /** The source on screen can be drawn. */
  let drawable = false;

  const changed = () => edited !== null && text.value !== edited.source;

  function refreshButton() {
    update.disabled = pane.isBusy() || !drawable || !text.value.trim();
  }

  // --- Preview -----------------------------------------------------------------------------------------

  /** The diagram in the preview's frame, which runs no script and reaches nothing (preview.html). @param {string} html */
  function show(html) {
    const page = frame.contentDocument?.getElementById('page');
    if (!page) return;
    // The drawing alone on white, not the page on its desk the site's preview shows.
    page.ownerDocument.documentElement.style.background = '#ffffff';
    page.ownerDocument.body.style.cssText = 'margin:0;padding:0;background:#ffffff;';
    page.style.cssText = 'width:auto;min-height:0;margin:0;padding:8px;transform:none;box-shadow:none;';
    page.innerHTML = html;
  }

  /** Draws the source on screen; settled once the latest one is drawn. @returns {Promise<void>} */
  function draw() {
    clearTimeout(drawTimer);
    if (drawing.running) drawing.again = true;
    else drawing.running = drawLatest().finally(() => { drawing.running = null; refreshButton(); });
    return drawing.running;
  }

  async function drawLatest() {
    try {
      do {
        drawing.again = false;
        const source = text.value;
        const t = pane.t();
        if (!source.trim()) {
          drawable = false;
          show('');
          $('diagram-status').textContent = '';
          continue;
        }
        const drawn = await ask({ type: 'draw-diagram', source, options: pane.drawOptions() });
        drawable = !drawn.error && !drawn.empty;
        // While a line is being typed, the last drawing stays: what the core cannot draw yet is only said.
        if (drawable) show(drawn.html);
        const said = [drawn.error, ...drawn.warnings].filter(Boolean).join('\n');
        $('diagram-status').textContent = drawable ? said : [t.diagram.notDrawn, said].filter(Boolean).join('\n');
        $('diagram-status').classList.toggle('warn', !drawable);
      } while (drawing.again);
    } catch (err) {
      drawable = false;
      $('diagram-status').textContent = err instanceof Error ? err.message : String(err);
    }
  }

  // --- Opening -----------------------------------------------------------------------------------------

  /**
   * Reads the drawing being edited, again, or the one selected in Word.
   * @param {Edited | null} what Null for the selected one.
   * @returns {Promise<null | { key: number | null, paragraph: Word.Paragraph | null, flatOpc: string, kept: string | null } | 'several'>}
   */
  async function readDrawing(what) {
    if (what) {
      return inDocument(what, async (context) => {
        const at = await locate(context, what);
        if (!at || !holdsDrawing(at.flatOpc)) return null;
        const id = at.control && idOf(at.control.tag);
        return { key: what.key, paragraph: what.paragraph, flatOpc: at.flatOpc, kept: id ? await store.sourceOf(context, id) : null };
      });
    }
    return Word.run(async (context) => {
      const selection = await selectedPlace(context);
      const ours = await selectedControl(context, selection);
      if (ours === 'several') return ours;
      const paragraph = ours ? null : selection.paragraphs.getFirst();
      const ooxml = ours ? ours.control.getOoxml() : /** @type {Word.Paragraph} */ (paragraph).getRange('Whole').getOoxml();
      await context.sync();
      if (!holdsDrawing(ooxml.value)) return null;
      const kept = ours ? await store.sourceOf(context, ours.id) : null;
      if (paragraph) {
        context.trackedObjects.add(paragraph);
        await context.sync();
      }
      return { key: ours?.key ?? null, paragraph, flatOpc: ooxml.value, kept };
    });
  }

  async function release() {
    const paragraph = edited?.paragraph;
    edited = null;
    if (!paragraph) return;
    try {
      await Word.run(paragraph, async (context) => {
        context.trackedObjects.remove(paragraph);
        await context.sync();
      });
    } catch {
      // Its context is gone with the paragraph: nothing left to free.
    }
  }

  /** Runs `next` at once, or asks first when the source on screen would be lost. @param {() => void} next */
  function leave(next) {
    if (!changed()) return next();
    showCard('info', pane.t().diagram.unsaved, {
      actions: [{ label: pane.t().diagram.discard, run: () => { if (edited) edited.source = text.value; showCard('idle', ''); next(); } }],
    });
  }

  /** @param {Edited | null} [again] The drawing being edited, to read it again; otherwise the selected one. */
  async function openDrawing(again = null) {
    if (pane.isBusy()) return;
    pane.showView('diagram');
    const t = pane.t();
    pane.setBusy(true);
    showNotes([]);
    showCard('busy', t.diagram.reading);
    try {
      const found = await readDrawing(again);
      const read = found && found !== 'several' ? await ask({ type: 'read-diagram', flatOpc: found.flatOpc, kept: found.kept }) : null;
      if (!found || found === 'several' || read.drawings !== 1) {
        pane.showView('main');
        showCard('info', again ? t.diagram.gone : found === 'several' || read?.drawings > 1 ? t.diagram.several : t.diagram.none);
        return;
      }
      if (holdsText(found.flatOpc)) {
        // Replacing the paragraph would erase it: said now, not once the source has been worked on.
        pane.showView('main');
        showCard('info', t.diagram.withText);
        return;
      }
      if (!again) await release();
      edited = { key: found.key, paragraph: found.paragraph, source: read.source ?? '', state: drawingState(found.flatOpc) };
      text.value = edited.source;
      // A change made in Word and carried into the source is not yet drawn from it, but nothing here would be lost.
      if (read.source === null) showCard('info', t.diagram.noSource);
      else if (found.kept === null) showCard('info', t.diagram.fromShapes);
      else if (read.problems.length > 0) showCard('info', t.diagram.notCarried);
      else if (read.applied > 0) showCard('info', t.diagram.carried(read.applied));
      else showCard('idle', '');
      showNotes(read.problems);
      text.setSelectionRange(0, 0);
      text.scrollTop = 0;
      text.focus();
      await draw();
    } catch (err) {
      pane.showView('main');
      await pane.fail(err, () => void openDrawing(again));
    } finally {
      pane.setBusy(false);
      refreshButton();
    }
  }

  // --- Updating ----------------------------------------------------------------------------------------

  /**
   * The drawing's place in the document now: its control, or its paragraph, and what Word gives of it.
   * @param {Word.RequestContext} context @param {Edited} what
   */
  async function locate(context, what) {
    const control = what.key === null ? null : context.document.contentControls.getByIdOrNullObject(what.key);
    if (control) {
      control.load('id,tag');
      await context.sync();
      if (control.isNullObject) return null;
    }
    const range = control ? control.getRange('Content') : /** @type {Word.Paragraph} */ (what.paragraph).getRange('Whole');
    const ooxml = control ? control.getOoxml() : range.getOoxml();
    await context.sync();
    return { control, range, flatOpc: ooxml.value };
  }

  /** Runs `batch` where the drawing is, in the context its paragraph was tracked in when it has no control. */
  const inDocument = (/** @type {Edited} */ what, /** @type {(context: Word.RequestContext) => Promise<any>} */ batch) => (what.paragraph ? Word.run(what.paragraph, batch) : Word.run(batch));

  /** @param {boolean} [anyway] Replace the drawing even though it changed in Word since the source was read. */
  async function apply(anyway = false) {
    const what = edited;
    if (pane.isBusy() || !what) return;
    const t = pane.t();
    const source = text.value;
    pane.setBusy(true);
    refreshButton();
    showNotes([]);
    showCard('busy', t.verbs.update.busy);
    try {
      // Ctrl+Enter may come before the last keys are drawn: what cannot be drawn must not replace a drawing.
      await draw();
      if (!drawable) return showCard('error', t.diagram.notDrawn);
      const place = await inDocument(what, async (context) => {
        const at = await locate(context, what);
        if (!at) return null;
        return { flatOpc: at.flatOpc, ...(await pane.placeOf(at.range, context)) };
      });
      if (!place || !holdsDrawing(place.flatOpc)) return showCard('error', t.diagram.gone);
      if (holdsText(place.flatOpc)) return showCard('error', t.diagram.withText);
      if (!anyway && drawingState(place.flatOpc) !== what.state) {
        return showCard('info', t.diagram.changedInWord, {
          actions: [
            { label: t.diagram.replaceAnyway, run: () => void apply(true) },
            { label: t.diagram.readAgain, run: () => void openDrawing(what) },
          ],
        });
      }
      const result = await pane.convert(diagramFence(source), place.extent, { destinationLang: pane.languageOf(place.flatOpc) });
      if (result.kinds?.code > 0) return showCard('error', [t.diagram.notDrawn, ...result.warnings].join(' '));
      const flat = await pane.flatOpc(result.document, { look: paragraphLook(place.flatOpc) });
      const keep = pane.keepsSources();
      const id = newSourceId();
      const next = await inDocument(what, async (context) => {
        const at = await locate(context, what);
        if (!at) return null;
        const control = at.control ?? /** @type {Word.Paragraph} */ (what.paragraph).insertContentControl();
        control.insertOoxml(flat, 'Replace');
        // The tag in the same sync as the drawing: one Undo takes both back, and the old tag names the old source.
        markControl(control, id);
        if (keep) store.add(context, id, source);
        control.load('id');
        await context.sync();
        const ooxml = control.getOoxml();
        await context.sync();
        return { key: control.id, state: drawingState(ooxml.value) };
      });
      if (!next) return showCard('error', t.diagram.gone);
      await release();
      edited = { key: next.key, paragraph: null, source, state: next.state };
      await Word.run((context) => store.tidy(context));
      showCard('ok', `${t.verbs.update.done}${t.stop}`);
      showNotes([...(place.pageKnown ? [] : [t.letterAssumed]), ...result.warnings]);
    } catch (err) {
      await pane.fail(err, () => void apply(anyway));
    } finally {
      pane.setBusy(false);
      refreshButton();
    }
  }

  // --- Events ------------------------------------------------------------------------------------------

  text.addEventListener('input', () => {
    clearTimeout(drawTimer);
    drawTimer = window.setTimeout(() => void draw(), DRAW_DELAY_MS);
  });
  // Ctrl+Enter updates, as it sends in Office's comments; Tab keeps moving the focus.
  text.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (!update.disabled) void apply();
    }
  });
  update.addEventListener('click', () => void apply());
  $('diagram-back').addEventListener('click', () => leave(() => { void release(); showCard('idle', ''); showNotes([]); pane.showView('main'); }));
  frame.addEventListener('load', () => { if (edited) void draw(); });

  return {
    /** Opens the diagram selected in Word. */
    open: () => leave(() => void openDrawing()),
    /** Changes not yet in the document, behind another view or not. */
    pending: changed,
    /** The content control being edited, for the pane not to offer what is already open. */
    current: () => edited?.key ?? null,
    refreshButton,
  };
}
