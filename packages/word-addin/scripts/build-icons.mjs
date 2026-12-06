#!/usr/bin/env node
/**
 * Writes the add-in's icons from their masters (assets/icons/icons.mjs, UX_SPEC §2.12, D9):
 *
 *   - assets/icons/ribbon/<command>-<size>.png: style C at every ribbon size, for the manifest;
 *   - assets/icons/pane/<style>-<command>-<16|32>.svg: styles A, B and C for the pane, shown at 1x and 2x;
 *   - assets/icons/pane/mark-<markdown|document>-<16|32>.svg: the two ends of a direction in the pane's titles.
 *
 * Both are committed: the build copies them, it does not redraw them. The ribbon images' URLs in
 * manifest.xml are stamped with their new version (icon-urls.mjs). Run again after a change to the
 * masters, and look at the result first:
 *
 *   node packages/word-addin/scripts/build-icons.mjs [--preview <file.png>]
 *
 * `--preview` also writes one sheet with every ribbon icon at its real size and enlarged 4x without
 * smoothing, on a light and a dark ground, to judge the pixels.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMMANDS, DIRECTIONS, PANE_MARKS, RIBBON_SIZES } from '../assets/icons/icons.mjs';
import { dataUrlBytes, runInChrome } from './headless-canvas.mjs';
import { stampManifest } from './icon-urls.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const iconsDir = join(here, '..', 'assets', 'icons');
const args = process.argv.slice(2);
const previewAt = args.includes('--preview') ? resolve(args[args.indexOf('--preview') + 1]) : null;

const ribbon = DIRECTIONS.find((d) => d.id === 'C');
const jobs = {};
for (const c of COMMANDS) for (const s of RIBBON_SIZES) jobs[`${c.id}-${s}`] = { svg: ribbon.icons[s][c.id], size: s };

const files = await runInChrome(`
const JOBS = ${JSON.stringify(jobs)};
const COMMANDS = ${JSON.stringify(COMMANDS.map((c) => c.label))};
const IDS = ${JSON.stringify(COMMANDS.map((c) => c.id))};
const SIZES = ${JSON.stringify(RIBBON_SIZES)};
const PREVIEW = ${previewAt ? 'true' : 'false'};
(async () => {
  const out = {};
  for (const [k, v] of Object.entries(JOBS)) out[k] = await png(v.svg, v.size);
  if (PREVIEW) {
    // One row per command; per size, the icon at 1x then enlarged 4x, on light and dark grounds.
    const Z = 4, gap = 12, label = 170;
    const colW = SIZES.map((s) => s + 6 + s * Z);
    const rowH = Math.max(...SIZES) * Z + gap;
    const width = label + colW.reduce((a, b) => a + b + gap, 0);
    const c = document.createElement('canvas'); c.width = width; c.height = 30 + rowH * IDS.length * 2;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.font = '13px "Segoe UI", sans-serif'; ctx.fillStyle = '#242424';
    let x = label; SIZES.forEach((s, i) => { ctx.fillText(s + ' px', x, 18); x += colW[i] + gap; });
    let y = 30;
    for (const ground of ['#ffffff', '#292929']) {
      for (let r = 0; r < IDS.length; r++) {
        ctx.fillStyle = ground; ctx.fillRect(0, y, c.width, rowH);
        ctx.fillStyle = ground === '#ffffff' ? '#242424' : '#f0f0f0';
        ctx.fillText(COMMANDS[r], 8, y + 20);
        let x = label;
        for (let i = 0; i < SIZES.length; i++) {
          const s = SIZES[i];
          const im = await load(out[IDS[r] + '-' + s]);
          ctx.drawImage(im, x, y + 4);
          ctx.drawImage(im, x + s + 6, y + 4, s * Z, s * Z);
          x += colW[i] + gap;
        }
        y += rowH;
      }
    }
    out.preview = c.toDataURL('image/png');
  }
  document.getElementById('out').textContent = JSON.stringify(out);
})().catch((e) => { document.getElementById('out').textContent = 'ERROR ' + e; });
`);

const ribbonDir = join(iconsDir, 'ribbon');
const paneDir = join(iconsDir, 'pane');
rmSync(ribbonDir, { recursive: true, force: true });
rmSync(paneDir, { recursive: true, force: true });
mkdirSync(ribbonDir, { recursive: true });
mkdirSync(paneDir, { recursive: true });
for (const [name, url] of Object.entries(files)) {
  if (name !== 'preview') writeFileSync(join(ribbonDir, `${name}.png`), dataUrlBytes(url));
}
for (const d of DIRECTIONS) {
  for (const s of [16, 32]) for (const c of COMMANDS) writeFileSync(join(paneDir, `${d.id}-${c.id}-${s}.svg`), d.icons[s][c.id]);
}
for (const [name, sizes] of Object.entries(PANE_MARKS)) {
  for (const s of [16, 32]) writeFileSync(join(paneDir, `mark-${name}-${s}.svg`), sizes[s]);
}
// New images need new URLs, or Office keeps showing the ones it cached (icon-urls.mjs).
stampManifest();
if (previewAt) {
  mkdirSync(dirname(previewAt), { recursive: true });
  writeFileSync(previewAt, dataUrlBytes(files.preview));
}
console.log(`ribbon: ${Object.keys(files).length - (previewAt ? 1 : 0)} PNG; pane: ${(DIRECTIONS.length * COMMANDS.length + Object.keys(PANE_MARKS).length) * 2} SVG${previewAt ? `; preview: ${previewAt}` : ''}`);
