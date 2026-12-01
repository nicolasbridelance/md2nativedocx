import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelCenterAlongPath, pointAlongPath, segmentCrossesBox } from '../../src/translator/path-geometry.js';

const LINE = [
  { x: 0, y: 0 },
  { x: 0, y: 400 },
];

test('pointAlongPath measures along the bends, not between the ends', () => {
  const bent = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
  ];
  assert.deepEqual(pointAlongPath(bent, 0.5), { x: 100, y: 0 });
});

test('a label stays in the middle of its line when nothing is there', () => {
  assert.deepEqual(labelCenterAlongPath(LINE, 80, 20, [{ x: 200, y: 180, width: 60, height: 40 }]), { x: 0, y: 200 });
});

test('a label in the middle of a node it passes moves to the nearest clear point of its line', () => {
  // 2026-12-01: a long edge crossing a cluster had its label printed on a node of that cluster.
  const node = { x: -30, y: 170, width: 60, height: 60 };
  const center = labelCenterAlongPath(LINE, 80, 20, [node]);
  assert.equal(center.x, 0);
  assert.ok(center.y + 10 <= node.y || center.y - 10 >= node.y + node.height, `label at y=${center.y} still covers the node`);
  assert.ok(Math.abs(center.y - 200) <= 0.16 * 400 + 1e-9, 'moved further than needed');
});

test('when no point of the line is clear, the label keeps the middle', () => {
  const everywhere = { x: -50, y: -50, width: 100, height: 500 };
  assert.deepEqual(labelCenterAlongPath(LINE, 80, 20, [everywhere]), { x: 0, y: 200 });
});

test('segmentCrossesBox: a line through a box, or closer than the clearance, crosses it; one further off does not', () => {
  const box = { x: 0, y: 100, width: 100, height: 50 };
  assert.equal(segmentCrossesBox({ x: 50, y: 0 }, { x: 50, y: 300 }, box), true);
  // Half a pixel past the right border: it runs along that border (ER fixture, 2026-12-01).
  assert.equal(segmentCrossesBox({ x: 100.5, y: 0 }, { x: 100.5, y: 300 }, box), true);
  assert.equal(segmentCrossesBox({ x: 110, y: 0 }, { x: 110, y: 300 }, box), false);
  // Ending before the box: no crossing.
  assert.equal(segmentCrossesBox({ x: 50, y: 0 }, { x: 50, y: 90 }, box), false);
});
