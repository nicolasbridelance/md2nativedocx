import { readFileSync, readdirSync } from 'node:fs';
const [oldP, newP] = process.argv.slice(2);
const A = await import(oldP + 'index.js'), B = await import(newP + 'index.js');
const ex = JSON.parse(readFileSync('test-corpus/mermaid-official/examples.json', 'utf8')).pages;
const items = [];
for (const [page, list] of Object.entries(ex)) list.forEach((t, i) => items.push([`${page}#${i}`, t]));
const dir = 'test-corpus/corpus/source/';
for (const f of readdirSync(dir)) {
  const s = readFileSync(dir + f, 'utf8');
  if (f.endsWith('.mmd')) items.push([f, s]);
  else [...s.matchAll(/```mermaid\n([\s\S]*?)```/g)].forEach((m, i) => items.push([`${f}#${i}`, m[1]]));
}
const run = (M, t) => { try { const r = M.renderDiagram(t); return r.fragment + JSON.stringify(r.metadata?.warnings ?? r.metadata ?? ''); } catch (e) { return 'ERR ' + e.name + ': ' + e.message; } };
let same = 0; const diff = [];
for (const [id, t] of items) { const a = run(A, t), b = run(B, t); if (a === b) same++; else diff.push([id, a.slice(0, 4) === 'ERR ' ? a.slice(0,90) : 'ok', b.slice(0, 4) === 'ERR ' ? b.slice(0,90) : 'ok']); }
console.log('items', items.length, 'identical', same, 'different', diff.length);
for (const d of diff.slice(0, 40)) console.log(d.join(' | '));
console.log('--- detail');
const nums = (s) => (s.match(/-?\d+/g) || []).map(Number);
const ext = (s) => { const m = s.match(/<wp:extent cx="(\d+)" cy="(\d+)"/); return m ? [+m[1], +m[2]] : null; };
const rows = [];
for (const [id, t] of items) {
  const a = run(A, t), b = run(B, t); if (a === b) continue;
  const na = nums(a), nb = nums(b); let changed = 0, maxd = 0;
  const L = Math.min(na.length, nb.length);
  for (let i = 0; i < L; i++) if (na[i] !== nb[i]) { changed++; maxd = Math.max(maxd, Math.abs(na[i] - nb[i])); }
  const ea = ext(a), eb = ext(b);
  rows.push([id, `nums ${na.length}->${nb.length}`, `changed ${changed}`, `maxΔ ${(maxd/12700).toFixed(0)}pt`, ea && eb ? `size ${(ea[0]/12700).toFixed(0)}x${(ea[1]/12700).toFixed(0)} -> ${(eb[0]/12700).toFixed(0)}x${(eb[1]/12700).toFixed(0)}` : 'size ?']);
}
for (const r of rows) console.log(r.join(' | '));
