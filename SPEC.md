# Project Specification: CragPH (MVP v1.1)

**CragPH** is a mobile-first, text-and-data web app for up-to-date rock climbing
crag, sector and route beta across the Philippines: public beta, community
freshness verification, issue reporting, and a steward console that owns every
edit.

> **Implementation note.** The shipped app names the privileged role **admin**
> (`/admin`, `is_admin()`), uses **email/password auth only**, treats route style
> as optional, and links each sector directly to
> `/crags/:slug/sectors/:sectorId`. That page has a mock sector topology, a mock
> topology per route, an approach section and a native last-12-months
> seasonality chart. Logged-in climbers can record ascents; public visitors see
> counts only, while signed-in climbers can see who logged them. Starter beta
> comes from `others.json` via migration
> `20261201000400_content_from_json.sql` and from `wawa.json` via
> `20261201000500_wawa_content.sql`; ascent/seasonality/approach schema is in
> `20261201000700_ascents_and_approach.sql`. The sections below retain the
> original steward/Wawa/Google/ascent-exclusion wording as the historical v1.1
> contract; the live schema keeps a legacy `steward` enum label only so the
> bootstrap migration stays re-runnable.

v1.1 supersedes v1 (`SPEC.v1-original.md`). Each change below comes from a
failure, not a preference:

| Change | Why it exists |
| --- | --- |
| Schema is migration-only; dashboard DDL forbidden (§2.1) | A schema change was once made in the Supabase console and nowhere else: prod worked, a fresh environment could not be built, and the RLS fix existed in exactly one database |
| The steward console is a complete admin surface (§6.4) | Admins must change data **in the app**. In v1, promoting an admin and adding reference rows meant opening the SQL editor |
| RLS rewritten (§5.5) | v1's `crags` UPDATE policy let **any** signed-in user rewrite every column of every crag; `is_steward()` was a definer function with no pinned `search_path`; `anon` could read every report and join it to a display name |
| Verification step replaced (§7) | `npx tsc --noEmit` at the repo root type-checks nothing (`"files": []` + project references) and exits `0` — a green check that proves nothing |
| Tailwind rule corrected (§3) | "sole `@import`" would forbid the token architecture that makes theming (and the status colours) work in both light and dark |
| Added: tests, deploy/auth config, mobile guards, audit trail, slug immutability, real 404 | Each is a bug that shipped in a sibling project, not a nicety |

---

## 1. Objective & Scope

Build **CragPH**: a public directory of Crags in the Philippines — crags, sectors
and routes — with community freshness verification and issue reporting,
administered entirely from inside the app.

**In scope (v1)**

- **Public browse.** Crag list with search + region/status filters; crag detail
  with access, fees, guide info, GPS links and a table of its sectors; each
  sector page carries the route table with a YDS ↔ French toggle.
- **Accounts.** Google sign-in; a `profiles` row is created by trigger on signup,
  `role = 'climber'` by default.
- **Freshness.** "Confirm info is still accurate" → server-stamped verification
  plus an append-only log; the badge ages out (`< 90d` green, `90–365d` amber,
  `> 365d` red; thresholds are constants in `src/lib/freshness.ts`).
- **Issues.** Signed-in users file `bad_bolt` / `access_change` / `beta_fix`
  reports; unresolved ones surface as an alert banner on the crag page —
  **including for signed-out visitors** (type and age only, never the message or
  the reporter, §5.6).
- **Steward console.** Full CRUD over crags, sectors and routes; report
  resolution; role management; audit log. Everything an admin needs, no SQL.

**Out of scope for v1 (do NOT build)**

- Image uploads, photo galleries, interactive SVG photo topos
- Offline PWA / service worker (a stale cached crag page is a safety problem)
- Ascent tick-logs, social feeds, follows, comments on crags
- Native apps, push notifications, in-app chat
- A maps SDK — Google Maps **links** only (§6.2)
- Per-crag social preview images — v1 accepts the generic site card (§8.4)

**Two product principles — every later decision defers to these**

1. **The schema lives in this repository.** A table, column, policy, function or
   grant that is not in `supabase/migrations/` does not exist (§2.1).
2. **An admin never needs the SQL editor.** Every content or role change is a
   button in `/steward` (§6.4). If a task requires SQL, the console is
   incomplete — that is a bug in this spec, not a workflow.

---

## 2. Engineering rules

Each rule below exists because the v1 approach produced a real failure. Treat
them as review gates, not advice.

### 2.1 Database change control

**R1 — Schema changes ship as migrations. Never in the dashboard.**
Every table, column, constraint, index, policy, grant, function and trigger is a
file under `supabase/migrations/`. The Supabase SQL editor and Table Editor are
**read-only** debugging surfaces.

Why: a change made only in the console is invisible to `git`, so (a) a fresh
project cannot be built from the repo, (b) local dev, CI and prod disagree,
(c) a security fix lives in exactly one database and is lost with the next
project, and (d) no code review ever saw it.

**R2 — Break-glass once, repaid the same day.** If prod must be touched directly
during an outage, the exact statement is committed as a migration in the same
working session, and `db diff` must come back clean afterwards.

**R3 — Every migration is idempotent.** `create table if not exists`,
`drop policy if exists` before each `create policy`, `drop trigger if exists`
before each `create trigger`, `create or replace function`, `on conflict do
nothing / do update` in seeds, and enum creation wrapped in
`do $$ … exception when duplicate_object then null; end $$;`. Running the whole
set twice on the same database must succeed.

**R4 — Push with both flags, then verify.**

```bash
npx supabase@latest db push --include-all --remote
npx supabase@latest migration list --remote    # local and remote must match
```

`--remote` because CLI v3 targets the **local** stack by default; `--include-all`
because `db push` otherwise silently skips a migration older than the newest
applied one and still exits `0`.

**R5 — Drift check before every release.**

```bash
npx supabase@latest db diff --linked --schema public   # must print "No schema changes found"
```

A non-empty diff means the remote holds objects the repo does not. Fix it by
writing the migration, never by "remembering".

| Symptom | Almost always |
| --- | --- |
| `Could not find the table … in the schema cache` | migration skipped — `--include-all` missing |
| Works in prod, fails on a fresh project | dashboard DDL |
| `db diff` non-empty after a "small" dashboard fix | dashboard DDL |
| Generated types lack a column the app uses | migration not applied, or types not regenerated |

**R6 — Data ≠ schema.** Crag text, fees, grades, ordering, status and roles are
**data**: they change in the app, by a steward, at any time, with no deploy
(§6.4). Only the *shape* of the database is a migration. Do not fix a typo in a
crag with SQL — use the console, so the audit log records who did it.

### 2.2 Authorization

**R7 — RLS is the only boundary; UI guards are UX.** `ProtectedRoute` keeps
non-stewards out of `/steward` so they don't see a broken page. It is not
security: every write is refused by the database for the wrong role.

**R8 — Deny by default for `anon`.** Revoke everything, then grant exactly what a
signed-out visitor needs, in one visible block (§5.5). CragPH is public by
design, so its public surface is *deliberate* — not the absence of a policy.

**R9 — No broad UPDATE policy on public content.** v1's
`for update using (auth.role() = 'authenticated')` let any signed-in user rewrite
every column of every crag, because **RLS cannot restrict columns**. Non-steward
writes go through a `security definer` RPC that touches two named columns with a
server clock (§5.4).

**R10 — Definer functions are hardened.** `stable` where possible, always
`set search_path = public, pg_temp`, `revoke all … from public, anon`, then
`grant execute` to the narrowest role. A definer function without a pinned
`search_path` is a privilege-escalation footgun.

**R11 — No shared-password gate.** A password shipped in the bundle is readable
by anyone; it creates the illusion of a boundary. Steward access is
`profiles.role` + RLS, full stop.

### 2.3 Data integrity

**R12 — The server owns time.** `last_verified_at`, `resolved_at`,
`created_at`, `updated_at` are set by `now()` inside the database. A client-sent
timestamp is spoofable and skew-prone.

**R13 — Content-preserving foreign keys.** Deleting an account or a route must
not erase safety history: `on delete set null` for `user_id` / `verified_by` /
`resolved_by`, `on delete cascade` only for true children (sector → crag).
Deleting a crag is therefore an **archive**, not a delete (§6.4).

**R14 — Case-insensitive uniqueness on human names.**
`unique (crag_id, lower(btrim(name)))` for sectors, `unique (sector_id,
lower(btrim(name)))` for routes. Without it a steward creates "Main Wall" twice
and the route table shows two of everything.

**R15 — Identity fields freeze on update.** `crags.slug` is immutable
(trigger-enforced, not just hidden in the form) because it is the public URL
people saved and shared. `profiles.role` is writable only through `set_role()`
(§5.4) — never by the user themselves.

**R16 — Bound every user-supplied string** with a `check (length(btrim(x))
between 1 and n)`. A public report field with no cap is a spam target.

**R17 — Audit what admins do.** Every content write lands in `audit_log` with its
actor, and content rows carry `updated_by`. A `null` actor means the write came
from outside the app — the exact signal R1 exists to make rare.

### 2.4 Build & verify

**R18 — `strict: true` is a setting, not a claim.** In `tsconfig.app.json`
explicitly: `"strict": true`, `"noUncheckedIndexedAccess": true`, plus the
template's `noUnusedLocals` / `noUnusedParameters` / `erasableSyntaxOnly`.

**R19 — Types are generated, not hand-written.** `src/types/database.ts` comes
from `supabase gen types`; CI regenerates and fails on any diff, so the client
can never drift from the migrations.

**R20 — `tsc -b`, never `tsc --noEmit`.** The root `tsconfig.json` is
`{"files": [], "references": [...]}`, so `tsc --noEmit` type-checks nothing and
exits `0`. The real check is `tsc -b`, which is what `npm run build` runs.

**R21 — Pin Node.** `"engines": {"node": ">=22.12"}` and Node 24 in CI: Vite 8
needs `^20.19 || >=22.12`.

### 2.5 Deploy & configuration

**R22 — Deploy config cannot regress silently.** A bad `vercel.json` route source
once failed an entire deployment; the equivalent here is `wrangler.jsonc`
(`assets.not_found_handling = "single-page-application"`). Do **not** add a
`/* /index.html 200` rule to `_redirects`: under Workers static assets
`index.html` is normalized to `/`, so the rule re-triggers itself and the deploy
is rejected (`Invalid _redirects configuration … Infinite loop detected`, code
`100324`). It is not covered by a test any more, so review it in the deploy diff
(§7.2).

**R23 — Env vars for Production *and* Preview**, and auth URLs set in three
places (Supabase Site URL, Supabase redirect allow-list, Google OAuth callback).
Missing any one of them fails only after deploy (§8.3).

---

## 3. Tech Stack & Conventions

| Layer | Choice |
| --- | --- |
| Frontend | React 19 + Vite + TypeScript (`strict`) + Tailwind CSS 4 + React Router 7 |
| Backend | Supabase — PostgreSQL + Auth (Google OAuth) + RLS. **No custom server** |
| Hosting | Cloudflare Workers static assets (SPA fallback via `wrangler.jsonc`) |
| Types | Generated from the database (`supabase gen types`) |
| Tests | None — removed 2026-12-05 (SQL/RLS assertions live in `supabase/tests/run.sh`) |
| Lint | oxlint |

### 3.1 Critical library rules

1. **Tailwind CSS v4 — no config files, tokens in CSS.**
   Do **not** create `tailwind.config.js` or `postcss.config.js`. Register
   `@tailwindcss/vite` in `vite.config.ts`. `src/index.css` contains, in order:
   `@import 'tailwindcss';` → `@custom-variant dark (&:where(.dark, .dark *));` →
   `@theme { … }` (light token values) → `.dark { … }` (dark overrides of the
   *same* tokens) → documented non-utility rules (the 16px touch rule, §7.3).
   Components use token names (`zinc-*`, `emerald-*`), never raw hex, so one
   component looks right in both themes with no `dark:` variants.

   > v1 said "`@import "tailwindcss";` is the sole import". That would forbid the
   > token blocks, which are the whole reason the theming works.

2. **React Router 7 — import from `"react-router"`**, declarative mode:
   `BrowserRouter`, `Routes`, `Route`, `Link`, `NavLink`, `Outlet`, `useParams`,
   `useNavigate`, `Navigate`, `useLocation`. Not `react-router-dom`.

3. **Supabase client.** `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (the
   `sb_publishable_…` key; the legacy `anon` key also works). Everything prefixed
   `VITE_` ships to users, so a `service_role` / `sb_secret_…` key must never
   appear there. Export `isSupabaseConfigured` and render a setup screen instead
   of throwing at import time when the env vars are missing (§6.6).

4. **TypeScript.** `strict` + `noUncheckedIndexedAccess` on; `createClient<Database>()`
   with the generated `Database` type so every query and embed is checked.

5. **Icons.** `lucide-react` only; no icon fonts, no emoji as UI affordances.

6. **No `dark:` utilities.** If a component needs a `dark:` variant, a token is
   missing — add it to `src/index.css` instead.

---

## 4. Repository File Structure

```text
cragph/
├── wrangler.jsonc                  # assets.not_found_handling = single-page-application
├── public/                         # static files copied verbatim into dist/ (currently empty)
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   │   ├── 20261201000000_init.sql              # schema, RLS, grants, audit, views
│   │   ├── 20261201000100_seed_content.sql      # Wawa Dam + Cantabaco
│   │   └── 20261201000200_bootstrap_steward.sql # the FIRST steward, by email
│   └── tests/
│       └── run.sh                  # applies migrations twice + the RLS assertions (§7.4)
├── .github/workflows/ci.yml        # lint → build (+ types:check and SQL in the db job)
├── .env.example                    # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
├── vite.config.ts
├── tsconfig.json                   # references only — no "files"
├── tsconfig.app.json               # strict: true
└── src/
    ├── main.tsx                    # BrowserRouter + AuthProvider
    ├── index.css                   # tokens, dark variant, touch rule
    ├── App.tsx                     # routes (public vs guarded)
    ├── lib/
    │   ├── supabase.ts             # typed client + isSupabaseConfigured
    │   ├── freshness.ts            # 90/365 thresholds, age in days
    │   ├── grades.ts               # YDS ↔ French display helpers
    │   ├── maps.ts                 # Google Maps search URL builder
    │   ├── date.ts                 # formatRelativeTime(value, now) — injectable now
    │   └── slug.ts                 # name → slug (create-only)
    ├── hooks/
    │   ├── useAuth.tsx             # session, profile.role, signInWithGoogle, signOut
    │   ├── useCrags.ts             # list + summary view
    │   ├── useCrag.ts              # detail: crag, sectors, routes, alerts, reports
    │   └── useSteward.ts           # console queries + mutations
    ├── types/
    │   └── database.ts             # GENERATED — do not edit (see header)
    ├── components/
    │   ├── Layout.tsx              # shell + nav (steward link when role = steward)
    │   ├── ui.tsx                  # primitives: Card, Field, Select, Button, EmptyState
    │   ├── StatusBadge.tsx         # open | guide_required | closed | wet
    │   ├── VerifiedBadge.tsx       # age pill, thresholds from lib/freshness
    │   ├── AlertBanner.tsx         # unresolved issues (type + age for anon)
    │   ├── ReportModal.tsx         # file bad_bolt | access_change | beta_fix
    │   ├── ConfirmButton.tsx       # two-tap destructive action (thumb-safe)
    │   └── ProtectedRoute.tsx      # RequireAuth / RequireSteward
    └── pages/
        ├── CragListPage.tsx        # /
        ├── CragDetailPage.tsx      # /crags/:slug
        ├── SectorPage.tsx          # /crags/:slug/sectors/:sectorId
        ├── LoginPage.tsx           # /login — email/password only
        ├── ProfilePage.tsx         # /profile — change your own display name
        ├── AdminPage.tsx           # /admin — reports, crags, content, people, audit
        └── NotFoundPage.tsx        # unknown slug / path (real 404, §6.5)
```

There is no `src/context/AuthContext.tsx` (auth lives in `hooks/useAuth.tsx`) and
no `lib/utils.ts` catch-all (helpers are named after what they do).

---

## 5. Database (migrations only)

| File | Adds |
| --- | --- |
| `20261201000000_init.sql` | enums, `audit_log`, helper functions, `profiles`, `crags`, `sectors`, `routes`, `reports`, `crag_verifications`, views, RPCs, RLS, grants |
| `20261201000100_seed_content.sql` | Wawa Dam (Montalban) + Cantabaco (Toledo) with sectors and sample routes |
| `20261201000200_bootstrap_steward.sql` | the **first** steward, declared by email |
| `20261201000900_profiles_is_admin.sql` | `profiles.is_admin`, a stored generated column derived from `role` |
| `20261201001000_profile_identity_and_admin_edits.sql` | `profiles.username` + `visibility`, the case-insensitive handle index, `profiles_update_admin`, and `shared_profile()` — the only `anon` function grant |

Apply them in filename order — `db push` handles that; the SQL editor does not
(R1). Each file is idempotent (R3).

### 5.1 `20261201000000_init.sql` — enums, audit, helpers, core tables

```sql
-- CragPH — schema, RLS, grants, audit, views. Idempotent: safe to re-run.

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

-- 20261201000900: the flag clients read, derived from role and never written.
-- (A stored generated column cannot drift from `role`; the legacy `steward`
-- label is not admin.)
alter table public.profiles
  add column if not exists is_admin boolean
  generated always as (role = 'admin') stored not null;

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
```

### 5.2 `20261201000000_init.sql` (continued) — crags and sectors

```sql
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
```

### 5.3 `20261201000000_init.sql` (continued) — routes, reports, verifications

```sql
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
```

### 5.4 `20261201000000_init.sql` (continued) — the four RPCs

```sql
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
```

> `verify_crag` updates `crags`, which fires `crags_touch_audit` and
> `crags_audit_log` — so a verification is attributed in `audit_log` exactly like
> a steward edit. Nothing writes content without a trace (R17).

### 5.5 `20261201000000_init.sql` (continued) — RLS policies

```sql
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
```

### 5.6 `20261201000000_init.sql` (continued) — the two views

```sql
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
create or replace view public.crag_alerts as
select r.id, r.crag_id, r.route_id, r.type, r.created_at
from public.reports r
  join public.crags c on c.id = r.crag_id
 where r.is_resolved = false
   and c.archived_at is null;

comment on view public.crag_alerts is
  'Public, anonymised issue signal. Exposes type + age only; see SPEC §5.6.';
```

The signed-in banner reads `reports` directly (message + reporter), the
signed-out banner reads `crag_alerts` (type + age, with a "sign in for details"
line). Both are rendered by one `AlertBanner` component that switches on session
state.

### 5.7 `20261201000000_init.sql` (end) — grants, and the RLS matrix

```sql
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
```

`crags` gets **no DELETE grant**: a crag is archived (§6.4), so the cascade that
would wipe its sectors, routes and reports is not reachable even by a steward.
Sectors and routes do get DELETE — removing a wrong route is a normal edit.

**The matrix this produces** (assert it in SQL tests, §7.4):

| Table | `anon` | `climber` (signed in) | `steward` |
| --- | --- | --- | --- |
| `crags` | select | select + `verify_crag()` | select, insert, update, **archive** |
| `sectors` / `routes` | select | select | select, insert, update, delete |
| `reports` | **nothing** (see `crag_alerts`) | select all, insert own | select all, `resolve_report()` |
| `crag_verifications` | select | select, insert via `verify_crag()` | select |
| `profiles` | select (name, handle, visibility, role, `is_admin`) | select, update **own** `display_name` / `username` / `visibility` | select, update **any** profile identity, `set_role()` |
| `audit_log` | **nothing** | **nothing** | select |

### 5.8 `20261201000100_seed_content.sql`

```sql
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
```

### 5.9 `20261201000200_bootstrap_steward.sql`

```sql
-- The FIRST steward is declared here, in version control — never in the
-- dashboard (R1). Workflow:
--   1. replace the address below with yours and push;
--   2. sign in once with Google (this creates the profiles row);
--   3. push again (`db push --include-all --remote`) so the update can match.
-- Every later role change happens in the app: /steward → People (set_role()).
-- Idempotent: promoting an existing steward is a no-op.

update public.profiles p
   set role = 'steward'
  from auth.users u
 where u.id = p.id
   and lower(u.email) = lower('CHANGE-ME@example.com')
   and p.role <> 'steward';
```

> Chicken-and-egg is intentional and one-time. Do **not** "solve" it with a
> service-role script or a console UPDATE: the bootstrap belongs in the repo so a
> fresh project can be raised from scratch (§2.1). If the email is wrong, the
> migration matches zero rows and does nothing — no error, no damage.

### 5.10 `20261201001000_profile_identity_and_admin_edits.sql` — public identity, admin profile edits

Two gaps closed on the same table: a profile had no shareable identity, and an
admin could change a climber's **role** but not their **name**.

```sql
do $$ begin create type public.visibility as enum ('public', 'private');
exception when duplicate_object then null; end $$;

alter table public.profiles add column if not exists username text;
alter table public.profiles
  add column if not exists visibility public.visibility not null default 'private';

alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9_]{3,24}$');
create unique index profiles_username_key
  on public.profiles (lower(username)) where username is not null;

-- Column grant is role-wide; the row rule is the policy.
grant update (display_name, username, visibility, updated_at)
  on public.profiles to authenticated;

-- Permissive policies are OR'd: admins may edit any profile identity row.
create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
```

`role` is deliberately absent from the grant, so an admin edit can never promote
anyone — `set_role()` remains the only path (R15), and `is_admin` is generated.

The same file adds `shared_profile(p_username text)`: a `security definer`
function with a pinned `search_path` that returns a hand-built allow-list
(`username`, `display_name`, `created_at`, total ascent count, 100 most recent
ascents with route/grade/crag names). It returns `null` for **both** an unknown
handle and a private profile, so a share link cannot probe for accounts, and
`execute` is granted to `anon` — the only `anon` function grant in the schema.
`ascents` itself stays signed-in only; opening the table would expose every
climber's log, so `/u/<username>` calls this one narrow door instead.

Verified by `supabase/tests/run.sh`: a climber's UPDATE on another profile
touches 0 rows, an admin's UPDATE changes it, a duplicate handle raises
`unique_violation`, and `anon` reads a public profile but gets `null` for a
private one.

---

## 6. Application Surfaces

### 6.1 Routes

| Path | Access | Renders |
| --- | --- | --- |
| `/` | public | `CragListPage` |
| `/crags/:slug` | public | `CragDetailPage` (archived crag → archived notice, not 404) |
| `/crags/:slug/sectors/:sectorId` | public | `SectorPage` |
| `/login` | public | email/password sign-in and sign-up; signed-in state links to `/profile` |
| `/u/:username` | public | `SharedProfilePage` — a public climber's shared ascent log (unknown and private handles both render "not public") |
| `/profile` | `RequireAuth` | `ProfilePage` — display name, username, visibility, public link |
| `/admin` | `RequireAdmin` | `AdminPage` — reports, crags, sectors & routes, people, audit |
| `*` and unknown slug | public | `NotFoundPage` — a **real 404** with "browse all crags" |

Public routes sit **outside** the auth gates on purpose: a crag page is the
product, and most visitors will never sign in. Only `/profile` and `/admin` are
guarded, and `ProtectedRoute` is a redirect for UX — RLS is the gate (R7).

`/profile` is the self-service write in the app: `display_name` (1–60
characters, trimmed), `username` (optional, normalised by
`normaliseUsername()` before the write, with `profiles_username_format` as the
backstop) and `visibility` (`private` by default). `role` is read-only there and
`is_admin` is derived from it; promotions and demotions stay in
`/admin → People` through `set_role()`.

### 6.2 `CragListPage` (`/`)

- One query against `crag_summary` (counts included — no N+1, no client-side
  join). The view itself excludes archived crags, so no page has to remember to
  filter them.
- Client-side search over `name` + `province`, plus Region and Status selects.
  **Ceiling:** this is fine to ~200 crags / ~5k routes; past that, move search to
  `ilike` + a trigram index. Say so in a code comment where the filter lives.
- Card: name, `StatusBadge`, `VerifiedBadge`, region/province, sector + route
  counts. Whole card is a `Link` to `/crags/<slug>`.
- Empty state when filters match nothing ("No crags match — clear filters"),
  never a blank screen.

### 6.3 `CragDetailPage` (`/crags/:slug`)

- Fetch by slug: crag, `sectors` (ordered by `order_index`), `routes` (ordered by
  `order_index`), `crag_alerts` (always) and `reports` (signed in only).
- `AlertBanner` at the top whenever an unresolved alert exists. Signed out:
  "⚠ Access change reported 3 days ago — sign in for details." Signed in: the
  message and who filed it. One component, two payloads (§5.6).
- **Logistics grid**: Access Rules · Fees · Mandatory Guide · GPS. The two GPS
  fields become `https://www.google.com/maps/search/?api=1&query=<encodeURIComponent(value)>`
  links (`lib/maps.ts`, unit-tested — do not inline the URL).
- **Sector list**: compact chips plus a sector table (`SectorTable`) with one
  row per sector — `#`, Sector (links to `/crags/:slug/sectors/:sectorId`),
  Routes (counted from the indexed `routes` rows), Height, Approach, Aspect,
  Rain. The route table (YDS ↔ French toggle, style column, ascents, per-route
  topology) lives on the sector page. Missing values render `—`, never `null`
  or `undefined`.
- **Freshness bar**: "Confirm info is still accurate" → `rpc('verify_crag',
  { p_slug })`; signed out, it prompts sign-in and returns to the crag. A second
  tap the same day succeeds silently (the log dedupes, §5.3).
- **Flag issue** → `ReportModal` (`bad_bolt` / `access_change` / `beta_fix`,
  optional route from this crag, message 1–500 chars). The unique index means a
  duplicate open report of the same type surfaces as "already reported —
  thanks", not a database error toast.

### 6.4 `AdminPage` (`/admin`) — the complete admin console

**Acceptance test for this page:** a steward can run CragPH for a year without
opening the Supabase dashboard or writing a single statement of SQL. Every table
below is editable here; every field a steward could plausibly need is a control.

Five tabs, URL-backed (`/steward?tab=content&crag=wawa-dam`) so a steward can
bookmark the wall they are working on.

**Tab 1 — Reports**

- Unresolved reports, newest first: crag, sector › route, type badge, message,
  reporter display name ("a climber" when `user_id` is null), age.
- Filters: crag, type, "show resolved".
- **Resolve** → `rpc('resolve_report', { p_report, p_resolved: true })`;
  **Reopen** flips it back. Resolving is one tap; there is no confirmation,
  because it is reversible and the row keeps `resolved_by` / `resolved_at`.
- Empty state: "No open reports — the beta is current."

**Tab 2 — Crags**

- Table of all crags (live + archived) with status, last verified, sector/route
  counts, and **Edit / Archive / Restore** per row.
- **Create crag**: name → slug preview (editable *at creation only*), region,
  province, status, then the four text blocks (access, fees, guide, GPS parking,
  GPS base). Slug is generated by `lib/slug.ts` and validated against
  `^[a-z0-9]+(-[a-z0-9]+)*$` before submit.
- **Edit crag**: every column above, including `status`. Two fields are
  deliberately **absent** — `last_verified_at` and `verified_by`. Freshness is a
  fact produced by climbers (`verify_crag`), not something a steward types. If a
  steward wants to record an offline confirmation they press **Mark verified**,
  which calls the same RPC and attributes it to them.
- **Archive** (two-tap `ConfirmButton`): sets `archived_at`, hides it from `/`,
  and leaves `/crags/<slug>` showing an "archived — here is the history" notice.
  Archive is the only removal offered: there is no delete grant on `crags`
  (§5.7), so the cascade that would wipe sectors, routes and reports cannot
  happen from the app.
- Inline validation shows the *database's* message (`sectors_crag_name_key`,
  `crags_slug_key`, the slug-immutability trigger) rather than a generic "save
  failed" — the constraint text is the documentation.

**Tab 3 — Sectors & routes** (scoped to the selected crag)

- Sectors: create, rename, set `approach_minutes` / `aspect` / `rain_behavior`,
  reorder (▲/▼ writes `order_index`), delete (two-tap, warns "deletes N routes").
- Routes: create, edit every field (`name`, `grade_yds`, `grade_french`, `style`,
  `height_m`, `draws_count`, `anchor_type`, `bolt_material`, `description`,
  `fa_info`), reorder, delete (two-tap).
- Duplicate-name rejections surface as "a sector named 'Main Wall' already
  exists" — that is `sectors_crag_name_key` doing its job (R14).
- Reorder is ▲/▼ buttons, not drag-and-drop: it works with one thumb, needs no
  library, and cannot half-apply a reordering on a flaky connection.

**Tab 4 — People**

- Search climbers by display name **or handle**; show handle, visibility, role
  and join date, plus a link to `/u/<username>` when the profile is public.
- **Edit** any climber's `display_name`, `username` and `visibility` →
  `profiles.update(...)` under `profiles_update_admin`. The handle is normalised
  exactly as `/profile` does; a taken handle surfaces `23505` as "That username
  is already taken". Because RLS filters `USING` silently, the hook chains
  `.select('id')` and reports a 0-row update as "Only an admin can edit another
  climber" instead of pretending it saved.
- **Promote to admin / Demote** → `rpc('set_role', { p_user, p_role })`.
  Demote is two-tap. An admin cannot demote themselves — the database refuses
  it (R15), and the button is disabled with a tooltip saying why.
- Role and identity are separate controls on purpose: the column grant for
  identity columns never includes `role`, so "edit this climber's name" can
  never become "make this climber an admin".
- This tab is why §5.9 exists only once: after bootstrap, roles and profile
  identity never need SQL.

**Tab 5 — Audit**

- The 100 most recent `audit_log` rows: time, actor display name (**"outside the
  app"** in amber when `actor` is null), action, target table, and a link to the
  row. This is the page that makes R1 and R17 visible instead of theoretical: an
  amber row means someone changed data without the console.

### 6.5 The data-change matrix

The point of the console is that this table has no empty cells in the "in the
app" column.

| Change | Where it happens | Never |
| --- | --- | --- |
| Crag name, region, province | Console → Crags → Edit | SQL |
| Crag status (`open` / `guide_required` / `closed` / `wet`) | Console → Crags → Edit | SQL |
| Access notes, fees, guide info, GPS text | Console → Crags → Edit | SQL |
| Create / archive / restore a crag | Console → Crags | SQL, dashboard |
| Crag slug | **Create only** — immutable afterwards (trigger) | — |
| `last_verified_at` / `verified_by` | Any signed-in climber: "Confirm info" (RPC) | typed by anyone |
| Sector name, approach, aspect, rain | Console → Sectors & routes | SQL |
| Sector / route order | Console → ▲ / ▼ | SQL |
| Route name, grades, style, height, draws, anchor, bolts, beta, FA | Console → Sectors & routes | SQL |
| Delete a sector or route | Console → two-tap delete | SQL |
| Resolve / reopen a report | Console → Reports | SQL |
| A climber's display name / username / visibility | `/profile` (self) or Console → People (admin) | SQL |
| Promote / demote a steward | Console → People (`set_role`) | SQL |
| A public share link (`/u/<handle>`) | `/profile` sets handle + visibility | SQL, a new table |
| **The first steward** | `20261201000200_bootstrap_steward.sql` | dashboard |
| A new column, policy, index or function | A new migration file | **dashboard** |

### 6.6 Configuration, errors and mobile behaviour

- **Missing env vars.** `lib/supabase.ts` exports `isSupabaseConfigured`; when
  false the app renders a setup screen (which variables, where to get them)
  instead of throwing at import time or showing opaque network errors. The
  placeholder client keeps `createClient` from throwing so the screen can render.
- **Error shape.** Every mutation catches the Supabase error and shows
  `error.message` — constraint and trigger messages are written to be read
  (`a steward cannot demote themselves; ask another steward`). Never a bare
  "Something went wrong".
- **Loading.** Skeletons for the list and detail pages; no layout shift when
  data lands. Never a spinner over an empty page.
- **Empty.** Distinct copy for "no crags yet" (a fresh install) vs "no matches"
  (filters) vs "no routes in this sector yet".
- **Mobile.** 44px minimum touch targets; the route table scrolls horizontally
  inside its own container rather than pushing the page wide; the two-tap
  `ConfirmButton` for anything destructive, so a stray thumb cannot delete a
  sector.
- **iOS zoom guard.** iOS Safari zooms the page when a focused control renders
  under 16px — tapping a search field blows the layout up. `index.css` ends with:

  ```css
  @media (hover: none) and (pointer: coarse) {
    input, select, textarea { font-size: 16px; }
  }
  ```

  and `viewport` must never carry `maximum-scale` / `user-scalable` (blocking
  pinch-zoom is the wrong fix). Both are checked by hand in the diff (the old
  `mobile.test.ts` guard is gone, §7.2).

---

## 7. Verification, CI and tests

> **Change (2026-12-05):** the Vitest/Testing Library layer was removed as
> unnecessary overhead. There are no `*.test.ts(x)` files, no `src/test/`
> harness and no `vitest.config.ts`. What remains is `npm run lint`,
> `npm run build` (which runs `tsc -b`) and the database gate
> `npm run check:db`. §7.2–7.3 records what the removed suite used to cover.

### 7.1 Scripts and the gate

```jsonc
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "lint": "oxlint",
    // Needs a running local stack (`npx supabase start`).
    "types": "supabase gen types typescript --local > src/types/database.ts",
    "types:check": "npm run types && git diff --exit-code -- src/types/database.ts",
    // The fast gate: no database, no secrets.
    "check": "npm run lint && npm run build",
    // The database gate: regenerates types and runs the SQL tests (needs `supabase start`).
    "check:db": "npm run types:check && bash supabase/tests/run.sh"
  },
  "engines": { "node": ">=22.12" }
}
```

CI (`.github/workflows/ci.yml`, Node 24) has **two jobs**, because they need
different things:

| Job | Runs | Needs |
| --- | --- | --- |
| `verify` | `npm ci` → `npm run check` | nothing (lint, type-check and build only) |
| `database` | `supabase/setup-cli` → `supabase db start` → `supabase db reset` → `npm run check:db` | Docker only — **no remote secrets** |

The `database` job is what makes R19 real: it applies every migration to a fresh
local Postgres, regenerates `database.ts`, and fails if the committed file
differs. It then runs the RLS assertions of §7.4 against that same database.

Splitting the jobs means a contributor's laptop without Docker still gets the
fast gate, and a schema change cannot land without the database gate.

There is no `npx tsc --noEmit` step (R20) — it would type-check nothing and pass.

### 7.2–7.3 Unit and page tests — removed

The Vitest + Testing Library suites (unit tests for `src/lib`, component tests,
and the React Testing Library page tests with a mocked Supabase client) were
deleted on 2026-12-05 to keep the repo lean. `src/test/`, `vitest.config.ts` and
the `test` script are gone, and `npm run check` is now `oxlint` + `tsc -b` +
`vite build`. Anything a removed test used to guard (relative-time formatting,
grade mapping, maps URLs, slug shape, badge thresholds, `wrangler.jsonc`,
the 16px touch rule, the viewport meta and the AA contrast tokens) is now
reviewed by hand in the diff.

### 7.4 SQL tests (run against a local Postgres)

The RLS matrix in §5.7 is a claim; these tests are the proof. Use a throwaway
cluster with a stubbed `auth` schema (`auth.users`, `auth.uid()` reading
`request.jwt.claim.sub`), apply every migration **twice**, then assert:

1. **Idempotency** — the second run of all three files succeeds unchanged.
2. `anon`: can `select` crags/sectors/routes/`crag_alerts`; **cannot** select
   `reports` or `audit_log`; cannot insert anything; `crag_alerts` exposes
   exactly `id, crag_id, route_id, type, created_at`; can `execute
   shared_profile()` for a **public** handle (payload has no user id) and gets
   `null` for a private or unknown one.
3. `climber`: an INSERT into `crags` raises; an **UPDATE raises no error but
   touches 0 rows** — RLS `USING` filters silently, so assert the *value is
   unchanged*, never the absence of an error (this is how a security test lies).
   Also cannot `set_role`, sees 0 `audit_log` rows; **can** `verify_crag` (the
   badge timestamp moves) and a second call the same day inserts no second
   verification row.
4. `steward`: can insert a crag, update `status`, archive it; **cannot** change
   `slug` (trigger raises); can delete a route; can `resolve_report`; can edit
   another climber's `display_name` / `username` / `visibility` but **cannot**
   change `role` with a direct UPDATE (`set_role()` only); can `set_role` for
   someone else but not demote themselves.
5. **Constraints** — duplicate sector name in one crag fails; the same name in a
   *different* crag succeeds; a second open report of the same type on the same
   route fails; a resolved report with a null `resolved_at` fails; a report whose
   `route_id` belongs to another crag fails.
6. **Audit** — every content write lands in `audit_log` with the acting user;
   a write performed with no JWT (simulating the SQL editor) records
   `actor IS NULL`, which is the drift signal from §2.1.

> **PostgreSQL 15+ note.** `crag_summary` uses `security_invoker = true`, which
> PG14 does not accept. On a PG14 laptop, run the SQL tests with that one clause
> stripped (`sed 's/ with (security_invoker = true)//'`); on Supabase (15/17) it
> applies as written. Record this in the test file header so nobody "fixes" the
> view by removing the option.

---

## 8. Deploy & Auth Configuration

### 8.1 Cloudflare Workers (static assets)

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node version | 24 (env `NODE_VERSION=24`) |
| Env vars | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — for **Production *and* Preview** |

SPA routing is configured in `wrangler.jsonc`:

```jsonc
{
  "name": "cragph",
  "compatibility_date": "2026-12-05",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  }
}
```

`not_found_handling` serves `index.html` for any navigation request that does not
match a real asset, so refreshing `/crags/wawa-dam` returns the SPA instead of a
404. Do **not** add a `/* /index.html 200` rule to `_redirects`: Workers static
assets normalize `index.html` to `/` (`html_handling: auto-trailing-slash`), so
the rule re-triggers itself and Cloudflare rejects the deploy with
`Invalid _redirects configuration … Infinite loop detected` (code `100324`).
There is no test guarding this config any more (§7.2), so this class of breakage
only appears after deploy.

### 8.2 Supabase project

1. Create the project (free tier), then apply migrations from the repo only:

   ```bash
   npx supabase@latest login
   npx supabase@latest link --project-ref <ref>
   npx supabase@latest db push --include-all --remote
   npx supabase@latest migration list --remote     # local == remote
   npx supabase@latest db diff --linked            # "No schema changes found"
   ```

2. **Auth → URL Configuration**: Site URL = the production origin
   (`https://cragph.app`); Redirect URLs = that origin **plus**
   `http://localhost:5173`.

3. **Auth → Providers → Google**: enable, and paste the Client ID / Secret from
   Google Cloud. In Google Cloud the authorized redirect URI is
   `https://<project-ref>.supabase.co/auth/v1/callback` — **not** your app URL.
   This is the most common OAuth misconfiguration; the app's callback is handled
   by `detectSessionInUrl` in the Supabase client.

4. **Settings → API Keys**: copy the Project URL and the **publishable** key
   (`sb_publishable_…`) into the Cloudflare env vars. An `sb_secret_…` /
   `service_role` key must never reach the bundle (R23, §3.1).

5. **Bootstrap the first steward**: sign in once, then push
   `20261201000200_bootstrap_steward.sql` with your email filled in (§5.9).
   Every subsequent role change is `/steward → People`.

### 8.3 Post-deploy smoke test (5 minutes, every release)

1. Signed out: `/` lists both crags; a card opens; the alert banner appears if a
   report exists and shows **type + age only**.
2. Signed out: `/steward` redirects to `/login`.
3. Signed in as a climber: "Confirm info" moves the badge to "Verified just
   now"; a second tap does not error.
4. Signed in as a climber: `/steward` redirects to `/`; a hand-crafted
   `insert into crags` from the browser console is refused by RLS.
5. Signed in as a steward: edit a crag's fees, delete a route, resolve a report,
   promote a second steward — then check `/steward?tab=audit` shows all four
   actions with your name.
6. Hard-refresh a deep link (`/crags/wawa-dam`) — Cloudflare serves the SPA.
7. `db diff --linked` still prints "No schema changes found" after the smoke test
   (i.e. nothing was fixed in the dashboard).

### 8.4 Social previews (explicit v1 decision)

A static SPA rewrites every path to one `index.html`, so `/crags/wawa-dam` shares
as the generic site card. v1 accepts that: the copy carries the value ("Wawa Dam
beta — access, fees, 10 routes"), not the image.

If per-crag previews become necessary, the options — in order of cost — are a
Cloudflare Worker that injects `og:` tags per slug, a build-time
prerender of `/crags/*`, or a small edge worker. **Do not** "fix" it by moving to
SSR: that would replace the whole stack for one meta tag.

---

## 9. Execution Checklist

**Step 1 — Bootstrap**

1. `npm create vite@latest . -- --template react-ts`
2. `npm i tailwindcss @tailwindcss/vite react-router @supabase/supabase-js lucide-react`
3. `npm i -D oxlint typescript`
4. `vite.config.ts`: `plugins: [react(), tailwindcss()]`.
5. `tsconfig.app.json`: `"strict": true`, `"noUncheckedIndexedAccess": true`.
6. `wrangler.jsonc`, `.env.example`, `.github/workflows/ci.yml`.

**Step 2 — Database**

1. Write the three migration files exactly as in §5. **No dashboard DDL, ever.**
2. `db push --include-all --remote`; then `migration list --remote` (R4).
3. `npm run types` to generate `src/types/database.ts`.
4. Fill in your email in the bootstrap migration and push again (§5.9).

**Step 3 — Auth & guards**

1. `hooks/useAuth.tsx`: `getSession()` + `onAuthStateChange()`; fetch the
   `profiles` row for `role`; `signInWithGoogle()`, `signOut()`.
2. `components/ProtectedRoute.tsx`: `RequireAuth`, `RequireSteward` — while
   `loading`, render a skeleton, never a redirect flash.
3. `lib/supabase.ts` with `isSupabaseConfigured` + the setup screen (§6.6).

**Step 4 — Read side**

1. `lib/freshness.ts`, `lib/date.ts`, `lib/grades.ts`, `lib/maps.ts`,
   `lib/slug.ts` — each with its test written alongside, not later.
2. `components/ui.tsx`, `StatusBadge`, `VerifiedBadge`, `ConfirmButton`.
3. `CragListPage` (summary view), `CragDetailPage` (tabs, table, freshness bar),
   `AlertBanner`, `ReportModal`, `NotFoundPage`.

**Step 5 — Steward console**

Build the five tabs of §6.4 in this order: Reports → Crags → Sectors & routes →
People → Audit. A tab is done when its row in the §6.5 matrix works with one
request per action and no SQL anywhere.

**Step 6 — Verify**

```bash
npm run check                                  # lint → test → build (no database)
npm run check:db                               # types drift + §7.4 RLS tests (needs `supabase start`)
npx supabase@latest migration list --remote    # local == remote
npx supabase@latest db diff --linked           # no drift
```

Then run the SQL tests of §7.4 and the smoke test of §8.3.

---

## 10. Definition of Done

- [ ] Both CI jobs are green on Node 24: `verify` (no secrets) and `database`
      (Docker only, applies migrations + regenerates types + runs the RLS tests).
- [ ] A fresh Supabase project can be raised **from this repo alone** —
      `db push` then `npm run types`, nothing else. This is the R1 test.
- [ ] `migration list --remote` matches and `db diff --linked` is empty.
- [ ] Running the migrations twice changes nothing (R3).
- [ ] The §5.7 RLS matrix passes as `anon`, `climber` and `steward` (§7.4).
- [ ] `audit_log` records every content write with an actor; a write with no JWT
      shows as "outside the app".
- [ ] A steward can perform **every** row of §6.5 in the app — no SQL, no
      dashboard.
- [ ] Signed out, a crag page shows the alert's type + age and **never** the
      message or the reporter.
- [ ] `crags.slug` cannot be changed (the trigger raises), and an archived crag
      still resolves at its URL.
- [ ] Deep links survive a hard refresh on Cloudflare Workers.
- [ ] No `tsc --noEmit` anywhere; `strict` is on; types are generated and CI
      fails on drift.
- [ ] iOS: focusing the search field does not zoom the page; pinch-zoom works.
- [ ] Light and dark both pass the contrast assertions.

