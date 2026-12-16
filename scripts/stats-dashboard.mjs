// The dashboard page of scripts/stats.mjs: one self-contained HTML file (no network, no third-party script),
// stat tiles for the headline figures, npm's daily downloads per package with its release days, the
// Marketplace's per-day report, the repository traffic and its sources, and the running totals of the other
// channels.

/** JSON safe inside a `<script>` element: `<` can never close it. */
export function scriptJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const fmt = (n, digits = 0) => (n === null || n === undefined ? '–' : Number(n).toLocaleString('fr-FR', { maximumFractionDigits: digits }));

function tile(label, value, note) {
  return `<div class="tile"><div class="tile-label">${escapeHtml(label)}</div><div class="tile-value">${escapeHtml(value)}</div><div class="tile-note">${escapeHtml(note)}</div></div>`;
}

/**
 * @param snapshot what `collect()` read (npm daily curves and release days included)
 * @param summary  `summarize(snapshot)`
 * @param history  earlier summaries, oldest first, today's last (may be empty)
 * @param series   curves computed from several sources: `stars` (cumulative, from the star dates, or null),
 *                 `traffic` (every day read so far) and `referrers` (every source seen)
 */
export function renderDashboard(snapshot, summary, history, estimates, uncounted, series) {
  const perDay = (v) => (v === null || v === undefined ? 'en attente de relevés' : `jour ordinaire ≈ ${fmt(v, 1)} / jour`);
  const cli = summary.npm['@md2nativedocx/cli'];
  const mr = summary.marketplaceReport;
  const tiles = [
    tile('Installations VS Code', fmt(summary.marketplace?.installs), `Marketplace, total ; ${perDay(estimates.marketplaceInstalls)}`),
    tile('VS Code, 30 jours', mr ? `+${fmt(mr.month.installs)} / −${fmt(mr.month.uninstalls)}` : '–', mr ? `installations / désinstallations ; ${fmt(mr.month.pageViews)} vues de la page` : 'rapport éditeur non lu (jeton VSCE_PAT)'),
    tile('CLI npm, jour ordinaire', cli?.quietDay === null || cli === undefined ? '–' : `≈ ${fmt(cli.quietDay)} / jour`, 'médiane des jours sans version, 30 derniers jours'),
    tile('CLI npm, au-dessus des robots', cli?.versions ? `≈ ${fmt(cli.versions.peopleWeek / 7)} / jour` : '–', cli?.versions ? `7 derniers jours, plancher ${fmt(cli.versions.floorPerVersion, 1)} / sem. retiré par version` : 'pas assez de versions'),
    tile('CLI npm, 30 jours', fmt(cli?.month), 'tous téléchargements, robots compris'),
    tile('Open VSX', fmt(summary.openVsx), `téléchargements, mises à jour comprises ; ${perDay(estimates.openVsx)} ; ${fmt(summary.openVsxRating?.reviews)} avis`),
    tile('Étoiles GitHub', fmt(summary.github?.stars), `${fmt(summary.github?.forks)} fork(s)`),
    tile('Obsidian', summary.obsidian ? fmt(summary.obsidian.downloads) : 'en attente', summary.obsidian ? `téléchargements ; ${perDay(estimates.obsidian)}` : 'pas encore dans la liste communautaire'),
    tile('Fichiers des versions GitHub', `${fmt(summary.assets?.vsix)} · ${fmt(summary.assets?.obsidian)}`, '.vsix · plugin Obsidian (main.js), téléchargés à la main ou par BRAT'),
    tile('Trafic GitHub, 14 jours', summary.traffic ? `${fmt(summary.traffic.viewers)} visiteurs` : '–', summary.traffic ? `${fmt(summary.traffic.views)} vues ; ${fmt(summary.traffic.cloners)} clones uniques (CI et plugin Claude Code compris)` : 'demande un jeton du dépôt'),
  ].join('');

  const npmSeries = {};
  for (const [name, pkg] of Object.entries(snapshot.npm)) {
    // Today is still being counted: its figure would read as a sudden drop.
    if (pkg) npmSeries[name] = { daily: pkg.daily.filter((d) => d.day < snapshot.day), releases: pkg.releases, quietDay: summary.npm[name]?.quietDay ?? null };
  }
  const totals = [
    { key: 'installs', label: 'Installations VS Code', points: history.map((h) => ({ day: h.day, n: h.marketplace?.installs ?? null })) },
    { key: 'openvsx', label: 'Téléchargements Open VSX', points: history.map((h) => ({ day: h.day, n: h.openVsx ?? null })) },
    { key: 'stars', label: 'Étoiles GitHub', points: series.stars ?? history.map((h) => ({ day: h.day, n: h.github?.stars ?? null })) },
    { key: 'obsidian', label: 'Téléchargements Obsidian', points: history.map((h) => ({ day: h.day, n: h.obsidian?.downloads ?? null })) },
  ];
  // The Marketplace's report and the repository traffic, one small chart per count.
  const md = snapshot.marketplaceDaily ?? [];
  const marketplaceCharts = md.length ? [
    { label: 'Installations par jour', points: md.map((d) => ({ day: d.day, n: d.installs })) },
    { label: 'Désinstallations par jour', points: md.map((d) => ({ day: d.day, n: d.uninstalls })) },
    { label: 'Vues de la page par jour', points: md.map((d) => ({ day: d.day, n: d.pageViews })) },
    { label: 'Téléchargements du .vsix par jour (mises à jour, miroirs)', points: md.map((d) => ({ day: d.day, n: d.downloads })) },
  ] : [];
  const trafficCharts = series.traffic.length ? [
    { label: 'Visiteurs du dépôt par jour', points: series.traffic.map((d) => ({ day: d.day, n: d.viewers })) },
    { label: 'Clones uniques par jour (CI comprise)', points: series.traffic.map((d) => ({ day: d.day, n: d.cloners })) },
  ] : [];
  const extensionReleases = [...new Set(snapshot.releases?.extension.releaseDays ?? [])].sort();
  const table = (head, rows) => `<table><thead><tr>${head.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const referrers = series.referrers.length
    ? table(['Source', 'Visiteurs (au plus, sur 14 j)', 'Vue la première fois', 'Vue la dernière fois'], series.referrers.map((r) => [r.referrer, fmt(r.viewersMax), r.firstSeen, r.lastSeen]))
    : '<p class="caveat">Pas encore lu : il faut un jeton du dépôt (GH_TRAFFIC_TOKEN).</p>';
  const paths = summary.traffic?.paths?.length
    ? table(['Page du dépôt', 'Vues', 'Visiteurs'], summary.traffic.paths.map((p) => [p.path.replace('/nicolasbridelance/md2nativedocx', '') || '/', fmt(p.views), fmt(p.viewers)]))
    : '';
  const errors = snapshot.errors.length ? `<p class="caveat">Non lu ce jour : ${snapshot.errors.map(escapeHtml).join(' ; ')}</p>` : '';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>md2nativedocx, chiffres publics</title>
<style>
.viz-root {
  color-scheme: light;
  --surface-1: #ffffff; --surface-2: #f5f5f4; --text-primary: #191919; --text-secondary: #666666;
  --grid: #e5e5e5; --series-1: #257de0; --marker: #191919;
}
@media (prefers-color-scheme: dark) {
  .viz-root { color-scheme: dark; --surface-1: #191919; --surface-2: #232322; --text-primary: #efefef;
    --text-secondary: #9c9c9c; --grid: #333333; --series-1: #338ced; --marker: #efefef; }
}
body { margin: 0; }
.viz-root { background: var(--surface-1); color: var(--text-primary); font: 14px/1.45 system-ui, sans-serif; padding: 24px; min-height: 100vh; box-sizing: border-box; }
h1 { font-size: 20px; margin: 0 0 4px; } h2 { font-size: 16px; margin: 32px 0 8px; }
.sub, .caveat, .tile-note, .tile-label { color: var(--text-secondary); }
.caveat { font-size: 13px; max-width: 70ch; }
.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; margin-top: 16px; }
.tile { background: var(--surface-2); border-radius: 8px; padding: 12px 14px; }
.tile-label { font-size: 13px; } .tile-value { font-size: 26px; font-weight: 600; margin: 2px 0; font-variant-numeric: tabular-nums; } .tile-note { font-size: 12px; }
.filters { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
.filters button { font: inherit; font-size: 13px; padding: 4px 10px; border-radius: 6px; border: 1px solid var(--grid); background: var(--surface-1); color: var(--text-primary); cursor: pointer; }
.filters button[aria-pressed="true"] { background: var(--text-primary); color: var(--surface-1); border-color: var(--text-primary); }
.chart { position: relative; max-width: 900px; }
.chart svg { width: 100%; height: auto; display: block; overflow: visible; }
.tooltip { position: absolute; pointer-events: none; background: var(--surface-1); border: 1px solid var(--grid); border-radius: 6px; padding: 6px 8px; font-size: 12px; box-shadow: 0 2px 8px rgba(0,0,0,.12); white-space: nowrap; display: none; }
.small { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; max-width: 900px; }
.small h3 { font-size: 13px; font-weight: 600; margin: 0 0 4px; }
table { border-collapse: collapse; font-variant-numeric: tabular-nums; font-size: 13px; }
td, th { padding: 2px 12px 2px 0; text-align: right; } th:first-child, td:first-child { text-align: left; }
details { margin-top: 8px; } summary { cursor: pointer; color: var(--text-secondary); }
</style>
</head>
<body>
<main class="viz-root">
<h1>md2nativedocx, chiffres publics</h1>
<p class="sub">Relevé du ${escapeHtml(summary.day)}. Compteurs publiés par npm, le VS Code Marketplace, Open VSX, GitHub et Obsidian ; aucun suivi des visiteurs du site.</p>
<div class="tiles">${tiles}</div>
<p class="caveat">Les téléchargements npm comptent aussi les miroirs, les scanners et les dépendances : installer le CLI télécharge core, le filtre et pptx. Deux estimations les isolent, sans pouvoir les identifier (npm ne publie que des totaux) : « jour ordinaire » écarte les jours de version et les deux suivants ; « au-dessus des robots » retire des trois dernières versions le plancher que reçoivent aussi les anciennes, que personne n'installe volontairement. L'écart entre les deux donne l'ordre de grandeur, pas un chiffre exact.</p>
${errors}

<h2>Téléchargements npm par jour</h2>
<div class="filters" role="group" aria-label="Paquet"></div>
<div class="chart" id="npm-chart"><div class="tooltip"></div></div>
<p class="caveat">Points noirs : jours où ce paquet a publié une version. Ligne pointillée : estimation « jour ordinaire ».</p>
<details><summary>Voir les chiffres en tableau</summary><div id="npm-table"></div></details>

<h2>VS Code Marketplace, jour par jour</h2>
${marketplaceCharts.length ? `<div class="small" id="marketplace"></div>
<p class="caveat">Le rapport éditeur du Marketplace compte des événements, toutes versions confondues. Les points noirs marquent les sorties de l’extension. Ces données ne permettent pas de compter les personnes uniques.</p>
${estimates.installationWindows?.length ? table(['Période', 'Jours retenus', 'Installations nettes / jour retenu'],
  estimates.installationWindows.map((w, i) => [i ? '30 jours précédents' : '30 derniers jours', fmt(w?.count), fmt(w?.rate, 2)])) +
  '<p class="caveat">Installations moins désinstallations, hors jour de sortie de l’extension et les deux jours suivants. Une moyenne exige 30 jours de rapport dont au moins 5 retenus. Les autres sources de trafic restent incluses.</p>' : ''}` : '<p class="caveat">Pas lu : le rapport éditeur demande le jeton VSCE_PAT.</p>'}

<h2>Dépôt GitHub</h2>
${trafficCharts.length ? `<div class="small" id="traffic"></div>
<p class="caveat">GitHub ne garde que 14 jours : la courbe s'allonge avec les relevés quotidiens, un jour non relevé à temps est perdu.</p>` : ''}
<h3>D'où viennent les visiteurs</h3>
${referrers}
${paths ? `<details><summary>Pages du dépôt les plus lues (14 derniers jours)</summary>${paths}</details>` : ''}

<h2>Totaux relevés chaque jour</h2>
<div class="small" id="totals"></div>
<p class="caveat">Le Marketplace, Open VSX et Obsidian ne donnent qu'un total : la courbe et l'estimation « jour ordinaire » (jours de version et les deux suivants écartés) commencent avec les relevés quotidiens. Les étoiles sont datées par GitHub : leur courbe part de la première.</p>

<h2>Canaux sans compteur</h2>
<table><tbody>${uncounted.map(([name, why]) => `<tr><td>${escapeHtml(name)}</td><td style="text-align:left">${escapeHtml(why)}</td></tr>`).join('')}</tbody></table>
</main>
<script>
const NPM = ${scriptJson(npmSeries)};
const TOTALS = ${scriptJson(totals)};
const MARKETPLACE = ${scriptJson(marketplaceCharts)};
const EXTENSION_RELEASES = ${scriptJson(extensionReleases)};
const TRAFFIC = ${scriptJson(trafficCharts)};
const SVGNS = 'http://www.w3.org/2000/svg';
const nf = new Intl.NumberFormat('fr-FR');
const el = (name, attrs = {}, parent) => { const e = document.createElementNS(SVGNS, name); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (parent) parent.appendChild(e); return e; };
const dayLabel = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function niceMax(v) { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p; return 10 * p; }

// One line, its y axis from zero, a crosshair tooltip; optional markers (release days) and a reference value.
function lineChart(container, points, { width = 900, height = 260, markers = new Map(), reference = null, referenceLabel = '' } = {}) {
  container.querySelectorAll('svg, p').forEach((s) => s.remove());
  const tip = container.querySelector('.tooltip');
  const m = { top: 12, right: 16, bottom: 26, left: 44 };
  const W = width - m.left - m.right, H = height - m.top - m.bottom;
  const svg = el('svg', { viewBox: \`0 0 \${width} \${height}\`, role: 'img', 'aria-label': 'Courbe' });
  container.insertBefore(svg, tip);
  const known = points.filter((p) => p.n !== null);
  if (known.length < 2) {
    svg.remove();
    const note = document.createElement('p');
    note.className = 'caveat';
    note.textContent = known.length ? \`Un seul relevé pour l'instant : \${nf.format(known[0].n)}\` : 'Pas encore de relevé';
    container.insertBefore(note, tip);
    return;
  }
  const max = niceMax(Math.max(...known.map((p) => p.n), reference ?? 0));
  const x = (i) => m.left + (points.length === 1 ? 0 : (i / (points.length - 1)) * W);
  const y = (v) => m.top + H - (v / max) * H;
  for (let k = 0; k <= 4; k++) {
    const v = (max / 4) * k;
    el('line', { x1: m.left, x2: m.left + W, y1: y(v), y2: y(v), stroke: 'var(--grid)', 'stroke-width': 1 }, svg);
    el('text', { x: m.left - 6, y: y(v) + 4, 'text-anchor': 'end', fill: 'var(--text-secondary)', 'font-size': 11 }, svg).textContent = nf.format(v);
  }
  const ticks = Math.min(width < 400 ? 3 : 6, points.length);
  for (let k = 0; k < ticks; k++) {
    const i = Math.round((k / (ticks - 1)) * (points.length - 1));
    el('text', { x: x(i), y: height - 6, 'text-anchor': k === 0 ? 'start' : k === ticks - 1 ? 'end' : 'middle', fill: 'var(--text-secondary)', 'font-size': 11 }, svg).textContent = dayLabel(points[i].day);
  }
  if (reference !== null) {
    el('line', { x1: m.left, x2: m.left + W, y1: y(reference), y2: y(reference), stroke: 'var(--text-secondary)', 'stroke-width': 1, 'stroke-dasharray': '4 4' }, svg);
    el('text', { x: m.left + 6, y: y(reference) - 6, fill: 'var(--text-secondary)', 'font-size': 11 }, svg).textContent = referenceLabel;
  }
  let d = '';
  points.forEach((p, i) => { if (p.n !== null) d += (d ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.n).toFixed(1); });
  el('path', { d, fill: 'none', stroke: 'var(--series-1)', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
  points.forEach((p, i) => { if (markers.has(p.day) && p.n !== null) el('circle', { cx: x(i), cy: y(p.n), r: 4, fill: 'var(--marker)', stroke: 'var(--surface-1)', 'stroke-width': 2 }, svg); });
  const cross = el('line', { y1: m.top, y2: m.top + H, stroke: 'var(--text-secondary)', 'stroke-width': 1, visibility: 'hidden' }, svg);
  const dot = el('circle', { r: 4, fill: 'var(--series-1)', stroke: 'var(--surface-1)', 'stroke-width': 2, visibility: 'hidden' }, svg);
  const hit = el('rect', { x: m.left, y: m.top, width: W, height: H, fill: 'transparent' }, svg);
  const show = (evt) => {
    const box = svg.getBoundingClientRect();
    const px = ((evt.clientX - box.left) / box.width) * width;
    const i = Math.max(0, Math.min(points.length - 1, Math.round(((px - m.left) / W) * (points.length - 1))));
    const p = points[i];
    if (p.n === null) return;
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(p.n)); dot.setAttribute('visibility', 'visible');
    tip.innerHTML = '';
    const line1 = document.createElement('div'); line1.textContent = dayLabel(p.day) + ' : ' + nf.format(p.n);
    tip.appendChild(line1);
    if (markers.has(p.day)) { const line2 = document.createElement('div'); line2.textContent = 'version ' + markers.get(p.day); tip.appendChild(line2); }
    tip.style.display = 'block';
    const left = (x(i) / width) * box.width;
    tip.style.left = Math.min(left + 12, box.width - tip.offsetWidth) + 'px';
    tip.style.top = ((y(p.n) / height) * box.height - tip.offsetHeight - 8) + 'px';
  };
  hit.addEventListener('pointermove', show);
  hit.addEventListener('pointerleave', () => { tip.style.display = 'none'; cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); });
}

function showNpm(name) {
  const s = NPM[name];
  const markers = new Map();
  for (const r of s.releases) markers.set(r.day, markers.has(r.day) ? markers.get(r.day) + ', ' + r.version : r.version);
  lineChart(document.getElementById('npm-chart'), s.daily, { markers, reference: s.quietDay, referenceLabel: s.quietDay === null ? '' : 'jour ordinaire ≈ ' + nf.format(s.quietDay) });
  const rows = s.daily.slice().reverse().map((d) => \`<tr><td>\${d.day}</td><td>\${nf.format(d.n)}</td><td>\${markers.has(d.day) ? 'version ' + markers.get(d.day) : ''}</td></tr>\`).join('');
  document.getElementById('npm-table').innerHTML = '<table><thead><tr><th>Jour</th><th>Téléchargements</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>';
  document.querySelectorAll('.filters button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.name === name)));
}

const filters = document.querySelector('.filters');
for (const name of Object.keys(NPM)) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.name = name; b.textContent = name.replace('@md2nativedocx/', '');
  b.addEventListener('click', () => showNpm(name));
  filters.appendChild(b);
}
if (Object.keys(NPM).length) showNpm(Object.keys(NPM)[0]);

// Small multiples: one chart per count, in the grid of the given id (absent when there is nothing to draw).
function smallCharts(id, charts, markers = new Map()) {
  const grid = document.getElementById(id);
  if (!grid) return;
  for (const t of charts) {
    const box = document.createElement('div');
    const h = document.createElement('h3'); h.textContent = t.label; box.appendChild(h);
    const chart = document.createElement('div'); chart.className = 'chart';
    const tip = document.createElement('div'); tip.className = 'tooltip'; chart.appendChild(tip);
    box.appendChild(chart); grid.appendChild(box);
    lineChart(chart, t.points, { width: 300, height: 140, markers });
  }
}
smallCharts('marketplace', MARKETPLACE, new Map(EXTENSION_RELEASES.map((d) => [d, 'de l\\'extension'])));
smallCharts('traffic', TRAFFIC);
smallCharts('totals', TOTALS);
</script>
</body>
</html>
`;
}
