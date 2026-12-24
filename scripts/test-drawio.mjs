#!/usr/bin/env node
/**
 * The `.drawio` output checked in real draw.io (ADR 0020, "Vérification"): the flowcharts, class, state, ER and sequence diagrams of
 * the visual corpus and the draw.io fixtures (`test-corpus/drawio/`) are converted by the real CLI, one file each, and each file
 * is opened in app.diagrams.net through draw.io's own open path, in a browser this script starts (its own
 * profile, headless, driven through the DevTools protocol). For every page it checks that:
 *   - draw.io kept every cell of the file (none dropped or merged on open);
 *   - every shape name is one draw.io knows (an unknown one silently becomes a rectangle);
 *   - every edge is attached at both ends, and follows when the shape at either end moves;
 *   - moving a container moves what it holds;
 *   - draw.io's own save of the page, reopened, still has every cell and every attachment;
 *   - no label became live HTML (an element other than the five this project writes: b, i, br, plus the
 *     div/span draw.io wraps labels in).
 * A screenshot of each page is written for review (`--shots <folder>`, default a temporary folder, printed).
 * `--only <text>` keeps the inputs whose name contains it; `.drawio` files given as arguments are checked as
 * they are instead of the corpus.
 *
 * Needs Edge or Chrome and network access to app.diagrams.net; skips with exit 0 otherwise, same convention
 * as test:visual. Manual, not in CI. The diagrams go to draw.io's page, which runs in the browser: no file is
 * sent to any server.
 */

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

async function main() {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
  const shotsArg = process.argv.indexOf('--shots');
  const only = process.argv.indexOf('--only');
  const shots = shotsArg !== -1 ? process.argv[shotsArg + 1] : mkdtempSync(join(tmpdir(), 'drawio-shots-'));
  mkdirSync(shots, { recursive: true });

  const browser = findBrowser();
  if (!browser) {
    console.log('test:drawio skipped: neither Edge nor Chrome found.');
    return;
  }
  try {
    const res = await fetch('https://app.diagrams.net/', { method: 'HEAD' });
    if (!res.ok) throw new Error(String(res.status));
  } catch (err) {
    console.log(`test:drawio skipped: app.diagrams.net unreachable (${err instanceof Error ? err.message : err}).`);
    return;
  }

  // `.drawio` files named on the command line are checked as they are (any file, not only this project's);
  // otherwise the inputs are the visual corpus's flowcharts, class, state, ER and sequence diagrams and the draw.io fixtures, converted by the CLI.
  const given = process.argv.slice(2).filter((a, i, all) => a.endsWith('.drawio') && all[i - 1] !== '--shots');
  const visual = join(repoRoot, 'test-corpus', 'visual', 'fixtures');
  const own = join(repoRoot, 'test-corpus', 'drawio');
  const inputs = [
    ...readdirSync(visual)
      .filter((f) => f.endsWith('.mmd'))
      .filter((f) => /^\s*(graph|flowchart|classDiagram|stateDiagram(-v2)?|erDiagram|sequenceDiagram|zenuml)\b/.test(readFileSync(join(visual, f), 'utf8').split('\n').find((l) => l.trim() && !l.trim().startsWith('%%')) ?? ''))
      .map((f) => join(visual, f)),
    ...readdirSync(own)
      .filter((f) => /\.(mmd|puml)$/.test(f))
      .map((f) => join(own, f)),
  ]
    .filter((path) => only === -1 || basename(path).includes(process.argv[only + 1] ?? ''))
    .sort();
  if (given.length > 0) inputs.splice(0, inputs.length, ...given);

  const work = mkdtempSync(join(tmpdir(), 'drawio-check-'));
  const profile = mkdtempSync(join(tmpdir(), 'drawio-browser-'));
  const child = spawn(
    browser,
    [`--user-data-dir=${profile}`, '--headless=new', '--remote-debugging-port=0', '--no-first-run', '--window-size=1400,1000', 'about:blank'],
    { stdio: 'ignore' },
  );
  let failures = 0;
  let pagesChecked = 0;
  try {
    const port = await debuggingPort(profile);
    const cdp = await connect(port);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    // Keep the editor instance draw.io creates: patched before its scripts run, read by the checks.
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source:
        'const t = setInterval(() => { if (window.EditorUi && EditorUi.prototype && !EditorUi.prototype.__kept) { ' +
        'const get = EditorUi.prototype.getCurrentFile; EditorUi.prototype.getCurrentFile = function () { window.__ui = this; return get.apply(this, arguments); }; ' +
        'EditorUi.prototype.__kept = true; clearInterval(t); } }, 5);',
    });
    await cdp.send('Page.navigate', { url: 'https://app.diagrams.net/?splash=0&ui=min&offline=1&lang=en&openInSameWin=1' });
    await waitFor(cdp, 'window.__ui && window.__ui.editor && window.__ui.editor.graph ? 1 : 0', 60000);
    await cdp.eval(CHECKS);

    for (const input of inputs) {
      const name = basename(input).replace(/\.\w+$/, '');
      const output = input.endsWith('.drawio') ? input : join(work, `${name}.drawio`);
      if (output !== input) {
        execFileSync(process.execPath, [join(repoRoot, 'packages', 'cli', 'bin', 'md2nativedocx.mjs'), input, '-o', output], {
          cwd: dirname(input),
          stdio: 'pipe',
        });
      }
      const xml = readFileSync(output, 'utf8');
      const report = JSON.parse(await cdp.eval(`window.__drawioCheck(${JSON.stringify(xml)}, ${JSON.stringify(name)})`, true));
      for (const page of report.pages) {
        pagesChecked += 1;
        await cdp.eval(`window.__drawioShowPage(${page.index})`, true);
        const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
        await cdp.eval('window.__drawioHidePage()');
        writeFileSync(join(shots, `${name}${report.pages.length > 1 ? `-${page.index + 1}` : ''}.png`), Buffer.from(shot.data, 'base64'));
        if (page.problems.length === 0) {
          console.log(`ok   ${name}: ${page.vertices} shapes, ${page.edges} edges, ${page.containers} containers`);
        } else {
          failures += page.problems.length;
          console.log(`FAIL ${name}:`);
          for (const p of page.problems) console.log(`     - ${p}`);
        }
      }
    }
    cdp.close();
  } finally {
    child.kill();
    // The browser may still hold its profile for a moment after the kill.
    await new Promise((ok) => setTimeout(ok, 500));
    rmSync(work, { recursive: true, force: true });
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      // Best effort: a profile still locked by the exiting browser stays in the temporary folder.
    }
  }
  console.log(`\n${pagesChecked} pages checked in draw.io, ${failures} problem${failures === 1 ? '' : 's'}. Screenshots: ${shots}`);
  process.exitCode = failures === 0 ? 0 : 1;
}

/** What runs inside draw.io's page: open a file through draw.io's own open path, then check each page. */
const CHECKS = String.raw`
window.__drawioCheck = async (xml, title) => {
  const ui = window.__ui;
  // The checks below move cells (and move them back): without this draw.io keeps the previous file open
  // and opens the next one elsewhere.
  const previous = ui.getCurrentFile();
  if (previous) previous.setModified(false);
  ui.openLocalFile(xml, title + '.drawio', true);
  for (let i = 0; i < 100 && (ui.getCurrentFile() === previous || !ui.getCurrentFile()); i++) await new Promise((ok) => setTimeout(ok, 100));
  if (ui.getCurrentFile() === previous) throw new Error('draw.io did not open ' + title);
  await new Promise((ok) => setTimeout(ok, 300));
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const expected = [...doc.querySelectorAll('diagram')].map((d) => d.querySelectorAll('mxCell').length);
  const pages = [];
  for (let index = 0; index < ui.pages.length; index++) {
    ui.selectPage(ui.pages[index]);
    await new Promise((ok) => setTimeout(ok, 150));
    pages.push(Object.assign({ index }, checkPage(ui, expected[index])));
  }
  return JSON.stringify({ pages });
};

// A page as draw.io itself renders it (its SVG export, labels included), alone in the window for a screenshot.
window.__drawioShowPage = async (index) => {
  const ui = window.__ui;
  ui.selectPage(ui.pages[index]);
  await new Promise((ok) => setTimeout(ok, 150));
  const svg = ui.editor.graph.getSvg('#ffffff', 1, 16);
  const overlay = document.createElement('div');
  overlay.id = '__shot';
  overlay.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:2147483647;display:flex;align-items:center;justify-content:center';
  svg.style.maxWidth = '100%';
  svg.style.maxHeight = '100%';
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.style.width = '100%';
  svg.style.height = '100%';
  overlay.appendChild(svg);
  document.body.appendChild(overlay);
  await new Promise((ok) => setTimeout(ok, 200));
  return '1';
};

window.__drawioHidePage = () => {
  const overlay = document.getElementById('__shot');
  if (overlay) overlay.remove();
  return '1';
};

function checkPage(ui, expectedCells) {
  const g = ui.editor.graph;
  const m = g.model;
  const problems = [];
  const cells = Object.values(m.cells);
  if (cells.length !== expectedCells) problems.push('draw.io has ' + cells.length + ' cells, the file ' + expectedCells);
  const vertices = cells.filter((c) => c.vertex);
  const edges = cells.filter((c) => c.edge);
  // A table's row is a container too, but its table puts it back where it belongs: the table is what is moved.
  const containers = vertices.filter((c) => g.isContainer(c) && !g.isTableRow(c));

  for (const v of vertices) {
    const shape = g.getCellStyle(v).shape;
    if (shape && !(mxCellRenderer.defaultShapes[shape] || mxStencilRegistry.getStencil(shape))) {
      problems.push('cell ' + v.id + ': draw.io does not know the shape "' + shape + '"');
    }
  }
  const ends = (e) => {
    const s = g.view.getState(e);
    const pts = s && s.absolutePoints;
    return pts && pts.length >= 2 && pts[0] && pts[pts.length - 1] ? [pts[0], pts[pts.length - 1]] : null;
  };
  // The middle of an edge's route: a loop must move whole, not only by its ends.
  const middle = (e) => {
    const pts = g.view.getState(e).absolutePoints.filter(Boolean);
    return { x: pts.reduce((sum, p) => sum + p.x, 0) / pts.length, y: pts.reduce((sum, p) => sum + p.y, 0) / pts.length };
  };
  for (const e of edges) {
    if (!e.source || !e.target) { problems.push('edge ' + e.id + ' is not attached at both ends'); continue; }
    if (!ends(e)) { problems.push('edge ' + e.id + ' has no drawn route'); continue; }
    // Move each end in turn: the edge's end on that side must follow, the other stay put.
    for (const [cell, at] of [[e.source, 0], [e.target, 1]]) {
      if (e.source === e.target && at === 1) continue;
      const before = ends(e);
      const middleBefore = middle(e);
      const top = topMovable(g, cell);
      g.moveCells([top], 37, 23);
      const after = ends(e);
      const middleAfter = after && middle(e);
      m.beginUpdate(); try { g.moveCells([top], -37, -23); } finally { m.endUpdate(); }
      if (!after) { problems.push('edge ' + e.id + ' lost its route when ' + cell.id + ' moved'); continue; }
      // On the page, not on the screen: draw.io opens a very large page zoomed out.
      const moved = Math.hypot(after[at].x - before[at].x, after[at].y - before[at].y) / g.view.scale;
      if (moved < 10) problems.push('edge ' + e.id + ' did not follow ' + cell.id + ' (end moved ' + moved.toFixed(1) + ' px)');
      if (e.source === e.target) {
        const dx = (middleAfter.x - middleBefore.x) / g.view.scale, dy = (middleAfter.y - middleBefore.y) / g.view.scale;
        if (Math.abs(dx - 37) > 2 || Math.abs(dy - 23) > 2) problems.push('loop ' + e.id + ' did not move whole with ' + cell.id + ' (' + dx.toFixed(1) + ', ' + dy.toFixed(1) + ')');
      }
    }
  }
  for (const c of containers) {
    const kids = m.getChildVertices(c);
    if (kids.length === 0) continue;
    const before = g.view.getState(kids[0]);
    const x0 = before.x, y0 = before.y;
    g.moveCells([c], 41, 29);
    const after = g.view.getState(kids[0]);
    const dx = (after.x - x0) / g.view.scale, dy = (after.y - y0) / g.view.scale;
    g.moveCells([c], -41, -29);
    if (Math.abs(dx - 41) > 1 || Math.abs(dy - 29) > 1) problems.push('container ' + c.id + ' did not carry ' + kids[0].id);
  }
  // draw.io's own save of the page, read back: nothing lost, nothing detached.
  const saved = mxUtils.getXml(new mxCodec().encode(m));
  const reread = new mxGraphModel();
  new mxCodec(mxUtils.parseXml(saved)).decode(mxUtils.parseXml(saved).documentElement, reread);
  const back = Object.values(reread.cells);
  if (back.length !== cells.length) problems.push('the saved page has ' + back.length + ' cells instead of ' + cells.length);
  if (back.filter((c) => c.edge && (!c.source || !c.target)).length > 0) problems.push('an edge came back detached after a save');
  // Labels: only the tags this project writes, inside the wrappers draw.io adds.
  const allowed = new Set(['DIV', 'SPAN', 'B', 'I', 'BR', 'FONT']);
  const live = [...g.container.querySelectorAll('foreignObject *')].filter((el) => !allowed.has(el.tagName.toUpperCase()));
  if (live.length > 0) problems.push('a label rendered live HTML: ' + [...new Set(live.map((el) => el.tagName))].join(', '));
  return { problems, vertices: vertices.length, edges: edges.length, containers: containers.length };
}

/** The cell to move to move "cell": a brace's closing half moves with its parent, so move that. */
function topMovable(g, cell) {
  const parent = cell.parent;
  return parent && parent.vertex && !g.isContainer(parent) ? parent : cell;
}
'1';
`;

function findBrowser() {
  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        ]
      : process.platform === 'darwin'
        ? ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
        : ['/usr/bin/microsoft-edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return candidates.find((path) => existsSync(path));
}

/** The port the browser chose (`--remote-debugging-port=0`), from the file it writes in its profile. */
async function debuggingPort(profile) {
  const file = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 200; i++) {
    if (existsSync(file)) {
      const port = Number(readFileSync(file, 'utf8').split('\n')[0]);
      if (port > 0) return port;
    }
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw new Error('the browser did not open its debugging port');
}

/** One page target, driven through the DevTools protocol. */
async function connect(port) {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, ko) => {
    ws.onopen = ok;
    ws.onerror = ko;
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      const { ok, ko } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) ko(new Error(msg.error.message));
      else ok(msg.result);
    }
  };
  const send = (method, params = {}) =>
    new Promise((ok, ko) => {
      const n = ++id;
      pending.set(n, { ok, ko });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  return {
    send,
    async eval(expression, awaitPromise = false) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`in draw.io: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
      return r.result.value;
    },
    close: () => ws.close(),
  };
}

async function waitFor(cdp, expression, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if ((await cdp.eval(expression)) === 1) return;
    await new Promise((ok) => setTimeout(ok, 250));
  }
  throw new Error(`draw.io did not load within ${ms / 1000} s`);
}

// Node 20 has WebSocket behind a flag; run again with it rather than add a dependency.
if (typeof WebSocket === 'undefined') {
  const again = spawn(process.execPath, ['--experimental-websocket', fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: 'inherit' });
  again.on('exit', (code) => process.exit(code ?? 1));
} else {
  await main();
}
