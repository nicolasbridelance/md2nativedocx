import { createRequire } from 'node:module';
import path from 'node:path';
const base = process.argv[2];
const require = createRequire(path.join(base, 'x.js'));
const old = require('dagre');
const m = await import('file:///' + path.join(base, 'node_modules/dagre-d3-es/src/dagre/index.js').replace(/\\/g, '/'));
const gl = await import('file:///' + path.join(base, 'node_modules/dagre-d3-es/src/graphlib/index.js').replace(/\\/g, '/'));
const mer = { graphlib: gl, layout: m.layout };
function rng(seed) { return () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }; }
function build(d, seed, C, N, E) {
  const r = rng(seed); const g = new d.graphlib.Graph({ compound: C > 0, multigraph: true });
  g.setGraph({ rankdir: 'TB', nodesep: 50, ranksep: 50 }); g.setDefaultEdgeLabel(() => ({}));
  for (let i = 0; i < N; i++) g.setNode('n' + i, { width: 40 + Math.floor(r() * 80), height: 30 + Math.floor(r() * 20) });
  for (let c = 0; c < C; c++) g.setNode('c' + c, {});
  for (let i = 0; i < N && C; i++) { const c = Math.floor(r() * (C + 1)); if (c < C) g.setParent('n' + i, 'c' + c); }
  for (let i = 0; i < E; i++) { const a = Math.floor(r() * N), b = Math.floor(r() * N); if (a !== b) g.setEdge('n' + a, 'n' + b, r() < 0.3 ? { width: 30, height: 14, labelpos: 'c' } : {}, 'e' + i); }
  return g;
}
const sig = (g) => JSON.stringify(g.nodes().map((v) => [v, g.node(v).x, g.node(v).y]));
const res = {};
for (const [C, N, E] of [[0, 8, 10], [0, 20, 30], [0, 60, 90], [3, 15, 18], [6, 40, 50]]) {
  const k = `${C}/${N}/${E}`; res[k] = { same: 0, diff: 0, err: 0 };
  for (let s = 1; s <= 100; s++) {
    const o = {}; for (const [name, d] of [['old', old], ['mer', mer]]) { const g = build(d, s, C, N, E); try { d.layout(g); o[name] = sig(g); } catch (e) { o[name] = 'ERR'; } }
    if (o.old === 'ERR' || o.mer === 'ERR') res[k].err++; else if (o.old === o.mer) res[k].same++; else res[k].diff++;
  }
}
console.log('0.8.5 vs Mermaid (dagre-d3-es)', res);
