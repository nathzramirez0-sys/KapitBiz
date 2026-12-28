-- =============================================================================
-- KapitBiz — update 007: "Reminded on" notes and two-step login for the admin
-- =============================================================================
-- WHO NEEDS THIS: only a database that was set up BEFORE this file existed.
-- (A new install runs 001_schema.sql, which already contains these changes.)
--
-- HOW: Supabase > SQL Editor > New query > paste this whole file > Run.
-- It is safe to run more than once. Run it BEFORE the website version with these features goes
-- live; the older website keeps working with it.
--
-- WHAT IT CHANGES:
--   * business_private   two new, empty columns: reminded_on and reminded_for. Like the rest of
--                        this table, visitors can never read them.
--   * is_admin()         stricter: an account with two-step login turned on is an admin only after
--                        the 6-digit code. Nothing changes for an account that has it turned off.
-- No listing, payment or other data is changed or deleted.
-- =============================================================================

begin;

alter table public.business_private add column if not exists reminded_on date;
alter table public.business_private add column if not exists reminded_for date;

-- SECURITY DEFINER so it can read the admins table (and auth.mfa_factors) regardless of RLS.
-- Two-step login: once an account has it turned on (Admin > Settings), a session that has only given
-- the password ("aal1") is refused everywhere, also when someone skips the website and calls the API.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid())
     and (coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
          or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'))
$$;

commit;

-- Ask the Supabase API to pick up the new columns right away.
notify pgrst, 'reload schema';

-- Quick check: all three should say true.
select (select count(*) = 2 from information_schema.columns
         where table_schema = 'public' and table_name = 'business_private'
           and column_name in ('reminded_on', 'reminded_for')) as reminders_can_be_saved,
       pg_get_functiondef(p.oid) like '%mfa_factors%' as two_step_is_checked,
       (o.rolbypassrls or o.rolsuper) and has_table_privilege(o.oid, 'auth.mfa_factors', 'select') as check_can_see_two_step
  from pg_proc p join pg_roles o on o.oid = p.proowner
 where p.oid = 'public.is_admin()'::regprocedure;
