/**
 * Whether Markdown gives back all of the document open in Word (ADR 0023 §C), for the add-in's pane: what the command
 * line's `--check` says of a file, by the same judgement (`packages/cli/src/word/conformance.mjs`), with `pandoc.wasm`.
 * Nothing is written, in Word or anywhere else.
 */

import { TREE_FILTERS, treeOf } from '../../cli/src/sameDocument.mjs';
import { flatOpcFromDocx, streamInflater } from '../../cli/src/word/docx-file.mjs';
import { lostIn, roundTrip } from '../../cli/src/word/conformance.mjs';
import { keptDiagramSources, reportKept } from '../../cli/src/word/kept-diagrams.mjs';
import { markdownFromWord } from '../../cli/src/word/word-markdown.mjs';
import { namedPictures } from '../../cli/src/word/word-pictures.mjs';
import { keptDrawer } from './word-diagram.mjs';

/**
 * @typedef {object} WordCheck
 * @property {boolean} empty Nothing in the document to check.
 * @property {import('../../cli/src/word/word-markdown.mjs').WordMarkdownReport} lost What the reading could not give
 *   back, and only that (`lostIn()`).
 * @property {{ before: string, after: string } | null} differs Where the text parts after a round trip.
 * @property {number} authorsLost Authors of tracked changes and comments whose names are lost.
 * @property {number} pictures Pictures Markdown can show, which are files beside it.
 */

/**
 * @param {{ convert: ReturnType<typeof import('./engine.mjs').createConverter>, pandoc: import('./engine.mjs').PandocRunner, filters: Record<string, string> }} engine
 *   `filters`: the text of each of `TREE_FILTERS`, by name.
 * @param {string} flatOpc The whole document, as Word's `getOoxml()` gives it.
 * @param {{ allowLarge?: boolean, sourceParts?: string[], textLanguage?: string }} [options] As for the way back
 *   (`to-markdown` in worker.mjs).
 * @returns {Promise<WordCheck>}
 */
export async function checkWord({ convert, pandoc, filters }, flatOpc, { allowLarge = false, sourceParts, textLanguage } = {}) {
  const draw = keptDrawer(convert);
  const kept = await keptDiagramSources(flatOpc, draw, { allowLarge, sourceParts });
  const pictures = namedPictures('images');
  const reading = { allowLarge, kept: kept.sources, whole: true, textLanguage };
  const read = markdownFromWord(pandoc.convert, flatOpc, { ...reading, pictures: pictures.store });
  reportKept(read.report, kept);
  const found = { empty: !read.markdown.trim(), lost: lostIn(read.report), pictures: pictures.images.length };
  if (found.empty) return { ...found, differs: null, authorsLost: 0 };
  // Without its pictures, which are not there to convert again: each is `[image: …]` in both texts.
  const { markdown } = pictures.images.length ? markdownFromWord(pandoc.convert, flatOpc, reading) : read;
  const trip = await roundTrip(
    { markdown, flatOpc, hasRevisions: read.report.revisions + read.report.comments > 0 },
    {
      again: async (text) => {
        const written = await flatOpcFromDocx((await convert(text, { format: 'docx', clipboardCopy: false })).document, { inflate: streamInflater, allowLarge: true });
        const again = await keptDiagramSources(written, draw, { allowLarge: true });
        return { markdown: markdownFromWord(pandoc.convert, written, { allowLarge: true, kept: again.sources, whole: true }).markdown, flatOpc: written };
      },
      tree: (text) => treeOf(pandoc.convert, Object.fromEntries(TREE_FILTERS.map((name) => [name, filters[name]])), text),
    },
  );
  return { ...found, ...trip };
}
