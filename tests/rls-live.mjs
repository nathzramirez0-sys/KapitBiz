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
 *
 * Safe on a live database: every write it tries aims at a row that cannot exist (id -1, an all-zero
 * id), so even if a protection were broken, nothing real could be changed or deleted.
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
/** Refused for lack of permission, before the database looked at any row. */
const refused = (r) => (r.status === 401 || r.status === 403) && r.data?.code === '42501';
const NOBODY = '00000000-0000-0000-0000-000000000000';

let failed = 0;
const check = (ok, name, detail = '') => {
  if (ok === null) { console.log(`SKIP  ${name} ${detail}`); return; }
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const live = await call('POST', '/rest/v1/rpc/search_businesses', { p_limit: 5 });
check(live.status === 200 && Array.isArray(live.data), 'visitors can search live listings', `HTTP ${live.status}, ${live.data?.length ?? 0} rows`);

for (const t of ['business_private', 'payments', 'admins', 'listing_stats']) {
  const r = await call('GET', `/rest/v1/${t}?select=*&limit=5`);
  check(denied(r), `visitors cannot read ${t}`, `HTTP ${r.status}`);
}

const open = [];
for (const c of ['status', 'starts_at', 'expires_at', 'package_id', '*']) {
  if (!refused(await call('GET', `/rest/v1/businesses?select=${c}&limit=1`))) open.push(c);
}
check(!open.length, 'visitors cannot read status/expiry/package columns', open.join(', '));

// Roundabout ways to the same data: joined to a public table, or guessed by filtering and sorting
const around = [];
for (const q of ['select=slug,business_private(owner_name)', 'select=slug,payments(amount_php)', 'select=slug&status=eq.draft', 'select=slug&order=expires_at']) {
  if ((await call('GET', `/rest/v1/businesses?${q}&limit=1`)).status < 400) around.push(q);
}
check(!around.length, 'no way around through joins, filters or sorting', around.join(' | '));
const gql = await call('POST', '/graphql/v1', { query: '{ __schema { queryType { fields { name } } } }' });
const gqlOpen = (gql.data?.data?.__schema?.queryType?.fields || []).map((f) => f.name).filter((n) => /private|payments|admins/i.test(n));
check(!gqlOpen.length, 'private tables are not offered through GraphQL', gqlOpen.join(', ') || `HTTP ${gql.status}`);
const schemas = [];
for (const name of ['auth', 'storage', 'vault']) {
  if ((await call('GET', '/rest/v1/users?limit=1', null, { 'Accept-Profile': name })).status < 400) schemas.push(name);
}
check(!schemas.length, 'internal database areas are not reachable', schemas.join(', '));

const samples = await call('POST', '/rest/v1/rpc/search_businesses', { p_q: 'sample', p_limit: 60 });
const hasSamples = Array.isArray(samples.data) && samples.data.some((b) => b.is_sample);
const hidden = await call('GET', '/rest/v1/businesses?select=slug&slug=in.(sample-test-expired,sample-test-hidden)');
check(hasSamples ? (hidden.status === 200 && hidden.data.length === 0) : null, 'expired and hidden listings are invisible', hasSamples ? `${hidden.data?.length} rows` : '(no sample data)');
const page = await call('POST', '/rest/v1/rpc/get_business', { p_slug: 'sample-test-expired' });
check(hasSamples ? page.data === null : null, 'expired business page returns nothing', hasSamples ? `HTTP ${page.status}` : '(no sample data)');

const rows = {
  businesses: { slug: 'security-test', name: 'Security test', category_id: -1, location_id: -1 },
  business_private: { business_id: NOBODY }, payments: { business_id: NOBODY, business_name: 'x', amount_php: 0, method: 'cash' },
  business_photos: { business_id: NOBODY, storage_path: 'x' }, admins: { user_id: NOBODY },
  listing_stats: { business_id: NOBODY, kind: 'view', n: 1 },
  packages: { id: -1, code: '!', name: 'x' }, categories: { id: -1, slug: '!', name: 'x' }, locations: { id: -1, region_id: -1 },
};
const keyOf = { business_private: 'business_id', admins: 'user_id', listing_stats: 'business_id' };
const wrote = { add: [], edit: [], delete: [] };
for (const [t, row] of Object.entries(rows)) {
  const nobody = ['packages', 'categories', 'locations'].includes(t) ? -1 : NOBODY;
  const where = `/rest/v1/${t}?${keyOf[t] || 'id'}=eq.${nobody}`;
  if (!refused(await call('POST', `/rest/v1/${t}`, row))) wrote.add.push(t);
  if (!refused(await call('PATCH', where, { [keyOf[t] || 'id']: nobody }))) wrote.edit.push(t);
  if (!refused(await call('DELETE', where))) wrote.delete.push(t);
}
for (const [verb, tables] of Object.entries(wrote)) check(!tables.length, `visitors cannot ${verb} anything (${Object.keys(rows).length} tables)`, tables.join(', '));

const adm = await call('POST', '/rest/v1/rpc/admin_stats', {});
const seen = await call('POST', '/rest/v1/rpc/admin_listing_counts', {});
const lacks = await call('GET', '/rest/v1/businesses?select=slug,missing_info&limit=1');
check(adm.status >= 400 && refused(seen) && refused(lacks), 'visitors cannot call admin functions', `HTTP ${adm.status}, ${seen.status}, ${lacks.status}`);

// The one thing a visitor can write is +1 on a live listing's count: aimed at nobody, it changes nothing
const visit = await call('POST', '/rest/v1/rpc/count_visit', { p_business_id: NOBODY, p_kind: 'view' });
check(visit.status === 204 || (visit.status === 200 && !visit.data), 'a visit to a listing that does not exist is ignored', `HTTP ${visit.status}`);

// GET runs a function in a read-only transaction, so this could not delete anything even if it were allowed
const wipe = await call('GET', '/rest/v1/rpc/admin_delete_sample_data');
const renew = await call('POST', '/rest/v1/rpc/admin_renew_listing', { p_business_id: NOBODY, p_new_expires_at: '2000-01-01', p_amount: 0, p_method: 'cash' });
check(refused(wipe) && refused(renew), 'visitors cannot delete samples or record payments', `HTTP ${wipe.status}, ${renew.status}`);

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

const rm = await fetch(`${URL_}/storage/v1/object/${config.supabase.photoBucket}/no-such-folder/no-such-file.webp`, { method: 'DELETE', headers });
check(rm.status >= 400, 'visitors cannot delete photos', `HTTP ${rm.status}`);

const many = await call('POST', '/rest/v1/rpc/search_businesses', { p_q: `o'"%\\;--`, p_limit: 100000 });
const all = await call('POST', '/rest/v1/rpc/search_businesses', { p_limit: 100000 });
check(many.status === 200 && all.status === 200 && all.data.length <= 60, 'search handles odd characters and huge requests', `HTTP ${many.status}, ${all.data?.length} rows at most`);

const auth = await call('GET', '/auth/v1/settings');
check(auth.status === 200 ? auth.data?.disable_signup === true : false, 'public sign-ups are disabled',
  auth.data?.disable_signup === true ? '' : 'turn OFF "Allow new users to sign up" in Supabase > Authentication > Sign In / Providers');

console.log(failed ? `\n${failed} check(s) FAILED. Do not launch until fixed.` : '\nAll checks passed.');
process.exit(failed ? 1 : 0);
