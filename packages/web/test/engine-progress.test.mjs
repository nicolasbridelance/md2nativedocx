import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDownloadMeter, wireLength } from '../src/engine-progress.mjs';

const TOTAL = 62_515_002;

test('the network bytes are the compressed ones, scaled from Content-Length', () => {
  const meter = createDownloadMeter();
  const view = meter.update({ loaded: TOTAL / 2, total: TOTAL, wireTotal: 17_300_000 }, 0);
  assert.equal(view.percent, 50);
  assert.equal(view.wireDone, 8_650_000);
  assert.equal(view.wireTotal, 17_300_000);
});

test('without Content-Length: the percentage only, never the decompressed size as if it were the download', () => {
  const view = createDownloadMeter().update({ loaded: TOTAL / 4, total: TOTAL }, 0);
  assert.equal(view.percent, 25);
  assert.equal(view.wireDone, null);
  assert.equal(view.wireTotal, null);
});

test('speed and time left wait for a second of measure, then follow the progress', () => {
  const meter = createDownloadMeter();
  meter.update({ loaded: 0, total: TOTAL, wireTotal: 20_000_000 }, 0);
  const early = meter.update({ loaded: TOTAL / 10, total: TOTAL, wireTotal: 20_000_000 }, 500);
  assert.equal(early.bytesPerSecond, null);
  assert.equal(early.secondsLeft, null);
  // A quarter in 2 s: 2.5 MB/s of the 20 MB sent, 6 s left.
  const later = meter.update({ loaded: TOTAL / 4, total: TOTAL, wireTotal: 20_000_000 }, 2000);
  assert.equal(Math.round(/** @type {number} */ (later.bytesPerSecond)), 2_500_000);
  assert.equal(later.secondsLeft, 6);
});

test('without Content-Length the time left is still measured, not the speed', () => {
  const meter = createDownloadMeter();
  meter.update({ loaded: 0, total: TOTAL }, 0);
  const view = meter.update({ loaded: TOTAL / 2, total: TOTAL }, 4000);
  assert.equal(view.bytesPerSecond, null);
  assert.equal(view.secondsLeft, 4);
});

test('a download started again (damaged cache) is measured from its new start', () => {
  const meter = createDownloadMeter();
  meter.update({ loaded: 0, total: TOTAL }, 0);
  meter.update({ loaded: TOTAL, total: TOTAL }, 1000);
  meter.update({ loaded: 0, total: TOTAL }, 5000);
  const view = meter.update({ loaded: TOTAL / 2, total: TOTAL }, 7000);
  assert.equal(view.secondsLeft, 2);
});

test('Content-Length is read only when it is a plain positive whole number', () => {
  const headers = (value) => ({ get: (name) => (name === 'content-length' ? value : null) });
  assert.equal(wireLength(headers('17300000')), 17_300_000);
  assert.equal(wireLength(headers(null)), undefined);
  assert.equal(wireLength(headers('0')), undefined);
  assert.equal(wireLength(headers('12abc')), undefined);
  assert.equal(wireLength(headers('-5')), undefined);
});
