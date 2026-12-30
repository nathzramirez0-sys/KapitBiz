/**
 * Location autocomplete. Searches every active region, province and city/municipality; places that
 * already have listings come first. The field itself is components/combo.js.
 *
 *   const box = placeSearch(container, { onSelect(place) {...} });
 *   box.value -> { kind: 'city'|'province'|'region', id, name, area_slug, slug } or null
 *   box.set(place) / box.clear() -> change the choice from code (the input shows its name)
 *   box.close() -> close the suggestions, keeping what was typed (e.g. when the form is sent)
 *
 * labelClass / inputClass let a page use its own field look (the home hero uses
 * 'search__label' / 'search__input', the directory 'dir-search__label' / 'dir-search__input');
 * the defaults match the admin forms. kindIcons adds a small place-kind icon to each suggestion
 * (styled in the public site CSS only, so the admin leaves it off). nearMe: the page understands "near me" as a
 * place, so the field does not call it unknown.
 */
import { html } from '../lib/html.js';
import { rpc } from '../lib/api.js';
import { onlyNear } from '../lib/where-words.js';
import { t } from '../i18n/index.js';
import { icon } from './icons.js';
import { combo } from './combo.js';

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
  nearMe = false,
} = {}) {
  let value = initial;
  const box = combo(container, {
    id: `place-${++seq}`, label, placeholder, labelClass, inputClass, icons: kindIcons,
    attrs: required ? html`required` : '',
    load: async (q, signal) => {
      if (nearMe && onlyNear(q)) return null;
      const items = await fetcher(q, signal);
      return kinds ? items.filter((p) => kinds.includes(p.kind)) : items;
    },
    draw: (p) => html`
      ${kindIcons ? html`<span class="combo-icon" aria-hidden="true">${icon(KIND_ICONS[p.kind] || 'map-pin')}</span>` : ''}
      <span class="combo-name">${p.name}</span>
      <span class="combo-context">${t(`search.kind.${p.kind}`)}${p.context ? html` · ${p.context}` : ''}</span>
      ${Number(p.listing_count) > 0 ? html`<span class="combo-count">${t('search.hasListings', { count: p.listing_count })}</span>` : ''}`,
    none: t('search.noPlaces'),
    found: (n) => (n === 1 ? t('search.placesOne') : t('search.placesFound', { count: n })),
    onType: (q) => { value = null; if (!q) onSelect?.(null); },
    onChoose: (p) => { value = p; box.input.value = p.name; onSelect?.(p); },
  });
  if (initial) box.input.value = initial.name;

  const set = (p) => {
    box.cancel();
    value = p || null;
    box.input.value = p ? p.name : '';
    box.close();
  };
  return {
    get value() { return value; },
    set,
    clear() { set(null); },
    /** Close the suggestions (and drop a lookup still on its way), keeping the typed text. */
    close() { box.cancel(); box.close(); },
    input: box.input,
  };
}
