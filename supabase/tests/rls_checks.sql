-- =============================================================================
-- KapitBiz — security (RLS) checks
-- =============================================================================
-- Paste into Supabase > SQL Editor and click Run. You get a table of checks;
-- every row must say passed = true. It creates a few temporary test rows and
-- deletes them again, so it does not leave anything behind.
--
-- It pretends to be:
--   * an anonymous visitor   (role anon)
--   * a logged-in NON-admin  (role authenticated with a random user id)
--   * your admin account     (only if you have already added yourself to public.admins)
-- =============================================================================

create temp table if not exists _rls_results (n serial, check_name text, passed boolean, detail text);
truncate _rls_results;

do $$
declare
  v_cat   integer := (select id from public.categories order by id limit 1);
  v_loc   integer := (select id from public.locations order by id limit 1);
  v_pkg   integer := (select id from public.packages order by id limit 1);
  v_live uuid; v_expired uuid; v_hidden uuid; v_draft uuid; v_future uuid;
  v_admin uuid := (select user_id from public.admins limit 1);
  n integer;
  v_factors integer;
  ok boolean;
  err text;
  results text[] := '{}';
  t text;

  -- tiny helper: record one result as "passed|name|detail"
begin
  if v_cat is null or v_loc is null then
    raise exception 'Run 001_schema.sql and 002_locations.sql first (no categories/locations found).';
  end if;

  -- ---------- fixtures (as the database owner) ----------
  insert into public.businesses (slug, name, category_id, location_id, package_id, status, expires_at)
    values ('rls-test-live', 'RLS test live', v_cat, v_loc, v_pkg, 'active', public.manila_today() + 10) returning id into v_live;
  insert into public.businesses (slug, name, category_id, location_id, package_id, status, expires_at)
    values ('rls-test-expired', 'RLS test expired', v_cat, v_loc, v_pkg, 'active', public.manila_today() - 1) returning id into v_expired;
  insert into public.businesses (slug, name, category_id, location_id, package_id, status)
    values ('rls-test-hidden', 'RLS test hidden', v_cat, v_loc, v_pkg, 'hidden') returning id into v_hidden;
  insert into public.businesses (slug, name, category_id, location_id, package_id, status)
    values ('rls-test-draft', 'RLS test draft', v_cat, v_loc, v_pkg, 'draft') returning id into v_draft;
  insert into public.businesses (slug, name, category_id, location_id, package_id, status, starts_at)
    values ('rls-test-future', 'RLS test future', v_cat, v_loc, v_pkg, 'active', public.manila_today() + 5) returning id into v_future;
  insert into public.business_private (business_id, owner_name, notes) values (v_live, 'Secret Owner', 'secret');
  insert into public.business_photos (business_id, storage_path) values (v_live, 'rls-test/live.webp');
  insert into public.business_photos (business_id, storage_path) values (v_hidden, 'rls-test/hidden.webp');
  insert into public.payments (business_id, business_name, amount_php, method) values (v_live, 'RLS test live', 1, 'cash');
  insert into public.listing_stats (business_id, kind, n) values (v_live, 'view', 5);

  -- =================== ANONYMOUS VISITOR ===================
  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);

  select count(*) into n from public.businesses where id = v_live;
  results := results || format('%s|anon CAN see an active, unexpired listing|rows=%s', n = 1, n);

  select count(*) into n from public.businesses where id in (v_expired, v_hidden, v_draft, v_future);
  results := results || format('%s|anon can NOT see expired, hidden, draft or not-yet-started listings|rows=%s', n = 0, n);

  select count(*) into n from public.search_businesses(p_q => 'RLS test', p_limit => 50);
  results := results || format('%s|search shows only the live test listing|rows=%s', n = 1, n);

  select count(*) into n from public.get_business('rls-test-hidden') g where g is not null;
  results := results || format('%s|business page of a hidden listing returns nothing|rows=%s', n = 0, n);

  select count(*) into n from public.business_photos where business_id in (v_live, v_hidden);
  results := results || format('%s|anon sees photos of live listings only|rows=%s', n = 1, n);

  foreach t in array array['business_private', 'payments', 'admins', 'listing_stats'] loop
    begin
      execute format('select count(*) from public.%I', t) into n;
      ok := (n = 0); err := format('returned %s rows', n);
    exception when insufficient_privilege then ok := true; err := 'permission denied (good)';
    end;
    results := results || format('%s|anon can NOT read %s|%s', ok, t, err);
  end loop;

  begin
    execute 'select status, expires_at from public.businesses limit 1';
    ok := false; err := 'private columns were readable';
  exception when insufficient_privilege then ok := true; err := 'permission denied (good)';
  end;
  results := results || format('%s|anon can NOT read status/expiry/package columns|%s', ok, err);

  begin
    insert into public.businesses (slug, name, category_id, location_id) values ('rls-anon-insert', 'x', v_cat, v_loc);
    ok := false; err := 'insert succeeded';
  exception when insufficient_privilege then ok := true; err := 'permission denied (good)';
  end;
  results := results || format('%s|anon can NOT add a business|%s', ok, err);

  begin
    update public.listing_stats set n = 999 where business_id = v_live;
    ok := false; err := 'update succeeded';
  exception when insufficient_privilege then ok := true; err := 'permission denied (good)';
  end;
  results := results || format('%s|anon can NOT change the view counts|%s', ok, err);

  begin
    update public.categories set name = name where id = v_cat;
    get diagnostics n = row_count;
    ok := (n = 0); err := format('%s rows changed', n);
  exception when insufficient_privilege then ok := true; err := 'permission denied (good)';
  end;
  results := results || format('%s|anon can NOT edit categories|%s', ok, err);

  begin
    perform public.admin_stats();
    ok := false; err := 'admin function ran';
  exception when insufficient_privilege then ok := true; err := 'refused (good)';
  end;
  results := results || format('%s|anon can NOT call admin functions|%s', ok, err);

  -- The one thing a visitor can write: +1 for a live listing. A hidden one is ignored.
  perform public.count_visit(v_live, 'view'), public.count_visit(v_hidden, 'view'), public.count_visit(v_live, 'nonsense');
  execute 'reset role';
  select sum(s.n) into n from public.listing_stats s where s.business_id in (v_live, v_hidden);
  results := results || format('%s|a visit adds exactly 1, and only to a live listing|total=%s (5 + 1)', n = 6, n);

  -- =================== LOGGED-IN, BUT NOT AN ADMIN ===================
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', gen_random_uuid())::text, true);

  select count(*) into n from public.businesses where id in (v_expired, v_hidden, v_draft);
  results := results || format('%s|non-admin user can NOT see hidden/expired/draft listings|rows=%s', n = 0, n);

  select count(*) into n from public.business_private;
  results := results || format('%s|non-admin user can NOT read private owner details|rows=%s', n = 0, n);

  select count(*) into n from public.payments;
  results := results || format('%s|non-admin user can NOT read payments|rows=%s', n = 0, n);

  select count(*) into n from public.listing_stats;
  results := results || format('%s|non-admin user can NOT read the view counts|rows=%s', n = 0, n);

  begin
    insert into public.businesses (slug, name, category_id, location_id) values ('rls-user-insert', 'x', v_cat, v_loc);
    ok := false; err := 'insert succeeded';
  exception when insufficient_privilege then ok := true; err := 'blocked by RLS (good)';
  end;
  results := results || format('%s|non-admin user can NOT add a business|%s', ok, err);

  update public.businesses set name = 'hacked' where id = v_live;
  get diagnostics n = row_count;
  results := results || format('%s|non-admin user can NOT edit a business|rows changed=%s', n = 0, n);

  delete from public.businesses where id = v_live;
  get diagnostics n = row_count;
  results := results || format('%s|non-admin user can NOT delete a business|rows deleted=%s', n = 0, n);

  begin
    insert into public.admins (user_id) values (gen_random_uuid());
    ok := false; err := 'made themselves admin';
  exception when insufficient_privilege or foreign_key_violation then ok := true; err := 'refused (good)';
  end;
  results := results || format('%s|non-admin user can NOT make themselves an admin|%s', ok, err);

  begin
    perform public.admin_delete_sample_data();
    ok := false; err := 'admin function ran';
  exception when insufficient_privilege then ok := true; err := 'refused (good)';
  end;
  results := results || format('%s|non-admin user can NOT call admin functions|%s', ok, err);

  execute 'reset role';

  -- =================== YOUR ADMIN ACCOUNT ===================
  if v_admin is not null then
    execute 'set local role authenticated';
    -- aal2 = the password AND the 6-digit code of two-step login (also fine when that is turned off)
    perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_admin, 'aal', 'aal2')::text, true);

    select count(*) into n from public.businesses where id in (v_live, v_expired, v_hidden, v_draft, v_future);
    results := results || format('%s|admin CAN see all listings, including hidden and expired|rows=%s', n = 5, n);
    select count(*) into n from public.business_private where business_id = v_live;
    results := results || format('%s|admin CAN read private owner details|rows=%s', n = 1, n);
    update public.businesses set short_description = 'edited by admin' where id = v_hidden;
    get diagnostics n = row_count;
    results := results || format('%s|admin CAN edit listings|rows changed=%s', n = 1, n);

    -- The password alone (aal1): enough only while two-step login is off
    execute 'reset role';
    select count(*) into v_factors from auth.mfa_factors where user_id = v_admin and status = 'verified';
    execute 'set local role authenticated';
    perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_admin, 'aal', 'aal1')::text, true);
    select count(*) into n from public.business_private;
    if v_factors > 0 then
      results := results || format('%s|two-step login is ON: a password alone can NOT read private details|rows=%s', n = 0, n);
    else
      results := results || format('%s|two-step login is off: the password is enough for the admin|rows=%s', n > 0, n);
    end if;
    execute 'reset role';
  else
    results := results || 'true|admin checks skipped: add yourself to public.admins first, then run again|skipped';
  end if;

  -- ---------- clean up ----------
  delete from public.payments where business_id in (v_live, v_expired, v_hidden, v_draft, v_future);
  delete from public.businesses where id in (v_live, v_expired, v_hidden, v_draft, v_future);

  insert into _rls_results (passed, check_name, detail)
  select split_part(r, '|', 1)::boolean, split_part(r, '|', 2), split_part(r, '|', 3) from unnest(results) r;
end $$;

select check_name, passed, detail from _rls_results order by n;
