import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Direction, Point } from '../../src/translator/elbow-connector.js';
import { MIN_U_TURN_WIDTH_EMU, uTurnConnectorGeometry, uTurnRoute } from '../../src/translator/u-turn-connector.js';

/**
 * Where DrawingML draws a `bentConnector3` described by `xml`, re-derived independently of the code under
 * test: `(0,0) -> (x1,0) -> (x1,h) -> (w,h)` with `x1 = w*adj1/100000` in the unrotated box (ECMA-376
 * `presetShapeDefinitions.xml`), mirrored by `flipH`/`flipV` inside the box, then turned by `rot`
 * clockwise about the box's centre.
 */
function drawnUTurn(xml: string): Point[] {
  const xfrm = /<a:xfrm([^>]*)>\s*<a:off x="(-?\d+)" y="(-?\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/.exec(xml);
  assert.ok(xfrm, 'expected an a:xfrm');
  const attrs = xfrm[1]!;
  const [x, y, w, h] = xfrm.slice(2, 6).map(Number) as [number, number, number, number];
  const rot = Number(/rot="(\d+)"/.exec(attrs)?.[1] ?? 0) / 60000;
  const flipH = attrs.includes('flipH="1"');
  const flipV = attrs.includes('flipV="1"');
  assert.match(xml, /prst="bentConnector3"/);
  const x1 = (w * Number(/name="adj1" fmla="val (-?\d+)"/.exec(xml)![1])) / 100000;
  const local: Point[] = [
    { x: 0, y: 0 },
    { x: x1, y: 0 },
    { x: x1, y: h },
    { x: w, y: h },
  ];
  const angle = (rot * Math.PI) / 180;
  const cos = Math.round(Math.cos(angle));
  const sin = Math.round(Math.sin(angle));
  return local.map((p) => {
    const dx = (flipH ? w - p.x : p.x) - w / 2;
    const dy = (flipV ? h - p.y : p.y) - h / 2;
    return { x: x + w / 2 + dx * cos - dy * sin, y: y + h / 2 + dx * sin + dy * cos };
  });
}

const near = (a: Point, b: Point, tolerance: number): boolean =>
  Math.abs(a.x - b.x) <= tolerance && Math.abs(a.y - b.y) <= tolerance;

const EXITS: Record<string, Direction> = {
  right: { x: 1, y: 0 },
  left: { x: -1, y: 0 },
  down: { x: 0, y: 1 },
  up: { x: 0, y: -1 },
};

/** A site at (5e6, 5e6), the other `ahead` along `exit` and `across` beside it, in EMU. */
function ends(exit: Direction, ahead: number, across: number): { start: Point; end: Point } {
  const side = { x: -exit.y, y: exit.x };
  const start = { x: 5_000_000, y: 5_000_000 };
  return { start, end: { x: start.x + ahead * exit.x + across * side.x, y: start.y + ahead * exit.y + across * side.y } };
}

for (const [name, exit] of Object.entries(EXITS)) {
  for (const ahead of [300_000, 0, -300_000]) {
    for (const across of [1_200_000, -1_200_000]) {
      test(`a U leaving ${name}, the other site ${ahead} ahead and ${across} across: Word's drawing of the preset is the route`, () => {
        const { start, end } = ends(exit, ahead, across);
        const lane = Math.max(0, ahead) + 400_000;
        const route = uTurnRoute(start, end, exit, lane);
        assert.deepEqual(route[0], start);
        assert.deepEqual(route[3], end);
        // The lane is `lane` past the start along `exit`, and both legs run along `exit`.
        const past = (p: Point): number => (p.x - start.x) * exit.x + (p.y - start.y) * exit.y;
        assert.equal(past(route[1]), lane);
        assert.equal(past(route[2]), lane);
        const drawn = drawnUTurn(uTurnConnectorGeometry(route, exit));
        // Two level sites give a box `MIN_U_TURN_WIDTH_EMU` wide, as Office writes it: the end moves by that much.
        const tolerance = ahead === 0 ? MIN_U_TURN_WIDTH_EMU : 2;
        route.forEach((p, i) =>
          assert.ok(near(drawn[i]!, p, tolerance), `corner ${i}: drawn ${JSON.stringify(drawn[i])}, wanted ${JSON.stringify(p)}`),
        );
      });
    }
  }
}

test('a U between two level sites is written as Office writes it: a box 1 pt wide and a large adj1', () => {
  const { start, end } = ends(EXITS.right!, 0, 1_000_000);
  const xml = uTurnConnectorGeometry(uTurnRoute(start, end, EXITS.right!, 228_600), EXITS.right!);
  assert.match(xml, /<a:ext cx="12700" cy="1000000"\/>/);
  assert.match(xml, /name="adj1" fmla="val 1800000"/);
  assert.doesNotMatch(xml, /rot=/);
});

test('a U leaving downwards is turned a quarter, as elbowConnectorGeometry does for a vertical flow', () => {
  const { start, end } = ends(EXITS.down!, 200_000, 900_000);
  assert.match(uTurnConnectorGeometry(uTurnRoute(start, end, EXITS.down!, 500_000), EXITS.down!), /rot="5400000"/);
});
