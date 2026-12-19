#!/usr/bin/env node
/**
 * Asks vision models whether the site, or the Word add-in's pane, is understood by someone who has never seen it, through OpenRouter. It finds
 * questions to look at; it proves nothing, so it has no pass or fail, and is not in CI.
 *
 * A model shown a finished screen explains it away. So each click is judged in two steps, in the same conversation:
 *   1. the screen before, a goal, the name of the control: what do you expect to happen?
 *   2. the screen after, and what the browser did outside the page (a file window and its filter, a download):
 *      is it what you expected, what is confusing, what would you change?
 * Several models of different makers answer; the report puts the steps they all find surprising first.
 *
 *   npm run build:site -w packages/web
 *   node scripts/ui-judge.mjs [--lang fr] [--only word-to-markdown,download] [--models a,b] [--dist <folder>]
 *                             [--out <folder>] [--env <file>]
 *   With --pane, the add-in's pane in a stand-in for Word (lib/fake-word.mjs), built by
 *   npm run build:site -w packages/word-addin
 *
 * The key is OPENROUTER_API_KEY, from the environment or from a .env file (--env, default the repository's). What
 * leaves the machine: screenshots of the public site or pane with this project's own sample documents, nothing else.
 * Needs Edge or Chrome.
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeOfficeScript, OFFICE_URL } from './lib/fake-word.mjs';
import { closeBrowser, connect, connectBrowser, debuggingPort, findBrowser, preparePage, serveSite, sleep } from './lib/browser.mjs';

/** Journeys played at once, each in its own browser context: its own storage, as a first visit. */
const TABS = 3;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_MODELS = ['deepseek/deepseek-v4.1-flash', 'google/gemini-3.8-flash', 'anthropic/claude-haiku-5.5'];
const LANGUAGES = { en: 'English', fr: 'French', de: 'German', es: 'Spanish', ru: 'Russian', zh: 'Chinese', ar: 'Arabic' };
/** A Word file this project made: headings, text and diagrams. */
const SAMPLE_DOCX = join(ROOT, 'test-corpus', 'word-verification', 'medium-realistic.docx');

const CONVERT = 'a.hero-button[data-open="convert"]';
const WORD = 'a.hero-button[data-open="docx"]';

/**
 * The journeys. `before` brings the page to the screen the person sees, `click` is the control they press.
 * @type {{ id: string, goal: string, before?: (p: Page) => Promise<void>, click: string, wait?: string }[]}
 */
const STEPS = [
  { id: 'convert', goal: 'You have a report in Markdown, written with an AI assistant, and you want a Word document.', click: CONVERT },
  { id: 'word-to-markdown', goal: 'You have a Word document and you want its content in Markdown.', click: WORD },
  { id: 'language', goal: 'You would like to read this site in another language.', click: '#lang-menu summary' },
  { id: 'try-it', goal: 'You are curious about what the picture under the heading shows.', before: (p) => p.show('a[data-try="shapes"]'), click: 'a[data-try="shapes"]' },
  { id: 'open-file', goal: 'You have a Markdown file on your computer and you want to convert it.', before: (p) => p.press(CONVERT), click: '#open-file' },
  { id: 'example', goal: 'You have no document at hand and you want to see what this site does.', before: (p) => p.press(CONVERT), click: '#load-example' },
  { id: 'download', goal: 'Your text is in the editor and you want the Word document.', before: (p) => p.ready(), click: '#download-button', wait: `document.getElementById('download-button').getAttribute('aria-disabled') !== 'true'` },
  { id: 'copy-for-word', goal: 'You want to add this content to a Word document you already have.', before: (p) => p.ready(), click: '#copy-button', wait: `document.getElementById('copy-button').getAttribute('aria-disabled') !== 'true'` },
  {
    id: 'word-opened',
    goal: 'You have just opened your Word document here. You now want to take its Markdown away, to use it elsewhere.',
    before: async (p) => {
      await p.press(WORD);
      await p.giveFile(SAMPLE_DOCX);
    },
    click: '#docx-save',
  },
];

/** An answer of an AI assistant, as someone copies it into the pane. */
const COPIED = '# Project kickoff\n\nThree steps, **one owner** each.\n\n```mermaid\nflowchart LR\n  A[Draft] --> B{Approved?}\n  B -->|yes| C[Publish]\n  B -->|no| D[Rework]\n```\n\n| Step | Owner |\n|---|---|\n| Draft | Ana |\n| Publish | Tom |\n';
const PASTED = `document.getElementById('card').checkVisibility() && document.getElementById('card').dataset.state !== 'busy'`;

/**
 * The same for the add-in's pane. `paste`: Ctrl+V of {@link COPIED} in the control, rather than a click alone.
 * @type {(typeof STEPS[number] & { paste?: boolean, isProtected?: boolean, after?: string })[]}
 */
const PANE_STEPS = [
  { id: 'pane-paste', goal: 'You have just installed this add-in. You copied an answer of an AI assistant, in Markdown with a diagram, and you want it in the Word document you are writing.', click: '#entry', paste: true, wait: PASTED, after: 'In the document, the title, the text, the table and the diagram, as a SmartArt, have appeared at the cursor. The Word → Markdown part of the pane follows a moment later.' },
  { id: 'pane-protected', goal: 'You want the Markdown you copied in a document a colleague sent you.', before: (p) => p.press('#welcome-done'), click: '#entry', paste: true, isProtected: true, wait: PASTED, after: 'Nothing has changed in the document.' },
  { id: 'pane-file', goal: 'You have a Markdown file on your computer and you want its content in your document.', before: (p) => p.press('#welcome-done'), click: '#file-pick' },
  { id: 'pane-copy', goal: 'You want to give the content of your Word document to an AI assistant, as Markdown.', before: (p) => p.press('#welcome-done'), click: '#live-copy', after: 'The clipboard now holds the whole document in Markdown.' },
  { id: 'pane-settings', goal: 'You would like the processes of your Markdown to arrive as Word SmartArt in a more colourful style.', before: (p) => p.press('#welcome-done'), click: '#nav-settings' },
];

/** @typedef {ReturnType<typeof driver>} Page */

/** The page as a visitor uses it: real clicks, and a record of what happens outside the page. */
function driver(cdp) {
  /** @type {string[]} */
  let events = [];
  /** @type {number | undefined} */
  let fileInput;
  cdp.on('Page.fileChooserOpened', (e) => {
    fileInput = e.backendNodeId;
    events.push('chooser');
  });
  cdp.on('Page.downloadWillBegin', (e) => events.push(`The browser downloads a file named "${e.suggestedFilename}".`));

  const page = {
    async show(selector) {
      await cdp.eval(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: 'center', behavior: 'instant' })`);
      await sleep(200);
    },
    async press(selector) {
      const find = `(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, seen: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight }; })()`;
      let at = await cdp.eval(find);
      if (!at.seen) {
        await page.show(selector);
        at = await cdp.eval(find);
      }
      const mouse = { x: at.x, y: at.y, button: 'left', clickCount: 1 };
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...mouse });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...mouse });
      await sleep(900); // the panel unfolds and the page scrolls
    },
    /** Ctrl+V of `text` in a control that has the focus. */
    async paste(selector, text) {
      await cdp.eval(`(() => { const clipboardData = new DataTransfer(); clipboardData.setData('text/plain', ${JSON.stringify(text)}); document.querySelector(${JSON.stringify(selector)}).dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true })); })()`);
    },
    /** The converter open on the text of a first visit. */
    async ready() {
      await page.press(CONVERT);
      await sleep(1500); // the preview is drawn
    },
    async giveFile(path) {
      await cdp.send('DOM.setFileInputFiles', { files: [path], backendNodeId: fileInput });
      await page.until(`document.getElementById('docx-save').checkVisibility()`);
      await sleep(1500);
    },
    async until(condition) {
      for (let i = 0; i < 120; i++) {
        if (await cdp.eval(condition)) return;
        await sleep(250);
      }
      throw new Error(`ui-judge: never came true: ${condition}`);
    },
    shot: async () => (await cdp.send('Page.captureScreenshot', { format: 'png' })).data,
    /** What happened outside the page since the last call, in words. */
    async outside() {
      const seen = events;
      events = [];
      const said = [];
      for (const event of seen) said.push(event === 'chooser' ? await fileWindow(cdp, fileInput) : event);
      return said.join(' ') || 'Nothing happened outside the page (no window, no download).';
    },
  };
  return page;
}

/** The system's file window, which a screenshot of the page cannot show, as its `accept` filter makes it. */
async function fileWindow(cdp, backendNodeId) {
  const { node } = await cdp.send('DOM.describeNode', { backendNodeId });
  const at = node.attributes.indexOf('accept');
  const types = at < 0 ? [] : node.attributes[at + 1].split(',').filter((t) => t.startsWith('.')).map((t) => `*${t}`);
  const filter = types.length === 0 ? 'All files' : types.length === 1 ? `one file type only: ${types[0]}` : `"Custom files (${types.join(';')})", of which a narrow list shows only the first ones`;
  return `The operating system's own "Open a file" window appears immediately, in front of the page (not visible in the screenshot). Its file type filter reads ${filter}.`;
}

// --- the models ---------------------------------------------------------------------------------------------

const SITE = 'a website you have never seen before';
const PANE = 'an add-in you have never seen before: a narrow pane at the right of the Word window, where your document is open (the screenshots show the pane only)';
const PERSONA = (language, subject) => `You are testing ${subject}. You work in an office, use Word every day, know roughly what Markdown is, and are not a developer. You read it in ${language}. Judge only what you see and are told; do not be polite, do not invent problems: a clear step gets a high score and no problem. Answer with a JSON object only, its texts written in ${language}.`;
const image = (data) => ({ type: 'image_url', image_url: { url: `data:image/png;base64,${data}` } });

/** @returns {Promise<{ text: string, json: any, cost: number }>} */
async function ask(key, model, messages) {
  let last = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model, messages, temperature: 0, max_tokens: 4000, reasoning: { effort: 'low' }, usage: { include: true } }),
        signal: AbortSignal.timeout(60_000),
      });
      const body = await res.json();
      if (!res.ok || body.error) throw new Error(`${res.status} ${body.error?.message ?? ''}`);
      const text = body.choices[0].message.content ?? '';
      return { text, json: JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)), cost: body.usage?.cost ?? 0 };
    } catch (error) {
      last = error instanceof Error ? error.message : String(error); // a busy provider, a malformed answer: asked again
      await sleep(1000 * (attempt + 1));
    }
  }
  throw new Error(`${model}: ${last}`);
}

/** The two steps for one model: the expectation is written before the result is shown. */
async function judge(key, model, language, subject, seen) {
  const messages = [
    { role: 'system', content: PERSONA(language, subject) },
    { role: 'user', content: [{ type: 'text', text: `${seen.goal}\nThis is your screen. You are about to ${seen.action}.\nWhat do you expect to happen? Answer {"expectation": "one or two sentences", "right_control": true or false, whether it is the control you would have chosen for this goal, "other_control": "the one you would have chosen instead, or empty"}.` }, image(seen.before)] },
  ];
  const first = await ask(key, model, messages);
  messages.push({ role: 'assistant', content: first.text });
  messages.push({ role: 'user', content: [{ type: 'text', text: `You did it. Outside the page: ${seen.outside}\nThis is your screen now.\nAnswer {"score": 1 to 5 (5: exactly what you expected and you know what to do next; 3: you hesitate; 1: lost, or it looks like a mistake), "problem": "what is confusing, quoting the words on screen, or empty", "next": "what you would do next", "fix": "the smallest change that would remove the confusion, or empty"}.` }, image(seen.after)] });
  const second = await ask(key, model, messages);
  return { model, ...first.json, ...second.json, score: Number(second.json.score), cost: first.cost + second.cost };
}

function report(steps, lang, models, isPane) {
  const mean = (s) => s.answers.reduce((sum, a) => sum + a.score, 0) / (s.answers.length || 1);
  const lines = [`# Is the ${isPane ? 'pane' : 'site'} understood? (${lang})`, '', `Models: ${models.join(', ')}. Scores from 1 (lost) to 5 (as expected), lowest first. An opinion to check, not a verdict.`, ''];
  for (const step of [...steps].sort((a, b) => mean(a) - mean(b))) {
    lines.push(`## ${step.id}: ${step.answers.length ? mean(step).toFixed(1) : 'no answer'}`, '', `Goal: ${step.goal}`, '', `Action: ${step.action}. ${step.outside}`, '', `Screens: ${step.id}-before.png, ${step.id}-after.png`, '');
    for (const a of step.answers) {
      lines.push(`- **${a.model}: ${a.score}**`, `  - expected: ${a.expectation}`);
      if (a.right_control === false) lines.push(`  - would rather have clicked: ${a.other_control}`);
      if (a.problem) lines.push(`  - problem: ${a.problem}`);
      lines.push(`  - next: ${a.next}`);
      if (a.fix) lines.push(`  - fix: ${a.fix}`);
    }
    for (const e of step.errors) lines.push(`- no answer: ${e}`);
    lines.push('');
  }
  return lines.join('\n');
}

function apiKey(file) {
  if (process.env.OPENROUTER_API_KEY) return process.env.OPENROUTER_API_KEY;
  if (!existsSync(file)) return undefined;
  return /^\uFEFF?OPENROUTER_API_KEY\s*=\s*["']?([^"'\r\n]+)/m.exec(readFileSync(file, 'utf8'))?.[1].trim();
}

async function main() {
  const option = (name, fallback) => {
    const at = process.argv.indexOf(`--${name}`);
    return at < 0 ? fallback : process.argv[at + 1];
  };
  const lang = option('lang', 'fr');
  const models = option('models', DEFAULT_MODELS.join(',')).split(',');
  const only = option('only', '').split(',').filter(Boolean);
  const dist = resolve(option('dist', join(ROOT, 'packages', 'web', 'dist')));
  const out = resolve(option('out', mkdtempSync(join(tmpdir(), 'ui-judge-'))));
  const isPane = process.argv.includes('--pane');
  const paneDist = join(ROOT, 'packages', 'word-addin', 'dist');
  const all = isPane ? PANE_STEPS : STEPS;
  const steps = all.filter((s) => only.length === 0 || only.includes(s.id));
  const key = apiKey(option('env', join(ROOT, '.env')));
  const browser = findBrowser();
  const missing = !(lang in LANGUAGES) ? `unknown language ${lang}` : steps.length === 0 ? `no such step; there are ${all.map((s) => s.id).join(', ')}` : !key ? 'no OPENROUTER_API_KEY' : !browser ? 'neither Edge nor Chrome found' : !existsSync(join(dist, 'index.html')) ? 'no built site; run npm run build:site -w packages/web first' : isPane && !existsSync(join(paneDist, 'pane.html')) ? 'no built pane; run npm run build:site -w packages/word-addin first' : '';
  if (missing) {
    console.error(`ui-judge: ${missing}.`);
    process.exitCode = 1;
    return;
  }
  mkdirSync(out, { recursive: true });

  const { server, site } = await serveSite(dist, isPane ? { '/word': paneDist } : {});
  const profile = mkdtempSync(join(tmpdir(), 'ui-judge-browser-'));
  const downloads = mkdtempSync(join(tmpdir(), 'ui-judge-downloads-'));
  const child = spawn(browser, [`--user-data-dir=${profile}`, '--headless=new', '--remote-debugging-port=0', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  const results = [];
  const asked = [];
  let cdp;
  try {
    const port = await debuggingPort(profile);
    cdp = await connectBrowser(port);
    const play = async (step) => {
      const { browserContextId } = await cdp.send('Target.createBrowserContext');
      const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId });
      const tab = await connect(port, targetId);
      await preparePage(tab);
      await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads, browserContextId });
      await cdp.send('Browser.grantPermissions', { origin: site, browserContextId, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
      await tab.send('Emulation.setDeviceMetricsOverride', isPane ? { width: 350, height: 800, deviceScaleFactor: 2, mobile: false } : { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
      await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true }); // several tabs, each as if in front
      await tab.send('Page.setInterceptFileChooserDialog', { enabled: true });
      const page = driver(tab);
      if (isPane) {
        const body = Buffer.from(await fakeOfficeScript(SAMPLE_DOCX, { lang, isProtected: step.isProtected })).toString('base64');
        tab.on('Fetch.requestPaused', (e) => void tab.send('Fetch.fulfillRequest', { requestId: e.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/javascript; charset=utf-8' }], body }));
        await tab.send('Fetch.enable', { patterns: [{ urlPattern: OFFICE_URL }] });
        await tab.goto(`${site}/word/pane.html`);
        await page.until(`document.getElementById('live-text').checkVisibility()`); // the engine is ready, the document read
      } else await tab.goto(`${site}/${lang === 'en' ? '' : `${lang}/`}`);
      await step.before?.(page);
      await page.outside(); // what led here is not what is judged
      const label = (await tab.eval(`(({ innerText, placeholder }) => innerText || placeholder)(document.querySelector(${JSON.stringify(step.click)}))`)).replace(/\s+/g, ' ').trim();
      const before = await page.shot();
      await page.press(step.click);
      if (step.paste) await page.paste(step.click, COPIED);
      if (step.wait) await page.until(step.wait);
      const after = await page.shot();
      const seen = { id: step.id, goal: step.goal, action: step.paste ? `click in the box "${label}" and press Ctrl+V` : `click "${label}"`, before, after, outside: step.after ?? (await page.outside()), answers: [], errors: [] };
      tab.close();
      await cdp.send('Target.disposeBrowserContext', { browserContextId });
      writeFileSync(join(out, `${step.id}-before.png`), Buffer.from(before, 'base64'));
      writeFileSync(join(out, `${step.id}-after.png`), Buffer.from(after, 'base64'));
      results.push(seen);
      // The models answer while the next screens are taken.
      for (const model of models) asked.push(judge(key, model, LANGUAGES[lang], isPane ? PANE : SITE, seen).then((a) => void seen.answers.push(a), (e) => void seen.errors.push(e.message)));
    };
    const left = [...steps];
    await Promise.all(Array.from({ length: TABS }, async () => {
      for (let step = left.shift(); step; step = left.shift()) await play(step);
    }));
  } finally {
    server.close();
    cdp?.close();
    await closeBrowser(child, profile, [downloads]);
  }
  await Promise.all(asked);
  writeFileSync(join(out, 'report.md'), report(results, lang, models, isPane));
  const answers = results.flatMap((r) => r.answers);
  for (const r of results) console.log(`${r.id.padEnd(18)} ${r.answers.map((a) => `${a.model.split('/')[1]} ${a.score}`).join('  ')}${r.errors.length ? `  (${r.errors.length} without an answer)` : ''}`);
  console.log(`cost: $${answers.reduce((sum, a) => sum + a.cost, 0).toFixed(3)}\nreport: ${join(out, 'report.md')}`);
  if (answers.length === 0) process.exitCode = 1;
}

// Node 20 has WebSocket behind a flag; run again with it rather than add a dependency.
if (typeof WebSocket === 'undefined') {
  const again = spawn(process.execPath, ['--experimental-websocket', fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: 'inherit' });
  again.on('exit', (code) => process.exit(code ?? 1));
} else {
  await main();
}
