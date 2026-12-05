-- Public profile identity + the admin's right to edit another climber's row.
--
-- Two things the profile was missing:
--   1. `username` / `visibility` — the shareable handle and the opt-in that
--      makes /u/<username> possible (a private profile is invisible).
--   2. An admin UPDATE policy over `profiles`, so "every value is editable in
--      the app" (SPEC §6.4/§6.5) is true for people, not just crags.
--
-- `role` stays out of reach on purpose: the column grant below does not
-- include it, `is_admin` is a generated column, and set_role() remains the only
-- path to a promotion (R15). Idempotent: safe to re-run (R3).

-- ── visibility enum ─────────────────────────────────────────────────────────
do $$ begin create type public.visibility as enum ('public', 'private');
exception when duplicate_object then null; end $$;

-- ── profiles: public identity ───────────────────────────────────────────────
alter table public.profiles
  add column if not exists username text;

alter table public.profiles
  add column if not exists visibility public.visibility not null default 'private';

-- NULL is a real state, not a bug: every account has a profile row from its
-- first sign-in, but choosing a handle is optional. The format is enforced
-- here as well as in the form, so a hand-crafted request cannot store "@Ana!"
-- (SPEC §5.5). Keep this pattern in step with src/lib/username.ts.
do $$ begin
  alter table public.profiles
    add constraint profiles_username_format
    check (username is null or username ~ '^[a-z0-9_]{3,24}$');
exception when duplicate_object then null; end $$;

-- @Ana and @ana are the same handle.
create unique index if not exists profiles_username_key
  on public.profiles (lower(username))
  where username is not null;

comment on column public.profiles.username is
  'Optional public handle: lowercase a-z0-9_, 3-24 chars. Addresses /u/<username>.';
comment on column public.profiles.visibility is
  'public = anyone may open /u/<username>; private = owner only (the default).';

-- ── Grants: the columns, not the rows ───────────────────────────────────────
-- A column grant is role-wide, so it cannot distinguish "my row" from "any
-- row". The row rule lives in the policies below: a climber writes their own
-- row (profiles_update_self), an admin writes any row (profiles_update_admin).
-- `role` is deliberately absent — set_role() is still the only promotion path.
grant update (display_name, username, visibility, updated_at)
  on public.profiles to authenticated;

-- ── RLS: admins may edit any profile ────────────────────────────────────────
-- Permissive policies are OR'd, so this widens UPDATE for admins without
-- touching profiles_update_self: a non-admin still edits exactly one row.
-- is_admin() is security definer (20261201000300), so it reads profiles
-- without recursing into this policy.
drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ── shared_profile(): the ONE anonymous read of a climber's log ─────────────
-- `profiles` is already world-readable (it holds no email or other PII), but
-- `ascents` is signed-in only. Opening that table to anon would expose every
-- climber's log; this function is the narrow door instead.
--
-- Properties kept from the design:
--   * security definer + pinned search_path (it reads past RLS as the owner).
--   * `null` for BOTH "unknown handle" and "private profile", so a share link
--     cannot be used to probe whether an account exists.
--   * a hand-built allow-list: no user id, no email, no private columns.
--   * anon may execute this function and nothing else; no table grant changes.
create or replace function public.shared_profile(p_username text)
returns jsonb
language sql stable security definer
set search_path = public, pg_temp
as $$
  with target as (
    select p.id, p.username, p.display_name, p.created_at
      from public.profiles p
     where p.username is not null
       and lower(p.username) = lower(btrim(coalesce(p_username, '')))
       and p.visibility = 'public'
  ),
  recent as (
    select
      a.climbed_on,
      r.name  as route_name,
      r.grade_yds,
      r.grade_french,
      r.style,
      s.name  as sector_name,
      c.name  as crag_name,
      c.slug  as crag_slug
      from public.ascents a
      join public.routes r  on r.id = a.route_id
      join public.sectors s on s.id = r.sector_id
      join public.crags c   on c.id = s.crag_id
     where a.user_id = (select id from target)
       and c.archived_at is null
     order by a.climbed_on desc, c.name, r.name
     limit 100
  )
  select case
    when not exists (select 1 from target) then null
    else jsonb_build_object(
      'profile', (
        select jsonb_build_object(
          'username', t.username,
          'display_name', t.display_name,
          'created_at', t.created_at
        )
        from target t
      ),
      'ascent_count', (
        select count(*) from public.ascents a
         where a.user_id = (select id from target)
      ),
      'ascents', coalesce(
        (select jsonb_agg(to_jsonb(recent) order by climbed_on desc, crag_name, route_name)
           from recent),
        '[]'::jsonb
      )
    )
  end;
$$;

revoke all on function public.shared_profile(text) from public, anon, authenticated;
grant execute on function public.shared_profile(text) to anon, authenticated;

comment on function public.shared_profile(text) is
  'Public, allow-listed view of a public profile + its 100 most recent ascents. NULL for unknown or private handles (SPEC §5.10).';
