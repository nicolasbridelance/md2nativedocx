/**
 * A headless Edge or Chrome driven through the DevTools protocol, and the built site served to it: what
 * test-site-a11y.mjs and ui-judge.mjs share. No dependency; needs a global WebSocket (Node 22+, or
 * --experimental-websocket on Node 20).
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.lua': 'text/plain; charset=utf-8', '.docx': 'application/octet-stream', '.odt': 'application/octet-stream' };

/**
 * The built site, served read-only from `dist` on a free port: a path that resolves outside it is refused.
 * @param {string} dist
 * @param {Record<string, string>} [mounts] Other folders served under a path of the site, such as `/word`.
 */
export async function serveSite(dist, mounts = {}) {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    const mount = Object.keys(mounts).find((at) => path.startsWith(`${at}/`)) ?? '';
    const root = mount ? mounts[mount] : dist;
    let file = resolve(root, '.' + path.slice(mount.length));
    if (file !== root && !file.startsWith(root + sep)) return res.writeHead(403).end();
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { server, site: `http://127.0.0.1:${/** @type {import('node:net').AddressInfo} */ (server.address()).port}` };
}

export const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

export function findBrowser() {
  const candidates =
    process.platform === 'win32'
      ? ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe']
      : process.platform === 'darwin'
        ? ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
        : ['/usr/bin/microsoft-edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return candidates.find((path) => existsSync(path));
}

/** The port the browser chose (`--remote-debugging-port=0`), from the file it writes in its profile. */
export async function debuggingPort(profile) {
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
export async function preparePage(tab) {
  await tab.send('Page.enable');
  await tab.send('Network.enable');
  await tab.send('Network.setCacheDisabled', { cacheDisabled: true });
  await tab.send('Accessibility.enable');
}

/** One page target (the first, or `targetId`), driven through the DevTools protocol, with trusted key presses. */
export async function connect(port, targetId) {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  return attach(targets.find((t) => t.type === 'page' && (!targetId || t.id === targetId)).webSocketDebuggerUrl);
}

/** The browser itself, not one of its pages: what opens browser contexts. */
export async function connectBrowser(port) {
  return attach((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl);
}

/** `promise`, or an error that names `what` after a minute: a browser that stops answering is said, not waited for. */
function inTime(what, promise) {
  let timer;
  const late = new Promise((_, ko) => {
    timer = setTimeout(() => ko(new Error(`the browser did not answer in a minute: ${what}`)), 60_000);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

async function attach(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, ko) => {
    ws.onopen = ok;
    ws.onerror = ko;
  });
  let id = 0;
  const pending = new Map();
  const loads = [];
  /** @type {Map<string, (params: any) => void>} */
  const listeners = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      const { ok, ko } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) ko(new Error(msg.error.message));
      else ok(msg.result);
    } else if (msg.method === 'Page.loadEventFired') loads.splice(0).forEach((ok) => ok());
    listeners.get(msg.method)?.(msg.params);
  };
  const send = (method, params = {}) =>
    inTime(method, new Promise((ok, ko) => {
      const n = ++id;
      pending.set(n, { ok, ko });
      ws.send(JSON.stringify({ id: n, method, params }));
    }));
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`in the page: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result.value;
  };
  const KEYS = { Tab: 9, Enter: 13, Escape: 27, ArrowLeft: 37, ArrowRight: 39 };
  return {
    send,
    eval: evaluate,
    /** Calls `listener` at each event of that name (one listener per name). */
    on: (method, listener) => void listeners.set(method, listener),
    async goto(url) {
      const loaded = new Promise((ok) => loads.push(ok));
      await send('Page.navigate', { url });
      await inTime(`the load of ${url}`, loaded);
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

/** Stops the browser started on `profile`, then removes that folder and the `others`. */
export async function closeBrowser(child, profile, others = []) {
  // On Windows msedge.exe hands over to a browser process with another id, which child.kill() misses, and
  // Browser.close leaves processes holding the profile for some twenty seconds: the browser gives its own id, and
  // is stopped with its children. child.kill() stays for a browser that never opened its port.
  try {
    const browser = await connectBrowser(await debuggingPort(profile));
    const { processInfo } = await browser.send('SystemInfo.getProcessInfo');
    browser.close();
    const { id } = processInfo.find((p) => p.type === 'browser');
    if (process.platform === 'win32') {
      try {
        execFileSync('taskkill', ['/T', '/F', '/PID', String(id)], { stdio: 'ignore' });
      } catch {
        // a child gone before its turn is reported as a failure; the folder's removal below is the real check
      }
    } else process.kill(id);
  } catch (error) {
    console.error(`the browser could not be stopped by its id (${error instanceof Error ? error.message : error})`);
  }
  child.kill();
  for (const folder of [profile, ...others]) {
    // Retried here: rmSync's own maxRetries gives up at once on the EPERM Windows answers for a folder in use.
    for (let attempt = 1; existsSync(folder); attempt++) {
      try {
        rmSync(folder, { recursive: true, force: true });
      } catch (error) {
        if (attempt < 60) await sleep(250);
        else {
          // Said, not thrown: a locked temporary folder must not hide what the run found, or why it failed.
          console.error(`left behind, still locked: ${folder} (${error instanceof Error ? error.message : error})`);
          break;
        }
      }
    }
  }
}
