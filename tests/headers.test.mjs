// Security headers (public/_headers, read the way Cloudflare reads it) and the code rules they
// depend on: no inline styles anywhere, and HTML reaches the page only through the Trusted Types
// policy (lib/trusted.js via mount/append in lib/html.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHeaders, headersFor, parseCsp } from './support/headers.mjs';
import { SECURITY_HEADERS } from '../functions/_lib/shared.js';
import { onRequestGet as businessPage } from '../functions/b/[slug].js';
import { POLICY_NAME } from '../public/assets/js/lib/trusted.js';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const read = (p) => readFileSync(join(PUBLIC, p), 'utf8');
const rules = parseHeaders();
const at = (path) => headersFor(path, rules);

test('_headers parser: file order, "!" detaches, repeats join with commas', () => {
  const r = parseHeaders('# c\n/*\n  A: 1\n  B: x\n/a/*\n  ! A\n  A: 2\n  B: y\n');
  assert.deepEqual(headersFor('/a/b/c.png', r), { a: '2', b: 'x, y' });
  assert.deepEqual(headersFor('/z', r), { a: '1', b: 'x' });
});

test('CSP: no unsafe-inline, Trusted Types on with the one policy name', () => {
  const csp = parseCsp(at('/')['content-security-policy']);
  assert.ok(!JSON.stringify(csp).includes('unsafe-'), 'no unsafe-inline / unsafe-eval');
  assert.deepEqual(csp['style-src'], ["'self'"]);
  assert.deepEqual(csp['script-src'], ["'self'"]);
  assert.deepEqual(csp['require-trusted-types-for'], ["'script'"]);
  assert.deepEqual(csp['trusted-types'], [POLICY_NAME], 'one name, no allow-duplicates');
  assert.deepEqual(csp['object-src'], ["'none'"]);
  assert.deepEqual(csp['frame-ancestors'], ["'none'"]);
  for (const path of ['/', '/admin/', '/b/x', '/assets/js/app.js', '/assets/img/og-default.png']) {
    assert.equal(at(path)['content-security-policy'], at('/')['content-security-policy'], `one CSP for ${path}`);
  }
});

test('Function pages (/b/<slug>) send the same security headers as the /* block', async () => {
  assert.deepEqual(SECURITY_HEADERS, at('/b/some-business'));
  // the real response, with a stubbed Supabase: headers + JSON-LD that parses and stays inert
  const biz = { slug: 'x', name: 'A </script><script>alert(1)</script> & "B"', photos: [], category: { name: 'Food' },
    location: { name: 'Laoag City' }, province: { name: 'Ilocos Norte' }, region: null };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify(biz), { headers: { 'content-type': 'application/json' } });
  try {
    const env = { ASSETS: { fetch: async () => new Response(read('index.html')) } };
    const res = await businessPage({ request: new Request('https://kb.example/b/x'), env, params: { slug: 'x' } });
    for (const [name, value] of Object.entries(at('/b/x'))) assert.equal(res.headers.get(name), value, name);
    const page = await res.text();
    const blocks = [...page.matchAll(/<script type="application\/ld\+json" id="ld-json">([^<]*)<\/script>/g)];
    assert.equal(blocks.length, 1);
    assert.equal(JSON.parse(blocks[0][1]).name, biz.name);
    assert.equal(page.match(/<script\b/g).length, 3, 'only the JSON-LD, theme.js and the app module');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('cross-origin isolation headers: COOP + CORP same-origin, shareable images and icons cross-origin', () => {
  for (const path of ['/', '/admin/', '/b/x', '/assets/js/app.js', '/assets/css/site.css', '/assets/fonts/inter.woff2']) {
    assert.equal(at(path)['cross-origin-opener-policy'], 'same-origin', path);
    assert.equal(at(path)['cross-origin-resource-policy'], 'same-origin', path);
  }
  // every file another site may fetch: share image, icons, manifest (taken from the files that name them)
  const index = read('index.html');
  const manifest = JSON.parse(read('manifest.webmanifest'));
  const shared = new Set([
    '/favicon.ico', '/favicon.svg', '/apple-touch-icon.png', '/manifest.webmanifest',
    ...readdirSync(join(PUBLIC, 'assets/img')).map((f) => `/assets/img/${f}`),
    ...manifest.icons.map((i) => i.src),
    ...[...index.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)" href="([^"]+)"/g)].map((m) => m[1]),
    ...[...index.matchAll(/<meta property="og:image" content="https?:\/\/[^/]+([^"]+)"/g)].map((m) => m[1]),
  ]);
  assert.ok(shared.has('/assets/img/og-default.png') && shared.size >= 10);
  for (const path of shared) {
    assert.ok(statSync(join(PUBLIC, path)).isFile(), `${path} exists`);
    assert.equal(at(path)['cross-origin-resource-policy'], 'cross-origin', path);
    assert.equal(at(path)['cross-origin-opener-policy'], 'same-origin', path);
  }
  assert.ok(!rules.some((r) => r.set.some(([n]) => n === 'cross-origin-embedder-policy')), 'no COEP');
});

test('caching: code and styles are always checked, pictures kept an hour, fonts a year', () => {
  assert.equal(at('/assets/img/og-default.png')['cache-control'], 'public, max-age=3600, must-revalidate');
  for (const path of ['/assets/js/app.js', '/assets/js/admin/views/edit.js', '/assets/css/site.css', '/assets/css/admin.css']) {
    assert.equal(at(path)['cache-control'], 'no-cache', path);
  }
  assert.equal(at('/assets/fonts/inter.woff2')['cache-control'], 'public, max-age=31536000, immutable');
  assert.equal(at('/admin/index.html')['cache-control'], 'no-store');
  assert.equal(at('/admin/')['x-robots-tag'], 'noindex, nofollow');
  assert.deepEqual(at('/'), at('/directory'));
  assert.equal(at('/')['cache-control'], undefined);
});

const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : [p];
});
const ours = files(PUBLIC).map((p) => relative(PUBLIC, p).split(sep).join('/'))
  .filter((p) => /\.(js|html|svg|webmanifest)$/.test(p) && !p.startsWith('assets/vendor/'));

test('no inline styles in markup (style-src has no unsafe-inline)', () => {
  assert.ok(ours.includes('assets/js/i18n/en.js') && ours.includes('admin/index.html') && ours.includes('favicon.svg'));
  for (const p of ours) {
    const src = read(p);
    assert.doesNotMatch(src, /<style[\s>]/i, `${p}: <style> element`);
    assert.doesNotMatch(src, /[\s"'`]style\s*=\s*["'`$]/i, `${p}: style="" attribute`);
    assert.doesNotMatch(src, /setAttribute\(\s*['"`]style['"`]/, `${p}: setAttribute('style')`);
  }
});

test('HTML sinks only in lib/html.js (through the policy); none in the vendored supabase.js', () => {
  const SINKS = /\b(innerHTML|outerHTML|insertAdjacentHTML|srcdoc|createContextualFragment|DOMParser|document\.write|importScripts|new Worker|new Function|eval\()/;
  for (const p of ours) {
    if (p === 'assets/js/lib/html.js' || p === 'assets/js/lib/trusted.js') continue; // trusted.js: only in comments
    assert.doesNotMatch(read(p), SINKS, `${p}: use mount()/append() from lib/html.js`);
  }
  const lib = read('assets/js/lib/html.js');
  assert.deepEqual(lib.match(/\.(innerHTML|insertAdjacentHTML)\b.*$/gm), [
    '.innerHTML = trustedHTML(render(content));',
    ".insertAdjacentHTML('beforeend', trustedHTML(render(content)));",
  ]);
  // supabase.js: its only sink is the realtime heartbeat Worker, used only with realtime { worker: true }
  const vendor = read('assets/vendor/supabase.js');
  assert.equal(vendor.match(new RegExp(SINKS.source, 'g'))?.join(), 'new Worker');
  const admin = files(join(PUBLIC, 'assets/js/admin')).map((p) => readFileSync(p, 'utf8')).join('\n');
  assert.doesNotMatch(admin, /\bworker\b|\.channel\(|realtime/i, 'the admin never starts supabase realtime or its worker');
});
