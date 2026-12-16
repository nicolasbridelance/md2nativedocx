/**
 * Geometry helpers over a laid-out flowchart, shared by the outputs that draw from `layout()` directly:
 * `.odt` (`odf-translator.ts`) and `.drawio` (`drawio-translator.ts`). Moved out of `odf-translator.ts` when
 * the second arrived (ADR 0012, ADR 0020); behaviour unchanged.
 */

import type { Flowchart, LayoutResult } from '../types.js';

/** Subgraphs ordered so that a parent always precedes its children. */
export function subgraphsOuterFirst(flowchart: Flowchart): Flowchart['subgraphs'] {
  const byId = new Map(flowchart.subgraphs.map((sg) => [sg.id, sg]));
  const childIds = new Set(flowchart.subgraphs.flatMap((sg) => sg.subgraphIds));
  const ordered: Flowchart['subgraphs'] = [];
  const seen = new Set<string>();
  const visit = (id: string): void => {
    const sg = byId.get(id);
    if (!sg || seen.has(id)) return;
    seen.add(id);
    ordered.push(sg);
    sg.subgraphIds.forEach(visit);
  };
  flowchart.subgraphs.filter((sg) => !childIds.has(sg.id)).forEach((sg) => visit(sg.id));
  flowchart.subgraphs.forEach((sg) => visit(sg.id));
  return ordered;
}

/** Extent of everything drawn: nodes, subgraph boxes and edge routes (a self-loop bulges out). */
export function boundsOf(layout: LayoutResult): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const box of [...Object.values(layout.nodes), ...Object.values(layout.subgraphs)]) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }
  for (const p of layout.edges.flat()) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return minX === Infinity ? { minX: 0, minY: 0, maxX: 0, maxY: 0 } : { minX, minY, maxX, maxY };
}
