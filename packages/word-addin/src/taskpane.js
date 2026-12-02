/* global Office document */
// Spike 1, task pane side: does navigator.clipboard work after a click inside a visible pane, and
// does a manual Ctrl+V into a text area (the ADR 0008 §3 safety net) carry the text?
import { clipboardProbe, report } from './commands.js';

Office.onReady(async () => {
  const status = document.getElementById('status');
  await report('clipboard-pane-load', await clipboardProbe('task pane, on load'));
  document.getElementById('read').addEventListener('click', async () => {
    const result = await clipboardProbe('task pane, after a click');
    status.textContent = JSON.stringify(result, null, 2);
    await report('clipboard-pane-click', result);
  });
  document.getElementById('paste').addEventListener('paste', (event) => {
    const text = event.clipboardData ? event.clipboardData.getData('text/plain') : '';
    void report('clipboard-pane-paste', { where: 'task pane, Ctrl+V in a text area', text });
  });
});
