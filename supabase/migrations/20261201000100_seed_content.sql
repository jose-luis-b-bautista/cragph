-- CragPH — starter content: two real Philippine crags.
-- Idempotent (R3): every insert is guarded, so re-running changes nothing.
-- The grades, bolt notes and fees below are ILLUSTRATIVE placeholders. Replace
-- them with verified beta through the steward console (§6.4) — that is a data
-- change, not a migration (R6).

insert into public.crags
  (slug, name, region, province, status, access_notes, fees_info, guide_info, gps_parking, gps_base)
values
  ('wawa-dam', 'Wawa Dam', 'CALABARZON', 'Rizal', 'guide_required',
   'Register at the Wawa Dam gate. A local guide is required to reach the climbing area.',
   'Entry and guide fees change; confirm at the gate before you travel.',
   'Arrange a guide through the local climbing community before the trip.',
   'Wawa Dam parking, Rodriguez, Rizal',
   'Wawa Dam, Rodriguez, Rizal'),
  ('cantabaco', 'Cantabaco', 'Central Visayas', 'Cebu', 'open',
   'Barangay Cantabaco, Toledo City. Ask at the barangay hall for the trailhead.',
   'A small barangay or guide fee may apply; confirm on arrival.',
   'Not mandatory, but a local contact saves an hour of trail-finding.',
   'Barangay Cantabaco, Toledo City, Cebu',
   'Cantabaco, Toledo City, Cebu')
on conflict (slug) do nothing;

-- Sectors -------------------------------------------------------------------
insert into public.sectors (crag_id, name, approach_minutes, aspect, rain_behavior, order_index)
select c.id, v.name, v.approach_minutes, v.aspect, v.rain_behavior, v.order_index
from (values
  ('wawa-dam',  'Pansol',          15, 'West',  'Sheltered from light rain.', 1),
  ('wawa-dam',  'The Cave',        25, 'North', 'Stays dry in most weather.', 2),
  ('cantabaco', 'Main Wall',       10, 'East',  'Seeps for a day after heavy rain.', 1),
  ('cantabaco', 'Poop Deck Area',  12, 'North', 'Dries quickly.', 2)
) as v(crag_slug, name, approach_minutes, aspect, rain_behavior, order_index)
join public.crags c on c.slug = v.crag_slug
where not exists (
  select 1 from public.sectors s
   where s.crag_id = c.id and lower(btrim(s.name)) = lower(btrim(v.name))
);

-- Routes --------------------------------------------------------------------
insert into public.routes
  (sector_id, order_index, name, grade_yds, grade_french, style,
   height_m, draws_count, anchor_type, bolt_material, description, fa_info)
select s.id, v.order_index, v.name, v.grade_yds, v.grade_french, v.style::public.route_style,
       v.height_m, v.draws_count, v.anchor_type, v.bolt_material, v.description, v.fa_info
from (values
  ('wawa-dam',  'Pansol',         1, 'Pansol Warm-up',   '5.8',    '5b',   'sport', 12, 5,  '2-bolt chain anchor', 'stainless steel', 'Friendly edges; the usual first lead here.', null),
  ('wawa-dam',  'Pansol',         2, 'Jug City',         '5.9',    '5c',   'sport', 14, 6,  '2-bolt chain anchor', 'stainless steel', 'Sustained jugs with a rest before the anchor.', null),
  ('wawa-dam',  'Pansol',         3, 'Cave Approach',    '5.10a',  '6a',   'sport', 15, 7,  '2-bolt chain anchor', 'stainless steel', 'Thin start, then a pumpy finish.', null),
  ('wawa-dam',  'The Cave',       1, 'Dripstone',        '5.10c',  '6a+',  'sport', 16, 8,  '2-bolt chain anchor', 'stainless steel', 'Stays dry; watch the seep line after storms.', null),
  ('wawa-dam',  'The Cave',       2, 'Cave Traverse',    '5.11a',  '6b+',  'sport', 18, 9,  '2-bolt chain anchor', 'stainless steel', 'Long and steep; bring a rope you trust.', null),
  ('cantabaco', 'Main Wall',      1, 'Cebu Slab',        '5.8',    '5a',   'sport', 15, 5,  '2-bolt chain anchor', 'stainless steel', 'Technical slab; trust the feet.', null),
  ('cantabaco', 'Main Wall',      2, 'Main Wall Classic','5.10b',  '6a+',  'sport', 20, 9,  '2-bolt chain anchor', 'stainless steel', 'The line everyone photographs.', null),
  ('cantabaco', 'Main Wall',      3, 'Sunset Arete',     '5.11b',  '6c',   'sport', 22, 10, '2-bolt chain anchor', 'stainless steel', 'Best light late afternoon.', null),
  ('cantabaco', 'Poop Deck Area', 1, 'Deck Hand',        '5.10a',  '6a',   'sport', 16, 7,  '2-bolt chain anchor', 'stainless steel', 'Short, bouldery crux at mid-height.', null),
  ('cantabaco', 'Poop Deck Area', 2, 'Poop Deck Traverse','5.9',   '5b',   'sport', 14, 6,  '2-bolt chain anchor', 'stainless steel', 'Traverse into the corner; watch rope drag.', null)
) as v(crag_slug, sector_name, order_index, name, grade_yds, grade_french, style,
       height_m, draws_count, anchor_type, bolt_material, description, fa_info)
join public.crags c on c.slug = v.crag_slug
join public.sectors s
  on s.crag_id = c.id and lower(btrim(s.name)) = lower(btrim(v.sector_name))
where not exists (
  select 1 from public.routes r
   where r.sector_id = s.id and lower(btrim(r.name)) = lower(btrim(v.name))
);
