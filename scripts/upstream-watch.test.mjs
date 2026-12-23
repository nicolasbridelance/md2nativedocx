import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNewer } from './upstream-watch.mjs';

test('versions compare by number, whatever their length', () => {
  assert.equal(isNewer('3.15', '3.14'), true);
  assert.equal(isNewer('3.9', '3.14'), false);
  assert.equal(isNewer('3.14.1', '3.14'), true);
  assert.equal(isNewer('13.0.0', '13.0.0'), false);
  assert.equal(isNewer('12.4.1', '13.0.0'), false);
});
