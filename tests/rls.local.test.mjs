// Runs the real migration + supabase/tests/rls_checks.sql in a local Postgres and
// fails if any security check fails. Also checks the public website functions.
//   npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalDb, asRole, read } from './support/local-db.mjs';
import { DAYS, openStatus } from '../public/assets/js/lib/hours.js';
import { distanceKm } from '../public/assets/js/lib/distance.js';
import { splitNear, searchWords } from '../public/assets/js/lib/where-words.js';
import { missingInfo } from '../public/assets/js/admin/missing.js';
import fil from '../public/assets/js/i18n/fil.js';

const db = await createLocalDb({ adminEmail: 'admin@example.test' });

test('every RLS check in supabase/tests/rls_checks.sql passes (anon, non-admin, admin)', async () => {
  const results = await db.exec(read('supabase/tests/rls_checks.sql'));
  const rows = results.at(-1).rows;
  assert.ok(rows.length >= 20, `expected at least 20 checks, got ${rows.length}`);
  const failed = rows.filter((r) => r.passed !== true);
  for (const r of rows) console.log(`  ${r.passed ? 'PASS' : 'FAIL'}  ${r.check_name}  (${r.detail})`);
  assert.deepEqual(failed, [], 'some security checks failed');
  assert.ok(!rows.some((r) => /skipped/.test(r.detail)), 'admin checks should have run');
});

test('sample data: 20 live listings across at least 6 provinces/areas in different regions', async () => {
  const { rows } = await asRole(db, 'anon', null, (tx) => tx.query(
    `select count(*)::int n, count(distinct area_slug)::int areas, count(distinct region_name)::int regions
       from public.search_businesses(p_limit => 60)`));
  assert.equal(rows[0].n, 20);
  assert.ok(rows[0].areas >= 6);
  assert.ok(rows[0].regions >= 6);
});

test('expired and hidden sample listings never appear publicly', async () => {
  const { rows } = await asRole(db, 'anon', null, (tx) => tx.query(
    `select slug from public.search_businesses(p_q => 'test', p_limit => 60)`));
  assert.ok(!rows.some((r) => /sample-test-(expired|hidden)/.test(r.slug)));
  const page = await asRole(db, 'anon', null, (tx) => tx.query(`select public.get_business('sample-test-expired') b`));
  assert.equal(page.rows[0].b, null);
});

test('browse menus only list places that have live listings', async () => {
  const areas = await asRole(db, 'anon', null, (tx) => tx.query(`select * from public.browse_areas()`));
  assert.ok(areas.rows.length >= 6);
  assert.ok(areas.rows.every((a) => Number(a.listing_count) > 0));
  const slugs = areas.rows.map((a) => a.area_slug);
  assert.ok(slugs.includes('metro-manila'), 'NCR appears under its region slug');
  assert.ok(!slugs.includes('sarangani'), 'empty provinces are not listed');

  const mm = await asRole(db, 'anon', null, (tx) => tx.query(`select public.browse_area('metro-manila') x`));
  const cities = mm.rows[0].x.cities.map((c) => c.slug);
  // The only Metro Manila samples are in QC, Makati and Pasig. The expired/hidden
  // test listings are in QC too, but QC also has a live one, so it must appear — and no other city.
  assert.deepEqual(cities.sort(), ['makati-city', 'pasig-city', 'quezon-city']);
});

test('a place whose only listing expired disappears from browse menus', async () => {
  await db.query(`update public.businesses set expires_at = public.manila_today() - 1
                   where slug = 'sample-legazpi-pili-shop'`);
  const areas = await asRole(db, 'anon', null, (tx) => tx.query(`select area_slug from public.browse_areas()`));
  assert.ok(!areas.rows.some((a) => a.area_slug === 'albay'), 'Albay should vanish once its only listing expired');
  const sitemap = await asRole(db, 'anon', null, (tx) => tx.query(`select path from public.sitemap_entries()`));
  assert.ok(!sitemap.rows.some((r) => r.path.includes('legazpi')), 'sitemap drops it too');
  await db.query(`update public.businesses set expires_at = public.manila_today() + 330
                   where slug = 'sample-legazpi-pili-shop'`);
});

test('featured scope controls ordering', async () => {
  const q = (sql) => asRole(db, 'anon', null, (tx) => tx.query(sql));
  // Nationwide browse: only nationwide-featured listings are boosted
  const all = await q(`select slug, is_featured from public.search_businesses(p_limit => 60)`);
  const boosted = all.rows.filter((r) => r.is_featured).map((r) => r.slug);
  assert.deepEqual(boosted.sort(), ['sample-cebu-lechon-house', 'sample-pine-view-transient-baguio', 'sample-tagaytay-bulalohan']);
  assert.ok(all.rows.slice(0, 3).every((r) => r.is_featured), 'featured first');
  // Palawan province: the province-scope van rental is boosted there
  const pal = await q(`select slug, is_featured from public.search_businesses(
                         p_province_id => (select id from public.provinces where slug = 'palawan'))`);
  assert.equal(pal.rows[0].slug, 'sample-puerto-princesa-van-rental');
  // City scope: Davao farm only boosted when browsing Davao City
  const davao = await q(`select slug, is_featured from public.search_businesses(
                           p_location_id => (select id from public.locations where slug = 'davao-city'))`);
  assert.equal(davao.rows[0].is_featured, true);
  const davaoProv = await q(`select slug, is_featured from public.search_businesses(
                           p_province_id => (select id from public.provinces where slug = 'davao-del-sur'))`);
  assert.equal(davaoProv.rows[0].is_featured, false);
});

/** Everything the updates may touch: functions with their rights, and the columns, checks, rights and rules of the tables. */
const schemaState = async (d) => ({
  functions: (await d.query(`select p.oid::regprocedure::text as fn, pg_get_functiondef(p.oid) def, p.proacl::text acl
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' order by 1`)).rows,
  columns: (await d.query(`select table_name, column_name, data_type, is_nullable, column_default from information_schema.columns
      where table_schema = 'public' order by 1, 2`)).rows,
  checks: (await d.query(`select conrelid::regclass::text t, conname, pg_get_constraintdef(oid) def from pg_constraint
      where connamespace = 'public'::regnamespace order by 1, 2`)).rows,
  grants: (await d.query(`select table_name, grantee, privilege_type from information_schema.table_privileges
      where table_schema = 'public' order by 1, 2, 3`)).rows,
  columnGrants: (await d.query(`select table_name, column_name, grantee, privilege_type from information_schema.column_privileges
      where table_schema = 'public' order by 1, 2, 3, 4`)).rows,
  policies: (await d.query(`select tablename, policyname, roles::text, cmd, qual, with_check from pg_policies
      where schemaname = 'public' order by 1, 2`)).rows,
  rls: (await d.query(`select relname from pg_class where relnamespace = 'public'::regnamespace and relrowsecurity order by 1`)).rows,
});

test('updates 006 to 009, run one after another on an older database, give exactly 001', async () => {
  const before = await schemaState(db);
  assert.equal(before.functions.filter((f) => f.fn.startsWith('search_businesses(')).length, 1);
  // Back to before them: without the new table, columns and functions (the old bodies come with 006; 008 and 009 replace the rest)
  const old = await createLocalDb();
  await old.exec(`drop function public.missing_info(public.businesses), public.admin_listing_counts(uuid[], integer), public.count_visit(uuid, text);
    drop function public.search_businesses(text, integer, integer, integer, integer, text, integer, integer, boolean, double precision, double precision, boolean, uuid[]);
    drop table public.listing_stats;
    create or replace function public.businesses_prepare() returns trigger language plpgsql set search_path = '' as 'begin return new; end';
    alter table public.businesses drop column price_list, drop column notice, drop column notice_until;
    alter table public.business_private drop column reminded_on, drop column reminded_for;`);
  const run = async (d, file) => (await d.exec(read(`supabase/migrations/${file}`))).at(-1).rows[0];
  for (let i = 0; i < 2; i++) assert.deepEqual(await run(old, '006_open_now_filter.sql'), { cards_can_show_hours: true, open_now_works: true });
  await run(old, '007_reminders_two_step.sql');
  const good = { one_search_function: true, near_me_works: true, visits_can_be_counted: true, counts_are_private: true };
  for (let i = 0; i < 2; i++) assert.deepEqual(await run(old, '008_sell_and_find.sql'), good);
  assert.deepEqual(await run(db, '008_sell_and_find.sql'), good, 'also harmless on a new database');
  for (const d of [old, db]) {
    const services = async () => (await d.query('select slug, tags from public.businesses order by slug')).rows;
    const same = await services();
    for (let i = 0; i < 2; i++) assert.deepEqual(await run(d, '009_keep_services_order.sql'), { services_keep_their_order: true });
    assert.deepEqual(await services(), same, '009 changes no listing');
    assert.deepEqual(await schemaState(d), before);
  }
  await old.close();
});

test('listing cards get opening hours', async () => {
  const out = await asRole(db, 'anon', null, async (tx) => ({
    search: (await tx.query(`select hours from public.search_businesses(p_limit => 60)`)).rows,
    featured: (await tx.query(`select x from public.featured_businesses(24) x`)).rows.map((r) => r.x),
  }));
  assert.equal(out.search.length, 20);
  assert.ok(out.search.every((r) => r.hours && Array.isArray(r.hours.mon)), 'every sample card has hours');
  assert.ok(out.featured.length > 0);
  assert.ok(out.featured.every((b) => b.hours && b.category_slug), 'featured cards have hours and category_slug');
});

test('"Open now" in the database follows the same rules as the badge on the site', async () => {
  const day = (r) => Object.fromEntries(DAYS.map((d) => [d, r]));
  const cases = [
    day([['08:00', '17:00']]), day([['08:00', '12:00'], ['13:00', '17:00']]), day([['17:00', '02:00']]), day([['00:00', '24:00']]),
    { fri: [['22:00', '06:00']] }, { sun: [['18:00', '01:30']], mon: [] }, { mon: [['20:00', '24:00']] }, { mon: [['8:00', ' 9:30 ']] },
    { note: 'By appointment' }, {}, null, [], { mon: 'closed', tue: null, wed: {} }, { mon: [['08:00', '08:00'], ['25:00', '26:00'], ['08:60', '10:00']] },
    { mon: [['08:00']], tue: ['08:00'], wed: [[null, null]], thu: [['08:000', '17:00']], fri: [['24:00', '03:00']] },
  ];
  // every 35 minutes for a week and a day: all minutes that matter, on every weekday
  const start = Date.parse('2026-12-27T15:55:00Z');
  const times = Array.from({ length: 330 }, (_, i) => new Date(start + i * 35 * 60000));
  for (const edge of ['08:00', '17:00', '02:00', '00:00', '01:30', '06:00', '22:00', '23:59']) {
    for (let d = 28; d <= 31; d++) times.push(new Date(`2026-12-${d}T${edge}:00+08:00`), new Date(Date.parse(`2026-12-${d}T${edge}:00+08:00`) - 60000));
  }
  const { rows } = await db.query(`select c.i::int, t.i::int as k, public.is_open_at(nullif(c.h, 'null'::jsonb), t.at) as open
      from jsonb_array_elements($1::jsonb) with ordinality c(h, i) cross join unnest($2::timestamptz[]) with ordinality t(at, i)`,
  [JSON.stringify(cases), times.map((d) => d.toISOString())]);
  assert.equal(rows.length, cases.length * times.length);
  const wrong = rows.filter((r) => r.open !== (openStatus(cases[r.i - 1], times[r.k - 1]).state === 'open'))
    .map((r) => `${JSON.stringify(cases[r.i - 1])} at ${times[r.k - 1].toISOString()}: database says ${r.open}`);
  assert.deepEqual(wrong, []);
  assert.ok(rows.some((r) => r.open) && rows.some((r) => !r.open));
});

test('search_businesses: p_open_now returns exactly the open ones, and calls without it still work', async () => {
  const q = (sql) => asRole(db, 'anon', null, (tx) => tx.query(sql));
  const all = (await q('select slug, hours, total_count::int n from public.search_businesses(p_limit => 60)')).rows;
  const now = new Date();
  const open = (await q('select slug, total_count::int n from public.search_businesses(p_limit => 60, p_open_now => true)')).rows;
  const expected = all.filter((b) => openStatus(b.hours, now).state === 'open').map((b) => b.slug);
  assert.deepEqual(open.map((b) => b.slug), expected);
  assert.ok(open.length >= 1, 'the 24-hour samples are always open');
  assert.equal(open[0].n, open.length, 'the total counts only the open ones');
  assert.equal((await q('select slug from public.search_businesses(p_limit => 60, p_open_now => null)')).rows.length, all.length);
});

test('the starting categories and packages have a Filipino text', async () => {
  const names = (await db.query('select name from public.categories')).rows.map((r) => r.name);
  const pkgs = (await db.query('select description, period_label, features from public.packages')).rows;
  const texts = [...names, ...pkgs.flatMap((p) => [p.description, p.period_label, ...p.features])];
  assert.ok(texts.length > 20);
  assert.deepEqual(texts.filter((x) => !Object.hasOwn(fil.data, x)), [], 'add these to `data` in i18n/fil.js');
});

test('full-text search: prefix words, tags, location names', async () => {
  const q = (term) => asRole(db, 'anon', null, (tx) => tx.query(
    `select slug from public.search_businesses(p_q => $1)`, [term]));
  assert.ok((await q('lech')).rows.some((r) => r.slug === 'sample-cebu-lechon-house'));
  assert.ok((await q('island hopping')).rows.length >= 2);
  assert.ok((await q('bohol')).rows.length >= 2, 'matches province name');
  assert.equal((await q("'; drop table businesses; --")).rows.length, 0, 'odd input is harmless');
});

test('location autocomplete covers ALL places, listings first', async () => {
  const { rows } = await asRole(db, 'anon', null, (tx) => tx.query(`select * from public.search_places('san jose', 25)`));
  assert.ok(rows.length > 5, 'many San Jose towns exist even without listings');
  const cebu = await asRole(db, 'anon', null, (tx) => tx.query(`select * from public.search_places('cebu', 5)`));
  assert.equal(cebu.rows[0].listing_count > 0, true);
});

test('resolve_place understands provinces, NCR and independent cities', async () => {
  const r = (a, c, k) => asRole(db, 'anon', null, (tx) => tx.query(`select public.resolve_place($1,$2,$3) x`, [a, c, k]));
  const cebu = (await r('cebu', 'cebu-city', 'food-and-restaurants')).rows[0].x;
  assert.equal(cebu.area_kind, 'province');
  assert.equal(cebu.location.name, 'Cebu City');
  assert.equal(cebu.category.slug, 'food-and-restaurants');
  const qc = (await r('metro-manila', 'quezon-city', null)).rows[0].x;
  assert.equal(qc.area_kind, 'region');
  assert.equal(qc.location.name, 'Quezon City');
  const isabela = (await r('zamboanga-peninsula', 'isabela-city', null)).rows[0].x;
  assert.equal(isabela.location.name, 'Isabela City');
  const bad = (await r('nowhere', 'x', null)).rows[0].x;
  assert.equal(bad.area_kind, null);
});

test('services stay in the order they were typed, in lower case and without repeats', async () => {
  await db.exec('begin');
  const typed = ['Whole lechon', 'catering', ' Delivery ', 'lechon belly', 'CATERING', '', 'party trays', 'bagnet', 'whole lechon', 'sisig'];
  const good = ['whole lechon', 'catering', 'delivery', 'lechon belly', 'party trays', 'bagnet', 'sisig'];
  const save = async (sql, values) => (await db.query(`${sql} where slug = 'sample-cebu-lechon-house' returning tags`, values)).rows[0].tags;
  assert.deepEqual(await save('update public.businesses set tags = $1', [typed]), good);
  assert.deepEqual(await save('update public.businesses set latitude = 10.33, longitude = 123.9', []), good, 'another change leaves them alone');
  assert.deepEqual(await save('update public.businesses set tags = $1', [[...good].reverse()]), [...good].reverse());
  assert.deepEqual(await save("update public.businesses set tags = '{}'", []), []);
  await db.exec('rollback');
});

test('photo limit follows the package (no package = 1 photo)', async () => {
  const biz = (await db.query(`select b.id, b.package_id from public.businesses b
                                where b.slug = 'sample-nasugbu-beach-cottages'`)).rows[0];
  assert.equal(biz.package_id, null); // the Free package was removed; these listings have no package
  await db.query(`insert into public.business_photos (business_id, storage_path) values ($1, 'x/1.webp')`, [biz.id]);
  await assert.rejects(db.query(`insert into public.business_photos (business_id, storage_path) values ($1, 'x/2.webp')`, [biz.id]),
    /Photo limit reached/);
  await db.query(`delete from public.business_photos where business_id = $1`, [biz.id]);
});

test('renewing a listing extends expiry and logs the payment (admin only)', async () => {
  const admin = (await db.query(`select user_id from public.admins limit 1`)).rows[0].user_id;
  const biz = (await db.query(`select id from public.businesses where slug = 'sample-test-expired'`)).rows[0].id;
  const out = await asRole(db, 'authenticated', admin, async (tx) => {
    await tx.query(`select public.admin_renew_listing($1, public.manila_today() + 365, 499, 'gcash', null, 'REF123')`, [biz]);
    const b = await tx.query(`select public.is_live(status, starts_at, expires_at) live from public.businesses where id = $1`, [biz]);
    const p = await tx.query(`select amount_php, reference from public.payments where business_id = $1 and reference = 'REF123'`, [biz]);
    const s = await tx.query(`select public.admin_stats() s`);
    // views/renew.js: a first payment on a new listing (expiry already suggested) corrects the period by payment id
    const id = (await tx.query(`select public.admin_renew_listing($1, public.manila_today() + 365, 0, 'gcash') id`, [biz])).rows[0].id;
    await tx.query(`update public.payments set period_start = public.manila_today() where id = $1`, [id]);
    const f = await tx.query(`select period_start = public.manila_today() and period_end = public.manila_today() + 365 ok from public.payments where id = $1`, [id]);
    return { live: b.rows[0].live, pay: p.rows[0], stats: s.rows[0].s, period: f.rows[0].ok };
  });
  assert.equal(out.live, true);
  assert.equal(Number(out.pay.amount_php), 499);
  assert.equal(out.period, true);
  assert.ok(Number(out.stats.income_month) >= 499);
});

test('update 007: repeatable, same result as 001, and it works on a database from before it', async () => {
  const state = async (d) => ({
    fn: (await d.query(`select pg_get_functiondef(oid) def, proacl::text acl from pg_proc where oid = 'public.is_admin()'::regprocedure`)).rows,
    cols: (await d.query(`select column_name, data_type, is_nullable from information_schema.columns
                           where table_schema = 'public' and table_name = 'business_private' order by 1`)).rows,
    grants: (await d.query(`select grantee, privilege_type from information_schema.table_privileges
                             where table_schema = 'public' and table_name = 'business_private' order by 1, 2`)).rows,
  });
  const before = await state(db);
  const old = await createLocalDb({ withSamples: false });
  await old.exec(`alter table public.business_private drop column reminded_on, drop column reminded_for;
    create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
      'select exists (select 1 from public.admins a where a.user_id = auth.uid())'`);
  for (const d of [db, db, old]) {
    const res = await d.exec(read('supabase/migrations/007_reminders_two_step.sql'));
    assert.deepEqual(res.at(-1).rows, [{ reminders_can_be_saved: true, two_step_is_checked: true, check_can_see_two_step: true }]);
    assert.deepEqual(await state(d), before);
  }
  await old.close();
});

test('near me: only businesses with a map location, nearest first, with the right distance', async () => {
  const q = (sql, args) => asRole(db, 'anon', null, (tx) => tx.query(sql, args));
  const [lat, lng] = [10.31, 123.89];   // Cebu City
  const near = (await q(`select slug, latitude, longitude, km, is_featured, total_count::int n
                           from public.search_businesses(p_lat => $1, p_lng => $2, p_sort => 'distance', p_limit => 60)`, [lat, lng])).rows;
  const all = (await q('select slug, latitude, km from public.search_businesses(p_limit => 60)')).rows;
  assert.ok(near.length > 5 && near[0].n === near.length);
  assert.deepEqual(near.map((b) => b.slug).sort(), all.filter((b) => b.latitude !== null).map((b) => b.slug).sort());
  assert.deepEqual(near.map((b) => b.km), near.map((b) => b.km).sort((x, y) => x - y), 'also before Featured');
  assert.ok(all.every((b) => b.km === null), 'no distance when nobody asked');
  for (const b of near) assert.ok(Math.abs(b.km - distanceKm({ lat, lng }, { lat: Number(b.latitude), lng: Number(b.longitude) })) < 1e-6, b.slug);
  // Manila to Cebu City: about 570 km
  const far = (await q(`select km from public.search_businesses(p_lat => 14.5995, p_lng => 120.9842, p_sort => 'distance', p_limit => 60)`)).rows;
  assert.ok(Math.abs(distanceKm({ lat: 14.5995, lng: 120.9842 }, { lat: 10.3157, lng: 123.8854 }) - 572) < 5);
  assert.ok(far[0].km < 60, 'a sample in or near Metro Manila');
  const onMap = (await q('select slug from public.search_businesses(p_on_map => true, p_limit => 60)')).rows;
  assert.equal(onMap.length, near.length);
});

test('saved: p_ids returns exactly those, and never one that is not live', async () => {
  const pick = (await db.query(`select id::text, slug from public.businesses where slug in ('sample-test-expired', 'sample-test-hidden')
                                union all (select id::text, slug from public.businesses where status = 'active' and slug not like 'sample-test%' order by slug limit 3)`)).rows;
  assert.equal(pick.length, 5);
  const got = await asRole(db, 'anon', null, async (tx) => (await tx.query('select slug from public.search_businesses(p_ids => $1)', [pick.map((b) => b.id)])).rows);
  assert.deepEqual(got.map((b) => b.slug).sort(), pick.map((b) => b.slug).filter((s) => !s.startsWith('sample-test')).sort());
  const none = await asRole(db, 'anon', null, async (tx) => (await tx.query('select slug from public.search_businesses(p_ids => $1)', [[]])).rows);
  assert.deepEqual(none, []);
});

test('views and taps: visitors can only add 1 to a live listing, and only the admin can read them', async () => {
  const id = async (slug) => (await db.query('select id from public.businesses where slug = $1', [slug])).rows[0].id;
  const live = (await db.query(`select id from public.businesses where status = 'active' and slug not like 'sample-test%' order by slug limit 1`)).rows[0].id;
  const visitor = (sql, args) => db.transaction(async (tx) => { await tx.exec('set local role anon'); return tx.query(sql, args); });
  const count = (b, kind) => visitor('select public.count_visit($1, $2)', [b, kind]);
  for (let i = 0; i < 3; i++) await count(live, 'view');
  await count(live, 'call');
  for (const [b, kind] of [[live, 'hack'], [live, null], [live, 'VIEW'], [null, 'view'], ['00000000-0000-0000-0000-000000000000', 'view'],
    [await id('sample-test-expired'), 'view'], [await id('sample-test-hidden'), 'view']]) await count(b, kind);
  assert.deepEqual((await db.query('select business_id, day = public.manila_today() today, kind, n from public.listing_stats order by kind')).rows,
    [{ business_id: live, today: true, kind: 'call', n: 1 }, { business_id: live, today: true, kind: 'view', n: 3 }]);
  await db.query(`update public.listing_stats set n = 2000 where kind = 'view'`);
  await count(live, 'view');
  assert.equal((await db.query(`select n from public.listing_stats where kind = 'view'`)).rows[0].n, 2000, 'stops at the daily limit');

  for (const sql of ['select * from public.listing_stats', `insert into public.listing_stats (business_id, kind, n) values ('${live}', 'map', 9)`,
    'update public.listing_stats set n = 0', 'delete from public.listing_stats', 'select * from public.admin_listing_counts()',
    'select public.missing_info(b) from public.businesses b']) {
    await assert.rejects(visitor(sql), /permission denied/, sql);
  }
  const admin = (await db.query(`select user_id from public.admins limit 1`)).rows[0].user_id;
  const out = await asRole(db, 'authenticated', admin, async (tx) => ({
    counts: (await tx.query('select business_id, views::int, taps::int from public.admin_listing_counts()')).rows,
    other: (await tx.query('select * from public.admin_listing_counts($1)', [['00000000-0000-0000-0000-000000000000']])).rows,
    rows: (await tx.query('select kind, n from public.listing_stats order by kind')).rows,
    write: await tx.query('update public.listing_stats set n = 0').then(() => 'changed', (e) => e.code),
  }));
  assert.deepEqual(out.counts, [{ business_id: live, views: 2000, taps: 1 }]);
  assert.deepEqual(out.other, []);
  assert.equal(out.rows.length, 2);
  assert.equal(out.write, '42501', 'not even the admin can change them');
  const stranger = await asRole(db, 'authenticated', '11111111-1111-4111-8111-111111111111', async (tx) => (await tx.query('select * from public.listing_stats')).rows);
  assert.deepEqual(stranger, []);
  await db.exec('delete from public.listing_stats');
});

test('price list and notice: shown on the page, searchable, and a notice ends after its last day', async () => {
  const slug = (await db.query(`select slug from public.businesses where status = 'active' and slug not like 'sample-test%' order by slug limit 1`)).rows[0].slug;
  const set = (sql, args = []) => db.query(`update public.businesses set ${sql} where slug = '${slug}'`, args);
  const page = async () => (await asRole(db, 'anon', null, (tx) => tx.query('select public.get_business($1) b', [slug]))).rows[0].b;
  const found = async (word) => (await asRole(db, 'anon', null, (tx) => tx.query('select slug from public.search_businesses(p_q => $1)', [word]))).rows.map((r) => r.slug);
  await set('price_list = $1', [JSON.stringify([{ name: 'Zinigang na sample', price: '250' }])]);
  assert.deepEqual((await page()).price_list, [{ name: 'Zinigang na sample', price: '250' }]);
  assert.deepEqual(await found('zinigang'), [slug]);
  for (const bad of ['{}', '"text"', JSON.stringify(Array.from({ length: 61 }, () => ({ name: 'x', price: '1' }))), JSON.stringify([{ name: 'x'.repeat(12000) }])]) {
    await assert.rejects(set('price_list = $1', [bad]), /check constraint/, bad.slice(0, 20));
  }
  for (const [until, shown] of [['null', true], ['public.manila_today()', true], ['public.manila_today() + 3', true], ['public.manila_today() - 1', false]]) {
    await set(`notice = 'Closed on January 1', notice_until = ${until}`);
    assert.equal((await page()).notice, shown ? 'Closed on January 1' : null, until);
  }
  await assert.rejects(set('notice = $1', ['x'.repeat(161)]), /check constraint/);
  await set('price_list = null, notice = null, notice_until = null');
  assert.deepEqual(await found('zinigang'), []);
});

test('a search with "near me", "in" or "sa" finds what the search without it finds', async () => {
  const found = async (typed) => (await asRole(db, 'anon', null, (tx) => tx.query('select slug from public.search_businesses(p_q => $1)', [searchWords(splitNear(typed).q)]))).rows.map((r) => r.slug);
  const lechon = await found('lechon');
  assert.ok(lechon.length, 'the sample data has a lechon place');
  for (const typed of ['lechon near me', 'nearest lechon', 'lechon malapit sa akin', 'lechon na malapit sa akin', 'lechon near me sa Cebu', 'lechon near cebu', 'lechon in cebu', 'lechon malapit sa cebu']) assert.deepEqual(await found(typed), lechon, typed);
  assert.deepEqual(await found('lechon in baguio'), [], 'the place still counts');
});

test('what is missing: the database and the listing form say the same', async () => {
  const base = { hours: { mon: [['08:00', '17:00']] }, latitude: 10.3, longitude: 123.9, short_description: 'Good food', phone: '0917', messenger: null, whatsapp: null };
  const cases = [{}, { hours: null }, { hours: {} }, { hours: { mon: [], tue: [], note: 'By appointment' } }, { latitude: null }, { longitude: null },
    { short_description: null }, { short_description: '  ' }, { phone: null }, { phone: null, messenger: 'nena' }, { phone: '', whatsapp: '0917' },
    { hours: null, latitude: null, longitude: null, short_description: null, phone: null }];
  const biz = (await db.query(`select b.id, (select count(*)::int from public.business_photos p where p.business_id = b.id) photos
                                 from public.businesses b order by b.slug limit 1`)).rows[0];
  await db.transaction(async (tx) => {
    for (const photos of [0, 1]) {
      if (photos) await tx.query(`insert into public.business_photos (business_id, storage_path) values ($1, 'missing-test.webp')`, [biz.id]);
      for (const c of cases) {
        const b = { ...base, ...c };
        await tx.query(`update public.businesses set hours = $2, latitude = $3, longitude = $4, short_description = $5, phone = $6, messenger = $7, whatsapp = $8 where id = $1`,
          [biz.id, b.hours && JSON.stringify(b.hours), b.latitude, b.longitude, b.short_description, b.phone, b.messenger, b.whatsapp]);
        const { rows } = await tx.query('select public.missing_info(b) m from public.businesses b where id = $1', [biz.id]);
        assert.deepEqual(rows[0].m, missingInfo({ ...b, photos: biz.photos + photos }), JSON.stringify(c));
      }
    }
    await tx.rollback();
  });
});

test('two-step login: with it on, the password alone opens nothing', async () => {
  const admin = (await db.query(`select user_id from public.admins limit 1`)).rows[0].user_id;
  const as = (sub, aal, sql) => db.transaction(async (tx) => {
    await tx.exec('set local role authenticated');
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: 'authenticated', sub, ...(aal && { aal }) })]);
    const out = await tx.query(sql).then((r) => r.rows, (err) => err.code);
    await tx.rollback();
    return out;
  });
  const isAdmin = async (sub, aal) => (await as(sub, aal, 'select public.is_admin() ok'))[0].ok;
  assert.equal(await isAdmin(admin, 'aal1'), true, 'off: the password is enough');

  // An app that was started but never confirmed with a code must not lock anyone out
  const factor = (await db.query(`insert into auth.mfa_factors (user_id) values ($1) returning id`, [admin])).rows[0].id;
  assert.equal(await isAdmin(admin, 'aal1'), true, 'not confirmed yet: still off');

  await db.query(`update auth.mfa_factors set status = 'verified' where id = $1`, [factor]);
  try {
    for (const aal of ['aal1', null, 'aal3']) assert.equal(await isAdmin(admin, aal), false, `on: ${aal} is refused`);
    assert.equal(await isAdmin(admin, 'aal2'), true, 'on: password and code');
    assert.equal(await isAdmin('11111111-1111-4111-8111-111111111111', 'aal2'), false, 'a code does not make anyone an admin');
    for (const table of ['business_private', 'payments']) assert.deepEqual(await as(admin, 'aal1', `select * from public.${table}`), []);
    assert.deepEqual(await as(admin, 'aal1', `update public.businesses set name = 'x' returning id`), []);
    assert.equal(await as(admin, 'aal1', 'select public.admin_stats()'), '42501');
    assert.equal(await as(admin, 'aal1', 'select * from auth.mfa_factors'), '42501', 'the list of apps itself stays closed');
    const checks = (await db.exec(read('supabase/tests/rls_checks.sql'))).at(-1).rows;
    assert.deepEqual(checks.filter((r) => r.passed !== true), []);
    assert.ok(checks.some((r) => /two-step login is ON/.test(r.check_name)));
  } finally { await db.query(`delete from auth.mfa_factors where id = $1`, [factor]); }
});

test('delete all sample data removes every sample business', async () => {
  const admin = (await db.query(`select user_id from public.admins limit 1`)).rows[0].user_id;
  const left = await asRole(db, 'authenticated', admin, async (tx) => {
    const del = await tx.query(`select public.admin_delete_sample_data() n`);
    const rest = await tx.query(`select count(*)::int n from public.businesses where is_sample`);
    const pay = await tx.query(`select count(*)::int n from public.payments where is_sample`);
    return { deleted: del.rows[0].n, rest: rest.rows[0].n, pay: pay.rows[0].n };
  });
  assert.equal(left.deleted, 22);
  assert.equal(left.rest, 0);
  assert.equal(left.pay, 0);
});

test('location import is repeatable and keeps deactivated places off', async () => {
  await db.query(`update public.locations set is_active = false where slug = 'pateros'`);
  const res = await db.exec(read('supabase/seed/002_locations.sql'));
  assert.ok(res.at(-1).rows[0].import_locations.locations > 1500);
  const p = await db.query(`select is_active from public.locations where slug = 'pateros'`);
  assert.equal(p.rows[0].is_active, false);
  const counts = await db.query(`select (select count(*) from public.regions)::int r, (select count(*) from public.provinces)::int p,
                                        (select count(*) from public.locations where province_id is null)::int no_prov`);
  assert.equal(counts.rows[0].r, 17);
  assert.ok(counts.rows[0].p >= 80);
  assert.ok(counts.rows[0].no_prov >= 17, 'NCR cities have no province');
});
