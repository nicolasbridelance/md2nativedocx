/**
 * The source of one diagram drawn in a Word document, for the add-in's diagram editor (ADR 0016): the source kept with
 * it, brought up to date with what was done to the drawing in Word since (the merge of ADR 0015), or the one the
 * drawing itself says when none was kept.
 *
 * The drawing is compared by what it says (boxes, arrows, texts, colours), not byte by byte: Word writes a drawing again
 * in its own way, and a size or a place is nothing a source can hold.
 */

import { markdownFromWord } from '../../cli/src/word/word-markdown.mjs';
import { flatOpcFromDocx, streamInflater } from '../../cli/src/word/docx-file.mjs';
import { mergeDiagram } from '../../cli/src/merge/flowchart-edit.mjs';
import { diagramFence } from './diagram-blocks.mjs';

/**
 * @typedef {object} DiagramReading
 * @property {number} drawings How many drawings the Word content holds, pictures aside: the source is read for one.
 * @property {string | null} source `null`: none was kept, and the drawing does not give one.
 * @property {number} applied Changes made in Word carried into the kept source.
 * @property {string[]} problems Changes made in Word the source cannot take, in words.
 */

/**
 * The site's engine as `keptDiagramSources()` draws with it (`packages/cli/src/word/kept-diagrams.mjs`, ADR 0018): diagram
 * blocks into a Word document, as flat OPC, with no source kept.
 * @param {ReturnType<typeof import('./engine.mjs').createConverter>} convert
 * @returns {import('../../cli/src/word/kept-diagrams.mjs').DrawDiagrams}
 */
export function keptDrawer(convert) {
  return async (markdown, kinds) =>
    flatOpcFromDocx((await convert(markdown, { format: 'docx', clipboardCopy: false, diagramSource: false, ...kinds })).document, { inflate: streamInflater });
}

/**
 * A drawer that remembers what it drew, for the live Markdown: it reads the document again after each pause in the
 * typing, and its kept texts have seldom changed since. A text refused is remembered as well: it would be refused again.
 * @param {import('../../cli/src/word/kept-diagrams.mjs').DrawDiagrams} draw
 * @returns {{ draw: import('../../cli/src/word/kept-diagrams.mjs').DrawDiagrams, settle: () => void }} `settle`, once
 *   a reading is done, forgets what that reading did not ask for.
 */
export function rememberingDrawer(draw) {
  /** @type {Map<string, Promise<string>>} */
  let known = new Map();
  /** @type {Map<string, Promise<string>>} */
  let used = new Map();
  return {
    draw(markdown, kinds) {
      const key = JSON.stringify([kinds.smartArt, kinds.nativeCharts, markdown]);
      const drawn = used.get(key) ?? known.get(key) ?? draw(markdown, kinds);
      used.set(key, drawn);
      return drawn;
    },
    settle() {
      known = used;
      used = new Map();
    },
  };
}

/**
 * @param {{ convert: ReturnType<typeof import('./engine.mjs').createConverter>, pandoc: import('./engine.mjs').PandocRunner }} engine
 * @param {string} flatOpc The drawing, as Word's `getOoxml()` gives it.
 * @param {string | null} kept The source kept with it.
 * @returns {Promise<DiagramReading>}
 */
export async function readDiagram({ convert, pandoc }, flatOpc, kept) {
  const read = (/** @type {string} */ content) => markdownFromWord(pandoc.convert, content, { merge: true }).drawings ?? [];
  const drawings = read(flatOpc);
  const reading = { drawings: drawings.length, applied: 0, problems: /** @type {string[]} */ ([]) };
  if (drawings.length !== 1) return { ...reading, source: null };
  const [theirs] = drawings;
  if (kept === null) return { ...reading, source: theirs.source };
  // Drawn again as the same kind of object, whatever the options are now.
  const drawn = await convert(diagramFence(kept), {
    format: 'docx',
    clipboardCopy: false,
    smartArt: /<dgm:relIds\b/.test(flatOpc),
    nativeCharts: /<c:chart\b/.test(flatOpc),
  });
  const [base] = read(await flatOpcFromDocx(drawn.document, { inflate: streamInflater }));
  if (!base) return { ...reading, source: kept }; // a source the core does not draw any more: nothing to compare
  return { ...reading, ...mergeDiagram(kept, base, theirs) };
}
