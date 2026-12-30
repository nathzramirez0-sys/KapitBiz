// "What are you looking for?" with suggestions: categories, services and businesses that match what is typed.
// Enter without choosing one still searches for the text itself.
import { html } from '../lib/html.js';
import { rpc, getCategories } from '../lib/api.js';
import { placeLabel } from '../lib/format.js';
import { splitNear, searchWords } from '../lib/where-words.js';
import { t, td } from '../i18n/index.js';
import { icon } from './icons.js';
import { categoryLook } from './categories.js';
import { combo } from './combo.js';

/** Small letters without accents, so "pina" finds "Piña". */
const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** Does a word in the text start with what was typed? */
export const starts = (text, typed) => ` ${plain(text).replace(/[^\p{L}\p{N}]+/gu, ' ')}`.includes(` ${plain(typed).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()}`);

/** The list for a text: at most 2 categories, 3 services and 4 businesses. rows: from search_businesses. */
export function suggestions(typed, categories, rows) {
  const cats = categories.filter((c) => starts(td(c.name), typed) || starts(c.name, typed)).slice(0, 2)
    .map((c) => ({ kind: 'category', name: td(c.name), slug: c.slug, icon: categoryLook(c).icon }));
  const tags = new Map();   // "Lechon" and "lechon" are one service
  for (const tag of rows.flatMap((b) => b.tags || [])) if (starts(tag, typed) && !tags.has(plain(tag))) tags.set(plain(tag), tag);
  const names = [...rows.filter((b) => starts(b.name, typed)), ...rows.filter((b) => !starts(b.name, typed))].slice(0, 4);
  return [...cats,
    ...[...tags.values()].slice(0, 3).map((name) => ({ kind: 'service', name, icon: 'search' })),
    ...names.map((b) => ({ kind: 'business', name: b.name, slug: b.slug, icon: 'store',
      place: placeLabel(b.location_name, b.province_name, b.region_name) }))];
}

/** Draws the field in container. onChoose gets { kind: 'category'|'service'|'business', name, slug, near }; near: "near me" was typed too. */
export function whatSearch(container, { id, value = '', labelClass, inputClass, onChoose }) {
  const box = combo(container, {
    id, label: t('search.whatLabel'), placeholder: t('search.whatPlaceholder'), labelClass, inputClass, icons: true,
    attrs: html`name="q" enterkeyhint="search"`,
    load: async (typed, signal) => {
      const q = searchWords(splitNear(typed).q);
      if (q.length < 2) return null;   // only "near me" so far
      const [cats, rows] = await Promise.all([getCategories().catch(() => []), rpc('search_businesses', { p_q: q, p_limit: 12 }, { signal })]);
      return suggestions(q, cats, rows);
    },
    draw: (s) => html`<span class="combo-icon" aria-hidden="true">${icon(s.icon)}</span><span class="combo-name">${s.name}</span>
      <span class="combo-context">${s.kind === 'business' ? s.place : t(`search.${s.kind}`)}</span>`,
    found: (n) => (n === 1 ? t('search.foundOne') : t('search.found', { count: n })),
    onChoose: (s) => { const { near } = splitNear(box.input.value); box.input.value = s.kind === 'service' ? s.name : ''; onChoose({ ...s, near }); },
  });
  box.input.value = value;
  return { input: box.input, close() { box.cancel(); box.close(); } };
}
