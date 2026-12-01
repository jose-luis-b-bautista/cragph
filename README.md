# CragPH

Mobile-first, text-and-data beta for Philippine rock climbing: crags, sectors,
routes, community freshness verification, issue reports, and a steward console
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

## Database — migrations only (R1)

```bash
npx supabase@latest start                       # local stack (Docker)
npx supabase@latest db reset                    # apply supabase/migrations
npx supabase@latest db push --include-all --remote
npx supabase@latest migration list --remote     # local == remote
npx supabase@latest db diff --linked --schema public   # "No schema changes found"
```

Never change schema in the dashboard. Data (crag text, fees, grades, roles) is
changed in the app at `/steward` (§6.4), not with SQL.

### First steward (one-time)

1. Edit `supabase/migrations/20261201000200_bootstrap_steward.sql` and replace
   `CHANGE-ME@example.com` with your Google account email.
2. Sign in once so the `profiles` row exists.
3. Push the migration again (`db push --include-all --remote`).

Every later promotion/demotion happens in `/steward → People` through
`set_role()`.

## Checks

```bash
npm run check      # oxlint + Vitest + tsc -b + vite build — no secrets
npm run check:db   # regenerate types (drift fails) + SQL/RLS tests — needs local stack
```

`npm run check:db` applies every migration **twice** and asserts the §5.7 RLS
matrix as `anon`, `climber` and `steward`. On a PostgreSQL 14 laptop, follow the
header note in `supabase/tests/run.sh`: point `CRAGPH_MIGRATIONS_DIR` at a copy
with ` with (security_invoker = true)` stripped. Supabase (PG15/17) applies the
view as written.

SQL tests can also run against a throwaway Postgres:

```bash
CRAGPH_TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres \
  bash supabase/tests/run.sh
```

## Deploy (Cloudflare Pages + Supabase)

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node | 24 (`NODE_VERSION=24`) |
| Env vars | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` for Production **and** Preview |

`public/_redirects` (`/* /index.html 200`) is asserted by
`src/deploy-config.test.ts`; without it a hard refresh on `/crags/wawa-dam` 404s.

Supabase Auth: set the Site URL to the production origin, add the production
origin **and** `http://localhost:5173` to the redirect allow-list, and use
`https://<project-ref>.supabase.co/auth/v1/callback` as the Google OAuth
callback.

## Structure at a glance

- `src/lib/` — freshness thresholds, grades, maps links, relative dates, slug
- `src/hooks/` — auth, list, crag detail, steward queries/mutations
- `src/pages/` — public list/detail, login, real 404, five-tab steward console
- `supabase/migrations/` — schema, RLS, grants, audit, views, seed, bootstrap
- `src/test/` — in-memory storage, typed fixtures, chainable mocked client
