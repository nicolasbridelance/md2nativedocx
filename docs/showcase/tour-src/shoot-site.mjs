#!/usr/bin/env node
/**
 * Films the real https://md2nativedocx.com in a headless browser this script starts, with its network cut before the
 * text is typed: the whole browser, workers included, goes through a relay of this script, which is then shut. One PNG per
 * step in raw/site-*; build-tour.py gives them their timing.
 *
 *   node --experimental-websocket shoot-site.mjs to-word      report-en.md -> raw/site.docx (network off)
 *   node --experimental-websocket shoot-site.mjs to-markdown  raw/reviewed.docx -> Markdown
 */
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { connect as dial } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeBrowser, connect, debuggingPort, findBrowser, sleep } from '../../../scripts/lib/browser.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const what = process.argv[2];
if (!['to-word', 'to-markdown'].includes(what)) throw new Error('to-word or to-markdown');
const raw = join(here, 'raw', `site-${what}`);
rmSync(raw, { recursive: true, force: true });
mkdirSync(raw, { recursive: true });

const profile = mkdtempSync(join(tmpdir(), 'tour-browser-'));
const downloads = mkdtempSync(join(tmpdir(), 'tour-downloads-'));
// The browser's only way out. `cut()` ends every connection and refuses new ones.
const sockets = new Set();
let received = 0;
let last = Date.now();
let refused = 0;
let off = false;
const relay = createServer((_, res) => res.writeHead(403).end());
relay.on('connect', (req, client) => {
  client.on('error', () => client.destroy());
  if (off) { refused += 1; return client.destroy(); }
  const [host, port] = req.url.split(':');
  const far = dial(Number(port), host, () => { client.write('HTTP/1.1 200 OK\r\n\r\n'); far.pipe(client); client.pipe(far); });
  far.on('data', (d) => { received += d.length; last = Date.now(); });
  far.on('error', () => client.destroy());
  for (const s of [client, far]) { sockets.add(s); s.on('close', () => sockets.delete(s)); }
});
await new Promise((ok) => relay.listen(0, '127.0.0.1', ok));
const cut = () => { off = true; for (const s of sockets) s.destroy(); };
const child = spawn(findBrowser(), [`--user-data-dir=${profile}`, '--headless=new', '--remote-debugging-port=0', '--no-first-run', `--proxy-server=http://127.0.0.1:${relay.address().port}`, '--lang=en-US', 'about:blank'], { stdio: 'ignore' });
// A run that hangs closes its browser too, rather than leave it behind.
setTimeout(() => {
  console.error('stopped after 75 s');
  void closeBrowser(child, profile, [downloads]).finally(() => process.exit(1));
}, 75_000).unref();
let n = 0;
let cdp;
const shot = async (name) => {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(raw, `${String(n++).padStart(3, '0')}-${name}.png`), Buffer.from(data, 'base64'));
};
try {
  cdp = await connect(await debuggingPort(profile));
  await cdp.send('Page.enable');
  await cdp.send('Network.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 640, deviceScaleFactor: 1.5, mobile: false });
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
  await cdp.goto('https://md2nativedocx.com/');
  await shot('home');
  await cdp.eval(`document.querySelectorAll('a[data-open]')[${what === 'to-word' ? 0 : 1}].click()`);
  const ready = () => cdp.eval(`/^Ready/.test(document.getElementById('engine-status').textContent.trim())`);
  for (let i = 0; i < 80 && !((await ready()) && Date.now() - last > 1500); i++) await sleep(500);
  if (!(await ready())) throw new Error(`the engine is not ready (${received} bytes received)`);
  cut();
  console.log(`${(received / 1e6).toFixed(1)} MB loaded, network cut; a request now is`, await cdp.eval(`fetch('/llms.txt?x=' + Date.now()).then(() => 'ANSWERED', () => 'refused')`));
  if (what === 'to-word') {
    await cdp.eval(`(() => { const e = document.getElementById('markdown'); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('convert').scrollIntoView(); })()`);
    await sleep(800);
    await shot('empty');
    const text = readFileSync(join(here, 'report-en.md'), 'utf8');
    await cdp.eval(`(() => { const e = document.getElementById('markdown'); e.focus(); e.value = ${JSON.stringify(text)}; e.setSelectionRange(0, 0); e.dispatchEvent(new Event('input', { bubbles: true })); e.scrollTop = 0; })()`);
    for (let i = 0; i < 14; i++) { await shot('pasted'); await sleep(350); }
    await shot('ready');
    await cdp.eval(`document.getElementById('download-button').click()`);
    let file;
    for (let i = 0; i < 60 && !file; i++) { await shot('convert'); await sleep(200); file = readdirSync(downloads).find((f) => f.endsWith('.docx')); }
    if (!file) throw new Error('no .docx downloaded');
    await sleep(700);
    await shot('done');
    copyFileSync(join(downloads, file), join(here, 'raw', 'site.docx'));
    console.log(`converted with the network off: ${file}`);
  } else {
    const { root } = await cdp.send('DOM.getDocument');
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#docx-input' });
    await sleep(300);
    await shot('ask');
    await cdp.send('DOM.setFileInputFiles', { nodeId, files: [join(here, 'raw', 'reviewed.docx')] });
    let text = '';
    for (let i = 0; i < 60 && !text.includes('{++'); i++) { await shot('read'); await sleep(250); text = await cdp.eval(`document.getElementById('markdown').value`); }
    await cdp.eval(`document.getElementById('convert').scrollIntoView()`);
    await sleep(2500);
    // Once the preview is drawn: it follows the Markdown's scrolling, so both start from the top.
    await cdp.eval(`(() => { const e = document.getElementById('markdown'); e.setSelectionRange(0, 0); e.scrollTop = 200; })()`);
    await sleep(400);
    await cdp.eval(`document.getElementById('markdown').scrollTop = 0`);
    await sleep(800);
    await shot('done');
    writeFileSync(join(here, 'raw', 'back.md'), text);
    console.log(text.slice(0, 900));
  }
} finally {
  console.log(`connections refused since the cut: ${refused}`);
  relay.close();
  cdp?.close?.();
  await closeBrowser(child, profile, [downloads]);
}
console.log(`${n} images in ${raw}`);
