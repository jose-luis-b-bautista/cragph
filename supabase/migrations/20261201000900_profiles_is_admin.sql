-- Expose the admin flag as a stored generated column so clients and SQL can
-- read `profiles.is_admin` directly instead of re-deriving `role = 'admin'`.
-- It is derived, never written: `role` still changes only through `set_role()`
-- (R15) and the legacy `steward` label does not count as admin.
--
-- Reads need no extra grant — `profiles` already has table-level select for
-- anon/authenticated. `supabase gen types` keeps generated columns in `Row`
-- and omits them from `Insert`/`Update` automatically.

alter table public.profiles
  add column if not exists is_admin boolean
  generated always as (role = 'admin') stored;

-- `role = 'admin'` can never be NULL, so neither can the flag.
alter table public.profiles
  alter column is_admin set not null;
