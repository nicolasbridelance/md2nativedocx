/**
 * The converter's worker: everything slow happens here, so the page stays responsive. It downloads
 * `pandoc.wasm` (or takes it from the browser's cache), checks its SHA-256, compiles it, then converts
 * on request. Messages, page to worker: `{ type: 'start' }`, `{ type: 'convert', id, markdown, options }`, and
 * for the Word add-in's way back `{ type: 'to-markdown', id, flatOpc, allowLarge, paragraphs, sourceParts, whole, textLanguage }`
 * (word-markdown.mjs, ADR 0014; with `sourceParts`, the XML of the document's custom XML parts, which `getOoxml()`
 * leaves out, each diagram comes back as the text the document keeps for it, ADR 0018; with `paragraphs`, the live Markdown's reading of the whole document: the body's
 * paragraph texts as well, word-paragraphs.mjs, and the sections read kept for its next reading,
 * word-read-cache.mjs), `{ type: 'warm', read }` to run Pandoc once at a quiet time (no answer), and
 * for a `.docx` dropped on the page `{ type: 'docx-to-markdown', id, bytes, allowLarge, imageFolder }` (docx-file.mjs, ADR 0014 §B and §C).
 * For a `.drawio` file, `{ type: 'convert-drawio', id, file, options }` (ADR 0017), answered by `done` or `failed`.
 * For the add-in's diagram editor: `{ type: 'draw-diagram', id, source, options }`, answered by `diagram` (its preview,
 * `html`, or why it is not drawn, `error`), and `{ type: 'read-diagram', id, flatOpc, kept }`, answered by
 * `diagram-source` (word-diagram.mjs).
 * `{ type: 'check-word', id, flatOpc, allowLarge, sourceParts, textLanguage }`, answered by `word-check`: whether Markdown
 * gives back all of the document (word-check.mjs, ADR 0023).
 * `{ type: 'clipboard-to-markdown', id, html, plain }` for what Word, Excel or PowerPoint put on the clipboard (word-clipboard.mjs, ADR 0014 §D).
 * `{ type: 'preview', id, mode, markdown, options, known }` for the live preview (live-preview.mjs), answered by `preview`
 * or `preview-failed`: drawn once the engine runs, never a reason to start it.
 * Worker to page: `engine` (phase updates), `engine-failed`, `progress`, `done` (with the document, its diagrams
 * per type (`types`), and, for a `.docx`, what those diagrams became (`kinds`) and its clipboard form),
 * `markdown` (with what the way back changed, `report`, and for a `.docx` its pictures, `images`), `failed` (with `refusal` when ADR 0014 refused it:
 * `size`, with `limit` and `canOverride`, or `content`, with `reason`).
 */

import { startPandoc } from './pandoc-wasm.mjs';
import { createConverter } from './engine.mjs';
import { createPreviewer } from './preview-engine.mjs';
import { checkWord } from './word-check.mjs';
import { keptDrawer, readDiagram, rememberingDrawer } from './word-diagram.mjs';
import { markdownFromWord, WordContentRefusedError, WordContentTooLargeError } from '../../cli/src/word/word-markdown.mjs';
import { markdownFromOfficeHtml } from '../../cli/src/word/word-clipboard.mjs';
import { flatOpcFromDocx, streamInflater, WordFileRefusedError, WordFileTooLargeError } from '../../cli/src/word/docx-file.mjs';
import { namedPictures } from '../../cli/src/word/word-pictures.mjs';
import { keptDiagramSources, reportKept } from '../../cli/src/word/kept-diagrams.mjs';
import { assertDrawioFileSize } from '../../cli/src/drawioMarkdown.mjs';
import { pictureAddresses } from './pictures.mjs';
import { PANDOC_RELEASE } from './pandoc-release.mjs';
import { wireLength } from './engine-progress.mjs';

/** The live Markdown's sections already read (word-read-cache.mjs): one live view per add-in pane. */
const liveCache = {};

/** The live Markdown's kept diagram texts already drawn again (`rememberingDrawer`); made with the first one. */
let liveDrawer = /** @type {ReturnType<typeof rememberingDrawer> | null} */ (null);

/**
 * What a warm-up converts: a little of each kind of block, so that the browser has compiled the parts of
 * Pandoc a real document uses before the person's first action (the first run is ~2.5 s slower, whatever its size).
 */
const WARM_MARKDOWN =
  '# Title\n\nSome *text*, **bold**, `code` and a [link](https://example.com).[^1]\n\n- one\n- two\n\n1. first\n2. second\n\n> A quote.\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\ncode\n```\n\n[^1]: A note.\n';

const WASM_URL = `${PANDOC_RELEASE.folder}/pandoc.wasm`;
const CACHE_NAME = 'md2nativedocx-pandoc';

/** A minimal module using `try_table` (WebAssembly exception handling), which `pandoc.wasm` needs. */
const EXCEPTION_HANDLING_PROBE = new Uint8Array([
  0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, // magic, version
  0x01, 0x04, 0x01, 0x60, 0x00, 0x00, // type section: one () -> () function type
  0x03, 0x02, 0x01, 0x00, // function section: one function of that type
  0x0a, 0x08, 0x01, 0x06, 0x00, 0x1f, 0x40, 0x00, 0x0b, 0x0b, // code: try_table (no catch) end end
]);

/** @param {object} message */
const post = (message, transfer = []) => self.postMessage(message, transfer);

class EngineError extends Error {
  /** @param {'unsupported' | 'network' | 'integrity' | 'internal'} reason @param {string} message */
  constructor(reason, message) {
    super(message);
    this.reason = reason;
  }
}

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The browser cache, or `null` where it is unavailable (some private windows): the engine still loads. */
async function openCache() {
  try {
    return await caches.open(CACHE_NAME);
  } catch {
    return null; // no Cache Storage here: download every time, which is slower but correct
  }
}

/**
 * Reads a response body into one buffer, reporting progress against the known uncompressed size, and with it the
 * response's size over the network when it gives one (engine-progress.mjs shows that one to the visitor).
 */
async function readWithProgress(response, phase) {
  const wireTotal = phase === 'download' ? wireLength(response.headers) : undefined;
  const total = PANDOC_RELEASE.wasmBytes;
  const bytes = new Uint8Array(total);
  let loaded = 0;
  const reader = /** @type {ReadableStream<Uint8Array>} */ (response.body).getReader();
  let lastPost = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (loaded + value.length > total) throw new EngineError('integrity', 'the engine file is larger than expected');
    bytes.set(value, loaded);
    loaded += value.length;
    const now = performance.now();
    if (now - lastPost > 100) {
      lastPost = now;
      post({ type: 'engine', phase, loaded, total, wireTotal });
    }
  }
  post({ type: 'engine', phase, loaded, total, wireTotal });
  if (loaded !== total) throw new EngineError('integrity', 'the engine file is incomplete');
  return bytes;
}

/** `pandoc.wasm`, from the cache when it holds the right one, otherwise downloaded and then cached. */
async function loadWasm() {
  const cache = await openCache();
  const cached = cache ? await cache.match(WASM_URL) : undefined;
  if (cached) {
    const bytes = await readWithProgress(cached, 'cache');
    post({ type: 'engine', phase: 'verify' });
    if ((await sha256Hex(bytes)) === PANDOC_RELEASE.wasmSha256) return bytes;
    await cache?.delete(WASM_URL); // a damaged copy: drop it and download again
  }

  let response;
  try {
    response = await fetch(WASM_URL, { cache: 'no-cache' });
  } catch (err) {
    throw new EngineError('network', err instanceof Error ? err.message : String(err));
  }
  if (!response.ok || !response.body) throw new EngineError('network', `HTTP ${response.status}`);
  const bytes = await readWithProgress(response, 'download');
  post({ type: 'engine', phase: 'verify' });
  if ((await sha256Hex(bytes)) !== PANDOC_RELEASE.wasmSha256) throw new EngineError('integrity', 'the engine file does not match its published fingerprint');
  if (cache) {
    try {
      for (const request of await cache.keys()) await cache.delete(request); // older Pandoc versions
      await cache.put(WASM_URL, new Response(bytes, { headers: { 'content-type': 'application/wasm' } }));
    } catch {
      // Storage full or refused: the engine works this time and is downloaded again next time.
    }
  }
  return bytes;
}

/** @type {Promise<{ convert: ReturnType<typeof createConverter>, preview: ReturnType<typeof createPreviewer>, pandoc: Awaited<ReturnType<typeof startPandoc>>, filters: Record<string, string> }> | null} */
let converter = null;

async function startEngine() {
  const t0 = performance.now();
  if (!WebAssembly.validate(EXCEPTION_HANDLING_PROBE)) {
    throw new EngineError('unsupported', 'this browser does not support WebAssembly exception handling');
  }
  const asset = async (name) => {
    const r = await fetch(name);
    if (!r.ok) throw new EngineError('network', `${name}: HTTP ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  };
  const text = (b) => new TextDecoder().decode(b);
  const [bytes, referenceDocx, referenceOdt, odtTemplate, calloutsFilter, crossrefsFilter, criticFilter, citationsFilter, equationsFilter, codeFilter, pageBreaksFilter, referencePptx, deckFilter, deckMediaFilter] = await Promise.all([
    loadWasm(),
    asset('reference.docx'),
    asset('reference.odt'),
    asset('md2nativedocx.opendocument').then(text),
    asset('callouts.lua').then(text),
    asset('crossrefs.lua').then(text),
    asset('criticmarkup.lua').then(text),
    asset('citations.lua').then(text),
    asset('equations.lua').then(text),
    asset('codeblocks.lua').then(text),
    asset('pagebreaks.lua').then(text),
    asset('reference.pptx'),
    asset('deck.lua').then(text),
    asset('deck-media.lua').then(text),
  ]);
  post({ type: 'engine', phase: 'compile' });
  let module;
  try {
    module = await WebAssembly.compile(bytes);
  } catch (err) {
    throw new EngineError('unsupported', err instanceof Error ? err.message : String(err));
  }
  const pandoc = await startPandoc(module);
  post({ type: 'engine', phase: 'ready', ms: Math.round(performance.now() - t0), pandocVersion: PANDOC_RELEASE.version });
  // The converter, the live preview, and Pandoc itself for the add-in's way back, which needs no core.
  return {
    convert: createConverter(pandoc, { referenceDocx, referenceOdt, odtTemplate, calloutsFilter, crossrefsFilter, criticFilter, citationsFilter, equationsFilter, codeFilter, pageBreaksFilter, referencePptx, deckFilter, deckMediaFilter }),
    preview: createPreviewer(pandoc, { calloutsFilter, crossrefsFilter, criticFilter, citationsFilter, equationsFilter, pageBreaksFilter }),
    pandoc,
    filters: { 'criticmarkup.lua': criticFilter, 'equations.lua': equationsFilter, 'crossrefs.lua': crossrefsFilter },
  };
}

function ensureEngine() {
  if (!converter) {
    converter = startEngine();
    converter.catch((err) => {
      post({ type: 'engine-failed', reason: err instanceof EngineError ? err.reason : 'internal', message: err instanceof Error ? err.message : String(err) });
      converter = null; // a later "start" retries
    });
    // A preview asked for before the engine was started is drawn once it is ready.
    if (pendingPreview) queue = queue.then(runPreview);
  }
  return converter;
}

/** Conversions run one after the other: they share Pandoc's file system. */
let queue = Promise.resolve();

/**
 * The live preview asked for last and not yet started. Requests come with the typing: only the latest is
 * worth drawing, so a newer one replaces an older one still waiting, and one run in the queue serves both.
 * @type {null | { id: number, mode: 'sections' | 'whole', markdown: string, options: Record<string, unknown>, known: string[] }}
 */
let pendingPreview = null;

async function runPreview() {
  // The preview never starts the engine itself: when the browser asks to save data, the page starts it only
  // on the person's request (main.mjs), and the preview waits for it (ensureEngine runs this again).
  if (!converter) return;
  const request = pendingPreview;
  pendingPreview = null;
  if (!request) return;
  try {
    const { preview } = await ensureEngine();
    const t0 = performance.now();
    const { pictures, ...given } = request.options ?? {};
    // The pictures themselves stay with the page (pictures.mjs): their paths are enough to place them.
    const options = pictures ? { ...given, keepImage: pictureAddresses(/** @type {any} */ (pictures).paths), imagesKey: String(/** @type {any} */ (pictures).version) } : given;
    const result =
      request.mode === 'whole'
        ? { html: await preview.whole(String(request.markdown), options) }
        : { sections: await preview.sections(String(request.markdown), options, new Set(request.known ?? [])) };
    post({ type: 'preview', id: request.id, mode: request.mode, ...result, ms: Math.round(performance.now() - t0) });
  } catch (err) {
    post({ type: 'preview-failed', id: request.id, message: err instanceof Error ? err.message : String(err) });
  }
}

self.onmessage = (event) => {
  const message = event.data;
  if (message?.type === 'start') {
    ensureEngine();
  } else if (message?.type === 'convert') {
    const { id, markdown, options } = message;
    queue = queue.then(async () => {
      try {
        const { convert } = await ensureEngine();
        const t0 = performance.now();
        const result = await convert(String(markdown), options ?? {}, (step, detail) => post({ type: 'progress', id, step, ...detail }));
        post({ type: 'done', id, format: options?.format ?? 'docx', document: result.document, copy: result.copy, warnings: result.warnings, diagrams: result.diagrams, slides: result.slides, types: result.types, kinds: result.kinds, sources: result.sources, missingPictures: result.missingPictures, ms: Math.round(performance.now() - t0) }, [result.document.buffer]);
      } catch (err) {
        post({ type: 'failed', id, message: err instanceof Error ? err.message : String(err) });
      }
    });
  } else if (message?.type === 'convert-drawio') {
    const { id, file, options } = message;
    queue = queue.then(async () => {
      try {
        assertDrawioFileSize(file.size); // before any of it is read
        const drawio = new Uint8Array(await file.arrayBuffer());
        const { convert } = await ensureEngine();
        const result = await convert({ drawio }, options);
        post({ type: 'done', id, document: result.document, warnings: result.warnings, diagrams: result.diagrams }, [result.document.buffer]);
      } catch (err) {
        post({ type: 'failed', id, message: err instanceof Error ? err.message : String(err) });
      }
    });
  } else if (message?.type === 'preview') {
    const waiting = pendingPreview !== null;
    pendingPreview = { id: message.id, mode: message.mode === 'whole' ? 'whole' : 'sections', markdown: message.markdown, options: message.options, known: message.known };
    if (!waiting) queue = queue.then(runPreview);
  } else if (message?.type === 'to-markdown') {
    const { id, flatOpc, allowLarge, paragraphs, sourceParts, whole, textLanguage } = message;
    queue = queue.then(async () => {
      try {
        const { convert, pandoc } = await ensureEngine();
        const t0 = performance.now();
        const live = paragraphs === true;
        const content = String(flatOpc);
        /** @type {import('../../cli/src/word/kept-diagrams.mjs').KeptDiagrams | null} */
        let kept = null;
        if (Array.isArray(sourceParts)) {
          // Each diagram as the text the document keeps for it (ADR 0018), as for a dropped .docx. The size is checked
          // first, by the reading of the content itself, before any kept text is drawn again.
          const draw = live ? (liveDrawer ??= rememberingDrawer(keptDrawer(convert))) : { draw: keptDrawer(convert), settle: () => {} };
          kept = await keptDiagramSources(content, draw.draw, { allowLarge: allowLarge === true, sourceParts });
          draw.settle();
        }
        const result = markdownFromWord(pandoc.convert, content, {
          allowLarge: allowLarge === true,
          paragraphs: live,
          ...(live ? { cache: liveCache } : {}),
          ...(kept ? { kept: kept.sources, whole: whole === true, textLanguage } : {}),
        });
        if (kept) reportKept(result.report, kept);
        post({ type: 'markdown', id, ...result, ms: Math.round(performance.now() - t0) });
      } catch (err) {
        post({ type: 'failed', id, message: err instanceof Error ? err.message : String(err), ...refusalOf(err) });
      }
    });
  } else if (message?.type === 'check-word') {
    const { id, flatOpc, allowLarge, sourceParts, textLanguage } = message;
    queue = queue.then(async () => {
      try {
        post({ type: 'word-check', id, ...(await checkWord(await ensureEngine(), String(flatOpc), { allowLarge: allowLarge === true, sourceParts, textLanguage })) });
      } catch (err) {
        post({ type: 'failed', id, message: err instanceof Error ? err.message : String(err), ...refusalOf(err) });
      }
    });
  } else if (message?.type === 'draw-diagram') {
    const { id, source, options } = message;
    queue = queue.then(async () => {
      try {
        const { preview } = await ensureEngine();
        post({ type: 'diagram', id, ...preview.diagram(String(source), options ?? {}) });
      } catch (err) {
        post({ type: 'failed', id, message: err instanceof Error ? err.message : String(err) });
      }
    });
  } else if (message?.type === 'read-diagram') {
    const { id, flatOpc, kept } = message;
    queue = queue.then(async () => {
      try {
        const { convert, pandoc } = await ensureEngine();
        post({ type: 'diagram-source', id, ...(await readDiagram({ convert, pandoc }, String(flatOpc), typeof kept === 'string' ? kept : null)) });
      } catch (err) {
        post({ type: 'failed', id, message: err instanceof Error ? err.message : String(err), ...refusalOf(err) });
      }
    });
  } else if (message?.type === 'clipboard-to-markdown') {
    const { id, html, plain } = message;
    queue = queue.then(async () => {
      try {
        const { pandoc } = await ensureEngine();
        post({ type: 'markdown', id, ...(await markdownFromOfficeHtml(pandoc.convert, String(html), { plain: String(plain ?? '') })) });
      } catch (err) {
        post({ type: 'failed', id, message: err instanceof Error ? err.message : String(err), ...refusalOf(err) });
      }
    });
  } else if (message?.type === 'warm') {
    const read = message.read === true;
    queue = queue.then(async () => {
      try {
        const { convert, pandoc } = await ensureEngine();
        const written = await convert(WARM_MARKDOWN, { format: 'docx', clipboardCopy: false }, () => {});
        if (read) markdownFromWord(pandoc.convert, await flatOpcFromDocx(written.document, { inflate: streamInflater }));
      } catch {
        // Only a head start: whatever failed here fails again, and is reported, in the conversion asked for.
      }
    });
  } else if (message?.type === 'docx-to-markdown') {
    const { id, bytes, allowLarge, imageFolder } = message;
    queue = queue.then(async () => {
      try {
        const t0 = performance.now();
        // The archive first, under its own limits (ADR 0014 §B): a refusal comes before the engine is awaited.
        const flatOpc = await flatOpcFromDocx(new Uint8Array(bytes), { inflate: streamInflater, allowLarge: allowLarge === true });
        const { convert, pandoc } = await ensureEngine();
        // A diagram whose text the document keeps (ADR 0018) comes back as that text, brought up to date with the
        // changes made in Word that it can take: its kept text is drawn again here to tell what changed.
        const kept = await keptDiagramSources(flatOpc, keptDrawer(convert), { allowLarge: true });
        // The file's limits are the ones that apply: the flat text's, made for the add-in's selections, is
        // passed (base64 makes pictures a third larger), within its own hard ceiling, as in the CLI.
        const pictures = namedPictures(String(imageFolder));
        const result = markdownFromWord(pandoc.convert, flatOpc, { allowLarge: true, pictures: pictures.store, kept: kept.sources, whole: true });
        reportKept(result.report, kept);
        post({ type: 'markdown', id, ...result, images: pictures.images, ms: Math.round(performance.now() - t0) }, pictures.images.map((image) => image.data.buffer));
      } catch (err) {
        post({ type: 'failed', id, message: err instanceof Error ? err.message : String(err), ...refusalOf(err) });
      }
    });
  }
};

/**
 * What the page needs to say why ADR 0014 refused something and, for a size the person may accept, to offer
 * going on; nothing for any other failure.
 * @param {unknown} err
 */
function refusalOf(err) {
  if (err instanceof WordContentTooLargeError) return { refusal: 'size', size: err.size, limit: err.limit, canOverride: err.canOverride };
  if (err instanceof WordFileTooLargeError) return { refusal: 'size', limit: err.limit, canOverride: err.canOverride };
  if (err instanceof WordContentRefusedError || err instanceof WordFileRefusedError) return { refusal: 'content', reason: err.reason };
  return {};
}
