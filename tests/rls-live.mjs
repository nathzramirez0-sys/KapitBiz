#!/usr/bin/env node
/**
 * Security check against YOUR live Supabase project, acting as an anonymous visitor
 * (using only the public key from public/assets/js/config.js).
 *
 *   npm run test:live
 *
 * Run it after setup and again after any database change. Every line must say PASS.
 * The expired/hidden checks need the sample data (003_sample_data.sql); after you delete
 * the samples those two checks are skipped.
 */
import { config, isConfigured } from '../public/assets/js/config.js';

if (!isConfigured()) {
  console.error('Fill in supabase.url and supabase.anonKey in public/assets/js/config.js first.');
  process.exit(1);
}
const URL_ = config.supabase.url.replace(/\/+$/, '');
const KEY = config.supabase.anonKey;
const headers = { apikey: KEY, 'Content-Type': 'application/json', ...(KEY.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}) };

const call = async (method, path, body, extra = {}) => {
  const res = await fetch(`${URL_}${path}`, { method, headers: { ...headers, ...extra }, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  return { status: res.status, data };
};
const denied = (r) => r.status >= 400 || (Array.isArray(r.data) && r.data.length === 0);

let failed = 0;
const check = (ok, name, detail = '') => {
  if (ok === null) { console.log(`SKIP  ${name} ${detail}`); return; }
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const live = await call('POST', '/rest/v1/rpc/search_businesses', { p_limit: 5 });
check(live.status === 200 && Array.isArray(live.data), 'visitors can search live listings', `HTTP ${live.status}, ${live.data?.length ?? 0} rows`);

for (const t of ['business_private', 'payments', 'admins']) {
  const r = await call('GET', `/rest/v1/${t}?select=*&limit=5`);
  check(denied(r), `visitors cannot read ${t}`, `HTTP ${r.status}`);
}

const cols = await call('GET', '/rest/v1/businesses?select=status,expires_at,package_id&limit=1');
check(cols.status >= 400, 'visitors cannot read status/expiry/package columns', `HTTP ${cols.status}`);

const samples = await call('POST', '/rest/v1/rpc/search_businesses', { p_q: 'sample', p_limit: 60 });
const hasSamples = Array.isArray(samples.data) && samples.data.some((b) => b.is_sample);
const hidden = await call('GET', '/rest/v1/businesses?select=slug&slug=in.(sample-test-expired,sample-test-hidden)');
check(hasSamples ? (hidden.status === 200 && hidden.data.length === 0) : null, 'expired and hidden listings are invisible', hasSamples ? `${hidden.data?.length} rows` : '(no sample data)');
const page = await call('POST', '/rest/v1/rpc/get_business', { p_slug: 'sample-test-expired' });
check(hasSamples ? page.data === null : null, 'expired business page returns nothing', hasSamples ? `HTTP ${page.status}` : '(no sample data)');

const ins = await call('POST', '/rest/v1/businesses', { slug: 'hack-test', name: 'Hack', category_id: 1, location_id: 1 });
check(ins.status === 401 || ins.status === 403, 'visitors cannot add a business', `HTTP ${ins.status}`);

const upd = await call('PATCH', '/rest/v1/categories?id=gt.0', { name: 'hacked' }, { Prefer: 'return=representation' });
check(denied(upd), 'visitors cannot edit categories', `HTTP ${upd.status}`);

const del = await call('DELETE', '/rest/v1/packages?id=gt.0', null, { Prefer: 'return=representation' });
check(denied(del), 'visitors cannot delete packages', `HTTP ${del.status}`);

const adm = await call('POST', '/rest/v1/rpc/admin_stats', {});
check(adm.status >= 400, 'visitors cannot call admin functions', `HTTP ${adm.status}`);

const imp = await call('POST', '/rest/v1/rpc/import_locations', { p_rows: [] });
check(imp.status >= 400, 'visitors cannot import locations', `HTTP ${imp.status}`);

const up = await fetch(`${URL_}/storage/v1/object/${config.supabase.photoBucket}/security-test.txt`, {
  method: 'POST', headers: { ...headers, 'Content-Type': 'text/plain' }, body: 'test',
});
check(up.status >= 400, 'visitors cannot upload photos', `HTTP ${up.status}`);

const list = await fetch(`${URL_}/storage/v1/object/list/${config.supabase.photoBucket}`, {
  method: 'POST', headers, body: JSON.stringify({ prefix: '', limit: 10 }),
});
const listed = await list.json().catch(() => null);
check(list.status >= 400 || (Array.isArray(listed) && listed.length === 0), 'visitors cannot list photo files', `HTTP ${list.status}`);

const auth = await call('GET', '/auth/v1/settings');
check(auth.status === 200 ? auth.data?.disable_signup === true : false, 'public sign-ups are disabled',
  auth.data?.disable_signup === true ? '' : 'turn OFF "Allow new users to sign up" in Supabase > Authentication > Sign In / Providers');

console.log(failed ? `\n${failed} check(s) FAILED. Do not launch until fixed.` : '\nAll checks passed.');
process.exit(failed ? 1 : 0);
