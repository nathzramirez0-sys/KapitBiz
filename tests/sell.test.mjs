// What helps owners sell and renew: the map location, the price list, the checklist, views and taps, cropping photos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startView, parseSpot, inPhilippines } from '../public/assets/js/admin/centres.js';
import { missingInfo, missingText } from '../public/assets/js/admin/missing.js';
import { FULL, fitRatio, turnBox, moveBox, pullCorner } from '../public/assets/js/admin/crop-box.js';
import { parsePriceLine } from '../public/assets/js/admin/price-lines.js';
import { priceText } from '../public/assets/js/lib/format.js';

globalThis.window ??= {};   // the admin files look for window.supabase when they load
const { perDay, ownerCounts, countsText } = await import('../public/assets/js/admin/counts.js');

test('map location: every province and region without one has a place to start, inside the country', () => {
  const [head, ...lines] = readFileSync(new URL('../data/psgc/locations.csv', import.meta.url), 'utf8').trim().split(/\r?\n/);
  const at = head.split(',').indexOf('area_slug');
  const areas = new Set(lines.map((l) => l.split(',').at(at - head.split(',').length)));
  assert.ok(areas.size > 80, `${areas.size} areas`);
  for (const a of areas) { const v = startView(a); assert.equal(v.zoom, 11, `${a} has no centre in admin/centres.js`); assert.ok(inPhilippines(v), a); }
  assert.equal(startView(null).zoom, 5); assert.equal(startView('constructor').zoom, 5);
});

test('map location: the two numbers as Google Maps copies them', () => {
  assert.deepEqual(parseSpot('10.3157, 123.8854'), { lat: 10.3157, lng: 123.8854 });
  assert.deepEqual(parseSpot(' (10.3157,123.8854) '), { lat: 10.3157, lng: 123.8854 });
  for (const bad of ['', '10.3157', 'Cebu City', '10.3157, 223.8', '1, 2, 3', 'https://maps.google.com/?q=10.3,123.8']) assert.equal(parseSpot(bad), null, bad);
  assert.equal(inPhilippines({ lat: 123.8854, lng: 10.3157 }), false, 'swapped');
});

test('price list: a pasted menu', () => {
  const lines = {
    'Lechon belly - 850': ['Lechon belly', '850'],
    'Sisig ₱180': ['Sisig', '180'],
    '• Pancit canton: P1,250.50': ['Pancit canton', '1,250.50'],
    'Bulalo ..... 350': ['Bulalo', '350'],
    'Room for 2\tfrom ₱1,500': ['Room for 2', 'from ₱1,500'],
    'Party tray: from 1,500': ['Party tray', 'from ₱1,500'],
    'Puso: 10 per piece': ['Puso', '₱10 per piece'],
    'Kape 15/cup': ['Kape', '₱15/cup'],
    'Haircut - Php. 150': ['Haircut', '150'],
    'Halo-halo Php 95': ['Halo-halo', '95'],
    'Sisig-180': ['Sisig', '180'],
    'Sisig ₱180 only': ['Sisig', '₱180 only'],
    'Tapsilog 95,': ['Tapsilog', '95'],
    'Candy      5': ['Candy', '5'],               // a wide gap stands between a name and a price
    'Lechon   belly   850': ['Lechon belly', '850'],
    'Small ₱50 / Large ₱80': ['Small', '₱50 / Large ₱80'],
    'Piña juice 60': ['Piña juice', '60'],
    // a price from and to, or for two sizes, stays together
    'Haircut - 150-200': ['Haircut', '₱150-₱200'],
    'Haircut 150-200': ['Haircut', '₱150-₱200'],
    'Haircut: 150 - 200': ['Haircut', '₱150 - ₱200'],
    'Haircut: Php. 150 - 200': ['Haircut', '₱150 - ₱200'],
    'Haircut ₱150 - 200': ['Haircut', '₱150 - ₱200'],
    'Rebond 1,500 to 2,500': ['Rebond', '₱1,500 to ₱2,500'],
    'Van 3,500–4,000/day': ['Van', '₱3,500–₱4,000/day'],
    'Printing 20-50 per 50 pcs': ['Printing', '₱20-₱50 per 50 pcs'],
    'Hipon 200-250 / 250g': ['Hipon', '₱200-₱250 / 250g'],
    'Milk tea 70/90': ['Milk tea', '₱70/₱90'],
    // numbers that belong to the name
    'Bulalo for 2 - 350': ['Bulalo for 2', '350'],
    'Room 101 - 1,500': ['Room 101', '1,500'],
    'Room 201 - 500': ['Room 201', '500'],
    'Room 201 - 500-700': ['Room 201', '₱500-₱700'],
    'Shampoo 250 - 120': ['Shampoo 250', '120'],
    'Shoes size 36-40 - 350': ['Shoes size 36-40', '350'],
    'Shoes size 36 - 40 - 350': ['Shoes size 36 - 40', '350'],
    'Function hall 20-30 - 250': ['Function hall 20-30', '250'],
    'Bangus 1/2 kilo - 150': ['Bangus 1/2 kilo', '150'],
    'Liempo 1/2 kilo ₱250': ['Liempo 1/2 kilo', '250'],
    'Plywood 1/4 - 350': ['Plywood 1/4', '350'],
    'Tire 80/90-17 - 1,200': ['Tire 80/90-17', '1,200'],
    'Nails 2-1/2 80': ['Nails 2-1/2', '80'],
    'Breakfast 6:30 - 150': ['Breakfast 6:30', '150'],
    'Buy 1 take 1 - 99': ['Buy 1 take 1', '99'],
    'Voucher worth ₱500 - ₱400': ['Voucher worth ₱500', '400'],
    'Large/small ₱90/₱70': ['Large/small', '₱90/₱70'],
    // not clearly a price: only the name
    'Halo-halo': ['Halo-halo', ''],
    '7-Up': ['7-Up', ''],
    'Buy 1 take 1': ['Buy 1 take 1', ''],
    'Liempo 1/2 kilo': ['Liempo 1/2 kilo', ''],
    'Vitamin B-12': ['Vitamin B-12', ''],
    'Good for 2 to 3': ['Good for 2 to 3', ''],
    '₱150-₱200': ['₱150-₱200', ''],
    '0917 123 4567': ['0917 123 4567', ''],
  };
  const got = Object.fromEntries(Object.keys(lines).map((l) => { const r = parsePriceLine(l); return [l, [r.name, r.price]]; }));
  assert.deepEqual(got, lines);
  for (const empty of ['', '   ', '•', ' - ']) assert.equal(parsePriceLine(empty), null);
});

test('price list: nothing is cut off, and a very long line is quick', () => {
  assert.equal(parsePriceLine('Buffet 350 per head for minimum of 100 pax').price, '₱350 per head for minimum of 100 pax');
  const start = Date.now();
  for (const long of ['a '.repeat(50000), `a${' '.repeat(50000)}b`, '1-'.repeat(50000), `Sisig ${'1/'.repeat(90)}x`, `Sisig ${'1 to '.repeat(38)}x`, '. '.repeat(99)]) parsePriceLine(long);
  assert.ok(Date.now() - start < 300, `${Date.now() - start} ms`);
});

test('price list: how a price is shown', () => {
  assert.equal(priceText('850'), '₱850'); assert.equal(priceText('1250.5'), '₱1,250.50'); assert.equal(priceText('₱1,250'), '₱1,250');
  assert.equal(priceText('P99'), '₱99'); assert.equal(priceText('Php. 99'), '₱99'); assert.equal(priceText('from ₱500'), 'from ₱500'); assert.equal(priceText('ask'), 'ask');
  assert.equal(priceText(''), ''); assert.equal(priceText(null), '');
});

test('checklist: what a listing still needs', () => {
  const full = { photos: 2, hours: { mon: [['08:00', '17:00']] }, latitude: 10.3, longitude: 123.8, short_description: 'Lechon', phone: '0917' };
  assert.deepEqual(missingInfo(full), []);
  assert.deepEqual(missingInfo({}), ['photos', 'hours', 'map', 'about', 'contact']);
  assert.deepEqual(missingInfo({ ...full, hours: { note: 'By appointment', mon: [] } }), ['hours']);
  assert.deepEqual(missingInfo({ ...full, phone: ' ', messenger: 'nena' }), [], 'a chat is enough');
  assert.equal(missingText(['photos', 'map']), 'photos, map location');
});

test('views and taps: 30 days up to today, empty days too', () => {
  const rows = [{ day: '2026-12-30', kind: 'view', n: 5 }, { day: '2026-12-30', kind: 'call', n: 2 }, { day: '2026-12-01', kind: 'view', n: 3 },
    { day: '2026-12-01', kind: 'map', n: 4 }, { day: '2026-11-30', kind: 'view', n: 99 }];
  const r = perDay(rows, '2026-12-30');
  assert.equal(r.days.length, 30); assert.equal(r.days[0].day, '2026-12-01'); assert.equal(r.days.at(-1).day, '2026-12-30');
  assert.deepEqual([r.views, r.taps], [8, 6], 'the 31st day back does not count');
  assert.deepEqual(r.kinds, [['Map', 4], ['Call', 2]]);
  assert.equal(countsText({ views: 1, taps: 1200 }), '1 view, 1,200 taps');
});

test('views and taps: the sentence for the owner', () => {
  assert.equal(ownerCounts({ views: 0, taps: 0 }), '', 'nothing to boast about');
  assert.equal(ownerCounts({ views: 120, taps: 14 }), 'In the last 30 days your page was opened 120 times, and customers tapped your buttons (call, chat, map…) 14 times.');
  assert.equal(ownerCounts({ views: 1, taps: 0 }), 'In the last 30 days your page was opened 1 time.');
});

const inside = (b) => b.x >= -1e-9 && b.y >= -1e-9 && b.x + b.w <= 1 + 1e-9 && b.y + b.h <= 1 + 1e-9;
const shape = (b, W, H) => (b.w * W) / (b.h * H);
test('crop: the frame keeps its shape and never leaves the picture', () => {
  for (const [W, H] of [[1200, 800], [800, 1200], [3000, 500]]) for (const ratio of [3 / 2, 1]) {
    let b = fitRatio(FULL, ratio, W, H);
    assert.ok(inside(b)); assert.ok(Math.abs(shape(b, W, H) - ratio) < 1e-6);
    for (const [corner, dx, dy] of [['nw', 0.2, 0.1], ['se', 0.5, 0.5], ['ne', -0.3, 0.4], ['sw', -0.9, -0.9], ['se', -2, -2]]) {
      b = pullCorner(b, corner, dx, dy, ratio, W, H); assert.ok(inside(b), corner); assert.ok(Math.abs(shape(b, W, H) - ratio) < 1e-6, corner);
    }
    assert.ok(inside(moveBox(b, 5, -5)));
  }
});

test('crop: a corner moves, the opposite one stays; four quarter turns are none', () => {
  const b = { x: 0.2, y: 0.3, w: 0.4, h: 0.5 };
  const n = pullCorner(b, 'nw', 0.1, 0.1, null, 1000, 1000);
  assert.ok(Math.abs(n.x + n.w - 0.6) < 1e-9 && Math.abs(n.y + n.h - 0.8) < 1e-9 && Math.abs(n.x - 0.3) < 1e-9);
  let r = b; for (let i = 0; i < 4; i++) r = turnBox(r, true);
  for (const k of ['x', 'y', 'w', 'h']) { assert.ok(Math.abs(r[k] - b[k]) < 1e-9); assert.ok(Math.abs(turnBox(turnBox(b, true), false)[k] - b[k]) < 1e-9); }
});
