const { layout } = await import(process.argv[2] + 'layout/layout.js');
const { parseMermaid } = await import(process.argv[2] + 'parser/parser.js');
function rng(seed) { return () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }; }
function make(seed, C, N, E) {
  const r = rng(seed); const subs = {}; let t = 'flowchart TD\n';
  for (let i = 0; i < N; i++) { const c = Math.floor(r() * (C + 1)); if (c === C) t += ` n${i}\n`; else (subs[c] ??= []).push(`n${i}`); }
  for (const [c, ns] of Object.entries(subs)) t += `subgraph S${c}\n${ns.join('\n')}\nend\n`;
  for (let i = 0; i < E; i++) { const a = Math.floor(r() * N), b = Math.floor(r() * N); if (a !== b) t += `n${a} --> n${b}\n`; }
  return t;
}
let hits = 0;
for (const [C, N, E] of [[3, 12, 10], [4, 16, 14], [5, 20, 18], [20, 100, 120]]) {
  for (let s = 1; s <= 60; s++) {
    const t = make(s, C, N, E);
    const w = layout(parseMermaid(t).ast).warnings.filter((x) => x.startsWith('Layout with subgraph'));
    if (w.length) { hits++; if (hits <= 3) console.log(C, N, E, 'seed', s, w[0].slice(0, 120)); }
  }
  console.log('size', C, N, E, 'hits so far', hits);
}
