-- =============================================================================
-- KapitBiz — update 006: the "Open now" button in the Directory
-- =============================================================================
-- WHO NEEDS THIS: only a database that was set up BEFORE this file existed.
-- (A new install runs 001_schema.sql, which already contains these changes.)
--
-- HOW: Supabase > SQL Editor > New query > paste this whole file > Run.
-- It is safe to run more than once. Run it BEFORE the website version with the "Open now"
-- button goes live; the older website keeps working with it.
--
-- WHAT IT CHANGES: read-only website functions. No table, data or security rule changes.
--   * is_open_at()          new: is a business open at a given moment (Philippine time)?
--   * search_businesses()   new last parameter p_open_now: only businesses open right now.
--   * It also contains the earlier update 004 (opening hours on listing cards), so that file
--     is gone: search_businesses() and featured_businesses() return `hours`.
-- `hours` is a public column (see "Visitors may read only these business columns" in
-- 001_schema.sql), and the functions run with the visitor's rights (SECURITY INVOKER),
-- so Row Level Security decides what they return, exactly as before.
--
-- Permissions: like every public website function in 001_schema.sql, these have no explicit
-- GRANT/REVOKE; they use the default EXECUTE permission that a new function gets. Dropping and
-- re-creating search_businesses() gives it the same defaults back, so nothing is repeated here.
-- =============================================================================

begin;

-- Open at that moment? The same rules as the "Open now" badge (public/assets/js/lib/hours.js):
-- Philippine time; "24:00" is midnight at the end of the day; a range that ends before it starts
-- runs past midnight, so yesterday's counts too; no opening hours = not known, so not open.
create or replace function public.is_open_at(p_hours jsonb, p_at timestamptz default now())
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1
      from (values (0), (1)) d(ago)   -- today, yesterday
      cross join lateral (select p_at at time zone 'Asia/Manila' as t) m
      cross join lateral (select p_hours -> to_char(m.t - make_interval(days => d.ago), 'dy') as ranges) x
      cross join lateral jsonb_array_elements(case when jsonb_typeof(x.ranges) = 'array' then x.ranges else '[]'::jsonb end) r(v)
      cross join lateral (select btrim(r.v ->> 0) as opens, btrim(r.v ->> 1) as closes) w
      -- "HH:MM" texts of the same length sort in time order
      cross join lateral (select lpad(w.opens, 5, '0') collate "C" as o, lpad(w.closes, 5, '0') collate "C" as c,
                                 to_char(m.t, 'HH24:MI') collate "C" as at) h
     where w.opens  ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]$|^24:00$'
       and w.closes ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]$|^24:00$'
       and case d.ago when 0 then h.at >= h.o and (h.at < h.c or h.c < h.o)
                      else h.c < h.o and h.at < h.c end)
$$;

-- Postgres cannot change a function's result columns or parameters in place, so the old version is
-- dropped first. Inside this transaction the website never sees it missing.
drop function if exists public.search_businesses(text, integer, integer, integer, integer, text, integer, integer);
drop function if exists public.search_businesses(text, integer, integer, integer, integer, text, integer, integer, boolean);
create or replace function public.search_businesses(
  p_q            text    default null,
  p_region_id    integer default null,
  p_province_id  integer default null,
  p_location_id  integer default null,
  p_category_id  integer default null,
  p_sort         text    default 'relevance',   -- relevance | name | newest
  p_limit        integer default 24,
  p_offset       integer default 0,
  p_open_now     boolean default false          -- true: only businesses open right now
)
returns table (
  id uuid, slug text, name text, short_description text, tags text[],
  category_name text, category_slug text, category_icon text,
  location_name text, location_slug text, area_slug text, province_name text, region_name text,
  is_featured boolean, is_sample boolean, thumb_path text, hours jsonb, total_count bigint
)
language sql stable set search_path = '' as $$
  with q as (select public.to_prefix_tsquery(p_q) as tsq),
  place as (
    select coalesce(p_province_id, (select l.province_id from public.locations l where l.id = p_location_id)) as prov
  ),
  hits as (
    -- explicit columns: visitors may only read the public ones
    select b.id, b.slug, b.name, b.short_description, b.tags, b.category_id, b.location_id,
           b.region_id, b.province_id, b.is_sample, b.created_at, b.hours,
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
  )
  select h.id, h.slug, h.name, h.short_description, h.tags,
         c.name, c.slug, c.icon,
         l.name, l.slug, l.area_slug, p.name, r.name,
         h.featured_hit, h.is_sample,
         (select ph.thumb_path from public.business_photos ph where ph.business_id = h.id
           order by ph.sort_order, ph.created_at limit 1),
         h.hours,
         count(*) over ()
    from hits h
    join public.categories c on c.id = h.category_id
    join public.locations  l on l.id = h.location_id
    join public.regions    r on r.id = h.region_id
    left join public.provinces p on p.id = h.province_id
   order by h.featured_hit desc,
            case when p_sort = 'newest' then extract(epoch from h.created_at) end desc nulls last,
            case when p_sort = 'relevance' then h.rank end desc nulls last,
            lower(h.name), h.id
   limit least(greatest(coalesce(p_limit, 24), 1), 60)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

-- Same result type as before (jsonb rows), so a plain "create or replace" is enough here.
create or replace function public.featured_businesses(p_limit integer default 8)
returns setof jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', b.id, 'slug', b.slug, 'name', b.name, 'short_description', b.short_description,
    'category_name', c.name, 'category_slug', c.slug, 'category_icon', c.icon, 'location_name', l.name,
    'province_name', p.name, 'region_name', r.name, 'is_featured', true, 'is_sample', b.is_sample,
    'hours', b.hours,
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

commit;

-- Ask the Supabase API to pick up the new result columns right away.
notify pgrst, 'reload schema';

-- Quick check: both should say true.
select pg_get_function_result(p) like '%hours jsonb%' as cards_can_show_hours,
       pg_get_function_arguments(p) like '%p_open_now boolean%' as open_now_works
  from (select 'public.search_businesses(text, integer, integer, integer, integer, text, integer, integer, boolean)'::regprocedure as p) f;
