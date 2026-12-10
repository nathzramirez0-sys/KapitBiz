-- =============================================================================
-- KapitBiz — update 005: remove the Free package
-- =============================================================================
-- WHO NEEDS THIS: only a database that was set up BEFORE this file existed.
-- (A new install runs 001_schema.sql, which no longer creates the Free package.)
--
-- HOW: Supabase > SQL Editor > New query > paste this whole file > Run.
-- It is safe to run more than once.
--
-- WHAT IT CHANGES:
--   * Listings on the Free package move to "no package". That keeps the same
--     1-photo allowance Free had (see enforce_photo_limit in 001_schema.sql).
--   * The Free package is deleted. Old payments that pointed to it keep their
--     amount; their package link becomes empty (on delete set null).
--   * Basic no longer says "Everything in Free"; it lists those features instead.
-- =============================================================================

begin;

update public.businesses set package_id = null
 where package_id = (select id from public.packages where code = 'free');

delete from public.packages where code = 'free';

update public.packages
   set features = array['Business name, category and location', 'Phone and Messenger buttons']
                  || array_remove(features, 'Everything in Free')
 where code = 'basic' and 'Everything in Free' = any(features);

commit;

-- Quick check: should list only the packages you still offer.
select code, name, price_php, is_active, features from public.packages order by sort_order;
