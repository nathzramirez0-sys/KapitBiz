-- =============================================================================
-- KapitBiz — update 009: services stay in the order they were typed
-- =============================================================================
-- WHO NEEDS THIS: only a database that was set up BEFORE this file existed.
-- (A new install runs 001_schema.sql, which already contains this change.)
--
-- HOW: Supabase > SQL Editor > New query > paste this whole file > Run.
-- It is safe to run more than once. Older updates (006, 007, 008) come first. The website needs no change.
--
-- WHAT IT CHANGES:
--   * businesses_prepare()   runs each time a listing is saved. It tidied the services (lower case, no
--                            repeats) but could also shuffle them. Now their order stays as typed.
-- No listing, payment or other data is changed or deleted. Services that were shuffled before stay as
-- they are until you put them in order again in the admin.
-- =============================================================================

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
  new.tags := array(   -- lower case, no repeats, in the order they were typed
    select s.tag from (select lower(trim(u.word)) as tag, min(u.place) as place
                         from unnest(new.tags) with ordinality u(word, place) group by 1) s
     where s.tag <> '' order by s.place);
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

-- Quick check: should say true.
select pg_get_functiondef('public.businesses_prepare()'::regprocedure) like '%with ordinality%' as services_keep_their_order;
