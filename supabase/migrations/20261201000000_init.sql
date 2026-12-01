-- CragPH — schema, RLS, grants, audit, views. Idempotent: safe to re-run.
-- Every object here exists in version control, nowhere else (SPEC R1).

-- ── Enums ───────────────────────────────────────────────────────────────────
do $$ begin create type public.user_role as enum ('climber', 'steward');
exception when duplicate_object then null; end $$;

do $$ begin create type public.crag_status as enum ('open', 'guide_required', 'closed', 'wet');
exception when duplicate_object then null; end $$;

do $$ begin create type public.route_style as enum ('sport', 'boulder', 'trad', 'dws', 'top_rope');
exception when duplicate_object then null; end $$;

-- 'verified_ok' is deliberately NOT a report type: a verification is a log entry
-- (crag_verifications), not an alert a steward has to clear.
do $$ begin create type public.report_type as enum ('bad_bolt', 'access_change', 'beta_fix');
exception when duplicate_object then null; end $$;

-- ── Audit trail ─────────────────────────────────────────────────────────────
-- `actor` IS NULL means the write bypassed the API (SQL editor, service_role,
-- migration). That is the fingerprint of a change that violates R1.
create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor       uuid,
  action      text not null check (action in ('insert', 'update', 'delete')),
  target_table text not null,
  target_id   uuid,
  detail      jsonb
);
create index if not exists audit_log_at_idx on public.audit_log (at desc);
create index if not exists audit_log_target_idx on public.audit_log (target_table, target_id);

-- ── Shared helpers ──────────────────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Sets updated_at AND records who did it. `updated_by IS NULL` on a content row
-- is the same "changed outside the app" signal as audit_log.actor IS NULL.
create or replace function public.touch_audit()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end $$;

create or replace function public.log_content_change()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_id uuid;
begin
  if tg_op = 'DELETE' then v_id := old.id; else v_id := new.id; end if;

  insert into public.audit_log (actor, action, target_table, target_id, detail)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    v_id,
    case tg_op
      when 'INSERT' then jsonb_build_object('new', to_jsonb(new))
      when 'DELETE' then jsonb_build_object('old', to_jsonb(old))
      else jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new))
    end
  );
  return null;  -- AFTER trigger: the return value is ignored
end $$;

-- ── profiles ────────────────────────────────────────────────────────────────
-- No email and no other PII: the address stays in auth.users, which the app
-- never selects. This is why the row can be world-readable (§5.5).
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Climber'
                 check (length(btrim(display_name)) between 1 and 60),
  role         public.user_role not null default 'climber',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── crags ───────────────────────────────────────────────────────────────────
create table if not exists public.crags (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique
                     check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name             text not null check (length(btrim(name)) between 1 and 120),
  region           text not null check (length(btrim(region)) between 1 and 60),
  province         text not null check (length(btrim(province)) between 1 and 60),
  status           public.crag_status not null default 'open',
  access_notes     text check (access_notes is null or length(access_notes) <= 4000),
  fees_info        text check (fees_info is null or length(fees_info) <= 4000),
  guide_info       text check (guide_info is null or length(guide_info) <= 4000),
  gps_parking      text check (gps_parking is null or length(gps_parking) <= 300),
  gps_base         text check (gps_base is null or length(gps_base) <= 300),
  -- Written by verify_crag() only; the console has no field for these (§6.4).
  last_verified_at timestamptz not null default now(),
  verified_by      uuid references public.profiles (id) on delete set null,
  -- Archive, never delete (R13): a shared /crags/<slug> link must keep working.
  archived_at      timestamptz,
  created_at       timestamptz not null default now(),
  created_by       uuid default auth.uid() references public.profiles (id) on delete set null,
  updated_at       timestamptz not null default now(),
  updated_by       uuid references public.profiles (id) on delete set null
);
create index if not exists crags_region_idx on public.crags (region);
create index if not exists crags_live_idx on public.crags (status) where archived_at is null;

-- The public URL is immutable: people bookmark and share it (R15). Enforced
-- here so no client, script or console can quietly break every shared link.
create or replace function public.freeze_crag_slug()
returns trigger language plpgsql as $$
begin
  if new.slug is distinct from old.slug then
    raise exception 'crags.slug is immutable (% -> %); create a new crag instead',
      old.slug, new.slug using errcode = '22023';
  end if;
  return new;
end $$;

drop trigger if exists crags_freeze_slug on public.crags;
create trigger crags_freeze_slug
  before update on public.crags
  for each row execute function public.freeze_crag_slug();

drop trigger if exists crags_touch_audit on public.crags;
create trigger crags_touch_audit
  before update on public.crags
  for each row execute function public.touch_audit();

drop trigger if exists crags_audit_log on public.crags;
create trigger crags_audit_log
  after insert or update or delete on public.crags
  for each row execute function public.log_content_change();

-- ── sectors ─────────────────────────────────────────────────────────────────
create table if not exists public.sectors (
  id               uuid primary key default gen_random_uuid(),
  crag_id          uuid not null references public.crags (id) on delete cascade,
  name             text not null check (length(btrim(name)) between 1 and 80),
  approach_minutes int check (approach_minutes between 0 and 1440),
  aspect           text check (aspect is null or length(aspect) <= 40),
  rain_behavior    text check (rain_behavior is null or length(rain_behavior) <= 300),
  order_index      int not null default 0,
  created_at       timestamptz not null default now(),
  created_by       uuid default auth.uid() references public.profiles (id) on delete set null,
  updated_at       timestamptz not null default now(),
  updated_by       uuid references public.profiles (id) on delete set null
);
-- "Main Wall" and "main wall" are the same sector (R14).
create unique index if not exists sectors_crag_name_key
  on public.sectors (crag_id, lower(btrim(name)));
create index if not exists sectors_crag_order_idx on public.sectors (crag_id, order_index);

drop trigger if exists sectors_touch_audit on public.sectors;
create trigger sectors_touch_audit
  before update on public.sectors
  for each row execute function public.touch_audit();

drop trigger if exists sectors_audit_log on public.sectors;
create trigger sectors_audit_log
  after insert or update or delete on public.sectors
  for each row execute function public.log_content_change();

-- ── routes ──────────────────────────────────────────────────────────────────
create table if not exists public.routes (
  id            uuid primary key default gen_random_uuid(),
  sector_id     uuid not null references public.sectors (id) on delete cascade,
  order_index   int not null default 0,
  name          text not null check (length(btrim(name)) between 1 and 100),
  grade_yds     text check (grade_yds is null or length(grade_yds) <= 10),
  grade_french  text check (grade_french is null or length(grade_french) <= 10),
  style         public.route_style not null default 'sport',
  height_m      int check (height_m between 0 and 2000),
  draws_count   int check (draws_count between 0 and 200),
  anchor_type   text check (anchor_type is null or length(anchor_type) <= 80),
  bolt_material text check (bolt_material is null or length(bolt_material) <= 80),
  description   text check (description is null or length(description) <= 4000),
  fa_info       text check (fa_info is null or length(fa_info) <= 200),
  created_at    timestamptz not null default now(),
  created_by    uuid default auth.uid() references public.profiles (id) on delete set null,
  updated_at    timestamptz not null default now(),
  updated_by    uuid references public.profiles (id) on delete set null
);
create unique index if not exists routes_sector_name_key
  on public.routes (sector_id, lower(btrim(name)));
create index if not exists routes_sector_order_idx on public.routes (sector_id, order_index);

drop trigger if exists routes_touch_audit on public.routes;
create trigger routes_touch_audit
  before update on public.routes
  for each row execute function public.touch_audit();

drop trigger if exists routes_audit_log on public.routes;
create trigger routes_audit_log
  after insert or update or delete on public.routes
  for each row execute function public.log_content_change();

-- ── reports (issues only: no 'verified_ok') ─────────────────────────────────
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  crag_id     uuid not null references public.crags (id) on delete cascade,
  route_id    uuid references public.routes (id) on delete set null,
  -- SET NULL, not CASCADE (R13): a deleted account must not erase a bad-bolt
  -- warning that other climbers rely on. The UI renders "a climber".
  user_id     uuid default auth.uid() references public.profiles (id) on delete set null,
  type        public.report_type not null,
  message     text not null check (length(btrim(message)) between 1 and 500),
  is_resolved boolean not null default false,
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now(),
  constraint reports_resolution_consistent check (
    (is_resolved = false and resolved_at is null and resolved_by is null)
    or (is_resolved = true and resolved_at is not null)
  )
);
-- One open report of a given type per target: a repeated tap or an angry
-- refresh must not create duplicates, and the banner must not stack (R16).
create unique index if not exists reports_one_open_per_target
  on public.reports (crag_id, coalesce(route_id, crag_id), type)
  where is_resolved = false;
create index if not exists reports_open_idx on public.reports (crag_id) where is_resolved = false;

-- A report's route must belong to the crag it names, or the detail page shows a
-- warning on the wrong wall. (Composite FKs would need a redundant column.)
create or replace function public.enforce_report_target()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if new.route_id is not null and not exists (
    select 1 from public.routes r
      join public.sectors s on s.id = r.sector_id
     where r.id = new.route_id and s.crag_id = new.crag_id
  ) then
    raise exception 'route % does not belong to crag %', new.route_id, new.crag_id
      using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists reports_enforce_target on public.reports;
create trigger reports_enforce_target
  before insert or update on public.reports
  for each row execute function public.enforce_report_target();

-- ── crag_verifications (append-only log behind last_verified_at) ────────────
create table if not exists public.crag_verifications (
  id         uuid primary key default gen_random_uuid(),
  crag_id    uuid not null references public.crags (id) on delete cascade,
  user_id    uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
-- One confirmation per climber per crag per day: double taps are a no-op, and
-- the badge cannot be gamed by refreshing (§5.4 uses on conflict do nothing).
create unique index if not exists crag_verifications_once_a_day
  on public.crag_verifications (crag_id, user_id, ((created_at at time zone 'utc')::date))
  where user_id is not null;
create index if not exists crag_verifications_crag_idx
  on public.crag_verifications (crag_id, created_at desc);

-- ── is_steward() ────────────────────────────────────────────────────────────
-- stable + definer + pinned search_path (R10). Reading profiles as the owner
-- means the policy helper cannot recurse into its own policies.
create or replace function public.is_steward()
returns boolean language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'steward'
  )
$$;

-- ── verify_crag(): the ONLY write a non-steward may make to a crag ──────────
-- Two named columns, server clock, server identity (R9, R12). No UPDATE policy
-- on crags exists for climbers, so nothing else can be smuggled through here.
create or replace function public.verify_crag(p_slug text)
returns timestamptz language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_crag_id uuid;
  v_now     timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'sign in to confirm crag info' using errcode = '28000';
  end if;

  select id into v_crag_id
    from public.crags
   where slug = p_slug and archived_at is null;

  if v_crag_id is null then
    raise exception 'unknown crag %', p_slug using errcode = 'P0002';
  end if;

  update public.crags
     set last_verified_at = v_now,
         verified_by      = auth.uid()
   where id = v_crag_id;

  -- Deduped by crag_verifications_once_a_day: a second tap today is a no-op.
  insert into public.crag_verifications (crag_id, user_id)
  values (v_crag_id, auth.uid())
  on conflict do nothing;

  return v_now;
end $$;

-- ── resolve_report(): steward action with an audit trail ────────────────────
create or replace function public.resolve_report(p_report uuid, p_resolved boolean)
returns void language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_steward() then
    raise exception 'stewards only' using errcode = '42501';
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

-- ── set_role(): the ONLY way profiles.role changes ──────────────────────────
-- Users cannot promote themselves (their UPDATE grant covers display_name only,
-- §5.5), and a steward cannot demote themselves into a lockout (R15).
create or replace function public.set_role(p_user uuid, p_role public.user_role)
returns void language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_steward() then
    raise exception 'stewards only' using errcode = '42501';
  end if;

  if p_user = auth.uid() and p_role <> 'steward' then
    raise exception 'a steward cannot demote themselves; ask another steward'
      using errcode = '22023';
  end if;

  update public.profiles set role = p_role where id = p_user;

  if not found then
    raise exception 'unknown climber %', p_user using errcode = 'P0002';
  end if;
end $$;

revoke all on function public.is_steward()                        from public, anon;
revoke all on function public.verify_crag(text)                   from public, anon;
revoke all on function public.resolve_report(uuid, boolean)       from public, anon;
revoke all on function public.set_role(uuid, public.user_role)    from public, anon;

grant execute on function public.is_steward()                     to authenticated;
grant execute on function public.verify_crag(text)                to authenticated;
grant execute on function public.resolve_report(uuid, boolean)    to authenticated;
grant execute on function public.set_role(uuid, public.user_role) to authenticated;

-- ── RLS ─────────────────────────────────────────────────────────────────────
alter table public.profiles           enable row level security;
alter table public.crags              enable row level security;
alter table public.sectors            enable row level security;
alter table public.routes             enable row level security;
alter table public.reports            enable row level security;
alter table public.crag_verifications enable row level security;
alter table public.audit_log          enable row level security;

-- ── profiles ────────────────────────────────────────────────────────────────
-- Public: display_name + role are what a crag page shows ("verified by …").
-- There is no email in this table (see §5.1), so nothing private is exposed.
drop policy if exists profiles_select_all on public.profiles;
create policy profiles_select_all on public.profiles
  for select using (true);

-- Self-service rename only. `role` is NOT in the column grant (§5.7), so even a
-- hand-crafted update cannot self-promote; set_role() is the only path (R15).
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ── crags / sectors / routes ────────────────────────────────────────────────
-- Everyone reads the beta. Only stewards write it — the console (§6.4) is the
-- UI, these policies are the gate. No climber UPDATE policy exists (R9): the
-- only climber write is verify_crag(), a definer RPC over two columns.
drop policy if exists crags_select_all on public.crags;
create policy crags_select_all on public.crags
  for select using (true);

drop policy if exists crags_steward_write on public.crags;
create policy crags_steward_write on public.crags
  for all to authenticated
  using (public.is_steward())
  with check (public.is_steward());

drop policy if exists sectors_select_all on public.sectors;
create policy sectors_select_all on public.sectors
  for select using (true);

drop policy if exists sectors_steward_write on public.sectors;
create policy sectors_steward_write on public.sectors
  for all to authenticated
  using (public.is_steward())
  with check (public.is_steward());

drop policy if exists routes_select_all on public.routes;
create policy routes_select_all on public.routes
  for select using (true);

drop policy if exists routes_steward_write on public.routes;
create policy routes_steward_write on public.routes
  for all to authenticated
  using (public.is_steward())
  with check (public.is_steward());

-- ── reports ─────────────────────────────────────────────────────────────────
-- Signed-in only: a report names its author, and CragPH must never publish
-- "who flagged this crag". Signed-out visitors get crag_alerts (§5.6) instead.
drop policy if exists reports_select_authenticated on public.reports;
create policy reports_select_authenticated on public.reports
  for select to authenticated using (true);

drop policy if exists reports_insert_own on public.reports;
create policy reports_insert_own on public.reports
  for insert to authenticated
  with check (user_id = auth.uid());

-- Resolution is resolve_report() only, so resolved_by / resolved_at can never
-- disagree with is_resolved (the table check would reject that anyway).

-- ── crag_verifications ──────────────────────────────────────────────────────
-- Readable (the badge and "N climbers confirmed this" line), insertable only
-- through verify_crag(), which is definer and stamps the identity itself.
drop policy if exists verifications_select_all on public.crag_verifications;
create policy verifications_select_all on public.crag_verifications
  for select using (true);

-- ── audit_log ───────────────────────────────────────────────────────────────
drop policy if exists audit_log_select_steward on public.audit_log;
create policy audit_log_select_steward on public.audit_log
  for select to authenticated using (public.is_steward());

-- ── crag_summary: one query for the list page (no N+1 counts) ───────────────
-- security_invoker = true so the reader's own RLS applies. Without it a view
-- silently runs as its owner and bypasses every policy (Supabase footgun).
-- Archived crags are excluded HERE, so no page has to remember to filter them.
-- NOTE: security_invoker requires PostgreSQL 15+ (Supabase is 15/17; a local
-- PG14 cluster will reject the clause — see §7.4).
drop view if exists public.crag_summary;
create view public.crag_summary with (security_invoker = true) as
select
  c.id, c.slug, c.name, c.region, c.province, c.status,
  c.last_verified_at, c.verified_by,
  (select count(*) from public.sectors s where s.crag_id = c.id)::int as sector_count,
  (select count(*) from public.routes r
     join public.sectors s on s.id = r.sector_id
    where s.crag_id = c.id)::int as route_count
from public.crags c
where c.archived_at is null;

-- ── crag_alerts: what a signed-out visitor may know about an issue ──────────
-- Deliberately NOT security_invoker: `reports` is closed to anon, but a
-- visitor standing at the gate must still be told an access change was
-- reported. This view is the controlled exception, and it exposes exactly four
-- columns — never the message (which can contain names) and never the author.
drop view if exists public.crag_alerts;
create view public.crag_alerts as
select r.id, r.crag_id, r.route_id, r.type, r.created_at
from public.reports r
  join public.crags c on c.id = r.crag_id
 where r.is_resolved = false
   and c.archived_at is null;

comment on view public.crag_alerts is
  'Public, anonymised issue signal. Exposes type + age only; see SPEC §5.6.';

-- ── Grants: deny by default, then grant the public surface in ONE block ─────
-- (R8). RLS still decides row by row; a grant only lets a request reach a
-- policy. Nothing is inherited by accident, and the exception list is readable
-- in a single screen.
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

-- Public: the beta itself, plus the attribution a crag page shows.
grant select on public.crags, public.sectors, public.routes,
                public.crag_verifications, public.crag_summary,
                public.crag_alerts, public.profiles
  to anon, authenticated;

-- Signed-in only: a report has an author. audit_log is RLS-narrowed to stewards.
grant select on public.reports, public.audit_log to authenticated;

-- Writes. Steward rows are refused by RLS for everyone else.
grant insert on public.reports to authenticated;              -- reports_insert_own
grant insert, update on public.crags to authenticated;        -- archive, never delete
grant insert, update, delete on public.sectors,
                                public.routes to authenticated;  -- real children
grant update (display_name, updated_at) on public.profiles to authenticated;
