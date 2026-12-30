// What stops a listing from being saved, and showing each mistake in red under its own field.
import { DAYS } from '../lib/hours.js';
import { html, mount } from '../lib/html.js';
import { icon } from './icons.js';
import { inPhilippines } from './centres.js';

const isLink = (s) => /^https?:\/\/[^\s]+\.[^\s]+/i.test(s);
const isEmail = (s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);
const badNumber = (s, max) => Number.isNaN(Number(s)) || Math.abs(Number(s)) > max;

/** The two numbers of the map location: each one right, both or none, and somewhere in the Philippines. */
function spotMistake({ latitude, longitude }) {
  if (latitude && badNumber(latitude, 90)) return ['#latitude', 'Latitude must be one number, like 10.3157.'];
  if (longitude && badNumber(longitude, 180)) return ['#longitude', 'Longitude must be one number, like 123.8854.'];
  if (latitude && !longitude) return ['#longitude', 'Add the longitude too, or remove the pin.'];
  if (longitude && !latitude) return ['#latitude', 'Add the latitude too, or remove the pin.'];
  if (latitude && !inPhilippines({ lat: Number(latitude), lng: Number(longitude) })) return ['#latitude', 'This spot is outside the Philippines. Check the two numbers.'];
  return null;
}

/**
 * Every mistake, in the order of the form: [[selector of the field, message], ...].
 * v holds what is typed, as text: name, category, town (is one chosen?), slug, takenSlug (the last web address the
 * database refused), facebook, website, email, latitude, longitude, hours ({ mon: { closed, o1, c1, o2, c2 } }),
 * prices ([{ id, name, price }]), pasted (lines still in the "Paste a whole list" box), starts, expires, scopeIssue (from featured.js), status, consent.
 */
export function findMistakes(v) {
  const out = [];
  const bad = (field, text) => out.push([field, text]);
  if (v.name.length < 2) bad('#name', 'Business name is required.');
  if (!v.category) bad('#category_id', 'Choose a category.');
  if (!v.town) bad('#loc-field input', 'Choose the city / municipality from the list.');
  const spot = spotMistake(v);
  if (spot) bad(...spot);
  if (v.name.length >= 2 && !v.slug) bad('#slug', 'Web address is required.');
  else if (v.slug && v.slug === v.takenSlug) bad('#slug', 'Another listing already uses this web address. Change it a little.');
  if (v.email && !isEmail(v.email)) bad('#email', 'This email looks wrong.');
  if (v.facebook && !isLink(v.facebook)) bad('#facebook_url', 'Facebook link must start with https://');
  if (v.website && !isLink(v.website)) bad('#website_url', 'Website link must start with https://');
  for (const d of DAYS) {
    const h = v.hours[d];
    if (h.closed) continue;
    for (const n of ['1', '2']) {
      const [from, to] = [h[`o${n}`], h[`c${n}`]];
      if (from && !to) bad(`[name="c${n}_${d}"]`, 'Add the closing time, or clear the opening time.');
      if (to && !from) bad(`[name="o${n}_${d}"]`, 'Add the opening time, or clear the closing time.');
    }
  }
  for (const p of v.prices || []) if (p.price && !p.name) bad(`[data-row="${p.id}"] [data-price-name]`, 'Type what this price is for, or remove the row.');
  if (v.pasted) bad('#price-text', 'These lines are not in the list yet. Press "Add these lines", or empty this box.');
  if (v.starts && v.expires && v.expires < v.starts) bad('#expires_at', 'Expiry date must be after the start date.');
  if (v.scopeIssue) bad('#featured_scope', v.scopeIssue);
  if (v.status === 'active' && !v.consent) bad('#consent', 'Tick "The owner agreed…" before making the listing Active.');
  return out;
}

/** The fields a page needs before it can be previewed. */
export const PREVIEW_NEEDS = ['#name', '#category_id', '#loc-field input'];

/**
 * The red messages of one form. show(list) puts every message under its field; keep(list) takes away the ones that are
 * no longer in the list (it never adds one, so nothing turns red while you are still typing).
 */
export function mistakeMarks(form) {
  const shown = new Map();   // selector -> the message element
  const remove = (sel) => {
    const field = form.querySelector(sel);
    field?.removeAttribute('aria-invalid');
    field?.removeAttribute('aria-describedby');
    shown.get(sel).remove();   // also when the field itself is gone (a removed price)
    shown.delete(sel);
  };
  const add = (sel, text) => {
    const field = form.querySelector(sel);
    const p = document.createElement('p');
    p.className = 'field-error';
    p.id = `error-${field.name || field.dataset.mark || 'town'}`;
    mount(p, html`${icon('circle-alert')}<span>${text}</span>`);
    // Under the field itself: after its label (ticks), its box with /b/ (web address) or its list (town), or the
    // whole row (a day, a price)
    const day = field.closest('.hours-row, .price-row');
    if (day) day.append(p); else (field.closest('.check, .slug-row, .combo') || field).after(p);
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', p.id);
    shown.set(sel, p);
  };
  return {
    show(list) {
      for (const sel of [...shown.keys()]) remove(sel);
      for (const [sel, text] of list) add(sel, text);
    },
    keep(list) {
      const now = new Map(list);
      for (const [sel, p] of [...shown]) {
        if (!now.has(sel)) remove(sel);
        else if (p.textContent !== now.get(sel)) p.querySelector('span').textContent = now.get(sel);
      }
    },
  };
}
