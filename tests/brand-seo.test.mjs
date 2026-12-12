// Brand assets and the share image: the inline logo mark, the default Open Graph image fallback
// in the browser app (lib/seo.js) and in the business-page Function (functions/b/[slug].js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { config } from '../public/assets/js/config.js';
import { shareImage, DEFAULT_SHARE_IMAGE } from '../public/assets/js/lib/seo.js';
import { brand } from '../public/assets/js/components/layout.js';
import { onRequestGet } from '../functions/b/[slug].js';

const pub = (p) => new URL(`../public${p}`, import.meta.url);
const INDEX = readFileSync(pub('/index.html'), 'utf8');
const metas = (page, key) => [...page.matchAll(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`, 'g'))].map((m) => m[1]);

test('share image: own picture first, else the default image with size and alt', () => {
  const own = shareImage('https://x.supabase.co/storage/v1/object/public/p/a.jpg');
  assert.deepEqual(own, { url: 'https://x.supabase.co/storage/v1/object/public/p/a.jpg', width: null, height: null, alt: null });
  const def = shareImage();
  assert.equal(def.url, `${config.site.url.replace(/\/+$/, '')}/assets/img/og-default.png`);
  assert.equal(def.width, 1200);
  assert.equal(def.height, 630);
  assert.ok(def.alt.startsWith(`${config.brand.name}: `) && !def.alt.includes('home.'), 'alt is real text');
  assert.equal(shareImage(null, 'http://localhost:8790/').url, 'http://localhost:8790/assets/img/og-default.png');
  assert.equal(shareImage('', 'https://kapitbiz.ph').url, 'https://kapitbiz.ph/assets/img/og-default.png');
});

test('default share image exists, is 1200x630 PNG and index.html points at it', () => {
  const png = readFileSync(pub(DEFAULT_SHARE_IMAGE.path));
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.equal(png.readUInt32BE(16), DEFAULT_SHARE_IMAGE.width);
  assert.equal(png.readUInt32BE(20), DEFAULT_SHARE_IMAGE.height);
  assert.ok(statSync(pub(DEFAULT_SHARE_IMAGE.path)).size < 200_000, 'small enough for link previews');
  // The static tags (home page and every page Facebook reads without JavaScript) match config
  const seo = INDEX.slice(INDEX.indexOf('<!-- seo:start'), INDEX.indexOf('<!-- seo:end -->'));
  const def = shareImage();
  assert.deepEqual(metas(seo, 'og:image'), [def.url]);
  assert.deepEqual(metas(seo, 'og:image:width'), ['1200']);
  assert.deepEqual(metas(seo, 'og:image:height'), ['630']);
  assert.deepEqual(metas(seo, 'og:image:alt'), [def.alt]);
  assert.deepEqual(metas(seo, 'twitter:card'), ['summary_large_image']);
});

// The business-page Function with a stubbed Supabase and static-asset server
async function renderBusiness(business, slug = 'x') {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify(business), { headers: { 'content-type': 'application/json' } });
  try {
    const env = { ASSETS: { fetch: async () => new Response(INDEX) } };
    const res = await onRequestGet({ request: new Request(`https://kb.example/b/${slug}`), env, params: { slug } });
    return { status: res.status, page: await res.text() };
  } finally {
    globalThis.fetch = realFetch;
  }
}
const biz = {
  slug: 'lola-nena', name: 'Lola Nena "Eatery"', short_description: 'Ilocano food', photos: [],
  category: { name: 'Food and Restaurants' }, location: { name: 'Laoag City' }, province: { name: 'Ilocos Norte' }, region: null,
};

test('business page without photos falls back to the default share image (no duplicate tags)', async () => {
  const { status, page } = await renderBusiness(biz);
  assert.equal(status, 200);
  assert.deepEqual(metas(page, 'og:image'), ['https://kb.example/assets/img/og-default.png']);
  assert.deepEqual(metas(page, 'og:image:width'), ['1200']);
  assert.deepEqual(metas(page, 'og:image:height'), ['630']);
  assert.equal(metas(page, 'og:image:alt').length, 1);
  assert.deepEqual(metas(page, 'twitter:card'), ['summary_large_image']);
  assert.equal(metas(page, 'og:title').length, 1);
  assert.ok(page.includes('Lola Nena &quot;Eatery&quot;'), 'business name is escaped');
  // the default image is for previews only, not a photo of the business
  assert.ok(!/"image":/.test(page.match(/<script type="application\/ld\+json"[^>]*>([^<]*)/)[1]));
});

test('business page with a photo uses the photo, without the default size or alt', async () => {
  const { page } = await renderBusiness({ ...biz, photos: [{ path: 'lola/cover 1.jpg' }] });
  const [img] = metas(page, 'og:image');
  assert.equal(metas(page, 'og:image').length, 1);
  assert.match(img, /^https:\/\/.+\/storage\/v1\/object\/public\/.+\/lola\/cover%201\.jpg$/);
  assert.deepEqual(metas(page, 'og:image:width'), []);
  assert.deepEqual(metas(page, 'og:image:alt'), []);
  assert.deepEqual(metas(page, 'twitter:card'), ['summary_large_image']);
});

test('unknown business: 404 keeps the site-wide share tags', async () => {
  const { status, page } = await renderBusiness(null, 'nope');
  assert.equal(status, 404);
  assert.deepEqual(metas(page, 'og:image'), [shareImage().url]);
  assert.ok(page.includes('<meta name="robots" content="noindex">'));
});

test('inline logo mark = /assets/img/logo-mark.svg, with unique ids per copy', () => {
  const svgOf = (html) => html.match(/<svg[\s\S]*?<\/svg>/)[0];
  const a = svgOf(String(brand()));
  const b = svgOf(String(brand()));
  const ids = (s) => [...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ids(a).length, 3);
  assert.equal(new Set([...ids(a), ...ids(b)]).size, 6, 'header and footer copies never share an id');
  for (const id of ids(a)) assert.ok(a.includes(`url(#${id})`), `${id} is referenced in its own copy`);
  assert.match(a, /aria-hidden="true" focusable="false"/);
  const norm = (s) => s.replace(/>\s+</g, '><').replace(/kb-mark\d+-/g, 'k').replace(/^<svg[^>]*>/, '<svg>').trim();
  assert.equal(norm(a), norm(readFileSync(pub('/assets/img/logo-mark.svg'), 'utf8')));
  assert.equal(readFileSync(pub('/favicon.svg'), 'utf8'), readFileSync(pub('/assets/img/logo-mark.svg'), 'utf8'), 'favicon.svg is the same mark');
  // config.brand.logoUrl still swaps the mark and wordmark for an image
  const saved = config.brand.logoUrl;
  config.brand.logoUrl = '/assets/img/logo-on-dark.png';
  try {
    const out = String(brand());
    assert.match(out, /<img class="brand__logo" src="\/assets\/img\/logo-on-dark\.png" alt="KapitBiz home"/);
    assert.ok(!out.includes('<svg'));
  } finally {
    config.brand.logoUrl = saved;
  }
});

test('web app manifest and icons', () => {
  const m = JSON.parse(readFileSync(pub('/manifest.webmanifest'), 'utf8'));
  assert.equal(m.name, config.brand.name);
  assert.equal(m.start_url, '/');
  assert.equal(m.display, 'standalone');
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const i of m.icons) {
    const png = readFileSync(pub(i.src));
    const [w, h] = i.sizes.split('x').map(Number);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [w, h], i.src);
  }
  const touch = readFileSync(pub('/apple-touch-icon.png'));
  assert.deepEqual([touch.readUInt32BE(16), touch.readUInt32BE(20)], [180, 180]);
  assert.equal(touch[25], 2, 'apple-touch-icon is opaque RGB (colour type 2, no alpha)');
  const ico = readFileSync(pub('/favicon.ico'));
  assert.deepEqual([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)], [0, 1, 3], 'favicon.ico holds 3 sizes');
});
