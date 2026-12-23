#!/usr/bin/env node
/**
 * The proof the site offers its visitors ("load the page, turn off your network, convert"), done for real on the built
 * site (`packages/web/dist`, from `npm run build:site -w packages/web`): a headless browser this script starts loads
 * the page, the converter gets ready, then **the server is stopped**. A text never seen before must still become a
 * .docx, a PowerPoint deck and an .odt. Until the server stops, every request is recorded: all to the site itself,
 * none with a body, none holding a word of the text.
 *
 * Needs Edge or Chrome; skips with exit 0 otherwise, same convention as test:site-a11y. Manual, not in CI.
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeBrowser, connect, debuggingPort, findBrowser, preparePage, serveSite, sleep } from './lib/browser.mjs';

const SECRET = 'Zibeline42';
const MARKDOWN = `# Note ${SECRET}\n\nUn texte.\n\n\`\`\`mermaid\nflowchart LR\n  A[${SECRET}] --> B[Fin]\n\`\`\`\n`;

let failures = 0;
function check(ok, what) {
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok ' : '  FAIL'} ${what}`);
}

async function main() {
  const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'packages', 'web', 'dist');
  const browser = findBrowser();
  if (!browser) return console.log('test:site-offline skipped: neither Edge nor Chrome found.');
  if (!existsSync(join(dist, 'index.html'))) return console.log('test:site-offline skipped: no built site; run npm run build:site -w packages/web first.');

  const { server, site } = await serveSite(dist);
  /** @type {{ method: string, url: string, body: boolean }[]} */
  const requests = [];
  server.prependListener('request', (req) => requests.push({ method: req.method, url: req.url, body: Number(req.headers['content-length'] ?? 0) > 0 || 'transfer-encoding' in req.headers }));

  const profile = mkdtempSync(join(tmpdir(), 'site-offline-browser-'));
  const downloads = mkdtempSync(join(tmpdir(), 'site-offline-downloads-'));
  const child = spawn(browser, [`--user-data-dir=${profile}`, '--headless=new', '--remote-debugging-port=0', '--no-first-run', '--lang=fr-FR', 'about:blank'], { stdio: 'ignore' });
  /** @type {Awaited<ReturnType<typeof connect>> | undefined} */
  let cdp;
  try {
    cdp = await connect(await debuggingPort(profile));
    await preparePage(cdp);
    /** @type {string[]} */
    const elsewhere = [];
    cdp.on('Network.requestWillBeSent', ({ request }) => {
      if (/^(https?|wss?):/.test(request.url) && !request.url.startsWith(site)) elsewhere.push(request.url);
    });
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    await cdp.goto(`${site}/fr/`);

    // The converter stays folded, as a visitor who only loaded the page leaves it.
    // Ready: the engine was asked for and downloaded, and the page has made no request for three seconds.
    let quiet = 0;
    for (let i = 0, last = -1; i < 60 && quiet < 6; i++) {
      await sleep(500);
      quiet = requests.length === last && requests.some((r) => r.url.includes('pandoc.wasm')) ? quiet + 1 : 0;
      last = requests.length;
    }
    check(quiet === 6, `the page and its converter are loaded (${requests.length} requests)`);

    server.closeAllConnections();
    await new Promise((done) => server.close(done));
    check(await fetch(site).then(() => false, () => true), 'the network is cut: the site no longer answers');

    await cdp.eval(`document.querySelector('a[data-open="convert"]').click()`);
    await cdp.eval(`(() => { const e = document.getElementById('markdown'); e.value = ${JSON.stringify(MARKDOWN)}; e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    for (const format of ['docx', 'pptx', 'odt']) {
      await cdp.eval(`document.querySelector('.formats input[value="${format}"]').click()`);
      await sleep(300);
      await cdp.eval(`document.getElementById('download-button').click()`);
      let file;
      for (let i = 0; i < 40 && !file; i++) {
        await sleep(500);
        file = readdirSync(downloads).find((name) => name.endsWith(`.${format}`));
      }
      const bytes = file ? readFileSync(join(downloads, file)) : Buffer.alloc(0);
      check(bytes.subarray(0, 2).toString() === 'PK', `cut off from the network, a .${format} is made (${bytes.length} bytes)${file ? '' : ': ' + (await cdp.eval(`document.getElementById('status')?.textContent ?? ''`))}`);
    }

    check(elsewhere.length === 0, `no request to another site${elsewhere.length ? ': ' + elsewhere.join(', ') : ''}`);
    check(requests.every((r) => r.method === 'GET' && !r.body && !r.url.includes(SECRET)), 'only GET requests, none with a body or the text');
  } finally {
    cdp?.close?.();
    await closeBrowser(child, profile, [downloads]);
    if (server.listening) server.close();
  }
  console.log(failures === 0 ? 'test:site-offline: OK' : `test:site-offline: ${failures} failure(s)`);
  process.exitCode = failures === 0 ? 0 : 1;
}

await main();
