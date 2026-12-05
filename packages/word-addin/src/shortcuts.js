/* global Office Word navigator document window */
// Keyboard-shortcut spike (manifest-spike-shortcuts.xml, its own add-in): in a shared runtime, can an action
// started by a keyboard shortcut write or read the clipboard, the way Copy, Cut and Paste as Markdown
// need to? Each action tries a route and posts what happened to the dev server (spike-output/).
// Answer (2026-12-05, docs/adr/spikes/spike-word-addin/spike.md, spike 5): yes, once showAsTaskpane() has
// given the pane the focus; hide() afterwards gives it back to the document when the pane was closed.

import { describe, report } from './probe.js';

// execCommand('copy') was tried in the first run (2026-12-05): false every time, even with focus. Dropped.

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function tryWrite(label, text) {
  const out = { label, hasFocus: document.hasFocus() };
  try {
    await navigator.clipboard.writeText(text);
    out.clipboardApi = 'ok';
  } catch (error) {
    out.clipboardApi = describe(error);
  }
  return out;
}

async function tryRead(label) {
  const out = { label, hasFocus: document.hasFocus() };
  try {
    out.clipboardApi = { ok: true, text: (await navigator.clipboard.readText()).slice(0, 200) };
  } catch (error) {
    out.clipboardApi = { ok: false, error: describe(error) };
  }
  return out;
}

/** The selection's text, as the real action would read it before converting. */
async function selectionText() {
  try {
    return await Word.run(async (context) => {
      const range = context.document.getSelection();
      range.load('text');
      await context.sync();
      return range.text;
    });
  } catch (error) {
    return `selection failed: ${describe(error)}`;
  }
}

/**
 * One route per key press, in turn, so that one route's focus change cannot help the next: a fresh press
 * starts again from the document.
 */
// Run 2 (2026-12-05): direct, textarea.focus() and window.focus() all left the page unfocused and the
// write refused; only showAsTaskpane() gave the pane focus. Kept: that route, with and without trying to
// give the focus back to the document afterwards.
const show = async () => {
  await Office.addin.showAsTaskpane();
  await sleep(300);
};
// Run 3: the write works on both; reselecting does not give the focus back (typing still goes to the pane).
const routes = { showThenHide: show };

/** Selects the selection again through the Word API, hoping Word takes the keyboard focus back. */
async function reselect() {
  try {
    await Word.run(async (context) => {
      context.document.getSelection().select();
      await context.sync();
    });
    return 'ok';
  } catch (error) {
    return describe(error);
  }
}
let press = 0;

async function run(name, attempt) {
  const names = Object.keys(routes);
  const route = names[press++ % names.length];
  const before = document.hasFocus();
  let prepared = 'ok';
  try {
    await routes[route]();
  } catch (error) {
    prepared = describe(error);
  }
  const result = { action: name, press, route, hasFocusBefore: before, prepared, ...(await attempt(route)) };
  if (route === 'showThenReselect') result.reselect = await reselect();
  if (route === 'showThenHide') {
    try {
      await Office.addin.hide();
      result.hide = 'ok';
    } catch (error) {
      result.hide = describe(error);
    }
  }
  document.getElementById('status').textContent = JSON.stringify(result, null, 2);
  await report(`shortcut-${name}`, result);
}

Office.onReady(async (info) => {
  const copy = async () => {
    const text = `md2docx-shortcut-${Date.now()} ${await selectionText()}`.slice(0, 200);
    await run('copy', (label) => tryWrite(label, text));
  };
  Office.actions.associate('spikeShortcutCopy', copy);
  Office.actions.associate('spikeShortcutCut', copy);
  Office.actions.associate('spikeShortcutPaste', () => run('paste', tryRead));
  document.getElementById('again').addEventListener('click', () => void tryWrite('pane click', `md2docx-click-${Date.now()}`).then((r) => report('shortcut-click', r)));
  const supported = (set, v) => Office.context.requirements.isSetSupported(set, v);
  let shortcuts = null;
  try {
    shortcuts = await Office.actions.getShortcuts();
  } catch (error) {
    shortcuts = describe(error);
  }
  await report('shortcut-ready', {
    host: info.host,
    version: Office.context.diagnostics && Office.context.diagnostics.version,
    sharedRuntime: supported('SharedRuntime', '1.1'),
    keyboardShortcuts: supported('KeyboardShortcuts', '1.1'),
    shortcuts,
  });
});
