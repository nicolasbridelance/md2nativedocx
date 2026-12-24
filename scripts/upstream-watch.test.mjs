import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNewer, userFacing } from './upstream-watch.mjs';

test('versions compare by number, whatever their length', () => {
  assert.equal(isNewer('3.15', '3.14'), true);
  assert.equal(isNewer('3.9', '3.14'), false);
  assert.equal(isNewer('3.14.1', '3.14'), true);
  assert.equal(isNewer('13.0.0', '13.0.0'), false);
  assert.equal(isNewer('12.4.1', '13.0.0'), false);
});

test('only commits that change what people get wait for a release', () => {
  const log = ['30\taaa\tfix(core): a', '20\tbbb\tdocs: b', '10\tccc\tfeat: c', '5\tddd\tfixture: d', ''].join('\n');
  assert.deepEqual(userFacing(log), [
    { time: 30, text: 'aaa fix(core): a' },
    { time: 10, text: 'ccc feat: c' },
  ]);
});
