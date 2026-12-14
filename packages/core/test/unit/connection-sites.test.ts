import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connectionIndex } from '../../src/translator/connection-sites.js';

// Sides: 0 top, 1 left, 2 bottom, 3 right. The numbers are Word's own, measured per preset.
const sides = (shape: Parameters<typeof connectionIndex>[0], towardsLeft = false): number[] =>
  [0, 1, 2, 3].map((side) => connectionIndex(shape, side, towardsLeft));

test('each preset gets its own connection site numbers', () => {
  assert.deepEqual(sides(undefined), [0, 1, 2, 3], 'a subgraph container');
  assert.deepEqual(sides('rect'), [0, 1, 2, 3]);
  assert.deepEqual(sides('cylinder'), [1, 2, 3, 4]);
  assert.deepEqual(sides('ellipse'), [0, 2, 4, 6]);
  assert.deepEqual(sides('parallelogram'), [0, 5, 4, 2]);
  assert.deepEqual(sides('parallelogramAlt'), [0, 2, 4, 5]);
  assert.deepEqual(sides('cloud'), [3, 2, 1, 0]);
});

test('a hexagon takes the corner facing the other end of the link', () => {
  assert.deepEqual(sides('hexagon', true), [4, 3, 2, 0]);
  assert.deepEqual(sides('hexagon', false), [5, 3, 1, 0]);
});
