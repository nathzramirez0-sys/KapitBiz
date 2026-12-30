// What helps visitors find a business: Near me, the map with pins, suggestions while typing, the saved list, "New".
import test from 'node:test';
import assert from 'node:assert/strict';
import { distanceKm, roundSpot, byDistance } from '../public/assets/js/lib/distance.js';
import { isNew, distanceText } from '../public/assets/js/lib/format.js';
import { toPixels, toSpot } from '../public/assets/js/components/map.js';
import { fitTo, groupPins } from '../public/assets/js/components/tile-map.js';
import { splitNear, searchWords, onlyNear } from '../public/assets/js/lib/where-words.js';

globalThis.location ??= new URL('https://kapitbiz.pages.dev/');   // lib/api.js looks at the address when it loads
const { starts, suggestions } = await import('../public/assets/js/components/what-search.js');

const kept = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) } });
const { savedIds, isSaved, toggleSaved, forget, MAX_SAVED } = await import('../public/assets/js/lib/saved.js');
const { look } = await import('../public/assets/js/lib/look.js');

const CEBU = { lat: 10.3157, lng: 123.8854 }; const MANILA = { lat: 14.5995, lng: 120.9842 }; const BAGUIO = { lat: 16.4023, lng: 120.596 };
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not within ${by} of ${b}`);

test('near me: distances are right, in both directions', () => {
  near(distanceKm(MANILA, CEBU), 572, 4, 'Manila to Cebu');
  near(distanceKm(CEBU, MANILA), distanceKm(MANILA, CEBU), 1e-9);
  near(distanceKm(MANILA, BAGUIO), 205, 3, 'Manila to Baguio');
  assert.equal(distanceKm(CEBU, CEBU), 0);
});

test('near me: what leaves the browser is rounded, at most about 1 km off', () => {
  assert.deepEqual(roundSpot({ lat: 10.315678, lng: 123.885432 }), { lat: 10.32, lng: 123.89 });
  for (const s of [CEBU, MANILA, BAGUIO, { lat: 5.03499, lng: 119.77501 }]) assert.ok(distanceKm(s, roundSpot(s)) < 0.8);
});

test('near me: rows get the exact order and distance', () => {
  const rows = [{ id: 'baguio', latitude: '16.4023', longitude: '120.596' }, { id: 'cebu', latitude: 10.3157, longitude: 123.8854 }];
  const out = byDistance(rows, MANILA);
  assert.deepEqual(out.map((r) => r.id), ['baguio', 'cebu']);
  near(out[0].km, 205, 3);
  assert.equal(rows[0].km, undefined, 'the rows given are not changed');
});

test('distance in words', () => {
  assert.equal(distanceText(0.2), 'Less than 1 km away');
  assert.equal(distanceText(2.44), '2.4 km away');
  assert.equal(distanceText(9.96), '10 km away');
  assert.equal(distanceText(38.4), '38 km away');
  assert.equal(distanceText(1234.4), '1,234 km away');
});

test('"New": the first 14 days, also when a clock is a little behind', () => {
  const now = Date.parse('2026-12-30T08:00:00Z');
  assert.equal(isNew('2026-12-30T07:00:00Z', now), true);
  assert.equal(isNew('2026-12-16T09:00:00Z', now), true);
  assert.equal(isNew('2026-12-16T07:00:00Z', now), false);
  assert.equal(isNew('2026-12-30T09:00:00Z', now), true, 'an hour ahead');
  assert.equal(isNew('2027-02-01T00:00:00Z', now), false);
  for (const v of [null, undefined, '', 'soon']) assert.equal(isNew(v, now), false);
});

test('map: a place on the screen and back again', () => {
  for (const zoom of [5, 11, 18]) for (const s of [CEBU, MANILA, BAGUIO]) {
    const p = toPixels(s.lat, s.lng, zoom); const back = toSpot(p.x, p.y, zoom);
    near(back.lat, s.lat, 1e-6); near(back.lng, s.lng, 1e-6);
  }
});

test('map: opens so that every pin is on it, as close as that allows', () => {
  const [w, h] = [375, 420];
  for (const spots of [[MANILA, CEBU, BAGUIO], [MANILA, { lat: 14.61, lng: 120.99 }]]) {
    const v = fitTo(spots, w, h); const mid = toPixels(v.lat, v.lng, v.zoom);
    for (const s of spots) { const p = toPixels(s.lat, s.lng, v.zoom); assert.ok(Math.abs(p.x - mid.x) <= w / 2 && Math.abs(p.y - mid.y) <= h / 2); }
  }
  assert.ok(fitTo([MANILA, { lat: 14.61, lng: 120.99 }], w, h).zoom > fitTo([MANILA, CEBU], w, h).zoom);
  assert.equal(fitTo([CEBU], w, h).zoom, 15, 'one business: not closer than the streets around it');
});

test('map: pins that would touch become one with a number, and come apart when you zoom in', () => {
  const items = [{ id: 1, ...CEBU }, { id: 2, lat: CEBU.lat + 0.004, lng: CEBU.lng }, { id: 3, ...MANILA }];
  assert.deepEqual(groupPins(items, 6).map((g) => g.items.length), [2, 1]);
  assert.deepEqual(groupPins(items, 16).map((g) => g.items.length), [1, 1, 1]);
  assert.deepEqual(groupPins([], 6), []);
});

test('suggestions: the start of any word, without accents or signs', () => {
  assert.ok(starts('Aling Nena’s Carinderia', 'nena'));
  assert.ok(starts('Peñafrancia Café', 'penaf'));
  assert.ok(starts('Piña cloth', 'pi'));
  assert.ok(starts('Food & Restaurants', 'restau'));
  assert.ok(!starts('Carinderia', 'deria'), 'not the middle of a word');
});

test('suggestions: categories, services once, then businesses with a matching name first', () => {
  const categories = [{ name: 'Food and Restaurants', slug: 'food-restaurants', icon: '' }, { name: 'Shops and Retail', slug: 'shops-retail', icon: '' }];
  const row = (name, tags) => ({ name, tags, slug: name.toLowerCase(), location_name: 'Cebu City', province_name: 'Cebu', region_name: 'Central Visayas' });
  const rows = [row('Ribs House', ['Lechon', 'ribs']), row('Lechon ni Juan', ['lechon', 'delivery'])];
  const out = suggestions('lec', categories, rows);
  assert.deepEqual(out.map((s) => [s.kind, s.name]), [['service', 'Lechon'], ['business', 'Lechon ni Juan'], ['business', 'Ribs House']]);
  assert.match(out[1].place, /Cebu City/);
  assert.deepEqual(suggestions('food', categories, []).map((s) => [s.kind, s.slug]), [['category', 'food-restaurants']]);
  assert.equal(suggestions('a', [...categories, ...categories], Array.from({ length: 9 }, (_, i) => row(`A${i}`, [`a${i}`]))).length, 9, '2 categories, 3 services and 4 businesses');
});

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
test('saved list: on, off, the last one first', () => {
  kept.clear();
  assert.equal(toggleSaved(id(1)), true); assert.equal(toggleSaved(id(2)), true);
  assert.deepEqual(savedIds(), [id(2), id(1)]);
  assert.equal(toggleSaved(id(1)), false); assert.equal(isSaved(id(1)), false); assert.equal(isSaved(id(2)), true);
  forget([id(2)]); assert.deepEqual(savedIds(), []);
});

test('saved list: has an end, and nonsense in the storage does no harm', () => {
  kept.clear();
  for (let i = 0; i < MAX_SAVED + 5; i++) toggleSaved(id(i));
  assert.equal(savedIds().length, MAX_SAVED); assert.equal(savedIds()[0], id(MAX_SAVED + 4), 'the newest stays');
  for (const bad of ['', '{', '{"a":1}', '"x"', 'null']) { kept.set('kb-saved', bad); assert.deepEqual(savedIds(), []); }
  kept.set('kb-saved', JSON.stringify([id(1), 7, null, "x') or 1=1"])); assert.deepEqual(savedIds(), [id(1)]);
});

test('colors: only light and dark count, everything else follows the device', () => {
  kept.clear(); assert.equal(look(), 'auto');
  kept.set('kb-theme', 'dark'); assert.equal(look(), 'dark');
  kept.set('kb-theme', 'pink'); assert.equal(look(), 'auto');
});

test('"near me" in a search: the words go, the wish stays', () => {
  for (const [typed, q] of [
    ['lechon near me', 'lechon'], ['Lechon Near Me?', 'Lechon'], ['near me', ''], ['near me lechon', 'lechon'], ['  lechon   near-me ', 'lechon'],
    ['resorts nearby', 'resorts'], ['nearest pharmacy', 'pharmacy'], ['coffee shop close to me', 'coffee shop'], ['salon around here', 'salon'],
    ['lechon malapit sa akin', 'lechon'], ["lechon malapit sa 'kin", 'lechon'], ['Malapit na botika', 'botika'], ['kainan malapit dito', 'kainan'],
    ['lechon na malapit sa akin', 'lechon'], ['malapit sa akin na lechon', 'lechon'], ['kainan na malapit dito', 'kainan'], ['botika na malapit', 'botika'],
    ['lechon sa malapit dito', 'lechon'], ['lechon malapit saken', 'lechon'], ['near me in Cebu', 'Cebu'], ['lechon near me sa Cebu', 'lechon Cebu'],
    ['lechon near to me', 'lechon'], ['the nearest lechon', 'lechon'], ['Drive In near me', 'Drive In'],
    ['pinakamalapit na vulcanizing', 'vulcanizing'], ['hotel in bohol near me', 'hotel in bohol'],
  ]) assert.deepEqual(splitNear(typed), { q, near: true }, typed);
});

test('"near" with a place, and names that only look like it, are not "near me"', () => {
  for (const typed of ['lechon near cebu', 'lechon malapit sa cebu', 'botika na malapit sa cebu', 'lechon', 'Mear Mechanics', 'me', 'Nearline Supplies', 'near', '']) {
    assert.deepEqual(splitNear(typed), { q: typed, near: false }, typed);
  }
  for (const v of [null, undefined]) assert.deepEqual(splitNear(v), { q: '', near: false });
});

test('"near me" as the place: only when nothing else is there', () => {
  for (const typed of ['near me', 'Malapit sa akin', 'nearby']) assert.equal(onlyNear(typed), true, typed);
  for (const typed of ['cebu', 'near cebu', 'near me cebu', '', null]) assert.equal(onlyNear(typed), false, String(typed));
});

test('words that only say where are not looked for, unless there is nothing else', () => {
  for (const [typed, sent] of [
    ['lechon near cebu', 'lechon cebu'], ['lechon in cebu', 'lechon cebu'], ['lechon sa Cebu', 'lechon Cebu'], ['lechon malapit sa cebu', 'lechon cebu'],
    ['hotel near the beach', 'hotel beach'], ['near cebu', 'cebu'], ['botika na malapit sa cebu', 'botika cebu'], ['kape at tinapay', 'kape tinapay'],
    ['lechon cebu', 'lechon cebu'], ['SA Motors', 'SA Motors'], ['Drive In', 'Drive In'], ['The Coffee Bean', 'The Coffee Bean'],
    ['near', 'near'], ['in', 'in'], ['sa', 'sa'], ['', ''],
  ]) assert.equal(searchWords(typed), sent, typed);
});
