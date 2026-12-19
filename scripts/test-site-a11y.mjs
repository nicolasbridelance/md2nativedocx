#!/usr/bin/env node
/**
 * The site's accessibility pass (audit-site-2026-12 §4.3 point 12), in a browser this script starts (its own
 * profile, headless, driven through the DevTools protocol; nothing goes through the person's screen). On the
 * built site (`packages/web/dist`, from `npm run build:site -w packages/web`), served by this script:
 *   - keyboard, on the home page in French and in Arabic: the converter starts folded and Convert a document,
 *     pressed with Enter, unfolds it with the focus in the editor; Tab reaches every control and comes back to the
 *     start (no trap), each stop shows its focus; the skip link moves the focus into <main>; the format is
 *     chosen with the arrows; Download and Copy for Word, pressed with Enter, keep the focus once done; Escape
 *     closes the language menu and gives the focus back to it; a showcase's Try it loads its example and format;
 *   - zoom: every page at 200 % (640 px shown at scale 2) and at 320 px (400 %) scrolls only vertically;
 *   - what a screen reader is given (the browser's accessibility tree, which NVDA reads): on every page a
 *     language, one h1, a main landmark, no control without a name; on the home page short checkbox names
 *     with their description apart, and no "down arrow" read in the download button;
 *   - Windows high contrast (forced colours emulated, dark and light): the download button keeps an outline,
 *     the view and the format chosen stand out, the editor shows its focus.
 * Screenshots in forced colours are written for review (`--shots <folder>`, default a temporary folder, printed).
 *
 * What it cannot do: listen to NVDA itself (speech, reading order in browse mode) and Windows' own contrast
 * themes. Those stay a manual pass, described in TESTING.md. Needs Edge or Chrome; skips with exit 0 otherwise,
 * same convention as test:visual. Manual, not in CI.
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.lua': 'text/plain; charset=utf-8', '.docx': 'application/octet-stream', '.odt': 'application/octet-stream' };

/** Tabs sharing the checks made on every page: enough to bring them under a minute, few enough for a busy machine. */
const TABS = 4;

let failures = 0;
function check(ok, what) {
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok ' : '  FAIL'} ${what}`);
}

async function main() {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
  const dist = join(repoRoot, 'packages', 'web', 'dist');
  const shotsArg = process.argv.indexOf('--shots');
  const shots = shotsArg !== -1 ? process.argv[shotsArg + 1] : mkdtempSync(join(tmpdir(), 'site-a11y-shots-'));
  mkdirSync(shots, { recursive: true });

  const browser = findBrowser();
  if (!browser) return console.log('test:site-a11y skipped: neither Edge nor Chrome found.');
  if (!existsSync(join(dist, 'index.html'))) return console.log('test:site-a11y skipped: no built site; run npm run build:site -w packages/web first.');

  const pages = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name === 'index.html') pages.push('/' + relative(dist, dir).split(sep).filter(Boolean).map((p) => p + '/').join(''));
    }
  };
  walk(dist);
  pages.sort();

  // The built site, served read-only from dist/: a path that resolves outside it is refused.
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    let file = resolve(dist, '.' + path);
    if (file !== dist && !file.startsWith(dist + sep)) return res.writeHead(403).end();
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const site = `http://127.0.0.1:${/** @type {import('node:net').AddressInfo} */ (server.address()).port}`;

  const profile = mkdtempSync(join(tmpdir(), 'site-a11y-browser-'));
  const downloads = mkdtempSync(join(tmpdir(), 'site-a11y-downloads-'));
  const child = spawn(browser, [`--user-data-dir=${profile}`, '--headless=new', '--remote-debugging-port=0', '--no-first-run', '--lang=fr-FR', 'about:blank'], { stdio: 'ignore' });
  /** @type {Awaited<ReturnType<typeof connect>> | undefined} */
  let cdp;
  try {
    const port = await debuggingPort(profile);
    cdp = await connect(port);
    await preparePage(cdp);
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    await cdp.send('Browser.grantPermissions', { origin: site, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
    const desktop = (tab = cdp) => tab.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

    for (const home of ['/fr/', '/ar/']) {
      console.log(`keyboard ${home}`);
      await desktop();
      // Each home page from its own example: the draft is shared by the home pages of every language.
      await cdp.send('Storage.clearDataForOrigin', { origin: site, storageTypes: 'local_storage' });
      await cdp.goto(site + home);
      await keyboardPass(cdp, site + home, home === '/fr/');
    }

    // The checks made on every page, one page at a time in each of a few tabs: none of them needs the focus.
    const tabs = [cdp];
    while (tabs.length < TABS) {
      const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
      const tab = await connect(port, targetId);
      await preparePage(tab);
      tabs.push(tab);
    }
    /** Runs `visit` on every page, and gives its results in the order of `pages`. */
    const everyPage = async (visit) => {
      const results = new Array(pages.length);
      let next = 0;
      await Promise.all(tabs.map(async (tab) => {
        while (next < pages.length) {
          const i = next++;
          await tab.goto(site + pages[i]);
          results[i] = await visit(tab, pages[i]);
        }
      }));
      return results.flat();
    };

    console.log('zoom 200 % and 320 px, every page');
    for (const [width, scale, label] of [[640, 2, '200 %'], [320, 1, '320 px']]) {
      for (const tab of tabs) await tab.send('Emulation.setDeviceMetricsOverride', { width: Number(width), height: 800, deviceScaleFactor: Number(scale), mobile: false });
      const wide = await everyPage(async (tab, page) => {
        const extra = await tab.eval('document.documentElement.scrollWidth - document.documentElement.clientWidth');
        // Which element reaches past the page, to say where to look.
        const culprit = extra > 0 ? await tab.eval(`(() => { const w = document.documentElement.clientWidth; const out = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > w + 0.5 || r.left < -0.5); }); const e = out[out.length - 1]; return e ? e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ').join('.') : '') : '?'; })()`) : '';
        return extra > 0 ? [`${page} (+${extra} px, ${culprit})`] : [];
      });
      check(wide.length === 0, `${label}: ${pages.length - wide.length}/${pages.length} pages without horizontal scroll${wide.length ? ': ' + wide.slice(0, 5).join(', ') : ''}`);
    }

    console.log('accessibility tree, every page');
    for (const tab of tabs) await desktop(tab);
    const treeIssues = await everyPage(async (tab, page) => (await treeProblems(tab)).map((p) => `${page}: ${p}`));
    for (const tab of tabs.slice(1)) tab.close();
    check(treeIssues.length === 0, `language, one h1, main landmark, named controls${treeIssues.length ? ': ' + treeIssues.slice(0, 8).join('; ') : ''}`);

    for (const scheme of ['dark', 'light']) {
      console.log(`forced colours (${scheme})`);
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }, { name: 'prefers-color-scheme', value: scheme }] });
      await cdp.goto(site + '/fr/');
      await forcedColorsPass(cdp, join(shots, `forced-colors-${scheme}.png`));
    }
    await cdp.send('Emulation.setEmulatedMedia', { features: [] });
  } finally {
    // On Windows msedge.exe hands over to a browser process with another id, which child.kill() misses and which
    // keeps the profile locked: the browser is asked to close itself, child.kill() stays for a browser that
    // never answered. The answer may never come (the browser can drop the socket first), hence the 2 s bound.
    if (cdp) await Promise.race([cdp.send('Browser.close').catch(() => { /* already gone: child.kill() below */ }), sleep(2000)]);
    cdp?.close();
    child.kill();
    server.close();
    await new Promise((ok) => setTimeout(ok, 500));
    // Closing, the browser's processes let go of the profile over a second or two: retried for up to ~15 s.
    for (const dir of [profile, downloads]) rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }
  console.log(`screenshots: ${shots}`);
  console.log(failures === 0 ? 'test:site-a11y: all checks passed.' : `test:site-a11y: ${failures} check(s) failed.`);
  process.exitCode = failures === 0 ? 0 : 1;
}

/** Where the focus is and whether it shows (an outline, the editor's panel, the preview's mark). */
const FOCUS = `(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const cs = getComputedStyle(el);
  const shown = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0)
    // the editor shows its focus by its panel's border (styles.css), measured at rest before the round
    || (el.tagName === 'TEXTAREA' && getComputedStyle(el.closest('.editor-panel')).borderTopColor !== window.__panelAtRest)
    || (el.tagName === 'IFRAME' && 'focused' in el.dataset);
  return { key: el.tagName + '#' + el.id + '|' + (el.textContent || el.value || '').trim().slice(0, 30), id: el.id, tag: el.tagName, shown };
})()`;

/** On the home page, the converter folded under the heading, unfolded as a keyboard user would: Enter on its button. */
async function unfoldWithKeyboard(cdp) {
  if (!(await cdp.eval(`!!document.querySelector('.layout.fold')`))) return;
  check((await cdp.eval(`getComputedStyle(document.querySelector('.layout.fold')).display`)) === 'none', 'the converter starts folded under the heading');
  await cdp.eval(`document.querySelector('a[data-open="convert"]').focus()`);
  await cdp.key('Enter');
  await sleep(400);
  check(
    (await cdp.eval(`document.querySelector('.layout.fold').classList.contains('open') && document.activeElement.id === 'markdown' && document.querySelector('a[data-open="convert"]').getAttribute('aria-expanded') === 'true'`)),
    'Convert a document, pressed with Enter, unfolds the converter and puts the focus in the editor',
  );
}

async function keyboardPass(cdp, url, full) {
  await unfoldWithKeyboard(cdp);
  // The panel's border at rest: measured with the focus out of the editor, where unfolding put it.
  await cdp.eval(`document.activeElement.blur(); window.__panelAtRest = getComputedStyle(document.querySelector('.editor-panel')).borderTopColor`);
  const stops = [];
  let wrapped = false;
  for (let i = 0; i < 150 && !wrapped; i++) {
    await cdp.key('Tab');
    const focus = await cdp.eval(FOCUS);
    if (!focus) continue;
    if (stops.length > 0 && focus.key === stops[0].key) wrapped = true;
    else stops.push(focus);
  }
  check(wrapped, `Tab goes round the page and back to the start (${stops.length} stops)`);
  const unseen = stops.filter((s) => !s.shown).map((s) => s.key);
  check(unseen.length === 0, `every stop shows its focus${unseen.length ? ': not ' + unseen.join(', ') : ''}`);
  const ids = new Set(stops.map((s) => s.id));
  const missing = ['markdown', 'download-button', 'copy-button', 'opt-lang'].filter((id) => !ids.has(id));
  if (!stops.some((s) => s.tag === 'INPUT' && !s.id)) missing.push('a format');
  check(missing.length === 0, `the editor, a format, download, copy and the options are reached${missing.length ? ': not ' + missing.join(', ') : ''}`);
  if (!full) return;

  // Loaded again: after blur() the browser would go on from where the focus was, not from the top.
  await cdp.goto(url);
  await cdp.key('Tab');
  await cdp.key('Enter');
  check((await cdp.eval('document.activeElement.id')) === 'main', 'the skip link moves the focus into <main>');
  await unfoldWithKeyboard(cdp);

  await cdp.eval(`document.querySelector('.formats input:checked').focus()`);
  await cdp.key('ArrowRight');
  check((await cdp.eval(`document.querySelector('.formats input:checked').value`)) === 'pptx', 'the arrows choose the format');
  await cdp.key('ArrowLeft');

  for (const id of ['download-button', 'copy-button']) {
    await cdp.eval(`document.getElementById('${id}').focus()`);
    await cdp.key('Enter');
    for (let i = 0; i < 120 && (await cdp.eval(`document.getElementById('${id}').getAttribute('aria-disabled') === 'true'`)); i++) await sleep(500);
    await sleep(500);
    check((await cdp.eval('document.activeElement.id')) === id, `${id}: the focus stays on it once the document is ready`);
  }

  // The showcase's tabs: the arrow keys move between them and show their feature alone, Home goes back to the first.
  await cdp.eval(`document.getElementById('tab-smartart').focus()`);
  await cdp.key('ArrowRight');
  const moved = await cdp.eval(`({ focus: document.activeElement.id, selected: document.activeElement.getAttribute('aria-selected'), shown: !document.getElementById('feature-charts').hidden, hidden: document.getElementById('feature-smartart').hidden })`);
  await cdp.key('Home');
  const home = await cdp.eval(`document.activeElement.id`);
  check(moved.focus === 'tab-charts' && moved.selected === 'true' && moved.shown && moved.hidden && home === 'tab-smartart',
    `the showcase's tabs follow the arrow keys and Home${moved.focus === 'tab-charts' ? '' : `: focus on ${moved.focus}`}`);

  // A showcase's Try it, in its tab: its example in the editor, its format chosen (PowerPoint), then Word again.
  const tried = async (id) => {
    await cdp.eval(`document.getElementById('tab-${id}').click()`);
    await cdp.eval(`document.querySelector('a[data-try="${id}"]').focus()`);
    await cdp.key('Enter');
    await sleep(300);
    return cdp.eval(`({ format: document.querySelector('.formats input:checked').value, text: document.getElementById('markdown').value, focus: document.activeElement.id })`);
  };
  const deck = await tried('pptx');
  const smartArt = await tried('smartart');
  check(deck.format === 'pptx' && /flowchart|sequenceDiagram/.test(deck.text) && smartArt.format === 'docx' && smartArt.text !== deck.text && smartArt.focus === 'markdown',
    `Try it loads its example and its format, the focus in the editor${deck.format === 'pptx' && smartArt.format === 'docx' ? '' : `: got ${deck.format} then ${smartArt.format}, focus ${smartArt.focus}`}`);

  await cdp.eval(`document.querySelector('#lang-menu summary').focus()`);
  await cdp.key('Enter');
  const opened = await cdp.eval(`document.getElementById('lang-menu').open`);
  await cdp.key('Tab');
  await cdp.key('Escape');
  check(opened && !(await cdp.eval(`document.getElementById('lang-menu').open`)) && (await cdp.eval(`document.activeElement.tagName`)) === 'SUMMARY', 'the language menu opens with Enter, closes with Escape, focus back on it');
}

async function treeProblems(cdp) {
  const problems = [];
  // The home page's converter, folded, is rightly out of the tree: unfolded first, as its button does.
  await cdp.eval(`document.querySelector('a[data-open="convert"]')?.click()`);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const role = (n) => n.role?.value;
  const name = (n) => String(n.name?.value ?? '').trim();
  const live = nodes.filter((n) => !n.ignored);
  if (!(await cdp.eval('document.documentElement.lang'))) problems.push('no lang');
  const h1 = live.filter((n) => role(n) === 'heading' && n.properties?.find((p) => p.name === 'level')?.value.value === 1).length;
  if (h1 !== 1) problems.push(`${h1} h1`);
  if (!live.some((n) => role(n) === 'main')) problems.push('no main landmark');
  for (const n of live) {
    if (/^(button|link|textbox|checkbox|radio|combobox|DisclosureTriangle)$/.test(role(n)) && !name(n)) problems.push(`${role(n)} without a name`);
    if (role(n) === 'image' && !name(n)) problems.push('image without alt');
  }
  if (await cdp.eval(`!!document.getElementById('download-button')`)) {
    // The button itself, whatever it says ("Download as Word (.docx)", "Save as PDF"…): its node in the tree.
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#download-button' });
    const { node } = await cdp.send('DOM.describeNode', { nodeId });
    const download = live.find((n) => role(n) === 'button' && n.backendDOMNodeId === node.backendNodeId);
    if (!download || !/^\p{L}/u.test(name(download))) problems.push(`download button read as "${download ? name(download) : '?'}"`);
    for (const n of live.filter((n) => role(n) === 'checkbox')) if (!n.description?.value || name(n).length > 60) problems.push(`checkbox "${name(n).slice(0, 30)}…": name and description not apart`);
  }
  return problems;
}

async function forcedColorsPass(cdp, shot) {
  check(await cdp.eval(`matchMedia('(forced-colors: active)').matches`), 'forced colours active');
  await cdp.eval(`document.querySelector('a[data-open="convert"]')?.click()`);
  check(await cdp.eval(`(() => { const s = getComputedStyle(document.getElementById('download-button')); return s.borderTopStyle !== 'none' && parseFloat(s.borderTopWidth) > 0; })()`), 'the download button keeps an outline');
  const differs = (chosen, other) => `getComputedStyle(document.querySelector('${chosen}')).backgroundColor !== getComputedStyle(document.querySelector('${other}')).backgroundColor`;
  check(await cdp.eval(differs('.view-switch [aria-pressed="true"]', '.view-switch [aria-pressed="false"]:not([hidden])')), 'the view chosen stands out');
  check(await cdp.eval(differs('.formats input:checked + span', '.formats input:not(:checked) + span')), 'the format chosen stands out without the focus');
  await cdp.eval(`document.getElementById('load-example').focus()`);
  await cdp.key('Tab');
  await cdp.key('Tab');
  const editor = await cdp.eval(`(() => { const e = document.activeElement; return e.id === 'markdown' && getComputedStyle(e).outlineStyle !== 'none'; })()`);
  check(editor, 'the editor shows its focus');
  const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(shot, Buffer.from(r.data, 'base64'));
}

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

function findBrowser() {
  const candidates =
    process.platform === 'win32'
      ? ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe']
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
    await sleep(100);
  }
  throw new Error('the browser did not open its debugging port');
}

/** What every tab needs before it opens a page. */
async function preparePage(tab) {
  await tab.send('Page.enable');
  await tab.send('Network.enable');
  await tab.send('Network.setCacheDisabled', { cacheDisabled: true });
  await tab.send('Accessibility.enable');
}

/** One page target (the first, or `targetId`), driven through the DevTools protocol, with trusted key presses. */
async function connect(port, targetId) {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const ws = new WebSocket(targets.find((t) => t.type === 'page' && (!targetId || t.id === targetId)).webSocketDebuggerUrl);
  await new Promise((ok, ko) => {
    ws.onopen = ok;
    ws.onerror = ko;
  });
  let id = 0;
  const pending = new Map();
  const loads = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      const { ok, ko } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) ko(new Error(msg.error.message));
      else ok(msg.result);
    } else if (msg.method === 'Page.loadEventFired') loads.splice(0).forEach((ok) => ok());
  };
  const send = (method, params = {}) =>
    new Promise((ok, ko) => {
      const n = ++id;
      pending.set(n, { ok, ko });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`in the page: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result.value;
  };
  const KEYS = { Tab: 9, Enter: 13, Escape: 27, ArrowLeft: 37, ArrowRight: 39 };
  return {
    send,
    eval: evaluate,
    async goto(url) {
      const loaded = new Promise((ok) => loads.push(ok));
      await send('Page.navigate', { url });
      await loaded;
      await evaluate('document.fonts.ready.then(() => 1)');
      await sleep(300);
    },
    async key(key) {
      const base = { key, code: key, windowsVirtualKeyCode: KEYS[key] };
      await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(key === 'Enter' ? { text: '\r' } : {}) });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
      await sleep(120);
    },
    close: () => ws.close(),
  };
}

// Node 20 has WebSocket behind a flag; run again with it rather than add a dependency.
if (typeof WebSocket === 'undefined') {
  const again = spawn(process.execPath, ['--experimental-websocket', fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: 'inherit' });
  again.on('exit', (code) => process.exit(code ?? 1));
} else {
  await main();
}
