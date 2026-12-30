/**
 * The plugin's worker: Pandoc and the core run here, so Obsidian stays responsive while a note converts. It is
 * the browser converter's engine (packages/web/src/engine.mjs) with the same reference documents and filters,
 * bundled into the plugin; `pandoc.wasm` comes from the plugin, already checked (engine-loader.mjs).
 *
 * Messages, plugin to worker: `{ type: 'start', wasm }` (the engine's bytes, transferred), then
 * `{ type: 'convert', id, markdown, options }`. Worker to plugin: `ready`, `start-failed`, `progress`, `done`
 * (the document and its warnings), `failed`.
 */

import { startPandoc } from '../../web/src/pandoc-wasm.mjs';
import { createConverter } from '../../web/src/engine.mjs';
// Bundled by esbuild (scripts/build.mjs): binary files as Uint8Array, the others as text.
import referenceDocx from '../../cli/assets/reference.docx';
import referencePptx from '../../cli/assets/reference.pptx';
import referenceOdt from '../../cli/assets/reference.odt';
import odtTemplate from '../../cli/assets/md2nativedocx.opendocument';
import calloutsFilter from '../../pandoc-filter/callouts.lua';
import crossrefsFilter from '../../pandoc-filter/crossrefs.lua';
import pageBreaksFilter from '../../pandoc-filter/pagebreaks.lua';
import criticFilter from '../../pandoc-filter/criticmarkup.lua';
import citationsFilter from '../../pandoc-filter/citations.lua';
import equationsFilter from '../../pandoc-filter/equations.lua';
import codeFilter from '../../pandoc-filter/codeblocks.lua';
import deckFilter from '../../pandoc-filter/deck.lua';
import deckMediaFilter from '../../pandoc-filter/deck-media.lua';

/** @type {ReturnType<typeof createConverter> | null} */
let convert = null;
/** Conversions one after the other: they share Pandoc's file system. */
let queue = Promise.resolve();

const post = (message, transfer = []) => self.postMessage(message, transfer);

self.onmessage = (event) => {
  const message = event.data;
  if (message?.type === 'start') {
    queue = queue.then(async () => {
      try {
        const pandoc = await startPandoc(await WebAssembly.compile(message.wasm));
        convert = createConverter(pandoc, { referenceDocx, referenceOdt, odtTemplate, calloutsFilter, crossrefsFilter, criticFilter, citationsFilter, equationsFilter, codeFilter, pageBreaksFilter, referencePptx, deckFilter, deckMediaFilter });
        post({ type: 'ready' });
      } catch (err) {
        post({ type: 'start-failed', message: err instanceof Error ? err.message : String(err) });
      }
    });
  } else if (message?.type === 'convert') {
    const { id, markdown, options } = message;
    queue = queue.then(async () => {
      try {
        if (!convert) throw new Error('the engine is not started');
        const result = await convert(String(markdown), options ?? {}, (step, detail) => post({ type: 'progress', id, step, ...detail }));
        post({ type: 'done', id, document: result.document, warnings: result.warnings, diagrams: result.diagrams }, [result.document.buffer]);
      } catch (err) {
        post({ type: 'failed', id, message: err instanceof Error ? err.message : String(err) });
      }
    });
  }
};
