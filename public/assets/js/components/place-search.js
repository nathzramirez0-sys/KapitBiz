/**
 * Location autocomplete (accessible combobox). Searches every active region,
 * province and city/municipality; places that already have listings come first.
 *
 *   const box = placeSearch(container, { onSelect(place) {...} });
 *   box.value -> { kind: 'city'|'province'|'region', id, name, area_slug, slug } or null
 *   box.set(place) / box.clear() -> change the choice from code (the input shows its name)
 *   box.close() -> close the suggestions, keeping what was typed (e.g. when the form is sent)
 *
 * labelClass / inputClass let a page use its own field look (the home hero uses
 * 'search__label' / 'search__input', the directory 'dir-search__label' / 'dir-search__input');
 * the defaults match the admin forms. kindIcons adds a small place-kind icon to each suggestion
 * (styled in the public site CSS only, so the admin leaves it off).
 */
import { html, mount } from '../lib/html.js';
import { rpc } from '../lib/api.js';
import { t } from '../i18n/index.js';
import { icon } from './icons.js';

let seq = 0;

const KIND_ICONS = { city: 'map-pin', province: 'map', region: 'compass' };

export function placeSearch(container, {
  label = t('search.whereLabel'), placeholder = t('search.wherePlaceholder'), initial = null, onSelect,
  kinds = null,          // e.g. ['city'] to offer cities/municipalities only
  fetcher = (q, signal) => rpc('search_places', { p_q: q, p_limit: kinds ? 25 : 10 }, { signal }),
  required = false,
  labelClass = 'field-label',
  inputClass = 'input',
  kindIcons = false,
} = {}) {
  const id = `place-${++seq}`;
  mount(container, html`
    <label for="${id}" class="${labelClass}">${label}</label>
    <div class="combo">
      <input id="${id}" class="${inputClass}" type="text" role="combobox" autocomplete="off" spellcheck="false"
        aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list" placeholder="${placeholder}" ${required ? 'required' : ''}>
      <ul id="${id}-list" class="combo-list${kindIcons ? ' combo-list--icons' : ''}" role="listbox" aria-label="${label}" hidden></ul>
      <span class="sr-only" aria-live="polite" data-combo-status></span>
    </div>`);
  const input = container.querySelector('input');
  const list = container.querySelector('ul');
  const status = container.querySelector('[data-combo-status]');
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
    } else {
      input.removeAttribute('aria-activedescendant');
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
      mount(list, html`<li class="combo-empty" role="option" aria-disabled="true" aria-selected="false">${t('search.noPlaces')}</li>`);
    } else {
      mount(list, html`${items.map((p, i) => html`
        <li id="${id}-opt-${i}" role="option" aria-selected="false" data-i="${i}">
          ${kindIcons ? html`<span class="combo-icon" aria-hidden="true">${icon(KIND_ICONS[p.kind] || 'map-pin')}</span>` : ''}
          <span class="combo-name">${p.name}</span>
          <span class="combo-context">${t(`search.kind.${p.kind}`)}${p.context ? html` · ${p.context}` : ''}</span>
          ${Number(p.listing_count) > 0 ? html`<span class="combo-count">${t('search.hasListings', { count: p.listing_count })}</span>` : ''}
        </li>`)}`);
    }
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    highlight(-1);
    // Screen readers hear how many suggestions appeared (the list itself is only read on arrow keys)
    status.textContent = !items.length ? t('search.noPlaces')
      : items.length === 1 ? t('search.placesOne') : t('search.placesFound', { count: items.length });
  };

  input.addEventListener('input', () => {
    state.value = null;
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) { controller?.abort(); close(); status.textContent = ''; if (!q) onSelect?.(null); return; }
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
  // Stop a lookup that is still waiting (debounce or request), so its list never opens late
  const cancel = () => { clearTimeout(timer); controller?.abort(); };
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

  const set = (p) => {
    cancel();
    state.value = p || null;
    input.value = p ? p.name : '';
    close();
  };

  return {
    get value() { return state.value; },
    set,
    clear() { set(null); },
    /** Close the suggestions (and drop a lookup still on its way), keeping the typed text. */
    close() { cancel(); close(); },
    input,
  };
}
