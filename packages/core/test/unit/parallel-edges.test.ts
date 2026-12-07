import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANE_GAP_PX, lateralRoutes, withLateralRoutes } from '../../src/translator/parallel-edges.js';
import type { LayoutBox, LayoutPoint } from '../../src/types.js';

/** Two nodes one above the other, B at the top and C below, 70 × 40 each. */
const B: LayoutBox = { x: 0, y: 0, width: 70, height: 40 };
const C: LayoutBox = { x: 0, y: 100, width: 70, height: 40 };
const straight = [
  { x: 35, y: 40 },
  { x: 35, y: 100 },
];

function routesOf(
  edges: Array<{ from: string; to: string }>,
  boxes: Record<string, LayoutBox>,
  direction: 'TD' | 'LR' = 'TD',
  routeOf: (i: number) => LayoutPoint[] = () => straight,
): ReturnType<typeof lateralRoutes> {
  return lateralRoutes({
    edges,
    box: (id) => boxes[id],
    obstacles: Object.values(boxes),
    direction,
    routeOf,
    gap: LANE_GAP_PX,
  });
}

test('the first link between two nodes keeps its route; a second, either way round, goes round on the right', () => {
  for (const second of [{ from: 'C', to: 'B' }, { from: 'B', to: 'C' }]) {
    const routes = routesOf([{ from: 'B', to: 'C' }, second], { B, C });
    assert.deepEqual([...routes.keys()], [1]);
    const route = routes.get(1)!;
    assert.equal(route.side, 'right');
    assert.equal(route.gap, LANE_GAP_PX);
    const from = second.from === 'C' ? C : B;
    const to = second.from === 'C' ? B : C;
    assert.deepEqual(route.points, [
      { x: 70, y: from.y + 20 },
      { x: 70 + LANE_GAP_PX, y: from.y + 20 },
      { x: 70 + LANE_GAP_PX, y: to.y + 20 },
      { x: 70, y: to.y + 20 },
    ]);
  }
});

test('in a left-right chart the second link goes round below', () => {
  const left: LayoutBox = { x: 0, y: 0, width: 70, height: 40 };
  const right: LayoutBox = { x: 120, y: 0, width: 70, height: 40 };
  const line = [
    { x: 70, y: 20 },
    { x: 120, y: 20 },
  ];
  const routes = routesOf([{ from: 'B', to: 'C' }, { from: 'C', to: 'B' }], { B: left, C: right }, 'LR', () => line);
  assert.equal(routes.get(1)?.side, 'bottom');
  assert.equal(routes.get(1)?.points[1].y, 40 + LANE_GAP_PX);
});

test('a lane through a node is skipped for the other side', () => {
  // A node right of B and C, where the first lane on the right would run.
  const blocker: LayoutBox = { x: 75, y: 30, width: 70, height: 80 };
  const routes = routesOf([{ from: 'B', to: 'C' }, { from: 'C', to: 'B' }], { B, C, X: blocker });
  assert.equal(routes.get(1)?.side, 'left');
  assert.equal(routes.get(1)?.points[1].x, -LANE_GAP_PX);
});

test('a third link takes the next lane rather than run along the second', () => {
  const routes = routesOf(
    [
      { from: 'B', to: 'C' },
      { from: 'C', to: 'B' },
      { from: 'C', to: 'B' },
    ],
    { B, C },
  );
  assert.equal(routes.get(1)?.side, 'right');
  // The left lane at the same distance runs along nothing: it is preferred to a farther lane.
  assert.equal(routes.get(2)?.side, 'left');
  assert.equal(routes.get(2)?.gap, LANE_GAP_PX);
});

test('a link already running where the lane would go pushes the lane out', () => {
  const lane1 = 70 + LANE_GAP_PX;
  // Another link (D -> E) running down the first right-hand lane, and a node far left blocking that side.
  const D: LayoutBox = { x: lane1 - 35, y: -60, width: 70, height: 40 };
  const E: LayoutBox = { x: lane1 - 35, y: 200, width: 70, height: 40 };
  const wall: LayoutBox = { x: -200, y: -50, width: 195, height: 250 };
  const routes = routesOf(
    [
      { from: 'B', to: 'C' },
      { from: 'D', to: 'E' },
      { from: 'C', to: 'B' },
    ],
    { B, C, D, E, W: wall },
    'TD',
    (i) => (i === 1 ? [{ x: lane1, y: -20 }, { x: lane1, y: 200 }] : straight),
  );
  assert.equal(routes.get(2)?.side, 'right');
  assert.equal(routes.get(2)?.gap, 2 * LANE_GAP_PX);
});

test('another link glued to the same point of a box does not block the lane: they share that stretch, as a merge does', () => {
  // As in `bidirectional.mmd` (2026-12-07): D -> B arrives on the middle of B's right side, where the lane of
  // C -> B reaches B too. Both end on that point, so they share their last stretch into it, as two links
  // merging into one point always do; that alone must not push C -> B back onto the line of B -> C. A wall on
  // the left closes the other side.
  const D: LayoutBox = { x: 200, y: 0, width: 70, height: 40 };
  const wall: LayoutBox = { x: -200, y: -50, width: 195, height: 250 };
  const dToB = [{ x: 200, y: 20 }, { x: 70, y: 20 }];
  const routes = routesOf(
    [
      { from: 'B', to: 'C' },
      { from: 'D', to: 'B' },
      { from: 'C', to: 'B' },
    ],
    { B, C, D, W: wall },
    'TD',
    (i) => (i === 1 ? dToB : straight),
  );
  assert.equal(routes.get(2)?.side, 'right');
  assert.equal(routes.get(2)?.gap, LANE_GAP_PX);
});

test('a lane sharing a glue point must part from the other link clearly apart, not within one line width', () => {
  // D -> B comes down and turns into the middle of B's right side 16 px out, one pixel from where the first
  // lane (15 px) would turn: the two would read as one corner, so the second lane is taken. Wall on the left.
  const D: LayoutBox = { x: 200, y: -100, width: 70, height: 40 };
  const wall: LayoutBox = { x: -200, y: -50, width: 195, height: 250 };
  const dToB = [{ x: 86, y: -50 }, { x: 86, y: 20 }, { x: 70, y: 20 }];
  const routes = routesOf(
    [
      { from: 'B', to: 'C' },
      { from: 'D', to: 'B' },
      { from: 'C', to: 'B' },
    ],
    { B, C, D, W: wall },
    'TD',
    (i) => (i === 1 ? dToB : straight),
  );
  assert.equal(routes.get(2)?.side, 'right');
  assert.equal(routes.get(2)?.gap, 2 * LANE_GAP_PX);
});

test('a lane clear on the other side wins over one sharing a glue point', () => {
  // The same D -> B into the middle of B's right side, but nothing on the left: one link arriving where the
  // other leaves reads as one line through B, so the left lane, clear of everything, is taken instead
  // (`odt-connector-labels.md`, left to right: "damaged" above Pack rather than out of Order's bottom with
  // "cancelled").
  const D: LayoutBox = { x: 200, y: 0, width: 70, height: 40 };
  const routes = routesOf(
    [
      { from: 'B', to: 'C' },
      { from: 'D', to: 'B' },
      { from: 'C', to: 'B' },
    ],
    { B, C, D },
    'TD',
    (i) => (i === 1 ? [{ x: 200, y: 20 }, { x: 70, y: 20 }] : straight),
  );
  assert.equal(routes.get(2)?.side, 'left');
  assert.equal(routes.get(2)?.gap, LANE_GAP_PX);
});

test('self-loops, links to a subgraph and single links are left alone', () => {
  const boxes: Record<string, LayoutBox> = { B, C };
  assert.equal(routesOf([{ from: 'B', to: 'C' }], boxes).size, 0);
  assert.equal(routesOf([{ from: 'B', to: 'B' }, { from: 'B', to: 'B' }], boxes).size, 0);
  assert.equal(routesOf([{ from: 'B', to: 'S' }, { from: 'S', to: 'B' }], boxes).size, 0);
});

test('when every lane is taken the link keeps the shared line', () => {
  // Walls on both sides, closer than the first lane.
  const wallRight: LayoutBox = { x: 75, y: -50, width: 200, height: 250 };
  const wallLeft: LayoutBox = { x: -205, y: -50, width: 200, height: 250 };
  const routes = routesOf([{ from: 'B', to: 'C' }, { from: 'C', to: 'B' }], { B, C, R: wallRight, L: wallLeft });
  assert.equal(routes.size, 0);
});

test('withLateralRoutes moves the whole drawing so that a lane left of the origin stays on it', () => {
  const blocker: LayoutBox = { x: 75, y: 30, width: 70, height: 80 };
  const routes = routesOf([{ from: 'B', to: 'C' }, { from: 'C', to: 'B' }], { B, C, X: blocker });
  const layout = { nodes: { B, C, X: blocker }, subgraphs: {}, edges: [straight, straight] };
  const moved = withLateralRoutes(layout, routes);
  assert.equal(moved.layout.nodes.B!.x, LANE_GAP_PX);
  assert.equal(moved.layout.nodes.X!.x, 75 + LANE_GAP_PX);
  assert.equal(moved.layout.edges[0]![0]!.x, 35 + LANE_GAP_PX);
  // The second link's route is the lateral one, moved.
  assert.deepEqual(moved.layout.edges[1], moved.routes.get(1)!.points);
  assert.equal(moved.routes.get(1)!.points[1].x, 0);
});

test('withLateralRoutes returns the layout as it is when no link goes round', () => {
  const layout = { nodes: { B, C }, subgraphs: {}, edges: [straight] };
  assert.equal(withLateralRoutes(layout, new Map()).layout, layout);
});
