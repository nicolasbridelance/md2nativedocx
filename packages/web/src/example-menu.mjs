/**
 * "Load an example" as a list: the button opens it, a random document first, then each one by name (samples.mjs).
 * Plain buttons in a list, reached with Tab, closed by Escape, a click elsewhere or the focus leaving.
 */

/**
 * @param {HTMLButtonElement} button #load-example; its list follows it in the page.
 * @param {ReturnType<typeof import('./samples.mjs').exampleMenu>} menu
 * @param {{ random: () => void, pick: (entry: ReturnType<typeof import('./samples.mjs').exampleMenu>['entries'][number]) => void }} load
 */
export function setUpExampleMenu(button, menu, load) {
  const wrap = /** @type {HTMLElement} */ (button.parentElement);
  const list = /** @type {HTMLUListElement} */ (wrap.querySelector('ul'));
  const show = (/** @type {boolean} */ open) => {
    list.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  };
  const item = (/** @type {string} */ label, /** @type {() => void} */ choose) => {
    const li = document.createElement('li');
    const entry = document.createElement('button');
    entry.type = 'button';
    entry.textContent = label;
    entry.addEventListener('click', () => {
      show(false);
      button.focus();
      choose();
    });
    li.append(entry);
    return li;
  };
  list.append(item(menu.random, load.random), ...menu.entries.map((entry) => item(entry.label, () => load.pick(entry))));
  button.setAttribute('aria-controls', list.id);
  show(false);

  button.addEventListener('click', () => show(list.hidden));
  wrap.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || list.hidden) return;
    show(false);
    button.focus();
  });
  // The focus moving to something else closes it; a click that moves no focus (Safari, the page's blank) does too.
  wrap.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !wrap.contains(/** @type {Node} */ (event.relatedTarget))) show(false);
  });
  document.addEventListener('click', (event) => {
    if (!wrap.contains(/** @type {Node} */ (event.target))) show(false);
  });
}
