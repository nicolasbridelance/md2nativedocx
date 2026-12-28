import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rememberingDrawer } from '../src/word-diagram.mjs';

const SHAPES = { smartArt: false, nativeCharts: false };

test('a kept text is drawn again only when it, or the kind of object, was not in the reading before', async () => {
  /** @type {string[]} */
  const drawn = [];
  const { draw, settle } = rememberingDrawer(async (markdown, kinds) => {
    drawn.push(`${markdown}${kinds.smartArt ? ' smartart' : ''}`);
    return markdown.toUpperCase();
  });
  assert.equal(await draw('a', SHAPES), 'A');
  settle();
  assert.equal(await draw('a', SHAPES), 'A');
  assert.deepEqual(drawn, ['a']);
  await draw('a', { ...SHAPES, smartArt: true });
  await draw('b', SHAPES);
  assert.deepEqual(drawn, ['a', 'a smartart', 'b']);
  settle();
  await draw('b', SHAPES);
  settle();
  await draw('a', SHAPES);
  assert.deepEqual(drawn, ['a', 'a smartart', 'b', 'a'], 'what a reading did not ask for is forgotten');
});

test('a text the engine refuses is not tried again at each reading', async () => {
  let tries = 0;
  const { draw, settle } = rememberingDrawer(async () => {
    tries++;
    throw new Error('refused');
  });
  await assert.rejects(draw('a', SHAPES));
  settle();
  await assert.rejects(draw('a', SHAPES));
  assert.equal(tries, 1);
});
