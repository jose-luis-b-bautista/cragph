-- Rename the privileged product role from `steward` to `admin`.
--
-- The enum keeps a legacy `steward` label so the already-applied bootstrap
-- migration remains re-runnable (PostgreSQL rejects `role = 'steward'` if the
-- label is gone, even when the UPDATE matches zero rows — R3). Every legacy
-- row is converted to `admin` below, `is_admin()` only accepts `admin`, and
-- `set_role()` maps a legacy `steward` argument to `admin`.
--
-- Idempotent: the type swap runs only while `admin` is missing; functions and
-- policies are dropped-or-replaced on every pass.

-- 1. Remove the old policies that call is_steward().
drop policy if exists crags_steward_write on public.crags;
drop policy if exists sectors_steward_write on public.sectors;
drop policy if exists routes_steward_write on public.routes;
drop policy if exists audit_log_select_steward on public.audit_log;

-- 2. Remove functions that reference the old enum label/type.
drop function if exists public.set_role(uuid, public.user_role);
drop function if exists public.resolve_report(uuid, boolean);
drop function if exists public.is_steward();

-- 3. Swap the enum type, mapping existing steward rows to admin.
do $$
begin
  if not exists (
    select 1
      from pg_enum e
      join pg_type t on t.oid = e.enumtypid
      join pg_namespace n on n.oid = t.typnamespace
     where n.nspname = 'public'
       and t.typname = 'user_role'
       and e.enumlabel = 'admin'
  ) then
    create type public.user_role_admin as enum ('climber', 'admin', 'steward');

    alter table public.profiles alter column role drop default;
    alter table public.profiles
      alter column role type public.user_role_admin
      using (
        case when role::text = 'steward' then 'admin' else role::text end
      )::public.user_role_admin;
    alter table public.profiles
      alter column role set default 'climber'::public.user_role_admin;

    drop type public.user_role;
    alter type public.user_role_admin rename to user_role;
  end if;
end $$;

-- 4. Recreate the helper and the two privileged RPCs.
create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  )
$$;

create or replace function public.resolve_report(p_report uuid, p_resolved boolean)
returns void language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;

  update public.reports
     set is_resolved = p_resolved,
         resolved_by = case when p_resolved then auth.uid() end,
         resolved_at = case when p_resolved then now() end
   where id = p_report;

  if not found then
    raise exception 'unknown report %', p_report using errcode = 'P0002';
  end if;
end $$;

create or replace function public.set_role(p_user uuid, p_role public.user_role)
returns void language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;

  -- Legacy callers/tests may still send 'steward'; the product role is admin.
  if p_role = 'steward' then
    p_role := 'admin';
  end if;

  if p_user = auth.uid() and p_role <> 'admin' then
    raise exception 'an admin cannot demote themselves; ask another admin'
      using errcode = '22023';
  end if;

  update public.profiles set role = p_role where id = p_user;

  if not found then
    raise exception 'unknown climber %', p_user using errcode = 'P0002';
  end if;
end $$;

-- 5. Recreate the RLS policies under the new name.
drop policy if exists crags_admin_write on public.crags;
create policy crags_admin_write on public.crags
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists sectors_admin_write on public.sectors;
create policy sectors_admin_write on public.sectors
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists routes_admin_write on public.routes;
create policy routes_admin_write on public.routes
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists audit_log_select_admin on public.audit_log;
create policy audit_log_select_admin on public.audit_log
  for select to authenticated using (public.is_admin());

-- 6. Any row still carrying the legacy label becomes admin, on every pass.
update public.profiles set role = 'admin' where role = 'steward';

-- 7. Narrow the grants to the new functions.
revoke all on function public.is_admin()                      from public, anon;
revoke all on function public.resolve_report(uuid, boolean)   from public, anon;
revoke all on function public.set_role(uuid, public.user_role) from public, anon;

grant execute on function public.is_admin()                      to authenticated;
grant execute on function public.resolve_report(uuid, boolean)   to authenticated;
grant execute on function public.set_role(uuid, public.user_role) to authenticated;
