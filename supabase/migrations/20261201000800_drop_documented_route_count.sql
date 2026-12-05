-- Rely on the `routes` rows themselves: drop the manually maintained
-- `documented_route_count` metadata. It duplicated (and could disagree with)
-- the indexed route count, which `crag_summary.route_count` already computes.
--
-- The summary view selects the column, so it is dropped and recreated without
-- it; the select grant goes with the view and is restored below.

drop view if exists public.crag_summary;

alter table public.crags drop column if exists documented_route_count;
alter table public.sectors drop column if exists documented_route_count;

create view public.crag_summary with (security_invoker = true) as
select
  c.id, c.slug, c.name, c.region, c.province, c.status,
  c.last_verified_at, c.verified_by,
  c.grade_range,
  (select count(*) from public.sectors s where s.crag_id = c.id)::int as sector_count,
  (select count(*) from public.routes r
     join public.sectors s on s.id = r.sector_id
    where s.crag_id = c.id)::int as route_count
from public.crags c
where c.archived_at is null;

grant select on public.crag_summary to anon, authenticated;
