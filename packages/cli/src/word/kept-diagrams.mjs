/**
 * The diagram sources a Word document keeps (ADR 0016, ADR 0018), for Word → Markdown: each drawing's kept Mermaid or
 * PlantUML text, brought up to date with what was done to the drawing in Word since it was written (the merge of
 * ADR 0015, as the Word add-in's editor does it in `packages/web/src/word-diagram.mjs`).
 *
 * To know what was done in Word, each kept source is drawn again by the caller's engine, and that drawing compared with
 * the one in the document by what it says (boxes, arrows, texts, colours), not byte by byte. Sources are drawn together,
 * one document for each kind of object (shapes, SmartArt, chart), so a document of thirty diagrams costs a few runs of
 * the engine, not thirty.
 *
 * Security (AGENTS.md): the parts are read only in the form this project writes (`readSourcePart`: no `<!`, a size cap,
 * an id of 16 hexadecimal digits); a part in this project's namespace that is not in that form is dropped and reported.
 * A kept source goes back into Markdown as a fenced block whose fence is longer than any in it (`diagramFence`), and
 * is drawn again only by the core, which never runs a PlantUML preprocessor directive.
 */

import { diagramNotes, drawingsOf, noteKey, partsFromFlatOpc } from './word-markdown.mjs';
import { diagramFence, readSourcePart, SOURCE_NAMESPACE } from './diagram-source.mjs';
import { xmlText } from './mermaid-text.mjs';
import { mergeDiagram } from '../merge/flowchart-edit.mjs';

/**
 * Draws Markdown into a Word document, as flat OPC: the caller's engine (`convert()` in the CLI, `pandoc.wasm` and the
 * core on the site), with SmartArt and Word charts as asked, and no diagram source kept.
 * @callback DrawDiagrams
 * @param {string} markdown Diagram blocks only, one paragraph apart.
 * @param {{ smartArt: boolean, nativeCharts: boolean }} kinds
 * @returns {Promise<string>}
 */

/**
 * @typedef {object} KeptDiagrams
 * @property {Map<string, string>} sources The source to write for a drawing, by its key (`markdownFromWord`'s `kept`);
 *   for a diagram a note stands for, by its id, and by `noteKey()` too when the note is as the engine writes it.
 * @property {number} applied Changes made in Word carried into the kept sources.
 * @property {number} looseEnds Arrows and arrow labels Word left or drew attached to nothing: in no source.
 * @property {number} setAside Parts in this project's namespace not in the form it writes, or two with one id: their
 *   diagrams are read from the drawing.
 * @property {Array<{ drawing: number, problems: string[], fromDrawing: boolean }>} notCarried Drawings (counted from 1
 *   among the document's drawings) changed in Word in ways their kept source cannot take, in words: read from the
 *   drawing when `fromDrawing`, else written as the kept source without those changes.
 */

/** Parts of the package holding a kept source: Word names custom XML parts `customXml/itemN.xml`. */
const ITEM = /^customXml\/item\d+\.xml$/;

/**
 * The sources kept in a Word document, by id. Two parts with the same id name no source: which one is right cannot be
 * told.
 * @param {string[]} parts The XML of the document's custom XML parts.
 * @returns {{ kept: Map<string, string>, setAside: number }}
 */
function keptParts(parts) {
  /** @type {Map<string, string>} */
  const kept = new Map();
  /** @type {Set<string>} */
  const twice = new Set();
  let dropped = 0;
  for (const xml of parts) {
    if (!xml.includes(SOURCE_NAMESPACE)) continue;
    const read = readSourcePart(xml);
    if (!read) dropped++;
    else if (kept.has(read.id)) twice.add(read.id);
    else kept.set(read.id, read.source);
  }
  for (const id of twice) kept.delete(id);
  return { kept, setAside: dropped + twice.size };
}

/**
 * The kept sources of Word content, each brought up to date with the edits made to its drawing in Word.
 *
 * For each drawing whose content control names a kept source: the source is drawn again as the same kind of object,
 * and the two drawings compared (`mergeDiagram`). Nothing changed: the kept source. Changes it can take (a label, a
 * box, an arrow in a flowchart): the kept source with them. Changes it cannot take: the drawing's own reading when it
 * has one (a flowchart, a SmartArt, a chart), else the kept source without them; a warning says which. A source the
 * engine no longer draws is compared with nothing and kept as it is. `notCarried` and `setAside` say what was set aside.
 *
 * @param {string} flatOpc Word content, as `markdownFromWord()` reads it.
 * @param {DrawDiagrams} draw
 * @param {{ allowLarge?: boolean, sourceParts?: string[] }} [options] `allowLarge` as for `markdownFromWord()`.
 *   `sourceParts`: the XML of the document's custom XML parts, for content that does not carry them, as the flat OPC
 *   Word's `getOoxml()` gives for a range (the Word add-in reads them through Office.js); read in the same form, under
 *   the same checks, as parts of the package.
 * @returns {Promise<KeptDiagrams>}
 */
export async function keptDiagramSources(flatOpc, draw, options = {}) {
  const parts = partsFromFlatOpc(flatOpc, { allowLarge: options.allowLarge });
  const inPackage = parts.filter((part) => ITEM.test(part.name) && typeof part.data === 'string').map((part) => /** @type {string} */ (part.data));
  const given = (options.sourceParts ?? []).filter((xml) => typeof xml === 'string');
  const { kept, setAside } = keptParts([...inPackage, ...given]);
  /** @type {Map<string, string>} */
  const sources = new Map();
  /** @type {KeptDiagrams['notCarried']} */
  const notCarried = [];
  if (kept.size === 0) return { sources, applied: 0, looseEnds: 0, setAside, notCarried };
  const theirs = drawingsOf(parts).flatMap((drawing, index) => {
    const id = drawing.kept?.slice(0, drawing.kept.indexOf(':'));
    const source = id === undefined ? undefined : kept.get(id);
    return source === undefined || drawing.kept === undefined ? [] : [{ drawing, key: drawing.kept, source, index }];
  });

  // Drawn again as the same kind of object as in the document, whatever the options were when it was written.
  /** @type {Map<string, Array<(typeof theirs)[number]>>} */
  const groups = new Map();
  for (const item of theirs) {
    const kinds = `${item.drawing.kind === 'smartart'}/${item.drawing.kind === 'chart'}`;
    groups.set(kinds, [...(groups.get(kinds) ?? []), item]);
  }
  /** @type {Map<(typeof theirs)[number], import('./word-markdown.mjs').MergeDrawing | undefined>} */
  const bases = new Map();
  for (const [kinds, items] of groups) {
    const [smartArt, nativeCharts] = kinds.split('/').map((v) => v === 'true');
    /** @param {Array<(typeof theirs)[number]>} batch */
    const drawn = async (batch) => drawingsOf(partsFromFlatOpc(await draw(batch.map((i) => diagramFence(i.source)).join('\n'), { smartArt, nativeCharts }), { allowLarge: true }));
    let together;
    try {
      together = await drawn(items);
    } catch {
      // One source the engine refuses spoils the batch: each is drawn alone below, and only that one goes without.
      together = [];
    }
    if (together.length === items.length) {
      items.forEach((item, i) => bases.set(item, together[i]));
      continue;
    }
    // A source the engine does not draw any more (or draws as two objects) leaves the batch out of step: one at a time.
    for (const item of items) {
      try {
        const alone = await drawn([item]);
        bases.set(item, alone.length === 1 ? alone[0] : undefined);
      } catch {
        bases.set(item, undefined); // compared with nothing: the kept source is written as it is
      }
    }
  }

  // A diagram that could not be drawn: the note in its place says so. Its source comes back, and the note goes when it
  // is the one the engine writes for that source; one changed in Word, or by another version, stays beside it.
  const document = parts.find((part) => part.name === 'word/document.xml')?.data;
  for (const { id, text } of typeof document === 'string' ? diagramNotes(document) : []) {
    const source = kept.get(id);
    if (source === undefined || sources.has(noteKey(id, text))) continue;
    sources.set(id, source);
    try {
      const drawn = partsFromFlatOpc(await draw(diagramFence(source), { smartArt: false, nativeCharts: false }), { allowLarge: true });
      const xml = String(drawn.find((part) => part.name === 'word/document.xml')?.data ?? '');
      const written = [...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((t) => xmlText(t[1])).join('').trim();
      if (written === text) sources.set(noteKey(id, text), source);
    } catch {
      // Not drawn at all any more: compared with nothing, so the note stays beside its source.
    }
  }

  let applied = 0;
  let looseEnds = 0;
  for (const item of theirs) {
    const base = bases.get(item);
    if (!base) {
      sources.set(item.key, item.source);
      continue;
    }
    looseEnds += Math.max(0, (item.drawing.looseEnds ?? 0) - (base.looseEnds ?? 0));
    const merged = mergeDiagram(item.source, base, item.drawing);
    if (merged.problems.length === 0) {
      sources.set(item.key, merged.source);
      applied += merged.applied;
      continue;
    }
    const fromDrawing = item.drawing.source;
    // What could be carried is, when the drawing has no reading of its own to fall back on.
    sources.set(item.key, fromDrawing ?? merged.source);
    if (fromDrawing === null) applied += merged.applied;
    notCarried.push({ drawing: item.index + 1, problems: merged.problems, fromDrawing: fromDrawing !== null });
  }
  return { sources, applied, looseEnds, setAside, notCarried };
}

/**
 * Adds to a way back's report what became of the diagram texts the document keeps (ADR 0018).
 * @param {import('./word-markdown.mjs').WordMarkdownReport} report
 * @param {KeptDiagrams} kept
 */
export function reportKept(report, kept) {
  report.looseEnds += kept.looseEnds;
  Object.assign(report, {
    ...(kept.applied ? { keptChanges: kept.applied } : {}),
    ...(kept.notCarried.length ? { keptNotCarried: kept.notCarried.length } : {}),
    ...(kept.setAside ? { keptSetAside: kept.setAside } : {}),
  });
}
