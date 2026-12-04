/**
 * Runs a page in headless Chrome (or Edge) and returns what it printed: the icon scripts draw on a
 * canvas there, the only rasteriser at hand without a new dependency (AGENTS.md rule 6).
 *
 * The page writes a JSON object into `<pre id="out">` when it is done, or a text starting with
 * `ERROR`; the DOM is dumped once Chrome's virtual time runs out.
 */
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

export class HeadlessCanvasError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'HeadlessCanvasError';
  }
}

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => existsSync(p));

/** Script helpers for the page: `load(src)` an image, `svgUrl(svg)` as a data URL, `png(svg, size)`. */
export const PAGE_HELPERS = `
const load = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
const svgUrl = (svg) => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
async function png(svg, size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').drawImage(await load(svgUrl(svg)), 0, 0, size, size);
  return c.toDataURL('image/png');
}`;

/**
 * @param {string} script the page's script: it ends by writing `JSON.stringify(result)` into `#out`
 * @returns {Promise<Record<string, string>>} what the page wrote, parsed
 */
export async function runInChrome(script) {
  if (!CHROME) throw new HeadlessCanvasError('no Chrome or Edge found');
  const work = mkdtempSync(join(tmpdir(), 'md2n-canvas-'));
  try {
    const htmlPath = join(work, 'page.html');
    writeFileSync(htmlPath, `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><pre id="out"></pre><script>${PAGE_HELPERS}\n${script}</script></body></html>`);
    const { stdout } = await promisify(execFile)(CHROME, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(work, 'profile')}`,
      '--virtual-time-budget=20000', '--dump-dom', pathToFileURL(htmlPath).href,
    ], { maxBuffer: 256 * 1024 * 1024 });
    const m = stdout.match(/<pre id="out">([\s\S]*?)<\/pre>/);
    const text = m ? m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '';
    if (!text.startsWith('{')) throw new HeadlessCanvasError(`drawing failed: ${text.slice(0, 300) || 'no output'}`);
    return JSON.parse(text);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** @param {string} dataUrl */
export const dataUrlBytes = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
