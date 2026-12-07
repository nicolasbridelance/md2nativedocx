import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GLUE, WRITER_LINE_SPACING_DRAWN, connectorLabelAnchor, elbowRoute } from '../../src/translator/odf-connector-route.js';
import type { LayoutBox, LayoutPoint } from '../../src/types.js';

// Boxes (cm) and routes LibreOffice drew for `test-corpus/word-verification/odt-connector-labels.odt`, read from
// the `svg:d` it wrote when saving the document again (headless, 2026-12-07). The line spacings are the ones
// the translator wrote; LibreOffice draws each 2540/1440 times longer, plus half the line (~0.015 cm), which the
// estimate leaves out: hence the tolerance.
const TOLERANCE_CM = 0.03;
const order: LayoutBox = { x: 0, y: 0.568, width: 2.554, height: 1.484 };
const pack: LayoutBox = { x: 6.516, y: 0, width: 2.22, height: 1.484 };
const deliver: LayoutBox = { x: 12.697, y: 0.849, width: 3.223, height: 1.484 };
const process: LayoutBox = { x: 2.852, y: 7.316, width: 3.304, height: 1.521 };
const quality: LayoutBox = { x: 0, y: 10.53, width: 9.009, height: 3.043 };

/** A route without its repeated and collinear points. */
function corners(route: ReadonlyArray<LayoutPoint>): LayoutPoint[] {
  const kept: LayoutPoint[] = [];
  for (const p of route) {
    const last = kept[kept.length - 1];
    if (last && Math.abs(last.x - p.x) < 1e-9 && Math.abs(last.y - p.y) < 1e-9) continue;
    const before = kept[kept.length - 2];
    if (before && last && ((before.x === last.x && last.x === p.x) || (before.y === last.y && last.y === p.y))) kept.pop();
    kept.push(p);
  }
  return kept;
}

/** Points of an SVG path made only of `M`, `h` and `v`, in hundredths of a millimetre, as cm. */
function svgRoute(d: string): LayoutPoint[] {
  const [, x0, y0, rest] = /^M(-?\d+) (-?\d+)(.*)$/.exec(d)!;
  let p = { x: Number(x0) / 1000, y: Number(y0) / 1000 };
  const points = [p];
  for (const [, op, n] of rest!.matchAll(/([hv])(-?\d+)/g)) {
    p = op === 'h' ? { x: p.x + Number(n) / 1000, y: p.y } : { x: p.x, y: p.y + Number(n) / 1000 };
    points.push(p);
  }
  return points;
}

function assertSameRoute(actual: ReadonlyArray<LayoutPoint>, expected: ReadonlyArray<LayoutPoint>): void {
  const got = corners(actual);
  assert.equal(got.length, expected.length, `corners ${JSON.stringify(got)}`);
  got.forEach((p, i) => {
    assert.ok(Math.abs(p.x - expected[i]!.x) < TOLERANCE_CM && Math.abs(p.y - expected[i]!.y) < TOLERANCE_CM, `point ${i}: ${JSON.stringify(p)} vs ${JSON.stringify(expected[i])}`);
  });
}

const drawn = (written: number): number => written * WRITER_LINE_SPACING_DRAWN;

test('route: an end that would turn back across its own box runs out first, then through the gap between the boxes', () => {
  // "cancelled", Order's bottom to Deliver's left, which is higher: down, along under Pack, up, into Deliver.
  // The previous estimate climbed straight from Order's bottom through Order itself.
  const route = elbowRoute(order, GLUE.bottom, deliver, GLUE.left, drawn(0.258));
  assertSameRoute(route, svgRoute('M1277 2051v471h6348v-933h5071'));
});

test('route: both ends on one side make a U past the outer of the two', () => {
  // "damaged", Pack's bottom to Order's bottom, its lane written as 0.387 cm.
  assertSameRoute(elbowRoute(pack, GLUE.bottom, order, GLUE.bottom, drawn(0.387)), svgRoute('M7625 1483v1267h-6348v-699'));
  // "retry", right side to right side, 0.397 cm.
  assertSameRoute(elbowRoute(quality, GLUE.right, process, GLUE.right, drawn(0.397)), svgRoute('M9008 12051h718v-3974h-3570'));
});

test('route: two facing ends with room between them make a Z through the middle', () => {
  // "paid", Order's right to Pack's left.
  assertSameRoute(elbowRoute(order, GLUE.right, pack, GLUE.left, drawn(0.258)), svgRoute('M2554 1309h1981v-568h1981'));
});

test('route: an L whose legs both run away from their shapes has one bend', () => {
  const from: LayoutBox = { x: 0, y: 0, width: 2, height: 1 };
  const to: LayoutBox = { x: 5, y: 4, width: 2, height: 1 };
  assert.deepEqual(elbowRoute(from, GLUE.bottom, to, GLUE.left, 0.5), [
    { x: 1, y: 1 },
    { x: 1, y: 4.5 },
    { x: 5, y: 4.5 },
  ]);
});

test('label anchor: centred when the route crosses the middle of its box, else on the edge its longest stretch runs along', () => {
  assert.deepEqual(connectorLabelAnchor(svgRoute('M2554 1309h1981v-568h1981')), { horizontal: 'center', vertical: 'middle' });
  assert.deepEqual(connectorLabelAnchor(svgRoute('M7625 1483v1267h-6348v-699')), { horizontal: 'center', vertical: 'bottom' });
  assert.deepEqual(connectorLabelAnchor(svgRoute('M9008 12051h718v-3974h-3570')), { horizontal: 'right', vertical: 'middle' });
  // "cancelled": the run under Pack is the longest stretch, along the bottom of the box.
  assert.deepEqual(connectorLabelAnchor(svgRoute('M1277 2051v471h6348v-933h5071')), { horizontal: 'center', vertical: 'bottom' });
  // An L: on its longer leg.
  assert.deepEqual(connectorLabelAnchor([{ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 3, y: 10 }]), { horizontal: 'left', vertical: 'middle' });
  assert.deepEqual(connectorLabelAnchor([{ x: 0, y: 0 }, { x: 0, y: 3 }, { x: 10, y: 3 }]), { horizontal: 'center', vertical: 'bottom' });
});
