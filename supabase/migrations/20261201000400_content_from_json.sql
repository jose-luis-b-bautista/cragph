-- Replace the starter beta with the project's crag data (others.json).
-- wawa.json is empty, so the old Wawa Dam sample is archived (never deleted:
-- its shared URL keeps working, SPEC R13). Idempotent: metadata columns are
-- add-if-missing and content is upserted by its natural keys.

-- ── Metadata columns ────────────────────────────────────────────────────────
alter table public.crags
  add column if not exists grade_range text
    check (grade_range is null or length(grade_range) <= 60);
alter table public.crags
  add column if not exists documented_route_count int
    check (documented_route_count is null
           or documented_route_count between 0 and 100000);

alter table public.sectors
  add column if not exists notes text
    check (notes is null or length(notes) <= 2000);
alter table public.sectors
  add column if not exists documented_route_count int
    check (documented_route_count is null
           or documented_route_count between 0 and 100000);
alter table public.sectors
  add column if not exists max_height_m int
    check (max_height_m between 0 and 2000);

-- ── Summary view carries the provenance metadata to the list page ───────────
drop view if exists public.crag_summary;
create view public.crag_summary with (security_invoker = true) as
select
  c.id, c.slug, c.name, c.region, c.province, c.status,
  c.last_verified_at, c.verified_by,
  c.grade_range, c.documented_route_count,
  (select count(*) from public.sectors s where s.crag_id = c.id)::int as sector_count,
  (select count(*) from public.routes r
     join public.sectors s on s.id = r.sector_id
    where s.crag_id = c.id)::int as route_count
from public.crags c
where c.archived_at is null;

grant select on public.crag_summary to anon, authenticated;

-- ── Retire the Wawa sample, remove the old Cantabaco sample sectors ─────────
update public.crags
   set archived_at = now()
 where slug = 'wawa-dam'
   and archived_at is null;

delete from public.sectors s
 using public.crags c
 where s.crag_id = c.id
   and c.slug = 'cantabaco'
   and s.name in ('Main Wall', 'Poop Deck Area');

-- ── Crags from others.json ──────────────────────────────────────────────────
insert into public.crags
  (slug, name, region, province, status, access_notes, fees_info, guide_info,
   gps_parking, gps_base, grade_range, documented_route_count)
values
  ('atimonan', 'Atimonan', 'CALABARZON', 'Quezon', 'open',
   'Barangay Tinandog, Atimonan, Quezon, Luzon. Mandatory registration with Kagawad Billy Vila (PHP 20 fee); caretaker Pastor Noel Suministrado.',
   'PHP 20 registration fee.', null, null,
   'Barangay Tinandog, Atimonan, Quezon, Luzon',
   '5.6 – 5.12 (FR 5c – 7a+)', 25),
  ('igbaras-igcabugao', 'Igbaras (Igcabugao)', 'Western Visayas', 'Iloilo', 'open',
   'Igbaras, Iloilo, Panay Island. Register at Igbaras Municipal Hall (PHP 25 fee + overnight tourist tax if staying at Dayhag); coordinate with Iloilo Climbing Community.',
   'PHP 25 municipal fee + overnight tourist tax if staying at Dayhag.',
   'Coordinate with Iloilo Climbing Community.', null,
   'Igbaras, Iloilo, Panay Island',
   'FR 4c – 8b', 45),
  ('cantabaco', 'Cantabaco', 'Central Visayas', 'Cebu', 'open',
   'Barangay Cantabaco, Toledo City, Cebu. Sign logbook and pay PHP 20 fee at Nang Mameng''s house after crossing the river bridge.',
   'PHP 20 fee at Nang Mameng''s house.', null,
   'Barangay Cantabaco, Toledo City, Cebu', '10.308952, 123.734025',
   'FR 5c – 8b+', 107)
on conflict (slug) do update set
  name = excluded.name,
  region = excluded.region,
  province = excluded.province,
  status = excluded.status,
  access_notes = excluded.access_notes,
  fees_info = excluded.fees_info,
  guide_info = excluded.guide_info,
  gps_parking = excluded.gps_parking,
  gps_base = excluded.gps_base,
  grade_range = excluded.grade_range,
  documented_route_count = excluded.documented_route_count;

-- ── Sectors from others.json ────────────────────────────────────────────────
insert into public.sectors
  (crag_id, name, order_index, notes, documented_route_count, max_height_m)
select c.id, v.name, v.order_index, v.notes, v.documented_route_count, v.max_height_m
from (values
  ('atimonan', 'North Wall', 1, 'Styles: Sport.', 10, null),
  ('atimonan', 'Windy Wall', 2, 'Styles: Sport. Nearest wall to the climbers'' kubo (5-minute walk from main road); individual route logs are not publicly indexed.', 10, null),
  ('atimonan', 'SlysKanamit Wall', 3, 'Styles: Sport. Individual route logs are not publicly indexed.', 5, null),
  ('igbaras-igcabugao', 'Main Wall', 1, 'Styles: Sport, Top-rope. Remaining routes out of 35 are unindexed or local developments.', 35, null),
  ('igbaras-igcabugao', 'Idiot Wall', 2, 'Styles: Sport. Shorter ~10m sport routes; individual route logs are not publicly indexed.', 8, null),
  ('igbaras-igcabugao', 'Access Wall', 3, 'Styles: Sport. Individual route logs are not publicly indexed.', 2, null),
  ('cantabaco', 'AREA 0', 1, 'Styles: Sport, Trad. Leftmost sector; individual route names are primarily documented in the local Cebu guidebook.', 15, null),
  ('cantabaco', 'AREA 1', 2, 'Styles: Sport. Features long pitches up to 28m; individual route names are primarily documented in the local Cebu guidebook.', 9, 28),
  ('cantabaco', 'AREA 2', 3, 'Styles: Sport. Individual route names are primarily documented in the local Cebu guidebook.', 23, null),
  ('cantabaco', 'AREA 3', 4, 'Styles: Sport. Beginner-to-intermediate wall (5.4 to 5.11c); individual route names are primarily documented in the local Cebu guidebook.', 15, null),
  ('cantabaco', 'AREA 4', 5, 'Styles: Sport. Individual route names are primarily documented in the local Cebu guidebook.', 16, null),
  ('cantabaco', 'AREA 5', 6, 'Styles: Sport. Rightmost and most heavily bolted sector with harder overhang/tufa lines; individual route names are primarily documented in the local Cebu guidebook.', 29, null)
) as v(crag_slug, name, order_index, notes, documented_route_count, max_height_m)
join public.crags c on c.slug = v.crag_slug
on conflict (crag_id, lower(btrim(name))) do update set
  order_index = excluded.order_index,
  notes = excluded.notes,
  documented_route_count = excluded.documented_route_count,
  max_height_m = excluded.max_height_m;

-- ── Routes from others.json (publicly named lines only) ─────────────────────
insert into public.routes
  (sector_id, order_index, name, grade_yds, grade_french, style,
   height_m, draws_count, anchor_type, bolt_material, description, fa_info)
select s.id, v.order_index, v.name, null, v.grade_french, v.style::public.route_style,
       v.height_m, null, null, null, v.description, null
from (values
  ('atimonan', 'North Wall', 1, 'Blade Runner', '6a+', 'sport', null, null),
  ('atimonan', 'North Wall', 2, 'Unfinished Business', '6a', 'sport', null, null),
  ('atimonan', 'North Wall', 3, '50 First Dates', '6a+', 'sport', null, null),
  ('atimonan', 'North Wall', 4, 'All Expenses Paid (AKA Cathedral)', '5c', 'sport', null, null),
  ('atimonan', 'North Wall', 5, 'Yema', '6a', 'sport', null, null),
  ('atimonan', 'North Wall', 6, 'Layback', '6a', 'sport', null, null),
  ('atimonan', 'North Wall', 7, 'Hello Iggy', '7a', 'sport', null, null),
  ('atimonan', 'North Wall', 8, 'Hello Mike Test', '6c', 'sport', null, null),
  ('atimonan', 'North Wall', 9, 'Hello Kitty', '6a', 'sport', null, null),
  ('atimonan', 'North Wall', 10, 'Threesome', '6a', 'sport', null, null),
  ('igbaras-igcabugao', 'Main Wall', 1, 'Top Rope Top Ladder', '4c', 'top_rope', 8, null),
  ('igbaras-igcabugao', 'Main Wall', 2, 'Escalator / Diagonal Crack', '5b', 'sport', null, null),
  ('igbaras-igcabugao', 'Main Wall', 3, 'Elevator / Chimney Crack', '5b', 'sport', null, null),
  ('igbaras-igcabugao', 'Main Wall', 4, 'Alon / Hand Crack', '6b+', 'sport', null, null),
  ('igbaras-igcabugao', 'Main Wall', 5, 'Malaya', '6c+', 'sport', null, null),
  ('igbaras-igcabugao', 'Main Wall', 6, 'Valak', '7b+/c', 'sport', null, null),
  ('igbaras-igcabugao', 'Main Wall', 7, 'No Retreat, No Surrender', '7c', 'sport', null, null),
  ('igbaras-igcabugao', 'Main Wall', 8, 'Alon - Legend Connection Line / Hand Crack Extended', '8a/a+', 'sport', null, null),
  ('igbaras-igcabugao', 'Main Wall', 9, 'Engagement', '8b', 'sport', 27, '15 bolts.'),
  ('igbaras-igcabugao', 'Main Wall', 10, 'Project', null, 'sport', null, 'Project — grade not yet established.'),
  ('igbaras-igcabugao', 'Main Wall', 11, 'Very Hard - Right', null, 'sport', null, 'Project — grade not yet established.'),
  ('igbaras-igcabugao', 'Main Wall', 12, 'Very Hard - Left', null, 'sport', null, 'Project — grade not yet established.'),
  ('igbaras-igcabugao', 'Main Wall', 13, 'Engage to the left', null, 'sport', null, 'Project — grade not yet established.')
) as v(crag_slug, sector_name, order_index, name, grade_french, style, height_m, description)
join public.crags c on c.slug = v.crag_slug
join public.sectors s
  on s.crag_id = c.id and lower(btrim(s.name)) = lower(btrim(v.sector_name))
on conflict (sector_id, lower(btrim(name))) do update set
  order_index = excluded.order_index,
  grade_french = excluded.grade_french,
  style = excluded.style,
  height_m = excluded.height_m,
  description = excluded.description;
