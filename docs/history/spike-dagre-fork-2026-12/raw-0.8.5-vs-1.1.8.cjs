const path = require('path');
const req = (n) => require(path.join(process.argv[2], 'node_modules', n));
const V = { old: req("dagre"), v1: req(process.argv[3] || "dagre1") };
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
const sig = (g) => JSON.stringify(g.nodes().map((v) => [v, g.node(v).x, g.node(v).y]).concat(g.edges().map((e) => (g.edge(e).points || []).map((p) => [p.x, p.y]))));
let same = 0, diff = 0, errBoth = 0, errOne = 0;
for (const [C, N, E] of [[0, 8, 10], [0, 20, 30], [0, 60, 90], [3, 15, 18], [6, 40, 50]]) for (let s = 1; s <= 100; s++) {
  const out = {};
  for (const [k, d] of Object.entries(V)) { const g = build(d, s, C, N, E); try { d.layout(g); out[k] = sig(g); } catch (e) { out[k] = 'ERR ' + e.message; } }
  const e1 = out.old.startsWith('ERR'), e2 = out.v1.startsWith('ERR');
  if (e1 && e2) errBoth++; else if (e1 || e2) errOne++; else if (out.old === out.v1) same++; else diff++;
}
console.log({ same, diff, errBoth, errOne });
