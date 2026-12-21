// Runs the real migration + supabase/tests/rls_checks.sql in a local Postgres and
// fails if any security check fails. Also checks the public website functions.
//   npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalDb, asRole, read } from './support/local-db.mjs';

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

test('listing cards get opening hours; update 004 is repeatable and changes no permissions', async () => {
  const fnInfo = async () => (await db.query(`select p.proname, pg_get_functiondef(p.oid) def, p.proacl::text acl
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('search_businesses', 'featured_businesses') order by 1`)).rows;
  const before = await fnInfo();
  for (let i = 0; i < 2; i++) {
    const res = await db.exec(read('supabase/migrations/004_cards_show_hours.sql'));
    assert.equal(res.at(-1).rows[0].cards_can_show_hours, true);
  }
  assert.deepEqual(await fnInfo(), before, '004 must define the functions exactly like 001, with the same grants');

  const out = await asRole(db, 'anon', null, async (tx) => ({
    search: (await tx.query(`select hours from public.search_businesses(p_limit => 60)`)).rows,
    featured: (await tx.query(`select x from public.featured_businesses(24) x`)).rows.map((r) => r.x),
  }));
  assert.equal(out.search.length, 20);
  assert.ok(out.search.every((r) => r.hours && Array.isArray(r.hours.mon)), 'every sample card has hours');
  assert.ok(out.featured.length > 0);
  assert.ok(out.featured.every((b) => b.hours && b.category_slug), 'featured cards have hours and category_slug');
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
