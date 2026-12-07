/**
 * Location autocomplete (accessible combobox). Searches every active region,
 * province and city/municipality; places that already have listings come first.
 *
 *   const box = placeSearch(container, { onSelect(place) {...} });
 *   box.value -> { kind: 'city'|'province'|'region', id, name, area_slug, slug } or null
 */
import { html, mount } from '../lib/html.js';
import { rpc } from '../lib/api.js';
import { t } from '../i18n/index.js';

let seq = 0;

export function placeSearch(container, {
  label = t('search.whereLabel'), placeholder = t('search.wherePlaceholder'), initial = null, onSelect,
  kinds = null,          // e.g. ['city'] to offer cities/municipalities only
  fetcher = (q, signal) => rpc('search_places', { p_q: q, p_limit: kinds ? 25 : 10 }, { signal }),
  required = false,
} = {}) {
  const id = `place-${++seq}`;
  mount(container, html`
    <label for="${id}" class="field-label">${label}</label>
    <div class="combo">
      <input id="${id}" class="input" type="text" role="combobox" autocomplete="off" spellcheck="false"
        aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list" placeholder="${placeholder}" ${required ? 'required' : ''}>
      <ul id="${id}-list" class="combo-list" role="listbox" hidden></ul>
    </div>`);
  const input = container.querySelector('input');
  const list = container.querySelector('ul');
  let items = [];
  let active = -1;
  let timer = null;
  let controller = null;
  const state = { value: initial };
  if (initial) input.value = initial.name;

  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
  const highlight = (i) => {
    active = i;
    [...list.children].forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    if (i >= 0 && list.children[i]) {
      input.setAttribute('aria-activedescendant', list.children[i].id);
      list.children[i].scrollIntoView({ block: 'nearest' });
    }
  };
  const choose = (i) => {
    const p = items[i];
    if (!p) return;
    state.value = p;
    input.value = p.name;
    close();
    onSelect?.(p);
  };

  const show = () => {
    if (!items.length) {
      mount(list, html`<li class="combo-empty" role="option" aria-disabled="true">${t('search.noPlaces')}</li>`);
    } else {
      mount(list, html`${items.map((p, i) => html`
        <li id="${id}-opt-${i}" role="option" aria-selected="false" data-i="${i}">
          <span class="combo-name">${p.name}</span>
          <span class="combo-context">${t(`search.kind.${p.kind}`)}${p.context ? html` · ${p.context}` : ''}</span>
          ${Number(p.listing_count) > 0 ? html`<span class="combo-count">${t('search.hasListings', { count: p.listing_count })}</span>` : ''}
        </li>`)}`);
    }
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    highlight(-1);
  };

  input.addEventListener('input', () => {
    state.value = null;
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) { close(); if (!q) onSelect?.(null); return; }
    timer = setTimeout(async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        items = await fetcher(q, controller.signal);
        if (kinds) items = items.filter((p) => kinds.includes(p.kind));
        if (document.activeElement === input) show();
      } catch (e) { if (e.name !== 'AbortError') close(); }
    }, 200);
  });
  input.addEventListener('keydown', (e) => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(Math.min(active + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(Math.max(active - 1, 0)); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { close(); }
  });
  list.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in input
  list.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) choose(Number(li.dataset.i));
  });
  input.addEventListener('blur', () => setTimeout(close, 100));

  return {
    get value() { return state.value; },
    clear() { state.value = null; input.value = ''; },
    input,
  };
}
