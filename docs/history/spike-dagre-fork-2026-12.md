# Spike: replacing `dagre` 0.8.5 by the maintained `@dagrejs/dagre` (2026-12-11)

**Why.** Socket rates the npm packages 74–82 on supply chain because `@md2nativedocx/core`'s only dependency,
`dagre` 0.8.5 (last release 2019, with `graphlib` 2.1.8 and `lodash`), is flagged *unmaintained*, *uses eval*
(lodash's global-object detection) and *AI-detected anomaly*. Every other package inherits it through core.
The maintained line is `@dagrejs/dagre` (3.1.4 on 2026-11-24, no lodash).

**Decision (maintainer, 2026-12-11): keep `dagre` 0.8.5.** No fork unless `dagre` becomes obsolete (a
vulnerability, or a Node.js or bundler change it cannot follow). It is what keeps layouts identical to
Mermaid's. The working swap stays on branch `fix/dagre-maintained-fork` for that day.

## What the swap needs

- `@dagrejs/dagre` 3.1.4 ships ES-module declarations that import each other without a file extension: under
  `moduleResolution: NodeNext` none resolve and every export is `any` (hidden by `skipLibCheck`).
  `@dagrejs/graphlib` had the same defect, fixed in 4.0.8 (dagrejs/graphlib#238). The branch types Dagre in
  `packages/core/src/layout/dagre.ts` from graphlib's types (`@dagrejs/graphlib` as a dev dependency).
- graphlib 4 looks nodes up with `in`, so an id such as `valueOf` seems to exist before it is added and
  `setParent` throws. Prefixing ids on a copy at layout time (`safeDagreLayout`) is too late; the flowchart
  layout now keys ids with `nodeKey` while building the graph, as the other translators already did.
- The `medium3.mmd` cluster crash of 0.8.5 is fixed in 3.1.4 (the fixture now keeps its subgraph boxes), but
  the same family remains (dagrejs/dagre#537): the clusters-off retry stays, and its regression test needs a
  new trigger (a seeded random graph, `random-cluster-fallback.mjs`).

## What changes for users

| Comparison | Result |
|---|---|
| `dagre` 0.8.5 vs Mermaid's own engine (`dagre-d3-es` 7.0.14, used by Mermaid 11/12) | **identical positions on 499 of 499** random graphs (flat and compound; one graph fails in both) |
| `dagre` 0.8.5 vs `@dagrejs/dagre` 1.1.8 | 300 identical, 199 different (mostly compound graphs) |
| core with 0.8.5 vs core with 3.1.4, on Mermaid's official examples and the repository corpus (549 diagrams) | 478 identical, **71 different**, no new failure. Overall size unchanged in almost all; sibling nodes swap places (up to 200–400 pt) |
| Random 20-cluster, 100-node, 120-edge flowcharts falling back to no subgraph boxes | 39 of 60 with 0.8.5, 41 of 60 with 3.1.4 |

So today the project lays a diagram out exactly as Mermaid does; any maintained Dagre release moves about one
diagram in eight away from Mermaid's picture, with no measured gain in robustness beyond `medium3.mmd`.

## Options

1. **Keep `dagre` 0.8.5** and explain the Socket alerts (eval in lodash is not reachable from user text; the
   package is frozen, not vulnerable: Socket's vulnerability score is 100). Fidelity to Mermaid kept.
2. **Swap to `@dagrejs/dagre` 3.x** (the branch): better Socket score, 71 of 549 diagrams laid out differently
   from Mermaid; visual baselines and a real-Word review of the moved diagrams needed before merging.

Scripts: [`spike-dagre-fork-2026-12/`](spike-dagre-fork-2026-12/) (run with the three versions installed side
by side; paths are arguments).
