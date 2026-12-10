// Unit tests for the pure browser helpers (escaping, hours, formatting, SEO).
import test from 'node:test';
import assert from 'node:assert/strict';
import { html, esc, raw, safeUrl } from '../public/assets/js/lib/html.js';
import { openStatus, formatTime, rangesFor, toMinutes } from '../public/assets/js/lib/hours.js';
import { phDigits, telHref, whatsappHref, messengerHref, mailHref, peso, truncate } from '../public/assets/js/lib/format.js';
import { businessTitle, businessJsonLd } from '../public/assets/js/lib/business-seo.js';
import { slugify, displayCityName, fixMojibake, splitRegionName } from '../scripts/psgc/import-psgc.mjs';
import { injectHead, safeJson } from '../functions/_lib/shared.js';
import { categoryLook } from '../public/assets/js/components/categories.js';
import { hasIcon } from '../public/assets/js/components/icons.js';
import { ISLANDS, islandOf } from '../public/assets/js/lib/islands.js';

test('html`` escapes database values (XSS)', () => {
  const name = '<img src=x onerror=alert(1)>"\'`&';
  const out = String(html`<h3 title="${name}">${name}</h3>`);
  assert.ok(!out.includes('<img'));
  assert.ok(out.includes('&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&#96;&amp;'));
  assert.equal(String(html`<p>${raw('<b>ok</b>')}</p>`), '<p><b>ok</b></p>');
  assert.equal(String(html`${['<a>', '<b>']}`), '&lt;a&gt;&lt;b&gt;');
  assert.equal(esc(null), '');
});

test('safeUrl blocks javascript: and other schemes', () => {
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl(' JaVaScRiPt:alert(1)'), null);
  assert.equal(safeUrl('data:text/html,<script>'), null);
  assert.equal(safeUrl('https://example.com/a b'), 'https://example.com/a%20b');
  assert.equal(safeUrl('not a url'), null);
});

test('messenger/whatsapp/phone links', () => {
  assert.equal(phDigits('0917 123 4567'), '639171234567');
  assert.equal(phDigits('+63 917-123-4567'), '639171234567');
  assert.equal(phDigits('9171234567'), '639171234567');
  assert.equal(telHref('(02) 8123 4567'), 'tel:+63281234567');
  assert.equal(whatsappHref('0917 123 4567'), 'https://wa.me/639171234567');
  assert.equal(telHref('call me'), null);
  assert.equal(messengerHref('lolanenas'), 'https://m.me/lolanenas');
  assert.equal(messengerHref('@lola.nenas'), 'https://m.me/lola.nenas');
  assert.equal(messengerHref('https://m.me/lolanenas'), 'https://m.me/lolanenas');
  assert.equal(messengerHref('https://evil.example/x'), null);
  assert.equal(messengerHref('javascript:alert(1)'), null);
  assert.equal(messengerHref('a"><script>'), null);
  assert.equal(mailHref('a@b.co'), 'mailto:a@b.co');
  assert.equal(mailHref('a@b.co"><x'), null);
});

test('peso formatting and truncate', () => {
  assert.match(peso(1499), /₱\s?1,499$/);
  assert.match(peso(99.5), /₱\s?99\.50$/);
  assert.equal(truncate('a '.repeat(200), 20).length <= 20, true);
});

// 2026-12-07 is a Monday. Times are given in UTC; Manila = UTC+8.
const at = (iso) => new Date(iso);
const HOURS = {
  mon: [['08:00', '17:00']], tue: [['08:00', '12:00'], ['13:00', '17:00']], wed: [['18:00', '02:00']],
  thu: [], fri: [['00:00', '24:00']], sat: [], sun: [],
};

test('open now uses Manila time, not the visitor time zone', () => {
  // 01:00 UTC Monday = 09:00 Monday in Manila -> open
  assert.deepEqual(openStatus(HOURS, at('2026-12-07T01:00:00Z')), { state: 'open', closes: 17 * 60 });
  // 10:00 UTC Monday = 18:00 Manila -> closed, opens Tue 08:00
  const s = openStatus(HOURS, at('2026-12-07T10:00:00Z'));
  assert.equal(s.state, 'closed'); assert.equal(s.opens, 480); assert.equal(s.inDays, 1);
});

test('lunch break and overnight ranges', () => {
  // Tue 12:30 Manila = 04:30 UTC -> closed for lunch, opens 13:00 same day
  const lunch = openStatus(HOURS, at('2026-12-08T04:30:00Z'));
  assert.equal(lunch.state, 'closed'); assert.equal(lunch.opens, 780); assert.equal(lunch.inDays, 0);
  // Wed 23:00 Manila -> open (closes 02:00)
  assert.deepEqual(openStatus(HOURS, at('2026-12-09T15:00:00Z')), { state: 'open', closes: 120 });
  // Thu 01:30 Manila (Thursday itself is closed) -> still open from Wednesday night
  assert.deepEqual(openStatus(HOURS, at('2026-12-09T17:30:00Z')), { state: 'open', closes: 120 });
  // Thu 03:00 Manila -> closed, next opening Fri 00:00
  const thu = openStatus(HOURS, at('2026-12-09T19:00:00Z'));
  assert.equal(thu.state, 'closed'); assert.equal(thu.dayKey, 'fri');
  // Fri -> open 24 hours
  assert.deepEqual(openStatus(HOURS, at('2026-12-11T06:00:00Z')), { state: 'open', allDay: true });
});

test('hours edge cases', () => {
  assert.deepEqual(openStatus(null), { state: 'unknown' });
  assert.deepEqual(openStatus({ mon: [] }), { state: 'unknown' });
  assert.equal(toMinutes('25:00'), null);
  assert.deepEqual(rangesFor({ mon: [['bad', '10:00'], ['09:00', '10:00']] }, 'mon'), [[540, 600]]);
  assert.equal(formatTime(0), '12:00 MN');
  assert.equal(formatTime(720), '12:00 NN');
  assert.equal(formatTime(13 * 60 + 5), '1:05 PM');
});

const sampleBiz = {
  slug: 'x', name: 'Lola Nena</script>', short_description: 'Ilocano food', description: null,
  phone: '0917', hours: { mon: [['08:00', '24:00']] }, facebook_url: 'javascript:alert(1)', website_url: 'https://a.example',
  category: { name: 'Food and Restaurants' }, location: { name: 'Laoag City' }, province: { name: 'Ilocos Norte' },
  region: { name: 'Ilocos Region' }, latitude: null, longitude: null,
};

test('SEO title format and JSON-LD', () => {
  assert.equal(businessTitle(sampleBiz), 'Lola Nena</script> in Laoag City, Ilocos Norte | KapitBiz');
  const ld = businessJsonLd(sampleBiz, 'https://k.example/b/x', []);
  assert.equal(ld['@type'], 'LocalBusiness');
  assert.equal(ld.address.addressRegion, 'Ilocos Norte');
  assert.deepEqual(ld.sameAs, ['https://a.example']);
  assert.equal(ld.openingHoursSpecification[0].closes, '23:59');
  const metroBiz = { ...sampleBiz, province: null, region: { name: 'Metro Manila' }, location: { name: 'Quezon City' } };
  assert.equal(businessTitle(metroBiz), 'Lola Nena</script> in Quezon City, Metro Manila | KapitBiz');
});

test('server-side head injection is escaped', () => {
  const json = safeJson({ name: '</script><script>alert(1)</script>' });
  assert.ok(!json.includes('</script>'));
  const page = '<head><!-- seo:start x --><title>a</title><!-- seo:end --></head>';
  assert.equal(injectHead(page, '<title>b</title>'), '<head><title>b</title></head>');
});

test('PSGC import helpers', () => {
  assert.equal(slugify('Las Piñas City'), 'las-pinas-city');
  assert.equal(slugify('Dasmariñas & Co.'), 'dasmarinas-and-co');
  assert.equal(displayCityName('City of Cebu '), 'Cebu City');
  assert.equal(displayCityName('Quezon City'), 'Quezon City');
  assert.equal(fixMojibake('Las PiÃ±as'), 'Las Piñas');
  assert.equal(fixMojibake('Normal'), 'Normal');
  assert.deepEqual(splitRegionName('1300000000', 'National Capital Region (NCR)'), { name: 'Metro Manila', short: 'NCR', slug: 'metro-manila' });
  assert.equal(splitRegionName('0700000000', 'Region VII (Central Visayas)').slug, 'central-visayas');
});

test('category looks: every starting category is mapped, new ones get a safe fallback', () => {
  const starting = ['food-and-restaurants', 'shops-and-retail', 'resorts-and-lodging', 'tours-and-travel',
    'health-and-wellness', 'beauty-and-salon', 'education-and-training', 'repair-and-home-services',
    'hardware-and-construction', 'farm-and-agriculture', 'transport-and-rentals', 'events-and-weddings',
    'professional-services', 'others'];
  for (const slug of starting) {
    const look = categoryLook({ slug, name: 'x' });
    assert.ok(hasIcon(look.icon), `${slug}: icon ${look.icon} exists`);
    assert.match(look.tone, /^tone-[a-z]+$/, `${slug}: tone`);
    assert.notEqual(look.tone, 'tone-brand', `${slug} has its own tone`);
    assert.ok(look.short && !look.short.includes('.'), `${slug}: short label is real text, not a missing i18n key`);
  }
  assert.equal(categoryLook({ slug: 'food-and-restaurants' }).short, 'Food');
  // Some queries return only the name: it maps through the same slug rule
  assert.equal(categoryLook({ name: 'Food and Restaurants' }).tone, 'tone-food');
  assert.equal(categoryLook({ name: 'Shops & Retail' }).tone, 'tone-shops');
  // A category added later in Admin: store icon, brand tone, full name
  assert.deepEqual(categoryLook({ slug: 'pet-supplies', name: 'Pet Supplies' }), { icon: 'store', tone: 'tone-brand', short: 'Pet Supplies' });
  assert.deepEqual(categoryLook({}), { icon: 'store', tone: 'tone-brand', short: '' });
  assert.deepEqual(categoryLook(null), { icon: 'store', tone: 'tone-brand', short: '' });
  assert.ok(hasIcon('store'));
});

test('island groups for every region in the location data', () => {
  const expected = {
    'Ilocos Region': 'luzon', 'Cagayan Valley': 'luzon', 'Central Luzon': 'luzon', CALABARZON: 'luzon',
    MIMAROPA: 'luzon', 'Bicol Region': 'luzon', 'Cordillera (CAR)': 'luzon', 'Metro Manila': 'luzon',
    'Western Visayas': 'visayas', 'Central Visayas': 'visayas', 'Eastern Visayas': 'visayas', 'Negros Island Region': 'visayas',
    'Zamboanga Peninsula': 'mindanao', 'Northern Mindanao': 'mindanao', 'Davao Region': 'mindanao',
    SOCCSKSARGEN: 'mindanao', Caraga: 'mindanao', 'BARMM (Bangsamoro)': 'mindanao',
  };
  for (const [region, island] of Object.entries(expected)) assert.equal(islandOf(region), island, region);
  assert.equal(islandOf(null), 'luzon', 'unknown regions fall back to Luzon');
  assert.deepEqual(ISLANDS, ['luzon', 'visayas', 'mindanao']);
});
