-- Wawa - Montalban content from wawa.json.
-- Applied after 000400 (which archived the old Wawa sample). Idempotent:
-- the crag is upserted and unarchived, the old Pansol/Cave sample sectors are
-- removed, and sectors/routes are upserted by their natural keys.

insert into public.crags
  (slug, name, region, province, status, access_notes, fees_info, guide_info,
   gps_parking, gps_base, grade_range, documented_route_count, archived_at)
values
  ('wawa-dam', 'Wawa - Montalban (Rodriguez, Rizal)', 'CALABARZON', 'Rizal',
   'open', null, null, null,
   'Wawa Dam, Rodriguez, Rizal', '14.729248, 121.18912',
   '5.1 – 5.13c / 8a+ · V2 – V6', 114, null)
on conflict (slug) do update set
  name = excluded.name,
  region = excluded.region,
  province = excluded.province,
  status = excluded.status,
  gps_parking = excluded.gps_parking,
  gps_base = excluded.gps_base,
  grade_range = excluded.grade_range,
  documented_route_count = excluded.documented_route_count,
  archived_at = null;

-- Remove the old seed sectors (and their sample routes) for this crag.
delete from public.sectors s
 using public.crags c
 where s.crag_id = c.id
   and c.slug = 'wawa-dam'
   and s.name in ('Pansol', 'The Cave');

insert into public.sectors
  (crag_id, name, order_index, notes, documented_route_count, max_height_m)
select c.id, v.name, v.order_index, v.notes, v.documented_route_count, v.max_height_m
from (values
  ('Uling Wall', 1, 'Styles: Sport, Trad, Mixed / Trad. 32 documented routes.', 32, 25),
  ('Slayer Wall', 2, 'Styles: Sport. 11 documented routes.', 11, 25),
  ('Veranda (Rook Area)', 3, 'Styles: Sport, Top rope. 14 documented routes.', 14, 12),
  ('Monkey Wall', 4, 'Styles: Sport. 14 documented routes.', 14, 22),
  ('Boogie Wall', 5, 'Styles: Sport. 5 documented routes.', 5, 30),
  ('Torre Wall', 6, 'Styles: Trad, Mixed / Sport. 3 documented routes, 2 named.', 3, 30),
  ('Bouldering Sectors (Ultimo, Kambingan, Redemption, Dam, Joy Boulder)', 7, 'Styles: Boulder. Sub-sectors: Ultimo, Kambingan, Redemption, Dam, Joy Boulder. Only Ultimo lines are indexed.', null, null),
  ('Banzai Wall', 8, 'Styles: Sport / Trad (incl. 2-pitch routes). 8 documented routes.', 8, null),
  ('Copperhead and Lapa Wall', 9, 'Styles: Trad. 7 documented routes.', 7, null),
  ('El Kanto', 10, 'Styles: Trad / Sport. 5 documented routes.', 5, null),
  ('Inner Sanctum', 11, 'Styles: Trad. 4 documented routes.', 4, null),
  ('By Chance Wall', 12, 'Styles: Trad. 3 documented routes.', 3, null),
  ('Holy Wall', 13, 'Styles: Trad. 3 documented routes.', 3, null),
  ('Labia Wall', 14, 'Styles: Trad. 2 documented routes.', 2, null)
) as v(name, order_index, notes, documented_route_count, max_height_m)
join public.crags c on c.slug = 'wawa-dam'
on conflict (crag_id, lower(btrim(name))) do update set
  order_index = excluded.order_index,
  notes = excluded.notes,
  documented_route_count = excluded.documented_route_count,
  max_height_m = excluded.max_height_m;

insert into public.routes
  (sector_id, order_index, name, grade_yds, grade_french, style,
   height_m, draws_count, anchor_type, bolt_material, description, fa_info)
select s.id, v.order_index, v.name, v.grade_yds, v.grade_french, v.style::public.route_style,
       v.height_m, null, null, null, v.description, null
from (values
  ('Uling Wall', 1, 'Early Bird', '5.8', null, 'sport', 12, null),
  ('Uling Wall', 2, 'Gax', '5.9', null, 'sport', 15, null),
  ('Uling Wall', 3, 'Iskaplam-plam', '5.10-', null, 'trad', 10, 'Mixed / Trad.'),
  ('Uling Wall', 4, '3 Stitches', '5.12c', '7b+/c', 'sport', 12, null),
  ('Uling Wall', 5, 'Volcanic Bank', null, '7c/c+', 'sport', null, null),
  ('Uling Wall', 6, 'Uunnggghh', '5.10', null, 'sport', 14, null),
  ('Uling Wall', 7, 'Sleeping Jaguar', '5.10d', '6b+', 'sport', 25, null),
  ('Uling Wall', 8, 'Snake Skins', '5.11-', null, 'trad', 25, 'Mixed / Trad.'),
  ('Uling Wall', 9, 'Frankie', '5.10-', null, 'trad', 25, null),
  ('Uling Wall', 10, 'Dirty Mind', '5.12a', '7a', 'sport', 25, null),
  ('Uling Wall', 11, 'Sandman', '5.12b', '7b', 'sport', 25, null),
  ('Uling Wall', 12, 'Powder', null, '6c', 'sport', 25, null),
  ('Uling Wall', 13, 'SMB - San Miguel Beer', '5.7', null, 'sport', 15, null),
  ('Uling Wall', 14, 'Warlock', null, '6c+', 'sport', 20, null),
  ('Uling Wall', 15, 'Dinuguan at Puto', null, '6a', 'sport', null, null),
  ('Uling Wall', 16, 'Cape''t dinuguan', null, '6b', 'sport', null, null),
  ('Uling Wall', 17, 'Cafe De Wawa', '5.11b', '6b+', 'sport', 20, null),
  ('Uling Wall', 18, 'Rainy Season', '5.10c', '6b/b+', 'sport', 20, null),
  ('Uling Wall', 19, 'Mars Attacks', '5.8', null, 'sport', 15, null),
  ('Uling Wall', 20, 'Ina Flores', '5.10c', '6b', 'sport', 20, null),
  ('Uling Wall', 21, 'Born Again', '5.9', null, 'sport', 15, null),
  ('Uling Wall', 22, 'Stranded Cowboy', '5.11d', '7a', 'sport', 25, null),
  ('Uling Wall', 23, 'TNG', null, '6b+', 'sport', null, null),
  ('Uling Wall', 24, 'Sunday School', '5.10b', '6a+', 'sport', 25, null),
  ('Uling Wall', 25, 'Bayawak', null, '6a+', 'sport', 18, null),
  ('Uling Wall', 26, 'Bituka', null, '6a', 'sport', 20, null),
  ('Uling Wall', 27, 'Bulaklak', '5.10d', '6b', 'sport', 20, null),
  ('Uling Wall', 28, 'PULP fiction', '5.11d', '7a', 'sport', 22, null),
  ('Uling Wall', 29, 'DBPP', '5.11d', '7a', 'sport', 18, null),
  ('Uling Wall', 30, 'Django', null, '7c+', 'sport', 15, null),
  ('Uling Wall', 31, 'Nights in Rizal', '5.12c', '7b+', 'sport', 10, null),
  ('Uling Wall', 32, 'Dyslexia', '5.10-', null, 'trad', 10, 'Mixed / Trad.'),
  ('Slayer Wall', 1, 'Destruction', '5.11d', '7a', 'sport', 18, null),
  ('Slayer Wall', 2, 'Unnamed', null, '6c', 'sport', 18, null),
  ('Slayer Wall', 3, 'Warhammer', null, '7c/c+', 'sport', 22, null),
  ('Slayer Wall', 4, 'Dragonlance', null, '8a', 'sport', 25, null),
  ('Slayer Wall', 5, 'Slayer', '5.11b', '6c+', 'sport', 20, null),
  ('Slayer Wall', 6, 'Dragon Slayer', '5.12b', '7b', 'sport', 22, null),
  ('Slayer Wall', 7, 'Dragon Shit', '5.11d', '7a+', 'sport', 23, null),
  ('Slayer Wall', 8, 'Delirium (Despidida)', '5.12b', '7b+', 'sport', 15, null),
  ('Slayer Wall', 9, 'Valhalla', '5.13c', '8a+', 'sport', 20, null),
  ('Slayer Wall', 10, 'Dos Pistados', '5.11d', null, 'sport', 22, null),
  ('Slayer Wall', 11, 'Climber in a Hole', '5.12c', '7c', 'sport', 10, null)
) as v(sector_name, order_index, name, grade_yds, grade_french, style, height_m, description)
join public.crags c on c.slug = 'wawa-dam'
join public.sectors s
  on s.crag_id = c.id and lower(btrim(s.name)) = lower(btrim(v.sector_name))
on conflict (sector_id, lower(btrim(name))) do update set
  order_index = excluded.order_index,
  grade_yds = excluded.grade_yds,
  grade_french = excluded.grade_french,
  style = excluded.style,
  height_m = excluded.height_m,
  description = excluded.description;

insert into public.routes
  (sector_id, order_index, name, grade_yds, grade_french, style,
   height_m, draws_count, anchor_type, bolt_material, description, fa_info)
select s.id, v.order_index, v.name, v.grade_yds, v.grade_french, v.style::public.route_style,
       v.height_m, null, null, null, v.description, null
from (values
  ('Veranda (Rook Area)', 1, 'Unknown #1', null, '7a', 'sport', null, null),
  ('Veranda (Rook Area)', 2, 'Veranda', null, '6b', 'sport', null, null),
  ('Veranda (Rook Area)', 3, 'Picnic', null, '6c', 'sport', null, null),
  ('Veranda (Rook Area)', 4, 'With All Due Respect', null, '6a+', 'sport', null, null),
  ('Veranda (Rook Area)', 5, 'Unknown #5', null, '6a+', 'sport', null, null),
  ('Veranda (Rook Area)', 6, 'Unknown #6', null, '6a', 'sport', null, null),
  ('Veranda (Rook Area)', 7, 'Ana', null, '5c', 'sport', 12, null),
  ('Veranda (Rook Area)', 8, 'Tjoy / Screwdriver', null, '5a', 'sport', 12, null),
  ('Veranda (Rook Area)', 9, 'Rook', null, '5a', 'top_rope', 12, null),
  ('Veranda (Rook Area)', 10, 'Rook Direct', null, '5a', 'top_rope', 12, null),
  ('Veranda (Rook Area)', 11, 'Show Boulevard', null, '6a+', 'sport', 12, null),
  ('Veranda (Rook Area)', 12, 'Classic', '5.1', null, 'top_rope', 12, null),
  ('Veranda (Rook Area)', 13, 'Oh Mama!', '5.2', null, 'top_rope', 12, null),
  ('Veranda (Rook Area)', 14, 'Itik-itik', '5.5', null, 'trad', 6, null),
  ('Monkey Wall', 1, 'Skinless', null, '6b', 'sport', null, null),
  ('Monkey Wall', 2, '3 Monkeys and the Sun', null, '8a+', 'sport', 12, null),
  ('Monkey Wall', 3, 'Handlanger', null, '7c', 'sport', 15, null),
  ('Monkey Wall', 4, 'I Got You Babe', null, '6c+', 'sport', 22, null),
  ('Monkey Wall', 5, 'Remember Me', null, '6c', 'sport', null, null),
  ('Monkey Wall', 6, 'The Gift', null, '7b', 'sport', 13, null),
  ('Monkey Wall', 7, 'Sana Dalawa Ang Puso Ko', null, '6a', 'sport', null, null),
  ('Monkey Wall', 8, 'Seven Nation Army', null, '6a', 'sport', 20, null),
  ('Monkey Wall', 9, 'Knockin'' On Heaven''s Door', null, '6a', 'sport', 18, null),
  ('Monkey Wall', 10, 'Barretto Sisters', null, '6a', 'sport', null, null),
  ('Monkey Wall', 11, 'Hey Jude', null, '5+', 'sport', null, null),
  ('Monkey Wall', 12, 'Eleanor Rigby', null, '6a', 'sport', null, null),
  ('Monkey Wall', 13, 'Here Comes The Sun', null, '6a+', 'sport', null, null),
  ('Monkey Wall', 14, '24K', null, '6b', 'sport', null, null),
  ('Boogie Wall', 1, 'Boogie - 1', '5.8', '5b', 'sport', 30, null),
  ('Boogie Wall', 2, 'Unnamed - 2', '5.10a', '6a', 'sport', 30, null),
  ('Boogie Wall', 3, 'Unnamed - 3', '5.11a', '6c', 'sport', 25, null),
  ('Boogie Wall', 4, 'Unnamed - 4', '5.9', '5c', 'sport', 15, null),
  ('Boogie Wall', 5, 'Unnamed - 5', '5.10a', '6a', 'sport', 18, null),
  ('Torre Wall', 1, 'Torre', '5.8', null, 'trad', 20, null),
  ('Torre Wall', 2, 'No Left Turn', '5.8', null, 'sport', 30, 'Mixed / Sport.'),
  ('Bouldering Sectors (Ultimo, Kambingan, Redemption, Dam, Joy Boulder)', 1, 'Indiana Jones', 'V2', null, 'boulder', null, 'Ultimo boulder.'),
  ('Bouldering Sectors (Ultimo, Kambingan, Redemption, Dam, Joy Boulder)', 2, 'The Temple of Doom', 'V3', null, 'boulder', null, 'Ultimo boulder.'),
  ('Bouldering Sectors (Ultimo, Kambingan, Redemption, Dam, Joy Boulder)', 3, 'Crystal Skull', 'V6', null, 'boulder', null, 'Ultimo boulder.')
) as v(sector_name, order_index, name, grade_yds, grade_french, style, height_m, description)
join public.crags c on c.slug = 'wawa-dam'
join public.sectors s
  on s.crag_id = c.id and lower(btrim(s.name)) = lower(btrim(v.sector_name))
on conflict (sector_id, lower(btrim(name))) do update set
  order_index = excluded.order_index,
  grade_yds = excluded.grade_yds,
  grade_french = excluded.grade_french,
  style = excluded.style,
  height_m = excluded.height_m,
  description = excluded.description;
