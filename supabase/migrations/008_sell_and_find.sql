-- =============================================================================
-- KapitBiz — update 008: views and taps, near me, map, saved, price list, notice, what's missing
-- =============================================================================
-- WHO NEEDS THIS: only a database that was set up BEFORE this file existed.
-- (A new install runs 001_schema.sql, which already contains these changes.)
--
-- HOW: Supabase > SQL Editor > New query > paste this whole file > Run.
-- It is safe to run more than once. Run it BEFORE the website version with these features goes
-- live; the older website keeps working with it. Older updates (006, 007) come first.
--
-- WHAT IT CHANGES:
--   * businesses         three new, empty, public columns: price_list, notice, notice_until.
--   * listing_stats      new private table: how often a listing was opened and its buttons were
--                        tapped, per day. Nothing about the visitor. Only the admin can read it.
--   * count_visit()      new, for visitors: adds 1 to such a number. It is the only thing a visitor
--                        can write: live listings and known kinds only, 2,000 a day at most.
--   * search_businesses()    "Near me", "only with a map location" and "only these" (saved ones).
--   * featured_businesses(), get_business(), businesses_prepare(): the new columns.
--   * missing_info(), admin_listing_counts(), admin_stats(): numbers for the admin.
-- No listing, payment or other data is changed or deleted.
-- =============================================================================

begin;

alter table public.businesses add column if not exists price_list jsonb
  check (price_list is null or case when jsonb_typeof(price_list) = 'array'
         then jsonb_array_length(price_list) <= 60 and char_length(price_list::text) <= 12000 else false end);
alter table public.businesses add column if not exists notice text check (char_length(notice) <= 160);
alter table public.businesses add column if not exists notice_until date;
grant select (price_list, notice, notice_until) on public.businesses to anon;

-- The search text of a business now has the names on its price list too.
create or replace function public.businesses_prepare()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_loc  record;
  v_cat  text;
begin
  select l.region_id, l.province_id, l.name as loc_name, p.name as prov_name, r.name as reg_name
    into v_loc
    from public.locations l
    join public.regions r on r.id = l.region_id
    left join public.provinces p on p.id = l.province_id
   where l.id = new.location_id;
  select c.name into v_cat from public.categories c where c.id = new.category_id;

  new.region_id   := v_loc.region_id;
  new.province_id := v_loc.province_id;
  new.tags := coalesce(array(select distinct lower(trim(t)) from unnest(new.tags) t where trim(t) <> ''), '{}');
  new.search_vector :=
       setweight(to_tsvector('simple', coalesce(new.name, '')), 'A')
    || setweight(to_tsvector('simple', array_to_string(new.tags, ' ')), 'B')
    || setweight(to_tsvector('simple', concat_ws(' ', v_cat, v_loc.loc_name, v_loc.prov_name, v_loc.reg_name)), 'C')
    || setweight(to_tsvector('simple', coalesce(new.short_description, '')), 'C')
    || setweight(to_tsvector('simple', coalesce((select string_agg(i ->> 'name', ' ') from jsonb_array_elements(
         case when jsonb_typeof(new.price_list) = 'array' then new.price_list else '[]'::jsonb end) i), '')), 'D')
    || setweight(to_tsvector('simple', coalesce(new.description, '')), 'D');
  if not new.is_featured then new.featured_scope := null; end if;
  return new;
end $$;

-- Views and taps: one number per listing, day and kind — private, and nothing about the visitor.
create table if not exists public.listing_stats (
  business_id uuid not null references public.businesses(id) on delete cascade,
  day         date not null default public.manila_today(),
  kind        text not null check (kind in ('view', 'call', 'messenger', 'whatsapp', 'facebook', 'website', 'email', 'map', 'share')),
  n           integer not null default 0 check (n >= 0),
  primary key (business_id, day, kind)
);
alter table public.listing_stats enable row level security;
revoke all on public.listing_stats from anon, authenticated;
grant select on public.listing_stats to authenticated;
drop policy if exists "admins read listing_stats" on public.listing_stats;
create policy "admins read listing_stats" on public.listing_stats for select to authenticated
  using ((select public.is_admin()));

-- Adds 1 to a listing's number for today. The one thing a visitor can write, so it is narrow: a live listing, a
-- known kind, at most 2,000 a day of each. Anything else is ignored without an error, and nothing about the
-- visitor is stored. SECURITY DEFINER because visitors have no rights on the table itself.
create or replace function public.count_visit(p_business_id uuid, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_kind is null or p_kind not in ('view', 'call', 'messenger', 'whatsapp', 'facebook', 'website', 'email', 'map', 'share')
     or not exists (select 1 from public.businesses b
                     where b.id = p_business_id and public.is_live(b.status, b.starts_at, b.expires_at)) then
    return;
  end if;
  insert into public.listing_stats as s (business_id, day, kind, n) values (p_business_id, public.manila_today(), p_kind, 1)
  on conflict (business_id, day, kind) do update set n = s.n + 1 where s.n < 2000;
end $$;
revoke execute on function public.count_visit(uuid, text) from public;
grant execute on function public.count_visit(uuid, text) to anon, authenticated;

-- Directory search. Postgres cannot change a function's parameters or result columns in place, so the
-- old version is dropped first; the new one gets the same default permissions back.
drop function if exists public.search_businesses(text, integer, integer, integer, integer, text, integer, integer);
drop function if exists public.search_businesses(text, integer, integer, integer, integer, text, integer, integer, boolean);
drop function if exists public.search_businesses(text, integer, integer, integer, integer, text, integer, integer, boolean,
  double precision, double precision, boolean, uuid[]);
create or replace function public.search_businesses(
  p_q            text    default null,
  p_region_id    integer default null,
  p_province_id  integer default null,
  p_location_id  integer default null,
  p_category_id  integer default null,
  p_sort         text    default 'relevance',   -- relevance | name | newest | distance (needs p_lat, p_lng)
  p_limit        integer default 24,
  p_offset       integer default 0,
  p_open_now     boolean default false,         -- true: only businesses open right now
  -- "Near me": where the visitor is (the website sends it rounded, about 1 km). Only businesses with a map location.
  p_lat          double precision default null,
  p_lng          double precision default null,
  p_on_map       boolean default false,         -- true: only businesses with a map location
  p_ids          uuid[]  default null           -- only these (the visitor's saved ones)
)
returns table (
  id uuid, slug text, name text, short_description text, tags text[],
  category_name text, category_slug text, category_icon text,
  location_name text, location_slug text, area_slug text, province_name text, region_name text,
  is_featured boolean, is_sample boolean, thumb_path text, hours jsonb,
  latitude numeric, longitude numeric, km double precision, created_at timestamptz, total_count bigint
)
language sql stable set search_path = '' as $$
  with q as (select public.to_prefix_tsquery(p_q) as tsq),
  place as (
    select coalesce(p_province_id, (select l.province_id from public.locations l where l.id = p_location_id)) as prov
  ),
  hits as (
    -- explicit columns: visitors may only read the public ones
    select b.id, b.slug, b.name, b.short_description, b.tags, b.category_id, b.location_id,
           b.region_id, b.province_id, b.is_sample, b.created_at, b.hours, b.latitude, b.longitude,
      -- kilometres in a straight line (haversine). The "case" matters: least() skips nulls, so without it an
      -- unknown place would be half the world away instead of null.
      case when p_lat is not null and p_lng is not null and b.latitude is not null and b.longitude is not null then
        2 * 6371 * asin(least(1, sqrt(
            power(sin(radians(b.latitude::double precision - p_lat) / 2), 2)
          + cos(radians(p_lat)) * cos(radians(b.latitude::double precision))
            * power(sin(radians(b.longitude::double precision - p_lng) / 2), 2)))) end as km,
      (b.is_featured and (
          b.featured_scope = 'nationwide'
       or (b.featured_scope = 'province' and b.province_id is not null
           and b.province_id = (select prov from place) and (p_province_id is not null or p_location_id is not null))
       or (b.featured_scope = 'city' and p_location_id is not null and b.location_id = p_location_id)
      )) as featured_hit,
      case when (select tsq from q) is null then 0 else ts_rank(b.search_vector, (select tsq from q)) end as rank
    from public.businesses b
    where ((select tsq from q) is null or b.search_vector @@ (select tsq from q))
      and (p_region_id   is null or b.region_id   = p_region_id)
      and (p_province_id is null or b.province_id = p_province_id)
      and (p_location_id is null or b.location_id = p_location_id)
      and (p_category_id is null or b.category_id = p_category_id)
      and (p_open_now is not true or public.is_open_at(b.hours))
      and ((p_on_map is not true and p_lat is null and p_lng is null) or (b.latitude is not null and b.longitude is not null))
      and (p_ids is null or b.id = any (p_ids))
  )
  select h.id, h.slug, h.name, h.short_description, h.tags,
         c.name, c.slug, c.icon,
         l.name, l.slug, l.area_slug, p.name, r.name,
         h.featured_hit, h.is_sample,
         (select ph.thumb_path from public.business_photos ph where ph.business_id = h.id
           order by ph.sort_order, ph.created_at limit 1),
         h.hours, h.latitude, h.longitude, h.km, h.created_at,
         count(*) over ()
    from hits h
    join public.categories c on c.id = h.category_id
    join public.locations  l on l.id = h.location_id
    join public.regions    r on r.id = h.region_id
    left join public.provinces p on p.id = h.province_id
   order by case when p_sort = 'distance' then h.km end asc nulls last,   -- nearest is nearest, also before Featured
            h.featured_hit desc,
            case when p_sort = 'newest' then extract(epoch from h.created_at) end desc nulls last,
            case when p_sort = 'relevance' then h.rank end desc nulls last,
            lower(h.name), h.id
   limit least(greatest(coalesce(p_limit, 24), 1), 60)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

create or replace function public.featured_businesses(p_limit integer default 8)
returns setof jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', b.id, 'slug', b.slug, 'name', b.name, 'short_description', b.short_description,
    'category_name', c.name, 'category_slug', c.slug, 'category_icon', c.icon, 'location_name', l.name,
    'province_name', p.name, 'region_name', r.name, 'is_featured', true, 'is_sample', b.is_sample,
    'hours', b.hours, 'created_at', b.created_at,
    'thumb_path', (select ph.thumb_path from public.business_photos ph where ph.business_id = b.id
                    order by ph.sort_order, ph.created_at limit 1))
  from public.businesses b
  join public.categories c on c.id = b.category_id
  join public.locations  l on l.id = b.location_id
  join public.regions    r on r.id = b.region_id
  left join public.provinces p on p.id = b.province_id
  where b.is_featured and b.featured_scope = 'nationwide'
  order by random()
  limit least(greatest(coalesce(p_limit, 8), 1), 24)
$$;

create or replace function public.get_business(p_slug text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', b.id, 'slug', b.slug, 'name', b.name, 'address', b.address,
    'short_description', b.short_description, 'description', b.description, 'tags', b.tags,
    'phone', b.phone, 'messenger', b.messenger, 'whatsapp', b.whatsapp,
    'facebook_url', b.facebook_url, 'website_url', b.website_url, 'email', b.email,
    'hours', b.hours, 'latitude', b.latitude, 'longitude', b.longitude, 'price_list', b.price_list,
    -- after its last day a notice is simply not sent any more
    'notice', case when b.notice_until is null or b.notice_until >= public.manila_today() then b.notice end,
    'is_featured', b.is_featured, 'is_sample', b.is_sample, 'created_at', b.created_at, 'updated_at', b.updated_at,
    'category', jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug, 'icon', c.icon),
    'location', jsonb_build_object('id', l.id, 'name', l.name, 'slug', l.slug, 'type', l.type, 'area_slug', l.area_slug),
    'province', case when p.id is null then null else jsonb_build_object('id', p.id, 'name', p.name, 'slug', p.slug) end,
    'region',   jsonb_build_object('id', r.id, 'name', r.name, 'slug', r.slug),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('path', ph.storage_path, 'thumb', ph.thumb_path,
                         'width', ph.width, 'height', ph.height, 'alt', ph.alt_text) order by ph.sort_order, ph.created_at)
                        from public.business_photos ph where ph.business_id = b.id), '[]'::jsonb))
  from public.businesses b
  join public.categories c on c.id = b.category_id
  join public.locations  l on l.id = b.location_id
  join public.regions    r on r.id = b.region_id
  left join public.provinces p on p.id = b.province_id
  where b.slug = lower(p_slug)
$$;

-- What a listing still needs: photos, hours, map, about, contact. An empty list = complete. The Supabase API offers it
-- as a column of businesses (missing_info). The listing form has the same rules in assets/js/admin/missing.js.
create or replace function public.missing_info(b public.businesses)
returns text[] language sql stable set search_path = '' as $$
  select array_remove(array[
    case when not exists (select 1 from public.business_photos p where p.business_id = b.id) then 'photos' end,
    case when not exists (
      select 1 from jsonb_each(case when jsonb_typeof(b.hours) = 'object' then b.hours else '{}'::jsonb end) d
       where case when jsonb_typeof(d.value) = 'array' then jsonb_array_length(d.value) > 0 else false end) then 'hours' end,
    case when b.latitude is null or b.longitude is null then 'map' end,
    case when coalesce(btrim(b.short_description), '') = '' then 'about' end,
    case when btrim(concat(b.phone, b.messenger, b.whatsapp)) = '' then 'contact' end
  ], null)
$$;

-- Views and taps of the last p_days days, one row per listing that has any.
create or replace function public.admin_listing_counts(p_ids uuid[] default null, p_days integer default 30)
returns table (business_id uuid, views bigint, taps bigint)
language plpgsql stable set search_path = '' as $$
begin
  perform public.assert_admin();
  return query
    select s.business_id, coalesce(sum(s.n) filter (where s.kind = 'view'), 0)::bigint,
           coalesce(sum(s.n) filter (where s.kind <> 'view'), 0)::bigint
      from public.listing_stats s
     where s.day > public.manila_today() - least(greatest(coalesce(p_days, 30), 1), 366)
       and (p_ids is null or s.business_id = any (p_ids))
     group by s.business_id;
end $$;

create or replace function public.admin_stats()
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_today date := public.manila_today();
  v_month_start date := date_trunc('month', v_today)::date;
begin
  perform public.assert_admin();
  return jsonb_build_object(
    'live',        (select count(*) from public.businesses where public.is_live(status, starts_at, expires_at)),
    'expiring_7',  (select count(*) from public.businesses where status = 'active' and expires_at between v_today and v_today + 7),
    'expiring_30', (select count(*) from public.businesses where status = 'active' and expires_at between v_today and v_today + 30),
    'expired',     (select count(*) from public.businesses where status = 'active' and expires_at < v_today),
    'drafts',      (select count(*) from public.businesses where status = 'draft'),
    'hidden',      (select count(*) from public.businesses where status = 'hidden'),
    'samples',     (select count(*) from public.businesses where is_sample),
    'incomplete',  (select count(*) from public.businesses b where b.status in ('draft', 'active')
                       and (b.expires_at is null or b.expires_at >= v_today) and public.missing_info(b) <> '{}'),
    'income_month',(select coalesce(sum(amount_php), 0) from public.payments where paid_on >= v_month_start and paid_on <= v_today),
    'payments_month', (select count(*) from public.payments where paid_on >= v_month_start and paid_on <= v_today),
    'month_start', v_month_start,
    'today', v_today);
end $$;

revoke execute on function public.missing_info(public.businesses), public.admin_listing_counts(uuid[], integer) from public, anon;
grant execute on function public.missing_info(public.businesses), public.admin_listing_counts(uuid[], integer) to authenticated;

commit;

-- Ask the Supabase API to pick up the new columns and functions right away.
notify pgrst, 'reload schema';

-- Quick check: all four should say true.
select (select count(*) = 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.proname = 'search_businesses') as one_search_function,
       (select count(*) >= 0 from public.search_businesses(p_lat => 10.3, p_lng => 123.9, p_sort => 'distance')) as near_me_works,
       has_function_privilege('anon', 'public.count_visit(uuid, text)', 'execute') as visits_can_be_counted,
       not has_table_privilege('anon', 'public.listing_stats', 'select, insert, update, delete') as counts_are_private;
