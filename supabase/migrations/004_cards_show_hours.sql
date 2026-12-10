-- =============================================================================
-- KapitBiz — update 004: "Open now" / "Closed now" on listing cards
-- =============================================================================
-- WHO NEEDS THIS: only a database that was set up BEFORE this file existed.
-- (A new install runs 001_schema.sql, which already contains these changes.)
--
-- HOW: Supabase > SQL Editor > New query > paste this whole file > Run.
-- It is safe to run more than once.
--
-- WHAT IT CHANGES: two read-only website functions. No table, data or security rule changes.
--   * search_businesses()   also returns `hours`, so directory and home cards can show
--                           "Open now" / "Closed now".
--   * featured_businesses() also returns `hours` and `category_slug` (category colour + icon).
-- `hours` was already a public column (see "Visitors may read only these business columns" in
-- 001_schema.sql), and both functions still run with the visitor's rights (SECURITY INVOKER),
-- so Row Level Security decides what they return, exactly as before.
--
-- Permissions: like every public website function in 001_schema.sql, these have no explicit
-- GRANT/REVOKE; they use the default EXECUTE permission that a new function gets. Dropping and
-- re-creating search_businesses() gives it the same defaults back, so nothing is repeated here.
-- =============================================================================

begin;

-- Postgres cannot change a function's result columns in place, so the old version is dropped
-- first. Inside this transaction the website never sees it missing.
drop function if exists public.search_businesses(text, integer, integer, integer, integer, text, integer, integer);
create or replace function public.search_businesses(
  p_q            text    default null,
  p_region_id    integer default null,
  p_province_id  integer default null,
  p_location_id  integer default null,
  p_category_id  integer default null,
  p_sort         text    default 'relevance',   -- relevance | name | newest
  p_limit        integer default 24,
  p_offset       integer default 0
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

-- Quick check: should say true.
select pg_get_function_result('public.search_businesses(text, integer, integer, integer, integer, text, integer, integer)'::regprocedure)
       like '%hours jsonb%' as cards_can_show_hours;
