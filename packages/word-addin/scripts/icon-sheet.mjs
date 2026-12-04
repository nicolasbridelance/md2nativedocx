#!/usr/bin/env node
/**
 * Build the icon review sheet of the Word add-in (UX_SPEC §2.12, decision D6).
 *
 *   node packages/word-addin/scripts/icon-sheet.mjs --ribbon <capture.png> [--out <dir>]
 *
 * <capture.png> is a capture of Word's window, blank document, Home tab, at 100 % display scale,
 * made by `capture-ribbon.ps1`. It is Microsoft's UI, so it is read from outside the repository and
 * never committed; the sheet built from it goes to `icon-sheet/` (ignored by git) for the maintainer.
 *
 * Rasterising and compositing happen in headless Chrome (already used for the site's captures, no new
 * dependency): one page draws every icon at its exact pixel size on a canvas, and our "Markdown" group
 * into the real ribbon where Word puts an add-in's group, then prints the PNGs as data URLs.
 */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { COMMANDS, DIRECTIONS } from '../assets/icons/drafts.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const ribbonPath = arg('--ribbon');
const outDir = resolve(arg('--out') ?? join(here, '..', 'icon-sheet'));
if (!ribbonPath || !existsSync(ribbonPath)) {
  console.error('usage: icon-sheet.mjs --ribbon <capture of Word, Home tab, 100 %> [--out <dir>]');
  process.exit(2);
}

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => existsSync(p));
if (!CHROME) { console.error('no Chrome or Edge found'); process.exit(2); }

const SIZES = [16, 24, 32, 48, 64];
/** The 16 px master draws 16; every other size comes from the 32 px master. */
const master = (size) => (size === 16 ? 16 : 32);

const icons = {};
for (const d of DIRECTIONS) {
  for (const c of COMMANDS) {
    for (const s of SIZES) icons[`${d.id}-${c.id}-${s}`] = { svg: d.icons[master(s)][c.id], size: s };
  }
}

/** Ribbon themes. Only `light` is a real capture; the others are Word's grounds, approximated. */
const THEMES = [
  { id: 'light', name: 'Couleur et Blanc', panel: '#ffffff', ink: '#242424', sep: '#d1d1d1', real: true },
  { id: 'darkgray', name: 'Gris foncé', panel: '#3b3b3b', ink: '#f0f0f0', sep: '#5c5c5c' },
  { id: 'black', name: 'Noir', panel: '#292929', ink: '#ffffff', sep: '#474747' },
  { id: 'contrast', name: 'Contraste élevé', panel: '#000000', ink: '#ffffff', sep: '#ffffff' },
];

const page = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><pre id="out"></pre><script>
const ICONS = ${JSON.stringify(icons)};
const DIRS = ${JSON.stringify(DIRECTIONS.map((d) => d.id))};
const THEMES = ${JSON.stringify(THEMES)};
const RIBBON = 'data:image/png;base64,${readFileSync(ribbonPath).toString('base64')}';
const load = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
const svgUrl = (svg) => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
const out = {};
(async () => {
  const img = {};
  for (const [k, v] of Object.entries(ICONS)) {
    const im = await load(svgUrl(v.svg));
    const c = document.createElement('canvas'); c.width = c.height = v.size;
    c.getContext('2d').drawImage(im, 0, 0, v.size, v.size);
    out['icons/' + k + '.png'] = c.toDataURL('image/png');
    img[k] = await load(out['icons/' + k + '.png']);
  }
  const ribbon = await load(RIBBON);
  // Ribbon geometry, in the capture's coordinates (Word at 100 %, measured on the capture).
  const Y0 = 76, H = 108;                      // rows kept: tab panel with its borders
  const font = (k) => (12 * k) + 'px "Segoe UI", system-ui, sans-serif';
  // Draw our group at x (in the target canvas), scale k (1 = 100 %), return its width.
  function group(ctx, x, dir, theme, k, collapsed) {
    const y = (v) => (v - Y0) * k;
    ctx.font = font(k); ctx.fillStyle = theme.ink; ctx.textBaseline = 'alphabetic';
    const tw = (t) => ctx.measureText(t).width;
    const pad = 6 * k;
    const sz = (n) => n * k;
    const ico = (id, px) => img[dir + '-' + id + '-' + px];
    const chevron = (cx, cy) => { ctx.strokeStyle = theme.ink; ctx.lineWidth = k; ctx.beginPath();
      ctx.moveTo(cx - 3 * k, cy - 1.5 * k); ctx.lineTo(cx, cy + 1.5 * k); ctx.lineTo(cx + 3 * k, cy - 1.5 * k); ctx.stroke(); };
    let w;
    if (collapsed) {
      const bw = Math.max(tw('Markdown'), 32 * k) + 12 * k;
      ctx.drawImage(ico('addin', 32 * k), x + pad + (bw - 32 * k) / 2, y(87));
      ctx.fillText('Markdown', x + pad + (bw - tw('Markdown')) / 2, y(133));
      chevron(x + pad + bw / 2, y(150));
      w = pad + bw + pad;
    } else {
      const bw = Math.max(tw('Coller du'), tw('Markdown'), 32 * k) + 12 * k;
      ctx.drawImage(ico('paste', 32 * k), x + pad + (bw - 32 * k) / 2, y(87));
      ctx.fillText('Coller du', x + pad + (bw - tw('Coller du')) / 2, y(133));
      ctx.fillText('Markdown', x + pad + (bw - tw('Markdown')) / 2, y(149));
      const x1 = x + pad + bw + sz(4);
      const rows = [['file', 'Fichier .md', true, 95], ['settings', 'Réglages', false, 121]];
      let lw = 0;
      for (const [id, label, menu, cy] of rows) {
        ctx.drawImage(ico(id, 16 * k), x1 + sz(3), y(cy) - sz(8));
        ctx.fillText(label, x1 + sz(24), y(cy) + sz(4));
        if (menu) chevron(x1 + sz(24) + tw(label) + sz(7), y(cy) + sz(0.5));
        lw = Math.max(lw, tw(label) + (menu ? sz(12) : 0));
      }
      w = pad + bw + sz(4) + sz(24) + lw + sz(8) + pad;
      ctx.fillText('Markdown', x + (w - tw('Markdown')) / 2, y(172));
    }
    ctx.fillStyle = theme.sep; ctx.fillRect(Math.round(x + w - k), y(84), k, sz(90));
    return w;
  }
  const seg = (ctx, sx, sw, dx) => ctx.drawImage(ribbon, sx, Y0, sw, H, dx, 0, sw, H);
  for (const dir of DIRS) {
    for (const collapsed of [false, true]) {
      // The real ribbon: Clipboard group, a gap, Editing to Editor, our group where Word puts it, the end.
      const c = document.createElement('canvas'); c.width = 1100; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, H);
      seg(ctx, 12, 103, 0);  // from just before the panel's left border, not the window's edge
      ctx.fillStyle = '#8a8a8a'; ctx.font = font(1); ctx.fillText('…', 114, 54);
      seg(ctx, 1264, 358, 134);
      const x = 134 + 358;
      const w = group(ctx, x, dir, THEMES[0], 1, collapsed);
      seg(ctx, 1737, 133, Math.round(x + w));
      const total = Math.round(x + w + 133);
      const t = document.createElement('canvas'); t.width = total; t.height = H;
      t.getContext('2d').drawImage(c, 0, 0);
      out['ribbon/' + dir + (collapsed ? '-collapsed' : '') + '.png'] = t.toDataURL('image/png');
    }
    // Our group alone, on each theme, at 100 %; and at 150 and 200 % on the light ground.
    const runs = THEMES.map((th) => [th, 1]).concat([[THEMES[0], 1.5], [THEMES[0], 2]]);
    for (const [th, k] of runs) {
      const c = document.createElement('canvas'); c.width = 400 * k; c.height = H * k;
      const ctx = c.getContext('2d');
      ctx.fillStyle = th.panel; ctx.fillRect(0, 0, c.width, c.height);
      const w = group(ctx, 8 * k, dir, th, k, false);
      const w2 = group(ctx, 8 * k + w + 12 * k, dir, th, k, true);
      const t = document.createElement('canvas'); t.width = Math.round(8 * k + w + 12 * k + w2 + 8 * k); t.height = c.height;
      t.getContext('2d').drawImage(c, 0, 0);
      out['group/' + dir + '-' + th.id + '-' + Math.round(k * 100) + '.png'] = t.toDataURL('image/png');
    }
  }
  document.getElementById('out').textContent = JSON.stringify(out);
})().catch((e) => { document.getElementById('out').textContent = 'ERROR ' + e; });
</script></body></html>`;

/** Pixel size of a PNG data URL, read from its IHDR chunk. */
function pngSize(url) {
  const b = Buffer.from(url.slice(url.indexOf(',') + 1, url.indexOf(',') + 64), 'base64');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

/** The review sheet: one static HTML file, images inlined, each at its own pixel size. */
function sheet(files) {
  const im = (name, alt, cls = '') => {
    const [w, h] = pngSize(files[name]);
    return `<img src="${files[name]}" width="${w}" height="${h}" alt="${alt}"${cls ? ` class="${cls}"` : ''}>`;
  };
  const zoom = (name, alt, k) => {
    const [w, h] = pngSize(files[name]);
    return `<img src="${files[name]}" width="${w * k}" height="${h * k}" alt="${alt}" class="px">`;
  };
  const dirs = DIRECTIONS.map((d) => `
  <section class="band dir" id="dir-${d.id}">
    <h2>${d.title}</h2>
    <p>${d.pitch}</p>
    <div class="scroll"><figure>${im(`ribbon/${d.id}.png`, `Ruban de Word avec le groupe Markdown, direction ${d.id}`)}
      <figcaption>Le groupe, à la fin de l’Accueil, là où Word met celui d’un add-in.</figcaption></figure></div>
    <div class="scroll"><figure>${im(`ribbon/${d.id}-collapsed.png`, `Ruban de Word, groupe Markdown replié, direction ${d.id}`)}
      <figcaption>Fenêtre étroite : Word replie le groupe en un bouton qui porte l’icône de l’add-in.</figcaption></figure></div>
    <h3>Sur les autres thèmes de Word</h3>
    <div class="themes">${THEMES.slice(1).map((t) => `<figure>${im(`group/${d.id}-${t.id}-100.png`, `${t.name}, direction ${d.id}`)}<figcaption>${t.name}</figcaption></figure>`).join('')}</div>
    <h3>À 150 et 200 %</h3>
    <div class="scroll themes">${[150, 200].map((k) => `<figure>${im(`group/${d.id}-light-${k}.png`, `${k} %, direction ${d.id}`, 'native')}<figcaption>${k} %</figcaption></figure>`).join('')}</div>
    <h3>Taille par taille</h3>
    <div class="scroll"><table class="sizes">
      <thead><tr><th>Icône</th>${SIZES.map((s) => `<th>${s}</th>`).join('')}<th>16 × 4</th><th>32 × 2</th></tr></thead>
      <tbody>${COMMANDS.map((c) => `<tr><th scope="row">${c.label}</th>${SIZES.map((s) => `<td>${im(`icons/${d.id}-${c.id}-${s}.png`, `${c.label}, ${s} px`, 'native')}</td>`).join('')}<td class="dark">${zoom(`icons/${d.id}-${c.id}-16.png`, `${c.label}, 16 px agrandi`, 4)}</td><td>${zoom(`icons/${d.id}-${c.id}-32.png`, `${c.label}, 32 px agrandi`, 2)}</td></tr>`).join('')}</tbody>
    </table></div>
  </section>`).join('');
  const blind = DIRECTIONS.map((d) => `<div class="blind"><span>${d.id}</span>${COMMANDS.slice(1).map((c, i) => `<figure>${im(`icons/${d.id}-${c.id}-16.png`, `icône ${i + 1}`, 'native')}<figcaption>${i + 1}</figcaption></figure>`).join('')}</div>`).join('');
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Icônes de l’add-in Word</title>
<style>
/* VOICE work: a design review the maintainer decides from
   IDEA a printed proof sheet, icons at true size next to Word's own
   PICTURE the real Word ribbon with our group placed where Word puts it
   COLOUR white ground, near-black ink, the project's violet for marks only
   TYPE Segoe UI / system sans, the ribbon's own face
   LAYOUT one column of bands; images keep their pixels, wide ones scroll */
:root{color-scheme:light dark;--bg:light-dark(#ffffff,#18171c);--ink:light-dark(#1b1a1f,#ecebf2);--mute:light-dark(#5d5b66,#a9a7b4);--rule:light-dark(#e4e2ea,#34323c);--violet:light-dark(#5a3fd6,#b3a2ff);--tile:#ffffff}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Segoe UI",system-ui,-apple-system,sans-serif;overflow-x:clip}
.band{padding:clamp(24px,4vw,48px) max(5vw,16px);max-width:1240px;margin:0 auto}
.dir{border-top:1px solid var(--rule)}
h1{font-size:clamp(32px,5vw,44px);line-height:1.05;letter-spacing:-.02em;margin:0 0 12px;text-wrap:balance}
h2{font-size:26px;line-height:1.15;margin:0 0 4px}
h3{font-size:17px;margin:28px 0 10px}
p{max-width:68ch;margin:0 0 12px}
.lead{font-size:18px}
.mute,figcaption{color:var(--mute);font-size:14px}
figure{margin:0 0 16px}
figure img{display:block;border:1px solid var(--rule)}
.scroll{overflow-x:auto;padding-bottom:4px}
img.native,img.px{image-rendering:pixelated}
.themes{display:flex;flex-wrap:wrap;gap:16px}
.sizes{border-collapse:collapse;background:var(--tile);color:#1b1a1f}
.sizes th,.sizes td{padding:8px 12px;border-bottom:1px solid #e4e2ea;text-align:center;vertical-align:middle}
.sizes th[scope=row]{text-align:left;font-weight:500;white-space:nowrap}
.sizes thead th{font-weight:600;font-size:13px;color:#5d5b66}
.sizes td.dark{background:#292929}
.sizes img{display:inline-block;border:0;vertical-align:middle}
.blind{display:flex;align-items:center;gap:18px;flex-wrap:wrap;padding:10px 14px;background:var(--tile);color:#1b1a1f;border:1px solid var(--rule);margin-bottom:10px;width:fit-content}
.blind span{font-weight:700;width:1.5em}
.blind figure{margin:0;text-align:center}.blind figure img{border:0;margin:0 auto}.blind figcaption{font-size:13px;color:#5d5b66}
ul{padding-left:1.2em;max-width:68ch}li{margin-bottom:6px}
details{max-width:68ch}summary{cursor:pointer;color:var(--violet);font-weight:600;min-height:44px;display:flex;align-items:center}
nav{display:flex;flex-wrap:wrap;gap:8px 20px}nav a{color:var(--violet);font-weight:600}
</style></head><body>
<header class="band">
  <h1>Icônes de l’add-in Word : trois directions</h1>
  <p class="lead">Je recommande <strong>A</strong> : on reconnaît l’action sans lire, et le losange montre que les icônes vont ensemble. B ne se devine pas à 16 px. C met du texte dans l’icône, ce que la charte de Microsoft exclut.</p>
  <p>Ton choix : une lettre, plus ce que tu changerais. On ne retravaille ensuite que cette direction : maîtres à part pour 20-24 et 40-96 px, puis vérification dans Word, en thème Couleur et Noir, à 100 et 150 %.</p>
  <nav>${DIRECTIONS.map((d) => `<a href="#dir-${d.id}">Direction ${d.id}</a>`).join('')}<a href="#blind">Test sans libellé</a><a href="#method">Comment c’est fait</a></nav>
</header>
${dirs}
<section class="band dir" id="blind">
  <h2>Test sans libellé</h2>
  <p>Les cinq commandes à 16 px, sans texte. Pour chaque direction : devines-tu l’action de 1 à 5 ?</p>
  ${blind}
  <details><summary>Réponses</summary><p>1 Coller du Markdown · 2 Fichier .md · 3 Ouvrir un fichier .md · 4 Insérer un fichier .md · 5 Réglages.</p></details>
</section>
<section class="band dir" id="method">
  <h2>Comment c’est fait</h2>
  <ul>
    <li><strong>Ruban :</strong> vraie capture de Word à 100 %, thème Couleur, document vide. Le groupe d’un add-in tiers installé a été remplacé par le nôtre, à la même place. Les libellés sont en Segoe UI 12 px, comme ceux de Word.</li>
    <li><strong>Autres thèmes :</strong> fonds de Word approchés, notre groupe seul. Je n’ai pas changé le thème de ton Word, parce que ce réglage suit ton compte Microsoft sur tous tes postes. Le vrai contrôle se fait dans Word, après le choix.</li>
    <li><strong>Tailles :</strong> 16 px vient de son propre maître ; 24, 32, 48 et 64 px viennent du maître de 32 px. 24 et 48 sont donc un peu flous : ils auront leurs propres maîtres dans la direction choisie.</li>
    <li><strong>Écran :</strong> sur un écran à 150 ou 200 %, ton navigateur agrandit les images de cette page. La section « À 150 et 200 % » montre ce que Word affiche vraiment sur ces écrans.</li>
    <li><strong>Charte suivie :</strong> trait de 1 px jusqu’à 32 px, deux éléments au plus (sujet, pastille en bas à droite), découpe de l’épaisseur du trait, aplats sans dégradé, pas de texte (sauf C). Dessins à nous (CC0), aucun fichier d’icône de Microsoft repris.</li>
  </ul>
</section>
</body></html>`;
}

const work = mkdtempSync(join(tmpdir(), 'icon-sheet-'));
try {
  const htmlPath = join(work, 'raster.html');
  writeFileSync(htmlPath, page);
  const { stdout } = await promisify(execFile)(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(work, 'profile')}`,
    '--virtual-time-budget=20000', '--dump-dom', pathToFileURL(htmlPath).href,
  ], { maxBuffer: 256 * 1024 * 1024 });
  const m = stdout.match(/<pre id="out">([\s\S]*?)<\/pre>/);
  const text = m ? m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '';
  if (!text.startsWith('{')) throw new Error(`rasterising failed: ${text.slice(0, 300) || 'no output'}`);
  const files = JSON.parse(text);
  for (const [name, url] of Object.entries(files)) {
    const file = join(outDir, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  }
  for (const d of DIRECTIONS) {
    for (const s of [16, 32]) {
      for (const c of COMMANDS) {
        const file = join(outDir, 'svg', `${d.id}-${c.id}-${s}.svg`);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, d.icons[s][c.id]);
      }
    }
  }
  writeFileSync(join(outDir, 'index.html'), sheet(files));
  console.log(`${Object.keys(files).length} PNG and index.html written to ${outDir}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
