/**
 * How far the engine's download is, in the terms a visitor reads: a percentage, the bytes that really cross the
 * network, the connection's measured speed and the time left. The worker counts the bytes of `pandoc.wasm` as
 * they come out of the response (62.5 MB once decompressed); the server sends it compressed (about 17 MB over
 * the network), so the bytes shown are the compressed ones, scaled from the response's `Content-Length` when it
 * gives them. Without it, only the percentage and the time left are shown: both hold whatever the compression.
 */

/** Below this much time measured (ms), the speed and the time left are too unsteady to show. */
const SETTLE_MS = 1000;

/**
 * @typedef {object} DownloadStep One `engine` message of the worker during a download or a read from the cache.
 * @property {number} loaded Decompressed bytes received.
 * @property {number} total Decompressed size.
 * @property {number} [wireTotal] Bytes over the network in all, when the response says so.
 */

/**
 * @typedef {object} DownloadView
 * @property {number} percent 0 to 100, whole.
 * @property {number | null} wireDone Network bytes received, when known.
 * @property {number | null} wireTotal Network bytes in all, when known.
 * @property {number | null} bytesPerSecond The connection's speed, in network bytes, once measured.
 * @property {number | null} secondsLeft The time left, once measured.
 */

/** A meter for one download: feed it each step with the time it arrived. */
export function createDownloadMeter() {
  /** @type {{ at: number, fraction: number } | null} */
  let start = null;
  let last = 0;
  return {
    /**
     * @param {DownloadStep} step
     * @param {number} now Milliseconds, any origin.
     * @returns {DownloadView}
     */
    update(step, now) {
      const fraction = step.total > 0 ? Math.min(Math.max(step.loaded / step.total, 0), 1) : 0;
      const wireTotal = step.wireTotal && step.wireTotal > 0 ? step.wireTotal : null;
      const wireDone = wireTotal === null ? null : Math.round(fraction * wireTotal);
      // A download that starts again (a damaged copy in the cache, then the network) is measured anew.
      if (start === null || fraction < last) start = { at: now, fraction };
      last = fraction;
      const elapsed = now - start.at;
      const gained = fraction - start.fraction;
      let bytesPerSecond = null;
      let secondsLeft = null;
      if (elapsed >= SETTLE_MS && gained > 0) {
        const perMs = gained / elapsed;
        secondsLeft = Math.max(Math.ceil((1 - fraction) / perMs / 1000), 0);
        if (wireTotal !== null) bytesPerSecond = perMs * 1000 * wireTotal;
      }
      return { percent: Math.floor(fraction * 100), wireDone, wireTotal, bytesPerSecond, secondsLeft };
    },
  };
}

/**
 * The network size of a response, or `undefined` when it does not say: `Content-Length` counts the bytes as sent,
 * compressed or not (Fetch, "content-length" of the response before any decoding).
 * @param {{ get(name: string): string | null }} headers
 */
export function wireLength(headers) {
  const value = Number(headers.get('content-length'));
  return Number.isSafeInteger(value) && value > 0 ? value : undefined;
}
