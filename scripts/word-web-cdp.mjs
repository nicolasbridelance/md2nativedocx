// Drives a dedicated browser (own profile, --remote-debugging-port) through the Chrome DevTools Protocol.
// Nothing goes through the OS mouse/keyboard: the person's screen stays theirs, the window can sit behind.
// Start the browser:  msedge --user-data-dir=<own profile> --remote-debugging-port=9333 --no-first-run
//   --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling
// Usage: node scripts/word-web-cdp.mjs <port> <command> [args...] [-- <command> [args...]]...
// Steps separated by "--" share one connection, so open menus and the emulated focus survive between them.
// Elements are found by accessible name or visible text in every frame (smallest match first), never by
// fixed coordinates; `press ... expect <name>` clicks again until <name> shows up.
//   targets                               page and frame targets
//   press <name> [expect <name>] [ms]     click a control by name, in any frame
//   pressin <urlPart> <name> [expect ...] the same, only in frames whose URL contains urlPart
//   waitfor <name> [ms]                   wait until a control shows up
//   key <combo>                           ctrl+a, ctrl+c, ctrl+v, enter... (trusted input)
//   type <text>                           insert text at the focus
//   eval <urlPart> <js>                   evaluate in a frame (with a user gesture)
//   text <urlPart>                        what a frame shows
//   files <urlPart> <selector> <path>     give a file input its file (no OS dialog)
//   shot <file.png>                       screenshot rendered by the browser
//   viewport <w> <h> | viewport off       fix the page's size (store screenshots: 1280 720), or release it
//   find <name> / where <name>            diagnostics: matches per frame, and where a click would land
//   drag <x1> <y1> <x2> <y2>              press, move in steps, release (moves a shape)
//   click <x> <y> / clicksel <urlPart> <selector> / sleep <ms> / open <url>
import { writeFileSync } from 'node:fs';

const [port, ...rest] = process.argv.slice(2);
// Several commands in one run, separated by "--": one connection, so menus and focus survive between steps.
const steps = rest.reduce((all, a) => { if (a === '--') all.push([]); else all[all.length - 1].push(a); return all; }, [[]]);
const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });

let id = 0;
const pending = new Map();
/** @type {Map<string, {targetId:string,type:string,url:string,parent?:string}>} */
const sessions = new Map();
ws.onmessage = (event) => {
  const msg = JSON.parse(String(event.data));
  if (msg.id && pending.has(msg.id)) {
    const { ok, ko } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) ko(new Error(`${msg.error.message} ${msg.error.data ?? ''}`)); else ok(msg.result);
  } else if (msg.method === 'Target.attachedToTarget') {
    const { sessionId, targetInfo } = msg.params;
    sessions.set(sessionId, { targetId: targetInfo.targetId, type: targetInfo.type, url: targetInfo.url, parent: msg.sessionId });
    // Frames inside frames (Word's frame, then the pane): attach all the way down.
    void send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, sessionId).catch(() => {});
  }
};
// Every request bounded: a frame that is navigating or frozen answers nothing, and must not stall the run.
function send(method, params = {}, sessionId, ms = 5000) {
  const n = ++id;
  ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }));
  return new Promise((ok, ko) => {
    const timer = setTimeout(() => { pending.delete(n); ko(new Error(`${method}: no answer in ${ms} ms`)); }, ms);
    pending.set(n, { ok: (v) => { clearTimeout(timer); ok(v); }, ko: (e) => { clearTimeout(timer); ko(e); } });
  });
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function wordPage() {
  const { targetInfos } = await send('Target.getTargets');
  const page = targetInfos.find((t) => t.type === 'page' && /word\.cloud\.microsoft|officeapps|onedrive|live\.com/.test(t.url))
    ?? targetInfos.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target');
  const { sessionId } = await send('Target.attachToTarget', { targetId: page.targetId, flatten: true });
  sessions.set(sessionId, { targetId: page.targetId, type: 'page', url: page.url });
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, sessionId);
  // The window sits behind the person's: without this the page has no focus, and the Clipboard API refuses
  // for that reason alone, a failure a real user in front of Word would not get.
  await send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId);
  await wait(600); // let nested frames attach
  return sessionId;
}
function frameSession(part) {
  const hits = [...sessions].filter(([, s]) => (s.type === 'page' || s.type === 'iframe') && s.url.includes(part));
  if (!hits.length) throw new Error(`no frame with "${part}" in its URL; frames: ${[...sessions.values()].map((s) => s.url.slice(0, 90)).join(' | ')}`);
  return hits[hits.length - 1][0];
}
async function evaluate(sessionId, expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
async function mouseClick(sessionId, x, y) {
  // Hover, then press and release like a hand would: menus that animate in ignore a click with no hover.
  for (const [type, pause] of [['mouseMoved', 150], ['mousePressed', 60], ['mouseReleased', 0]]) {
    await send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }, sessionId);
    if (pause) await wait(pause);
  }
}
const KEYS = { a: 65, c: 67, v: 86, x: 88, enter: 13, escape: 27, tab: 9, f5: 116, home: 36, end: 35, pageup: 33, pagedown: 34 };
const EDIT = { 'ctrl+a': 'selectAll', 'ctrl+c': 'copy', 'ctrl+v': 'paste', 'ctrl+x': 'cut' };
async function key(sessionId, combo) {
  const parts = combo.toLowerCase().split('+');
  const name = parts.pop();
  const modifiers = (parts.includes('alt') ? 1 : 0) | (parts.includes('ctrl') ? 2 : 0) | (parts.includes('shift') ? 8 : 0);
  const code = KEYS[name] ?? name.toUpperCase().charCodeAt(0);
  const base = { modifiers, windowsVirtualKeyCode: code, key: name.length === 1 ? name : name[0].toUpperCase() + name.slice(1), code: name.length === 1 ? `Key${name.toUpperCase()}` : name[0].toUpperCase() + name.slice(1) };
  const commands = EDIT[combo.toLowerCase()] ? [EDIT[combo.toLowerCase()]] : undefined;
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base, ...(commands ? { commands } : {}) }, sessionId);
  if (name === 'enter') await send('Input.dispatchKeyEvent', { type: 'char', text: '\r', ...base }, sessionId);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base }, sessionId);
}
// Finds a visible, enabled element by its accessible name or text, in any frame: the ribbon's buttons are in
// Word's frame, the pane's in the add-in's frame, dialogs elsewhere. Exact match first, then "contains".
// Runs inside the page: no escaping layer between this source and what the frame evaluates.
function findInFrame(needle) {
  const norm = (t) => t.toLowerCase().replace(/\s+/g, ' ').trim();
  const want = norm(needle);
  const name = (e) => norm(e.getAttribute('aria-label') || e.getAttribute('title') || e.innerText || e.value || '');
  const shown = (e) => {
    const r = e.getBoundingClientRect();
    const st = e.ownerDocument.defaultView.getComputedStyle(e);
    return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none' && !e.disabled && e.getAttribute('aria-disabled') !== 'true';
  };
  // This document and every same-origin frame inside it (dialogs Word draws in its own frames), with offsets.
  const docs = [];
  const walk = (doc, dx, dy) => {
    docs.push({ doc, dx, dy });
    for (const f of doc.querySelectorAll('iframe,frame')) {
      try {
        const d = f.contentDocument;
        if (!d) continue;
        const r = f.getBoundingClientRect();
        walk(d, dx + r.x + f.clientLeft, dy + r.y + f.clientTop);
      } catch { /* cross-origin: reached as its own target */ }
    }
  };
  walk(document, 0, 0);
  const area = (x) => { const r = x.getBoundingClientRect(); return r.width * r.height; };
  const tests = [(n) => n === want, (n) => n.startsWith(want), (n) => n.includes(want)];
  const controls = 'button,[role=button],[role=menuitem],[role=tab],a,input[type=button],input[type=submit],[role=option],[role=link],[role=menuitemcheckbox],[role=treeitem]';
  for (let pass = 0; pass < 4; pass++) {
    for (const { doc, dx, dy } of docs.slice().reverse()) {
      const e = pass < 3
        ? [...doc.querySelectorAll(controls)].filter((x) => shown(x) && tests[pass](name(x))).sort((p, q) => area(p) - area(q))[0]
        : [...doc.querySelectorAll('body *')].filter((x) => shown(x) && name(x).includes(want) && name(x).length <= want.length * 3).sort((p, q) => area(p) - area(q))[0];
      if (e) {
        e.scrollIntoView({ block: 'nearest' });
        const r = e.getBoundingClientRect();
        return { x: dx + r.x + r.width / 2, y: dy + r.y + r.height / 2, name: name(e).slice(0, 60) };
      }
    }
  }
  return null;
}
const FIND = (needle) => `(${findInFrame.toString()})(${JSON.stringify(needle)})`;
let only = null; // a URL part: restricts the search to matching frames (pressin)
async function findAnywhere(needle) {
  for (const [sid, s] of [...sessions].reverse()) {
    if (s.type !== 'page' && s.type !== 'iframe') continue;
    if (only && !s.url.includes(only)) continue;
    try {
      const hit = await evaluate(sid, FIND(needle));
      if (hit) return { sid, ...hit };
    } catch { /* a frame that went away or refuses evaluation: look in the others */ }
  }
  return null;
}
// Waits, re-attaching frames as they appear, until the element shows up (or the deadline passes).
async function waitFind(needle, ms = 20000) {
  const end = Date.now() + ms;
  for (;;) {
    const hit = await findAnywhere(needle);
    if (hit) return hit;
    if (Date.now() > end) throw new Error(`"${needle}" not found in any frame within ${ms} ms`);
    await wait(500);
  }
}
async function toPage(sid, x, y) {
  let child = sessions.get(sid);
  while (child.parent) {
    const parentSid = child.parent;
    const { backendNodeId } = await send('DOM.getFrameOwner', { frameId: child.targetId }, parentSid);
    const { model } = await send('DOM.getBoxModel', { backendNodeId }, parentSid);
    x += model.content[0]; y += model.content[1];
    child = sessions.get(parentSid);
  }
  return { x, y };
}

// Element centre in top-page coordinates: its rect in its frame plus each enclosing iframe's offset.
async function pagePoint(part, selector) {
  const sid = frameSession(part);
  const rect = await evaluate(sid, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return {x: r.x + r.width/2, y: r.y + r.height/2}; })()`);
  if (!rect) throw new Error(`no element ${selector}`);
  return toPage(sid, rect.x, rect.y);
}

const page = await wordPage();
try {
 for (const [command, ...args] of steps) {
  switch (command) {
    case 'targets':
      for (const s of sessions.values()) console.log(s.type, s.url.slice(0, 140));
      break;
    case 'open':
      await send('Target.createTarget', { url: args[0] });
      console.log('opened');
      break;
    case 'shot': {
      const { data } = await send('Page.captureScreenshot', { format: 'png' }, page);
      writeFileSync(args[0], Buffer.from(data, 'base64'));
      console.log('saved', args[0]);
      break;
    }
    case 'viewport': // the page laid out at an exact size, whatever the window: what `shot` then captures
      if (args[0] === 'off') await send('Emulation.clearDeviceMetricsOverride', {}, page);
      else await send('Emulation.setDeviceMetricsOverride', { width: Number(args[0]), height: Number(args[1]), deviceScaleFactor: 1, mobile: false }, page);
      console.log('viewport', args.join(' '));
      break;
    case 'drag': {
      const [x1, y1, x2, y2] = args.map(Number);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1, y: y1, button: 'none', buttons: 0 }, page);
      await wait(150);
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x1, y: y1, button: 'left', buttons: 1, clickCount: 1 }, page);
      for (let i = 1; i <= 12; i++) { // in steps: a single jump is a click to most editors, not a drag
        await wait(40);
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1 + ((x2 - x1) * i) / 12, y: y1 + ((y2 - y1) * i) / 12, button: 'left', buttons: 1 }, page);
      }
      await wait(150);
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x2, y: y2, button: 'left', buttons: 0, clickCount: 1 }, page);
      console.log('dragged');
      break;
    }
    case 'click': await mouseClick(page, Number(args[0]), Number(args[1])); console.log('clicked'); break;
    case 'key': await key(page, args[0]); console.log('key', args[0]); break;
    case 'type': await send('Input.insertText', { text: args[0] }, page); console.log('typed'); break;
    case 'eval': console.log(JSON.stringify(await evaluate(frameSession(args[0]), args[1]), null, 1)); break;
    case 'pressin': only = args.shift(); // falls through to press, inside that frame only
    case 'press': { // press <name> [expect <name>] [timeoutMs]: by name, any frame; retried until <expect> shows
      const expect = args[1] === 'expect' ? args[2] : null;
      const ms = Number((expect ? args[3] : args[1]) ?? 20000);
      const end = Date.now() + ms;
      for (let attempt = 1; ; attempt++) {
        const hit = await waitFind(args[0], Math.max(1000, end - Date.now()));
        const p = await toPage(hit.sid, hit.x, hit.y);
        await mouseClick(page, p.x, p.y);
        console.log('pressed', JSON.stringify(hit.name), `(attempt ${attempt})`);
        if (!expect) break;
        const scope = only; only = null; // the expected element may be in any frame (the pane, a dialog)
        const seen = await waitFind(expect, 4000).catch(() => null);
        only = scope;
        if (seen) { console.log('  then saw', JSON.stringify(seen.name)); break; }
        if (Date.now() > end) throw new Error(`pressed "${args[0]}" but "${expect}" never appeared`);
      }
      only = null;
      break;
    }
    case 'where': { const hit = await waitFind(args[0]); const p = await toPage(hit.sid, hit.x, hit.y); const atFrame = await evaluate(hit.sid, `(() => { const e = document.elementFromPoint(${hit.x}, ${hit.y}); return e ? (e.tagName + ' ' + (e.getAttribute('aria-label') || e.innerText || '').slice(0, 40)) : null; })()`); const atPage = await evaluate(page, `(() => { const e = document.elementFromPoint(${p.x}, ${p.y}); return e ? e.tagName + ' ' + (e.id || e.className || '').toString().slice(0, 60) : null; })()`); console.log(JSON.stringify({ frame: [hit.x, hit.y], page: [p.x, p.y], atFrame, atPage })); break; }
    case 'find': for (const [sid, s] of sessions) { if (s.type !== 'page' && s.type !== 'iframe') continue; try { console.log(s.url.slice(0, 50), JSON.stringify(await evaluate(sid, FIND(args[0])))); } catch (e) { console.log(s.url.slice(0, 50), 'ERR', e.message.slice(0, 200)); } } break;
    case 'waitfor': { const hit = await waitFind(args[0], Number(args[1] ?? 20000)); console.log('found', JSON.stringify(hit.name)); break; }
    case 'text': { // text <urlPart>: what a frame shows, to read state instead of guessing from pixels
      console.log(await evaluate(frameSession(args[0]), 'document.body.innerText'));
      break;
    }
    case 'clicksel': { const p = await pagePoint(args[0], args[1]); await mouseClick(page, p.x, p.y); console.log('clicked', args[1], Math.round(p.x), Math.round(p.y)); break; }
    case 'files': {
      const sid = frameSession(args[0]);
      const { root } = await send('DOM.getDocument', { depth: 0 }, sid);
      const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: args[1] }, sid);
      await send('DOM.setFileInputFiles', { nodeId, files: [args[2]] }, sid);
      console.log('file set');
      break;
    }
    case 'sleep': await wait(Number(args[0])); break;
    default: throw new Error(`unknown command ${command}`);
  }
 }
} finally {
  ws.close();
}
