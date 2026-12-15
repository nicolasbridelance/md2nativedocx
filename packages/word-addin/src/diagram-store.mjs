/* global Office Word */
/**
 * The diagram sources kept in the open document (ADR 0016), through Office.js: custom XML parts, each named by the tag
 * of the content control around its drawing (`packages/cli/src/word/diagram-source.mjs`).
 *
 * Word's Undo brings back a drawing and its tag, not a custom XML part. So a source never changes under its id: each
 * version of a diagram has an id of its own, and this side remembers every source it has seen for as long as the pane
 * lives. {@link SourceStore.tidy} then makes the document's parts match its drawings again after an Undo or a Redo.
 */

import { idOf, readSourcePart, SOURCE_NAMESPACE, sourcePart, tagOf } from '../../cli/src/word/diagram-source.mjs';

/** Custom XML parts through Word's own API. Without them, diagrams are inserted as before, with no source. */
export const canKeepSources = () => Office.context.requirements.isSetSupported('WordApi', '1.4');

/**
 * The XML of the document's kept-source parts, for Word → Markdown (ADR 0018 point 6): `getOoxml()` leaves custom XML
 * parts out, so the worker is given them beside the content and checks them as it checks the parts of a `.docx`.
 * None where Word has no custom XML parts.
 * @returns {Promise<string[]>}
 */
export async function sourcePartsXml() {
  if (!canKeepSources()) return [];
  return Word.run(async (context) => {
    const parts = context.document.customXmlParts.getByNamespace(SOURCE_NAMESPACE);
    parts.load('items/id');
    await context.sync();
    const xml = parts.items.map((part) => part.getXml());
    await context.sync();
    return xml.map((x) => x.value);
  });
}

export class SourceStore {
  constructor() {
    /** @type {Map<string, string>} */
    this.known = new Map();
    /** Ids this session has seen in use: the only ones {@link tidy} takes out of the document unasked. */
    this.used = new Set();
  }

  /**
   * Queues a new source's part, the caller syncing it with the drawing it belongs to.
   * @param {Word.RequestContext} context @param {string} id @param {string} source
   */
  add(context, id, source) {
    this.known.set(id, source);
    this.used.add(id);
    context.document.customXmlParts.add(sourcePart(id, source));
  }

  /**
   * The parts in the document, remembered.
   * @param {Word.RequestContext} context
   * @returns {Promise<Array<{ part: Word.CustomXmlPart, id: string | null }>>} `id` null: ours by its namespace, unreadable.
   */
  async read(context) {
    const parts = context.document.customXmlParts.getByNamespace(SOURCE_NAMESPACE);
    parts.load('items/id');
    await context.sync();
    const xml = parts.items.map((part) => part.getXml());
    await context.sync();
    return parts.items.map((part, i) => {
      const read = readSourcePart(xml[i].value);
      if (read) this.known.set(read.id, read.source);
      return { part, id: read?.id ?? null };
    });
  }

  /** The source of an id: in the document, or remembered. @param {Word.RequestContext} context @param {string} id */
  async sourceOf(context, id) {
    await this.read(context);
    this.used.add(id);
    return this.known.get(id) ?? null;
  }

  /**
   * One part for each drawing that has a known source, none for a drawing that is gone: what was deleted must not
   * travel with the file. Only ids seen in use here are taken out: a part whose drawing is not there yet may be
   * another author's, on its way.
   * @param {Word.RequestContext} context
   */
  async tidy(context) {
    const controls = context.document.contentControls;
    controls.load('items/tag');
    const parts = await this.read(context);
    const inUse = new Set(controls.items.map((c) => idOf(c.tag)).filter((id) => id !== null));
    const held = new Set();
    for (const { part, id } of parts) {
      if (id !== null && inUse.has(id) && !held.has(id)) held.add(id);
      else if (id !== null && (held.has(id) || this.used.has(id))) part.delete();
    }
    for (const id of inUse) {
      const source = this.known.get(id);
      if (source !== undefined && !held.has(id)) context.document.customXmlParts.add(sourcePart(id, source));
      this.used.add(id);
    }
    await context.sync();
  }

  /**
   * Takes every source out of the document, with the controls that named them; the drawings stay.
   * @param {Word.RequestContext} context
   * @param {number | null} editing The control of the drawing open in the editor, which still finds it by that: kept.
   * @returns {Promise<number>} How many sources there were.
   */
  async removeAll(context, editing) {
    const controls = context.document.contentControls;
    controls.load('items/id,items/tag');
    const parts = await this.read(context);
    for (const { part } of parts) part.delete();
    for (const control of controls.items) if (idOf(control.tag) !== null && control.id !== editing) control.delete(true);
    await context.sync();
    this.known.clear();
    this.used.clear();
    return parts.length;
  }
}

/** The drawing canvas each paragraph of text typed in a shape belongs to, null for a text box of the author's own. */
const canvasOf = /** @type {Map<string, number | null>} */ (new Map());

/**
 * The canvas whose shape the cursor is in, by its id. Word tells that a selection is in a shape, not in which: every
 * shape's text is compared with it, once per paragraph, as the cursor comes back to the same ones while typing.
 * @param {Word.RequestContext} context @param {Word.Range} selection @returns {Promise<number | null>}
 */
async function canvasAround(context, selection) {
  const typed = selection.paragraphs.getFirst();
  typed.load('uniqueLocalId');
  const drawings = context.document.body.shapes;
  drawings.load('items/id,items/type');
  await context.sync();
  const known = canvasOf.get(typed.uniqueLocalId);
  if (known !== undefined) return known;
  const canvases = drawings.items.filter((d) => d.type === 'Canvas').map(({ id, canvas }) => ({ id, shapes: canvas.shapes }));
  for (const { shapes } of canvases) shapes.load('items/id');
  await context.sync();
  const compared = canvases.flatMap(({ id, shapes }) => shapes.items.map((s) => ({ id, at: s.body.getRange('Whole').compareLocationWith(selection) })));
  await context.sync();
  // A shape with no text (a connector) gives null.
  const around = compared.find(({ at }) => at.value && at.value !== 'Unrelated')?.id ?? null;
  canvasOf.set(typed.uniqueLocalId, around);
  return around;
}

/**
 * Where to look for the selected diagram: the selection, or, when a click on a shape put the cursor in its text, the
 * line of the drawing that shape is in, which the selection itself does not lead to.
 * @param {Word.RequestContext} context @returns {Promise<Word.Range>}
 */
export async function selectedPlace(context) {
  const selection = context.document.getSelection();
  if (!Office.context.requirements.isSetSupported('WordApiDesktop', '1.2')) return selection;
  selection.parentBody.load('type');
  await context.sync();
  if (selection.parentBody.type !== 'Shape') return selection;
  const canvas = await canvasAround(context, selection);
  if (canvas === null) return selection;
  const controls = context.document.contentControls;
  controls.load('items/tag');
  const paragraphs = context.document.body.paragraphs;
  paragraphs.load('items/text');
  await context.sync();
  const places = [
    ...controls.items.filter((c) => idOf(c.tag) !== null).map((c) => c.getRange('Whole')),
    ...paragraphs.items.filter((p) => !p.text.trim()).map((p) => p.getRange('Whole')),
  ].map((range) => ({ range, shapes: range.shapes }));
  for (const { shapes } of places) shapes.load('items/id');
  await context.sync();
  return places.find(({ shapes }) => shapes.items.some((d) => d.id === canvas))?.range ?? selection;
}

/**
 * The diagram's control around the selection, or the only one in it; null when there is none.
 * @param {Word.RequestContext} context
 * @param {Word.Range} selection
 * @returns {Promise<{ control: Word.ContentControl, key: number, id: string } | 'several' | null>}
 */
export async function selectedControl(context, selection) {
  const around = selection.parentContentControlOrNullObject;
  around.load('id,tag');
  const inside = selection.contentControls;
  inside.load('items/id,items/tag');
  // With the cursor at the very start of the drawing's line, Word gives neither (16.0.20625): its paragraph does.
  const line = selection.paragraphs.getFirst().contentControls;
  line.load('items/id,items/tag');
  await context.sync();
  const isOurs = (/** @type {Word.ContentControl} */ c) => idOf(c.tag) !== null;
  const selected = [...(around.isNullObject ? [] : [around]), ...inside.items].filter(isOurs);
  const ours = selected.length > 0 ? selected : line.items.filter(isOurs);
  const [control] = ours;
  if (!control) return null;
  if (new Set(ours.map((c) => c.id)).size > 1) return 'several';
  return { control, key: control.id, id: /** @type {string} */ (idOf(control.tag)) };
}

/** Makes a content control one of ours, unseen in Word. @param {Word.ContentControl} control @param {string} id */
export function markControl(control, id) {
  control.tag = tagOf(id);
  control.appearance = 'Hidden';
}
