// A text field with suggestions under it (accessible combobox): the arrow keys, Enter, Escape, the mouse and what
// screen readers hear. Used for the place search and for "What are you looking for?".
import { html, mount } from '../lib/html.js';

const LEAST = 2;       // letters before anything is looked up
const PAUSE = 200;     // ms after the last key

/**
 * combo(container, options) draws the label, the field and its list. Options:
 *   id, label, placeholder, labelClass, inputClass, icons (the list has an icon column), attrs (html`` for the input)
 *   load(text, signal)  -> the suggestions (a promise), or null: this text needs none, so the list stays closed
 *   draw(item)          -> html`` for one suggestion
 *   none                what the list says without suggestions; without it the list just closes
 *   found(n)            what screen readers hear when the list opens
 *   onType(text)        after every change of the text, before the lookup
 *   onChoose(item)
 * Gives back { input, close(), cancel() }: close hides the list, cancel stops a lookup that is still on its way.
 */
export function combo(container, { id, label, placeholder, labelClass = 'field-label', inputClass = 'input', icons = false, attrs = '',
  load, draw, none = '', found, onType, onChoose }) {
  mount(container, html`
    <label for="${id}" class="${labelClass}">${label}</label>
    <div class="combo">
      <input id="${id}" class="${inputClass}" type="text" role="combobox" autocomplete="off" spellcheck="false"
        aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list" placeholder="${placeholder}" ${attrs}>
      <ul id="${id}-list" class="combo-list${icons ? ' combo-list--icons' : ''}" role="listbox" aria-label="${label}" hidden></ul>
      <span class="sr-only" aria-live="polite" data-combo-status></span>
    </div>`);
  const input = container.querySelector('input');
  const list = container.querySelector('ul');
  const status = container.querySelector('[data-combo-status]');
  let items = [];
  let active = -1;
  let timer = null;
  let controller = null;

  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
  // Stop a lookup that is still waiting (the pause or the request), so its list never opens late
  const cancel = () => { clearTimeout(timer); controller?.abort(); };
  const highlight = (i) => {
    active = i;
    [...list.children].forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    if (i >= 0 && list.children[i]) {
      input.setAttribute('aria-activedescendant', list.children[i].id);
      list.children[i].scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  };
  const choose = (i) => {
    const item = items[i];
    if (!item) return;
    cancel();
    close();
    onChoose(item);
  };
  const show = () => {
    if (!items.length && !none) { close(); status.textContent = ''; return; }
    mount(list, items.length
      ? html`${items.map((item, i) => html`<li id="${id}-opt-${i}" role="option" aria-selected="false" data-i="${i}">${draw(item)}</li>`)}`
      : html`<li class="combo-empty" role="option" aria-disabled="true" aria-selected="false">${none}</li>`);
    list.hidden = false;
    list.scrollTop = 0;
    input.setAttribute('aria-expanded', 'true');
    highlight(-1);
    // Screen readers hear how many suggestions appeared (the list itself is only read on arrow keys)
    status.textContent = items.length ? found(items.length) : none;
  };

  input.addEventListener('input', () => {
    cancel();
    const q = input.value.trim();
    onType?.(q);
    if (q.length < LEAST) { close(); status.textContent = ''; return; }
    timer = setTimeout(async () => {
      controller = new AbortController();
      const { signal } = controller;
      try {
        const got = await load(q, signal);
        if (signal.aborted) return;
        items = got || [];
        if (!got) { close(); status.textContent = ''; return; }
        if (document.activeElement === input) show();
      } catch (e) { if (e.name !== 'AbortError') close(); }
    }, PAUSE);
  });
  input.addEventListener('keydown', (e) => {
    if (list.hidden) { if (e.key === 'Escape') cancel(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(Math.min(active + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(Math.max(active - 1, 0)); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  list.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in input
  list.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) choose(Number(li.dataset.i));
  });
  input.addEventListener('blur', () => setTimeout(close, 100));

  return { input, close, cancel };
}
