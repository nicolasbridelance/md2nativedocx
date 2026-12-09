/**
 * The conversion engine, `pandoc.wasm`, for the plugin. Obsidian installs only a plugin's `main.js`,
 * `manifest.json` and `styles.css`, and the engine weighs 63 MB, so it is downloaded once (AGENTS.md, security
 * table, Obsidian plugin row): from the project's own site, which serves Pandoc's official file with its
 * licence and source, after the person agrees, and checked against the SHA-256 the site's build pins
 * (`PANDOC_RELEASE`) before anything runs it, whether it comes from the network or from the cache.
 *
 * It is kept in Obsidian's browser cache (Cache Storage), not in the vault or the plugin's folder: a sync
 * service would otherwise copy 63 MB to every device. This is the plugin's only network access.
 */

import { PANDOC_RELEASE } from '../../web/src/pandoc-release.mjs';

/** The engine on the project's site, the same file the browser converter runs. */
export const ENGINE_URL = `https://md2nativedocx.com/pandoc/pandoc.wasm?v=${PANDOC_RELEASE.version}`;
const CACHE_NAME = 'md2nativedocx-obsidian-engine';

/**
 * Why the engine could not be had. The message, in English, is for logs; the plugin tells the person by `reason`
 * in their language (src/lang/), with `detail` (the network's own error or the HTTP status) where there is one.
 */
export class EngineLoadError extends Error {
  /**
   * @param {'declined' | 'network' | 'integrity' | 'unsupported'} reason
   * @param {string} message
   * @param {string} [detail]
   */
  constructor(reason, message, detail) {
    super(message);
    this.name = 'EngineLoadError';
    this.reason = reason;
    this.detail = detail;
  }
}

/** A minimal module using `try_table` (WebAssembly exception handling), which `pandoc.wasm` needs. */
const EXCEPTION_HANDLING_PROBE = new Uint8Array([
  0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, 0x01, 0x04, 0x01, 0x60, 0x00, 0x00, 0x03, 0x02, 0x01, 0x00,
  0x0a, 0x08, 0x01, 0x06, 0x00, 0x1f, 0x40, 0x00, 0x0b, 0x0b,
]);

/**
 * Throws when this Obsidian cannot run the engine, before anything is downloaded.
 * @throws {EngineLoadError}
 */
export function checkEngineSupport() {
  if (!WebAssembly.validate(EXCEPTION_HANDLING_PROBE)) {
    throw new EngineLoadError('unsupported', 'this version of Obsidian cannot run the engine (no WebAssembly exception handling); update Obsidian');
  }
}

/** @param {Uint8Array} bytes */
export async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * @typedef {object} EngineStore Where the engine is kept between sessions.
 * @property {() => Promise<Uint8Array | null>} read
 * @property {(bytes: Uint8Array) => Promise<void>} write Replaces any older engine.
 * @property {() => Promise<void>} remove
 *
 * @typedef {object} LoadHooks
 * @property {() => Promise<boolean>} confirmDownload Asked before the first download; `false` stops there.
 * @property {(loaded: number, total: number) => void} [onProgress]
 * @property {(url: string) => Promise<Response>} [fetch]
 */

/**
 * The checked engine: from the store when the copy there has the right fingerprint, otherwise downloaded (once
 * the person agrees), checked, then stored.
 * @param {EngineStore} store
 * @param {LoadHooks} hooks
 * @returns {Promise<Uint8Array>}
 */
export async function loadEngine(store, hooks) {
  const stored = await store.read();
  if (stored) {
    if ((await sha256Hex(stored)) === PANDOC_RELEASE.wasmSha256) return stored;
    await store.remove(); // damaged or from another release: downloaded again
  }
  if (!(await hooks.confirmDownload())) throw new EngineLoadError('declined', 'the engine was not downloaded');
  const bytes = await download(hooks);
  if ((await sha256Hex(bytes)) !== PANDOC_RELEASE.wasmSha256) {
    throw new EngineLoadError('integrity', 'the downloaded engine does not match its published fingerprint; nothing was run');
  }
  try {
    await store.write(bytes);
  } catch {
    // Storage full or refused: the engine works this session and is downloaded again next time.
  }
  return bytes;
}

/** The engine's bytes, never more than its known size. */
async function download(hooks) {
  const total = PANDOC_RELEASE.wasmBytes;
  let response;
  try {
    response = await (hooks.fetch ?? fetch)(ENGINE_URL);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new EngineLoadError('network', `the engine could not be downloaded: ${detail}`, detail);
  }
  if (!response.ok || !response.body) throw new EngineLoadError('network', `the engine could not be downloaded (HTTP ${response.status})`, `HTTP ${response.status}`);
  const bytes = new Uint8Array(total);
  let loaded = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (loaded + value.length > total) {
      await reader.cancel();
      throw new EngineLoadError('integrity', 'the downloaded engine is larger than expected; nothing was run');
    }
    bytes.set(value, loaded);
    loaded += value.length;
    hooks.onProgress?.(loaded, total);
  }
  if (loaded !== total) throw new EngineLoadError('integrity', 'the engine download is incomplete');
  return bytes;
}

/**
 * The engine kept in Cache Storage. Where Obsidian offers none, nothing is kept: the engine is downloaded at
 * each session, which is slower but works.
 * @returns {EngineStore}
 */
export function cacheStorageStore() {
  const open = async () => {
    try {
      return await caches.open(CACHE_NAME);
    } catch {
      return null; // no Cache Storage: see above
    }
  };
  return {
    async read() {
      const cache = await open();
      const hit = cache ? await cache.match(ENGINE_URL) : undefined;
      return hit ? new Uint8Array(await hit.arrayBuffer()) : null;
    },
    async write(bytes) {
      const cache = await open();
      if (!cache) return;
      for (const request of await cache.keys()) await cache.delete(request); // an older release
      await cache.put(ENGINE_URL, new Response(bytes, { headers: { 'content-type': 'application/wasm' } }));
    },
    async remove() {
      const cache = await open();
      await cache?.delete(ENGINE_URL);
    },
  };
}
