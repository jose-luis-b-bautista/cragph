# CragPH

Mobile-first, text-and-data beta for Philippine rock climbing: crags, sectors,
routes, community freshness verification, issue reports, and an admin console
that owns every edit. MVP v1.1 — see `SPEC.md` for the full contract.

## Quick start

```bash
npm install
cp .env.example .env.local        # fill VITE_SUPABASE_URL + publishable key
npm run dev
```

Without the two `VITE_` variables the app renders a setup screen instead of
throwing (§6.6). Only the publishable (`sb_publishable_…`) / legacy anon key
belongs in the bundle — never a `service_role` / `sb_secret_…` key.

Migration `20261201000400_content_from_json.sql` replaces the starter beta with
`others.json`: Atimonan (Quezon), Igbaras / Igcabugao (Iloilo) and Cantabaco
(Cebu). Migration `20261201000500_wawa_content.sql` imports `wawa.json` —
Wawa - Montalban with 14 sectors and 81 named routes. The header has a
light/dark toggle; the choice is stored per browser (`cragph.theme`).

Route style is optional (NULL means the sport default), so the Style column on a
sector's route table only appears when that sector actually contains non-sport
styles. The crag page lists every sector in a table (routes, height, approach,
aspect, rain) with a chip to open each wall; each sector has a dedicated page at
`/crags/<slug>/sectors/<sectorId>`, which shows a mock sector topology, an
approach section (time/aspect/rain/notes), a native last-12-months seasonality
chart, the route list and a per-route mock topology. Every route count is
derived from the indexed `routes` rows — there is no separate hand-maintained
"documented" tally.

There are no image uploads (SPEC §1), so every picture is a deterministic inline
SVG. Crag cards and the crag hero use `MockCragImage` — one of four ridgelines
picked from the crag name, so a crag keeps the same picture — sector and route
rows keep their topology mocks, and `MockAvatar` draws initials on a colour
derived from the display name. Being components rather than files, they follow
the light/dark palette tokens (`fill-zinc-400`, `fill-emerald-300`, …) and cost
no extra requests.

Logged-in climbers can log an ascent from any route row. Ascents are stamped
with the signed-in user and date; public visitors see only the count, while
signed-in climbers can expand the count to see who logged each ascent. Repeated
same-day logs for the same route are deduped. This deliberately overrides the
original v1 “no ascent tick-logs” exclusion.

Signed-in climbers manage their identity at `/profile` (linked from the
**Profile** nav item and the signed-in `/login` card): display name, an optional
`username` (`a-z0-9_`, 3–24 chars, normalised before the write) and
`visibility` (`private` by default). Those three columns are the only
`profiles` columns a climber may write — the column grant and RLS both enforce
it — and the row is re-read afterwards so the header and author names update
immediately. `profiles.is_admin` is a stored generated column
(`role = 'admin'`) so the client reads a boolean field instead of re-deriving
the role; it cannot drift, because `role` itself only changes through
`set_role()`.

A public profile is readable **without an account** at `/u/<username>`. The page
calls `shared_profile()`, a `security definer` function that returns a
hand-built allow-list (handle, display name, join date, ascent count, 100 most
recent ascents) and `null` for both an unknown handle and a private profile, so
a share link cannot probe for accounts. `ascents` itself stays signed-in only;
this function is the single `anon` execute grant in the schema.

The admin console's **People** tab can also edit any climber's display name,
username and visibility (not just promote them). That write is an ordinary
`profiles` UPDATE guarded by the `profiles_update_admin` policy; `role` is not
in the column grant, so editing a name can never promote anyone. A 0-row update
(RLS refused it) is reported in the UI rather than shown as a success.

Migration `20261201000300_rename_steward_to_admin.sql` moves the privileged role
to `admin` (`is_admin()`, `/admin`). It retains the legacy enum label only so
the already-applied bootstrap migration stays re-runnable, and converts every
legacy profile row to `admin`.

## Database — migrations only (R1)

```bash
npx supabase@latest start                       # local stack (Docker)
npx supabase@latest db reset                    # apply supabase/migrations
npx supabase@latest db push --include-all --remote
npx supabase@latest migration list --remote     # local == remote
npx supabase@latest db diff --remote --schema public   # "No schema changes found"
```

Never change schema in the dashboard. Data (crag text, fees, grades, roles) is
changed in the app at `/admin` (§6.4), not with SQL.

### First admin (one-time)

1. Edit `supabase/migrations/20261201000200_bootstrap_steward.sql` and replace
   `CHANGE-ME@example.com` with the email address you will sign in with.
2. Push the migrations.
3. Sign in once so the `profiles` row exists.
4. If the bootstrap UPDATE matched zero rows (there was no profile yet), add the
   same `update … set role = 'admin' …` statement as a new migration and push
   it. Migration versions are tracked, so an edited file that was already
   applied will not run again.

Every later promotion/demotion happens in `/admin → People` through
`set_role()`.

## Checks

```bash
npm run check      # oxlint + tsc -b + vite build — no secrets
npm run check:db   # regenerate types (drift fails) + SQL/RLS tests — needs local stack
```

`npm run check:db` applies every migration **twice** and asserts the §5.7 RLS
matrix as `anon`, `climber` and `admin`. On a PostgreSQL 14 laptop, follow the
header note in `supabase/tests/run.sh`: point `CRAGPH_MIGRATIONS_DIR` at a copy
with ` with (security_invoker = true)` stripped. Supabase (PG15/17) applies the
view as written.

SQL tests can also run against a throwaway Postgres:

```bash
CRAGPH_TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres \
  bash supabase/tests/run.sh
```

## Deploy (Cloudflare Workers + Supabase)

The SPA ships as a Worker with static assets (Cloudflare's current replacement for
a static Pages project). `wrangler.jsonc` is the source of truth.

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Assets directory | `dist` (`assets.directory`) |
| SPA fallback | `assets.not_found_handling = "single-page-application"` |
| Node | 24 (`NODE_VERSION=24`) |
| Env vars | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` for Production **and** Preview |

`not_found_handling` serves `index.html` for any navigation request that does not
match a real asset, so a hard refresh on `/crags/atimonan` returns the SPA. Do
**not** add a `/* /index.html 200` rule to `_redirects`: under Workers static
assets `index.html` is normalized to `/` (`html_handling: auto-trailing-slash`),
so the rule re-triggers itself and the deploy fails with
`Invalid _redirects configuration … Infinite loop detected` (code `100324`).

Supabase Auth: **Email/password is the only provider.** In Authentication →
Providers, keep Email enabled and disable Google and every other social
provider. Set the Site URL to the production origin and add the production
origin **and** `http://localhost:5173` to the redirect allow-list. Email
confirmation is optional; if enabled, sign-up tells the user to check their
inbox before signing in. No Google Cloud/OAuth setup is needed.

## Structure at a glance

- `src/lib/` — freshness thresholds, grades, maps links, relative dates, slug,
  mock-image seeds
- `src/hooks/` — auth, list, crag detail, ascents, admin queries/mutations
- `src/pages/` — public list/detail, per-sector topology page, login, profile
  (display name), real 404, five-tab admin console
- `supabase/migrations/` — schema, RLS, grants, audit, views, seed, bootstrap
