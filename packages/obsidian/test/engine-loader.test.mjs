import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine, sha256Hex, EngineLoadError, ENGINE_URL } from '../src/engine-loader.mjs';
import { PANDOC_RELEASE } from '../../web/src/pandoc-release.mjs';

// The real engine is 63 MB: these tests stand in a small file and a pinned fingerprint that matches it.
const FAKE = new TextEncoder().encode('not really pandoc');

function memoryStore(initial = null) {
  const store = { bytes: initial, writes: 0, removes: 0 };
  return {
    store,
    api: {
      read: async () => store.bytes,
      write: async (b) => {
        store.bytes = b;
        store.writes += 1;
      },
      remove: async () => {
        store.bytes = null;
        store.removes += 1;
      },
    },
  };
}

const respond = (bytes) => async (url) => {
  assert.equal(url, ENGINE_URL);
  return new Response(bytes);
};

async function withPinned(bytes, run) {
  const saved = { ...PANDOC_RELEASE };
  PANDOC_RELEASE.wasmSha256 = await sha256Hex(bytes);
  PANDOC_RELEASE.wasmBytes = bytes.length;
  try {
    await run();
  } finally {
    Object.assign(PANDOC_RELEASE, saved);
  }
}

test('the engine comes from the project site, at the pinned release', () => {
  assert.equal(ENGINE_URL, `https://md2nativedocx.com/pandoc/pandoc.wasm?v=${PANDOC_RELEASE.version}`);
});

test('a stored engine with the right fingerprint is used without asking or downloading', () =>
  withPinned(FAKE, async () => {
    const { api } = memoryStore(FAKE);
    const bytes = await loadEngine(api, { confirmDownload: async () => assert.fail('asked'), fetch: async () => assert.fail('downloaded') });
    assert.deepEqual(bytes, FAKE);
  }));

test('the first download is asked for, checked, then stored', () =>
  withPinned(FAKE, async () => {
    const { api, store } = memoryStore();
    let asked = 0;
    const seen = [];
    const bytes = await loadEngine(api, { confirmDownload: async () => (asked += 1) > 0, fetch: respond(FAKE), onProgress: (l, t) => seen.push([l, t]) });
    assert.deepEqual(bytes, FAKE);
    assert.equal(asked, 1);
    assert.equal(store.writes, 1);
    assert.deepEqual(seen.at(-1), [FAKE.length, FAKE.length]);
  }));

test('declining stops before any network access', () =>
  withPinned(FAKE, async () => {
    const { api } = memoryStore();
    await assert.rejects(loadEngine(api, { confirmDownload: async () => false, fetch: async () => assert.fail('downloaded') }), (err) => err instanceof EngineLoadError && err.reason === 'declined');
  }));

test('a download that does not match the fingerprint is refused and not stored', () =>
  withPinned(FAKE, async () => {
    const { api, store } = memoryStore();
    const other = new TextEncoder().encode('not really pandok');
    await assert.rejects(loadEngine(api, { confirmDownload: async () => true, fetch: respond(other) }), (err) => err instanceof EngineLoadError && err.reason === 'integrity');
    assert.equal(store.writes, 0);
  }));

test('a download larger than the engine is cut off', () =>
  withPinned(FAKE, async () => {
    const { api } = memoryStore();
    const larger = new Uint8Array(FAKE.length + 1);
    await assert.rejects(loadEngine(api, { confirmDownload: async () => true, fetch: respond(larger) }), (err) => err instanceof EngineLoadError && err.reason === 'integrity');
  }));

test('a damaged stored copy is dropped and downloaded again', () =>
  withPinned(FAKE, async () => {
    const { api, store } = memoryStore(new TextEncoder().encode('damaged'));
    const bytes = await loadEngine(api, { confirmDownload: async () => true, fetch: respond(FAKE) });
    assert.deepEqual(bytes, FAKE);
    assert.equal(store.removes, 1);
    assert.deepEqual(store.bytes, FAKE);
  }));

test('a network failure or an HTTP error is reported as such', () =>
  withPinned(FAKE, async () => {
    const { api } = memoryStore();
    await assert.rejects(loadEngine(api, { confirmDownload: async () => true, fetch: async () => { throw new TypeError('offline'); } }), (err) => err.reason === 'network');
    await assert.rejects(loadEngine(api, { confirmDownload: async () => true, fetch: async () => new Response('', { status: 404 }) }), (err) => err.reason === 'network');
  }));
