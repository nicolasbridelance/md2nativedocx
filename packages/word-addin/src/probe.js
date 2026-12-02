/* global navigator fetch document */
// Shared by the function commands (commands.js) and the task pane (taskpane.js) of the spike
// add-in (ADR 0008 §5). A module of its own so that the pane does not also register the commands.

/** Send one spike result to the dev server. Never throws: a failed report is logged only. */
export async function report(name, result) {
  try {
    await fetch(`/results/${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ at: new Date().toISOString(), ...result }),
    });
  } catch (error) {
    console.error(`report ${name} failed: ${String(error)}`);
  }
}

export const describe = (error) => (error && error.name ? `${error.name}: ${error.message}` : String(error));

/** Spike 1: navigator.clipboard read and write from wherever this runs. */
export async function clipboardProbe(where) {
  const out = { where, hasFocus: typeof document !== 'undefined' ? document.hasFocus() : null };
  try {
    out.permission = (await navigator.permissions.query({ name: 'clipboard-read' })).state;
  } catch (error) {
    out.permission = `query failed: ${describe(error)}`;
  }
  try {
    out.readBefore = { ok: true, text: await navigator.clipboard.readText() };
  } catch (error) {
    out.readBefore = { ok: false, error: describe(error) };
  }
  const probe = `md2docx-probe-${Date.now()}`;
  try {
    await navigator.clipboard.writeText(probe);
    out.write = { ok: true, probe };
  } catch (error) {
    out.write = { ok: false, error: describe(error) };
  }
  try {
    const text = await navigator.clipboard.readText();
    out.readAfter = { ok: text === probe, text };
  } catch (error) {
    out.readAfter = { ok: false, error: describe(error) };
  }
  return out;
}
