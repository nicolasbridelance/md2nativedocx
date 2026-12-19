/**
 * An HTML page printed to PDF by the Chrome, Edge or Chromium already on the machine (ADR 0022 §B). Nothing is
 * downloaded and nothing is added to the package: the browser runs without a window, with a profile of its own in a
 * temporary folder, and is told of one local file.
 *
 * Security (AGENTS.md rule 4): the browser is started with an argument array, and every path in it is this
 * project's own (a temporary folder), never one from the document. The page's own policy (`pdf.mjs`) lets nothing
 * run and nothing be fetched; on top of it the browser is given no name resolution.
 *
 * The browser is spoken to through its DevTools port, open on this machine only and for the time of the print
 * (`devTools.mjs`), not through `--print-to-pdf`: on Windows, Edge hands over to a process that is no child of ours
 * and exits at once, so neither the end of the print nor the browser to stop could be known from here.
 */

import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ConversionError } from './convert.mjs';
import { connectDevTools } from './devTools.mjs';

/** A long document takes a few seconds, a browser starting with a new profile up to ten. */
const MAX_PRINT_MS = 120_000;
/** How often the browser is asked whether it listens yet. */
const POLL_MS = 50;

/** Where each system installs them, the most common first. */
function candidates() {
  const env = process.env;
  if (process.platform === 'win32') {
    const roots = [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA].filter((r) => r !== undefined && r !== '');
    return [
      ['Microsoft', 'Edge', 'Application', 'msedge.exe'],
      ['Google', 'Chrome', 'Application', 'chrome.exe'],
      ['Chromium', 'Application', 'chrome.exe'],
    ].flatMap((path) => roots.map((root) => join(root, ...path)));
  }
  if (process.platform === 'darwin') {
    return ['Google Chrome', 'Microsoft Edge', 'Chromium'].flatMap((name) =>
      ['/Applications', join(homedir(), 'Applications')].map((root) => join(root, `${name}.app`, 'Contents', 'MacOS', name)),
    );
  }
  const folders = (env.PATH ?? '').split(delimiter).filter(Boolean);
  return ['google-chrome', 'google-chrome-stable', 'microsoft-edge', 'microsoft-edge-stable', 'chromium', 'chromium-browser'].flatMap((name) =>
    folders.map((folder) => join(folder, name)),
  );
}

/**
 * The browser to print with: the one given, or the first one installed.
 * @param {string} [browserBin]
 * @returns {string}
 * @throws {ConversionError} `stage: 'setup'`
 */
export function findBrowser(browserBin) {
  if (browserBin !== undefined) {
    if (existsSync(browserBin)) return browserBin;
    throw new ConversionError(`browser not found: ${browserBin}`, { stage: 'setup' });
  }
  const found = candidates().find((path) => existsSync(path));
  if (found) return found;
  throw new ConversionError(
    'a PDF is printed by Chrome, Edge or Chromium, and none was found: install one, or give the path of one in MD2NATIVEDOCX_BROWSER',
    { stage: 'setup' },
  );
}

/** @typedef {{ type: string, id: number }} BrowserProcess */

const pause = () => new Promise((next) => setTimeout(next, POLL_MS));

/**
 * Where the browser listens, once it does: Chromium writes the port and the path in its profile.
 * @param {string} profile
 * @returns {{ port: number, path: string } | undefined}
 */
function devToolsAddress(profile) {
  let text;
  try {
    text = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8');
  } catch {
    return undefined; // not written yet
  }
  const found = /^(\d+)\n(\/devtools\/browser\/[\w-]+)/.exec(text);
  return found ? { port: Number(found[1]), path: found[2] } : undefined;
}

/**
 * Opens the page and prints it as its style sheet says (`@page`).
 * @param {import('./devTools.mjs').DevTools} browser
 * @param {string} url
 */
async function printPage(browser, url) {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  await browser.send('Page.enable', {}, sessionId);
  const loaded = browser.once('Page.loadEventFired');
  const { errorText } = await browser.send('Page.navigate', { url }, sessionId);
  if (errorText) throw new Error(errorText);
  await loaded;
  const { data } = await browser.send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true, generateTaggedPDF: true, generateDocumentOutline: true }, sessionId);
  return Buffer.from(data, 'base64');
}

/**
 * @param {string} htmlPath The page, in `work`.
 * @param {{ work: string, browserBin?: string, timeoutMs?: number }} options `work`: a temporary folder of the
 *   caller's, where the browser's profile goes; the caller removes it.
 * @returns {Promise<Buffer>} The PDF.
 * @throws {ConversionError} `stage: 'setup'` without a browser, `'print'` when it writes no PDF.
 */
export async function printToPdf(htmlPath, { work, browserBin, timeoutMs }) {
  const bin = resolve(findBrowser(browserBin));
  const limit = timeoutMs ? Math.min(timeoutMs, MAX_PRINT_MS) : MAX_PRINT_MS;
  const deadline = Date.now() + limit;
  const profile = join(work, 'browser-profile');
  const failure = (/** @type {string} */ what, /** @type {unknown} */ cause) => new ConversionError(`${bin} ${what}`, { stage: 'print', cause });
  const child = spawn(
    bin,
    [
      '--headless',
      '--remote-debugging-port=0',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-sync',
      '--disable-background-networking',
      '--disable-component-update',
      '--host-resolver-rules=MAP * ~NOTFOUND',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    // No pipe: the browser's own processes would inherit it, and hold open whatever waits for it to close.
    // On Windows its own temporary files go with the profile: killed, it leaves them, locked for a while. Elsewhere a
    // longer temporary path could exceed what its socket allows.
    // Not started in the document's folder, which Windows would keep locked until the browser is gone.
    { cwd: tmpdir(), stdio: 'ignore', windowsHide: true, env: process.platform === 'win32' ? { ...process.env, TEMP: work, TMP: work } : process.env },
  );
  /** @type {Error | undefined} */
  let startError;
  /** How the browser failed to start. An exit with 0 is Edge handing over. */
  let failedWith;
  child.on('error', (err) => {
    startError = err;
  });
  child.on('exit', (code, signal) => {
    if (code !== 0) failedWith = code ?? signal;
  });

  /** @type {import('./devTools.mjs').DevTools | undefined} */
  let browser;
  /** @type {BrowserProcess[]} The browser's own processes, whoever started them. */
  let processes = [];
  /** @type {NodeJS.Timeout | undefined} */
  let timer;
  try {
    let address;
    while (!(address = devToolsAddress(profile))) {
      if (startError) throw failure(`could not be started: ${startError.message}`, startError);
      if (failedWith !== undefined) throw failure(`did not start (exit ${failedWith})`);
      if (Date.now() > deadline) throw failure(`did not start within ${Math.round(limit / 1000)} s`);
      await pause();
    }
    browser = await connectDevTools(address);
    processes = (await browser.send('SystemInfo.getProcessInfo')).processInfo;
    const expired = new Promise((_, reject) => {
      timer = setTimeout(() => reject(failure(`wrote no PDF within ${Math.round(limit / 1000)} s`)), Math.max(0, deadline - Date.now()));
    });
    return await Promise.race([printPage(browser, pathToFileURL(htmlPath).href), expired]);
  } catch (err) {
    throw err instanceof ConversionError ? err : failure(`wrote no PDF: ${err instanceof Error ? err.message : String(err)}`, err);
  } finally {
    clearTimeout(timer);
    browser?.end();
    stopBrowser(processes, child);
  }
}

/**
 * Stops the browser: told to close, it would stay ten seconds more, and it has nothing to save.
 *
 * On Windows, with every process under it: its crash handler is not among those it declares, outlives it however it
 * is closed, and keeps the profile locked. `taskkill` takes some seconds, which nobody waits for; detached, or Windows
 * would stop it with this process.
 * @param {BrowserProcess[]} processes What the browser said its processes are; none when it never answered.
 * @param {import('node:child_process').ChildProcess} child
 */
function stopBrowser(processes, child) {
  const running = child.exitCode === null && child.signalCode === null;
  const kill = () => {
    for (const { id } of processes) {
      try {
        process.kill(id, 'SIGKILL');
      } catch {
        // Already gone, with the process that started it.
      }
    }
    if (running) child.kill('SIGKILL');
  };
  const root = processes.find((p) => p.type === 'browser')?.id ?? (running ? child.pid : undefined);
  if (process.platform === 'win32' && root !== undefined) {
    const taskkill = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe');
    const stopping = spawn(taskkill, ['/PID', String(root), '/T', '/F'], { cwd: tmpdir(), detached: true, stdio: 'ignore', windowsHide: true });
    stopping.on('error', kill);
    stopping.unref();
  } else {
    kill();
  }
  child.unref();
}
