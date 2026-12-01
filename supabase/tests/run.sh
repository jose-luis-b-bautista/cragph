#!/usr/bin/env bash
# CragPH SQL tests — the proof behind the RLS matrix (SPEC §7.4).
#
# PostgreSQL 15+ note: `crag_summary` uses `security_invoker = true`, which PG14
# does not accept. On a PG14 laptop, strip that clause with
#   sed 's/ with (security_invoker = true)//'
# before applying the init migration. On Supabase (15/17) it applies as written.
# Do NOT "fix" the view by removing the option.
#
# Usage:
#   CRAGPH_TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres \
#     bash supabase/tests/run.sh
#
# Requires a throwaway database (CI uses `supabase db start && supabase db reset`).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DB_URL="${CRAGPH_TEST_DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
# PG14 laptops: see the header note. Point this at a copy with the
# security_invoker clause stripped instead of editing the repo.
MIGRATIONS_DIR="${CRAGPH_MIGRATIONS_DIR:-$ROOT/supabase/migrations}"
PSQL=(psql "$DB_URL" --no-psqlrc --quiet -v ON_ERROR_STOP=1)

if ! command -v psql >/dev/null 2>&1; then
  echo "psql not found — install PostgreSQL or run against `supabase start`" >&2
  exit 1
fi

echo "→ stubbing auth schema (throwaway database)"
"${PSQL[@]}" -f - <<'SQL'
create schema if not exists auth;
do $$ begin
  if to_regclass('auth.users') is null then
    create table auth.users (id uuid primary key, email text);
  end if;
end $$;
do $$ begin
  if to_regprocedure('auth.uid()') is null then
    execute $fn$
      create function auth.uid() returns uuid language sql stable as $body$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $body$
    $fn$;
  end if;
end $$;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end $$;
SQL

echo "→ applying every migration TWICE (idempotency, R3)"
for pass in 1 2; do
  for file in "$MIGRATIONS_DIR"/*.sql; do
    echo "   pass $pass: $(basename "$file")"
    "${PSQL[@]}" -f "$file"
  done
done

echo "→ running RLS assertions"
"${PSQL[@]}" -f - <<'CRAGPH_ASSERTIONS'
begin;

create function pg_temp.assert_true(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is not true then
    raise exception 'ASSERTION FAILED: %', msg;
  end if;
end $$;

-- Deterministic cast: three profiles, two crags, sectors, routes, reports.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'climber@example.test'),
  ('00000000-0000-0000-0000-0000000000a2', 'steward@example.test'),
  ('00000000-0000-0000-0000-0000000000a3', 'other@example.test')
on conflict (id) do nothing;

update public.profiles set role = 'steward'
 where id = '00000000-0000-0000-0000-0000000000a2';

insert into public.crags (id, slug, name, region, province, status, last_verified_at)
values
  ('00000000-0000-0000-0000-00000000c001', 'zz-test-main', 'Test Crag', 'Test Region', 'Test Province', 'open', now() - interval '400 days'),
  ('00000000-0000-0000-0000-00000000c002', 'zz-test-other', 'Other Crag', 'Test Region', 'Test Province', 'open', now())
on conflict (id) do nothing;

insert into public.sectors (id, crag_id, name, order_index)
values
  ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-00000000c001', 'Main Wall', 1),
  ('00000000-0000-0000-0000-00000000d002', '00000000-0000-0000-0000-00000000c001', 'Spare Wall', 2),
  ('00000000-0000-0000-0000-00000000d003', '00000000-0000-0000-0000-00000000c002', 'Main Wall', 1)
on conflict (id) do nothing;

insert into public.routes (id, sector_id, name, grade_yds, style, order_index)
values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-00000000d001', 'Test Route', '5.10a', 'sport', 1),
  ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-00000000d002', 'Delete Me', '5.9', 'sport', 1),
  ('00000000-0000-0000-0000-00000000e003', '00000000-0000-0000-0000-00000000d003', 'Other Route', '5.8', 'sport', 1)
on conflict (id) do nothing;

insert into public.reports (id, crag_id, route_id, user_id, type, message)
values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000c001',
        '00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000a1',
        'bad_bolt', 'Test report for RLS.')
on conflict (id) do nothing;

-- ── 2. anon ─────────────────────────────────────────────────────────────────
set role anon;
select pg_temp.assert_true((select count(*) from public.crags) >= 2, 'anon can read crags');
select pg_temp.assert_true((select count(*) from public.sectors) >= 3, 'anon can read sectors');
select pg_temp.assert_true((select count(*) from public.routes) >= 3, 'anon can read routes');
select pg_temp.assert_true((select count(*) from public.crag_alerts) >= 1, 'anon can read crag_alerts');

select pg_temp.assert_true(
  (select array_agg(column_name::text order by ordinal_position)
     from information_schema.columns
    where table_schema = 'public' and table_name = 'crag_alerts')
  = array['id','crag_id','route_id','type','created_at'],
  'crag_alerts exposes exactly id, crag_id, route_id, type, created_at');

do $$ begin
  begin
    perform count(*) from public.reports;
    raise exception 'anon could read reports';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$ begin
  begin
    perform count(*) from public.audit_log;
    raise exception 'anon could read audit_log';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$ begin
  begin
    insert into public.reports (crag_id, type, message) values ('00000000-0000-0000-0000-00000000c001', 'beta_fix', 'nope');
    raise exception 'anon could insert a report';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$ begin
  begin
    insert into public.crags (slug, name, region, province)
    values ('zz-test-anon', 'Anon Crag', 'R', 'P');
    raise exception 'anon could insert a crag';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ── 3. climber ──────────────────────────────────────────────────────────────
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);

do $$ begin
  begin
    insert into public.crags (slug, name, region, province)
    values ('zz-test-hack', 'Hack', 'R', 'P');
    raise exception 'climber could insert a crag';
  exception when insufficient_privilege then null;
  end;
end $$;

-- RLS USING filters silently: no error, zero rows. Assert the VALUE later.
update public.crags set name = 'HACKED' where slug = 'zz-test-main';

select pg_temp.assert_true(
  (select count(*) from public.audit_log) = 0,
  'climber sees zero audit_log rows');

do $$ begin
  begin
    perform public.set_role('00000000-0000-0000-0000-0000000000a1'::uuid, 'steward');
    raise exception 'climber could set_role';
  exception when insufficient_privilege then null;
  end;
end $$;

select pg_temp.assert_true(
  (select last_verified_at < now() - interval '300 days'
     from public.crags where slug = 'zz-test-main'),
  'fixture crag starts stale');

select public.verify_crag('zz-test-main');
select pg_temp.assert_true(
  (select last_verified_at > now() - interval '1 minute'
     from public.crags where slug = 'zz-test-main'),
  'climber verify_crag moved the badge timestamp');
select pg_temp.assert_true(
  (select count(*) from public.crag_verifications
    where user_id = '00000000-0000-0000-0000-0000000000a1'
      and crag_id = '00000000-0000-0000-0000-00000000c001') = 1,
  'first confirm logs exactly one verification');

select public.verify_crag('zz-test-main');
select pg_temp.assert_true(
  (select count(*) from public.crag_verifications
    where user_id = '00000000-0000-0000-0000-0000000000a1'
      and crag_id = '00000000-0000-0000-0000-00000000c001') = 1,
  'second confirm the same day inserts no second row');

-- The column grant allows display_name, not role (R15).
update public.profiles
   set display_name = 'Ana Updated'
 where id = '00000000-0000-0000-0000-0000000000a1';

do $$ begin
  begin
    update public.profiles set role = 'steward'
     where id = '00000000-0000-0000-0000-0000000000a1';
    raise exception 'climber changed their own role directly';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select pg_temp.assert_true(
  (select name from public.crags where slug = 'zz-test-main') = 'Test Crag',
  'climber UPDATE touched 0 rows — name is unchanged');

-- ── 4. steward ──────────────────────────────────────────────────────────────
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);

insert into public.crags (id, slug, name, region, province, status)
values ('00000000-0000-0000-0000-00000000c003', 'zz-test-steward', 'Steward Crag', 'Test Region', 'Test Province', 'open');

update public.crags set status = 'wet' where slug = 'zz-test-steward';
select pg_temp.assert_true(
  (select status = 'wet' from public.crags where slug = 'zz-test-steward'),
  'steward can update crag status');

update public.crags set archived_at = now() where slug = 'zz-test-steward';
select pg_temp.assert_true(
  (select count(*) from public.crag_summary where slug = 'zz-test-steward') = 0,
  'archived crag disappears from crag_summary');
update public.crags set archived_at = null where slug = 'zz-test-steward';
select pg_temp.assert_true(
  (select count(*) from public.crag_summary where slug = 'zz-test-steward') = 1,
  'restored crag returns to crag_summary');

do $$ begin
  begin
    update public.crags set slug = 'zz-test-renamed' where slug = 'zz-test-steward';
    raise exception 'slug change was allowed';
  exception when sqlstate '22023' then null;
  end;
end $$;

delete from public.routes where id = '00000000-0000-0000-0000-00000000e002';
select pg_temp.assert_true(
  (select count(*) from public.routes where id = '00000000-0000-0000-0000-00000000e002') = 0,
  'steward can delete a route');

select public.resolve_report('00000000-0000-0000-0000-00000000f001', true);
select pg_temp.assert_true(
  (select is_resolved and resolved_by = '00000000-0000-0000-0000-0000000000a2'
     from public.reports where id = '00000000-0000-0000-0000-00000000f001'),
  'resolve_report stamps resolved_by');

select public.set_role('00000000-0000-0000-0000-0000000000a3', 'steward');
select pg_temp.assert_true(
  (select role = 'steward' from public.profiles where id = '00000000-0000-0000-0000-0000000000a3'),
  'steward can promote someone else');

do $$ begin
  begin
    perform public.set_role('00000000-0000-0000-0000-0000000000a2'::uuid, 'climber');
    raise exception 'steward demoted themselves';
  exception when sqlstate '22023' then null;
  end;
end $$;

-- ── 5. constraints ──────────────────────────────────────────────────────────
do $$ begin
  begin
    insert into public.sectors (crag_id, name) values ('00000000-0000-0000-0000-00000000c001', 'main wall');
    raise exception 'duplicate sector name was allowed in one crag';
  exception when unique_violation then null;
  end;
end $$;

insert into public.sectors (crag_id, name) values ('00000000-0000-0000-0000-00000000c003', 'Main Wall');
select pg_temp.assert_true(
  (select count(*) from public.sectors
    where crag_id = '00000000-0000-0000-0000-00000000c003' and name = 'Main Wall') = 1,
  'same sector name in a different crag is allowed');

insert into public.reports (crag_id, route_id, user_id, type, message)
values ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000e001',
        '00000000-0000-0000-0000-0000000000a2', 'beta_fix', 'first open report');
do $$ begin
  begin
    insert into public.reports (crag_id, route_id, user_id, type, message)
    values ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000e001',
            '00000000-0000-0000-0000-0000000000a2', 'beta_fix', 'duplicate');
    raise exception 'second open report of the same type was allowed';
  exception when unique_violation then null;
  end;
end $$;

do $$ begin
  begin
    insert into public.reports (crag_id, route_id, user_id, type, message, is_resolved)
    values ('00000000-0000-0000-0000-00000000c001', null,
            '00000000-0000-0000-0000-0000000000a2', 'beta_fix', 'bad state', true);
    raise exception 'resolved report with null resolved_at was allowed';
  exception when check_violation then null;
  end;
end $$;

do $$ begin
  begin
    insert into public.reports (crag_id, route_id, user_id, type, message)
    values ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000e003',
            '00000000-0000-0000-0000-0000000000a2', 'access_change', 'wrong crag');
    raise exception 'report with a route from another crag was allowed';
  exception when check_violation then null;
  end;
end $$;

-- ── 6. audit ────────────────────────────────────────────────────────────────
select pg_temp.assert_true(
  (select count(*) from public.audit_log
    where target_table = 'crags' and actor = '00000000-0000-0000-0000-0000000000a2') > 0,
  'steward writes land in audit_log with the actor');

reset role;
select set_config('request.jwt.claim.sub', '', false);
update public.crags set name = 'Changed Outside' where slug = 'zz-test-steward';
select pg_temp.assert_true(
  (select count(*) from public.audit_log
    where target_table = 'crags' and actor is null
      and target_id = '00000000-0000-0000-0000-00000000c003') > 0,
  'a write with no JWT records actor IS NULL');
select pg_temp.assert_true(
  (select updated_by is null from public.crags where slug = 'zz-test-steward'),
  'a write with no JWT leaves updated_by NULL');

rollback;
CRAGPH_ASSERTIONS

echo "✓ migrations are idempotent and the §5.7 RLS matrix holds"
