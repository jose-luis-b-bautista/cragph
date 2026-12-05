-- Ascent log, public aggregates, and a richer approach section per sector.
-- Idempotent.

-- ── Approach metadata ──────────────────────────────────────────────────────
alter table public.sectors
  add column if not exists approach_notes text
    check (approach_notes is null or length(approach_notes) <= 2000);

-- The Wawa source mentions a five-minute walk for this wall.
update public.sectors s
   set approach_minutes = 5
  from public.crags c
 where s.crag_id = c.id
   and c.slug = 'wawa-dam'
   and s.name = 'Windy Wall'
   and s.approach_minutes is null;

-- ── Ascents ─────────────────────────────────────────────────────────────────
create table if not exists public.ascents (
  id         uuid primary key default gen_random_uuid(),
  route_id   uuid not null references public.routes (id) on delete cascade,
  user_id    uuid default auth.uid() references public.profiles (id) on delete set null,
  climbed_on date not null default current_date,
  created_at timestamptz not null default now()
);

-- One log per climber per route per day: a double tap is a no-op, not a
-- duplicate ascent. Repeat sends on different days are still recorded.
create unique index if not exists ascents_route_user_day_key
  on public.ascents (route_id, user_id, climbed_on)
  where user_id is not null;
create index if not exists ascents_route_idx on public.ascents (route_id);
create index if not exists ascents_user_idx on public.ascents (user_id);

alter table public.ascents enable row level security;

drop policy if exists ascents_select_authenticated on public.ascents;
create policy ascents_select_authenticated on public.ascents
  for select to authenticated using (true);

drop policy if exists ascents_insert_own on public.ascents;
create policy ascents_insert_own on public.ascents
  for insert to authenticated
  with check (user_id = auth.uid());

-- ── Public aggregates (no user identity) ────────────────────────────────────
drop view if exists public.route_ascent_counts;
create view public.route_ascent_counts as
select route_id, count(*)::int as ascent_count
from public.ascents
group by route_id;

drop view if exists public.sector_ascents_monthly;
create view public.sector_ascents_monthly as
select r.sector_id,
       date_trunc('month', a.climbed_on)::date as month,
       count(*)::int as ascent_count
from public.ascents a
join public.routes r on r.id = a.route_id
group by r.sector_id, date_trunc('month', a.climbed_on)::date;

comment on view public.route_ascent_counts is
  'Public ascent totals per route. Never exposes user_id.';
comment on view public.sector_ascents_monthly is
  'Public monthly ascent totals per sector, for the seasonality chart.';

-- ── Grants ──────────────────────────────────────────────────────────────────
revoke all on public.ascents from public, anon, authenticated;
revoke all on public.route_ascent_counts from public, anon, authenticated;
revoke all on public.sector_ascents_monthly from public, anon, authenticated;

grant select, insert on public.ascents to authenticated;
grant select on public.route_ascent_counts to anon, authenticated;
grant select on public.sector_ascents_monthly to anon, authenticated;
