// The listing form: what stops a save (admin/mistakes.js) and what the Preview tab gets (admin/preview-data.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findMistakes, PREVIEW_NEEDS } from '../public/assets/js/admin/mistakes.js';
import { previewData } from '../public/assets/js/admin/preview-data.js';
import { DAYS } from '../public/assets/js/lib/hours.js';

const day = (o = {}) => ({ closed: false, o1: '', c1: '', o2: '', c2: '', ...o });
const good = (o = {}) => ({
  name: 'Aling Nena Eatery', category: '3', town: true, slug: 'aling-nena-eatery-cebu-city', takenSlug: '',
  facebook: 'https://facebook.com/nena', website: '', email: 'nena@example.com', latitude: '10.3157', longitude: '123.8854',
  hours: Object.fromEntries(DAYS.map((d) => [d, day({ o1: '08:00', c1: '17:00' })])),
  starts: '2026-12-28', expires: '2027-12-28', scopeIssue: '', status: 'active', consent: true, ...o,
});
const fields = (o) => findMistakes(good(o)).map(([f]) => f);

test('form: a good listing has no mistakes, and optional fields may stay empty', () => {
  assert.deepEqual(fields(), []);
  assert.deepEqual(fields({ facebook: '', email: '', latitude: '', longitude: '', starts: '', expires: '',
    hours: Object.fromEntries(DAYS.map((d) => [d, day()])) }), []);
});

test('form: an empty form names every missing field, in the order of the form', () => {
  assert.deepEqual(fields({ name: '', category: '', town: false, slug: '' }), ['#name', '#category_id', '#loc-field input']);
  assert.deepEqual(PREVIEW_NEEDS, ['#name', '#category_id', '#loc-field input'], 'the same three are what a preview needs');
});

test('form: each wrong value is pointed at its own field', () => {
  assert.deepEqual(fields({ slug: '' }), ['#slug']);
  assert.deepEqual(fields({ facebook: 'facebook.com/nena' }), ['#facebook_url']);
  assert.deepEqual(fields({ website: 'javascript:alert(1)' }), ['#website_url']);
  assert.deepEqual(fields({ email: 'nena@' }), ['#email']);
  assert.deepEqual(fields({ latitude: '10.3, 123.8' }), ['#latitude']);
  assert.deepEqual(fields({ longitude: '181' }), ['#longitude']);
  assert.deepEqual(fields({ expires: '2026-12-01' }), ['#expires_at']);
  assert.deepEqual(fields({ scopeIssue: 'Pasig City is not in a province' }), ['#featured_scope']);
  assert.deepEqual(fields({ consent: false }), ['#consent']);
  assert.deepEqual(fields({ consent: false, status: 'draft' }), [], 'a Draft may wait for the consent');
});

test('form: a web address another listing has stays wrong until it is changed', () => {
  assert.deepEqual(fields({ takenSlug: 'aling-nena-eatery-cebu-city' }), ['#slug']);
  assert.deepEqual(fields({ takenSlug: 'aling-nena-eatery' }), []);
});

test('form: half-filled opening hours are pointed out instead of being dropped', () => {
  const hours = { ...good().hours, tue: day({ o1: '08:00' }), wed: day({ o1: '08:00', c1: '12:00', c2: '17:00' }), sun: day({ closed: true, o1: '08:00' }) };
  assert.deepEqual(fields({ hours }), ['[name="c1_tue"]', '[name="o2_wed"]'], 'a closed day does not count');
});

test('form: the map location needs both numbers, in the Philippines', () => {
  assert.deepEqual(fields({ longitude: '' }), ['#longitude']);
  assert.deepEqual(fields({ latitude: '' }), ['#latitude']);
  assert.equal(fields({ latitude: '123.8854', longitude: '10.3157' }).length, 1, 'swapped: one message, not two');
  assert.deepEqual(fields({ latitude: '48.85', longitude: '2.35' }), ['#latitude'], 'Paris');
});

test('form: a price needs a name, a name does not need a price', () => {
  assert.deepEqual(fields({ prices: [{ id: '1', name: 'Sisig', price: '' }, { id: '2', name: '', price: '' }] }), []);
  assert.deepEqual(fields({ prices: [{ id: '1', name: 'Sisig', price: '180' }, { id: '2', name: '', price: '90' }] }), ['[data-row="2"] [data-price-name]']);
});

test('form: pasted prices that are not in the list yet stop the save', () => {
  assert.deepEqual(fields({ pasted: 'Sisig - 180' }), ['#price-text']);
  assert.deepEqual(fields({ pasted: '' }), []);
});

const record = {
  name: 'Aling Nena Eatery', slug: 'aling-nena', address: 'Colon St', short_description: null, description: null, tags: ['bulalo'],
  phone: '0917 111 2222', messenger: null, whatsapp: null, email: null, facebook_url: null, website_url: null, latitude: null, longitude: null,
  hours: {}, package_id: 2, is_featured: true, featured_scope: 'city', status: 'draft', starts_at: '2026-12-28', expires_at: '2027-12-28',
};
const preview = (extra = {}) => previewData({
  id: 'biz-1',
  record: { ...record, ...extra }, category: { id: 3, name: 'Food', slug: 'food', is_active: true },
  place: { id: 9, name: 'Cebu City', slug: 'cebu-city', area_slug: 'cebu', hasProvince: true },
  photos: [{ id: 'x', storage_path: 'b/1.webp', thumb_path: 'b/1t.webp', width: 1200, height: 800, alt_text: 'Front', sort_order: 1 }],
});

test('preview: has what the business page draws', () => {
  const p = preview();
  assert.equal(p.name, 'Aling Nena Eatery');
  assert.equal(p.id, 'biz-1', '"More to explore" leaves out the business with this id');
  assert.deepEqual(p.location, { id: 9, name: 'Cebu City', slug: 'cebu-city', area_slug: 'cebu' });
  assert.deepEqual(p.photos, [{ path: 'b/1.webp', thumb: 'b/1t.webp', width: 1200, height: 800, alt: 'Front' }]);
  assert.equal(p.is_featured, true);
  assert.equal(p.is_sample, false);
});

test('preview: the owner\'s private details, notes and package never get into it', () => {
  const secret = { owner_name: 'Ana Cruz', owner_phone: '0999', owner_messenger: 'm', owner_email: 'ana@example.com', notes: 'paid cash', consent_to_publish: true, consent_date: '2026-12-01' };
  const text = JSON.stringify(preview(secret));
  for (const k of [...Object.keys(secret), 'package_id', 'status', 'expires_at', 'featured_scope']) assert.ok(!text.includes(`"${k}"`), k);
  for (const v of ['Ana Cruz', '0999', 'ana@example.com', 'paid cash']) assert.ok(!text.includes(v), v);
});

test('preview: the page is kept out of search engines and loads only the public stylesheet', () => {
  const page = readFileSync(new URL('../public/admin/preview.html', import.meta.url), 'utf8');
  assert.match(page, /<meta name="robots" content="noindex, nofollow">/);
  assert.deepEqual([...page.matchAll(/rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]), ['/assets/css/site.css']);
});

test('preview: the price list, and the notice until its last day', () => {
  const list = [{ name: 'Sisig', price: '180' }];
  assert.deepEqual(preview({ price_list: list }).price_list, list);
  const at = (today, until) => previewData({ record: { ...record, notice: 'Closed on January 1', notice_until: until }, category: {}, place: {}, today }).notice;
  assert.equal(at('2027-01-01', '2027-01-01'), 'Closed on January 1');
  assert.equal(at('2027-01-02', '2027-01-01'), null);
  assert.equal(at('2027-01-02', null), 'Closed on January 1', 'no last day: it stays');
  assert.equal(preview().notice, null);
});
