import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { AscentModal } from '../components/AscentModal'
import { RouteTable, type RouteTableRow } from '../components/RouteTable'
import { SeasonalityChart } from '../components/SeasonalityChart'
import { StatusBadge } from '../components/StatusBadge'
import { TopologyMock } from '../components/TopologyMock'
import { VerifiedBadge } from '../components/VerifiedBadge'
import {
  Button,
  Card,
  EmptyState,
  ErrorNotice,
  Skeleton,
} from '../components/ui'
import { useAscents } from '../hooks/useAscents'
import { useAuth } from '../hooks/useAuth'
import { useCrag } from '../hooks/useCrag'
import {
  readGradeSystem,
  writeGradeSystem,
  type GradeSystem,
} from '../lib/grades'
import NotFoundPage from './NotFoundPage'

function SectorSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading sector">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-72 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

export default function SectorPage() {
  const { slug, sectorId } = useParams<{
    slug: string
    sectorId: string
  }>()
  const { crag, sectors, routes, loading, error, notFound, reload } =
    useCrag(slug)
  const { session } = useAuth()
  const [gradeSystem, setGradeSystem] = useState<GradeSystem>(() =>
    readGradeSystem(),
  )
  const [loggingRoute, setLoggingRoute] = useState<RouteTableRow | null>(null)

  const sectorRouteIds = routes
    .filter((route) => route.sector_id === sectorId)
    .map((route) => route.id)
  const { counts, ascentsByRoute, monthly, logAscent } = useAscents({
    routeIds: sectorRouteIds,
    sectorId,
  })

  if (loading) return <SectorSkeleton />
  if (error) {
    return (
      <div className="space-y-3">
        <ErrorNotice message={error} />
        <Button onClick={() => void reload()}>Try again</Button>
      </div>
    )
  }
  if (notFound || !crag) return <NotFoundPage />

  const sector = sectors.find((candidate) => candidate.id === sectorId)
  if (!sector) return <NotFoundPage />

  const sectorRoutes = routes
    .filter((route) => route.sector_id === sector.id)
    .sort(
      (a, b) => a.order_index - b.order_index || a.name.localeCompare(b.name),
    )

  const chooseGradeSystem = (system: GradeSystem) => {
    setGradeSystem(system)
    writeGradeSystem(system)
  }

  return (
    <article className="space-y-5">
      <div>
        <Link
          to={`/crags/${crag.slug}`}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-sky-700 hover:underline"
        >
          ← {crag.name}
        </Link>

        <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <h1 className="text-3xl font-black tracking-tight">
              {sector.name}
            </h1>
            <p className="text-sm text-zinc-600">
              {crag.name} · {crag.region} · {crag.province}
            </p>
            <div className="flex flex-wrap gap-2">
              <StatusBadge status={crag.status} />
              <VerifiedBadge lastVerifiedAt={crag.last_verified_at} />
              {sector.max_height_m !== null && (
                <span className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-700">
                  up to {sector.max_height_m} m
                </span>
              )}
            </div>
          </div>

          <Link
            to={`/crags/${crag.slug}`}
            className="inline-flex min-h-11 items-center rounded-lg border border-zinc-300 px-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
          >
            All sectors
          </Link>
        </div>
      </div>

      <TopologyMock sectorName={sector.name} />

      <Card>
        <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-500">
          Approach
        </h2>
        <dl className="mt-2 grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-zinc-500">Time</dt>
            <dd className="text-sm font-medium text-zinc-900">
              {sector.approach_minutes === null
                ? 'Not recorded'
                : `${sector.approach_minutes} min`}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Aspect</dt>
            <dd className="text-sm font-medium text-zinc-900">
              {sector.aspect ?? 'Not recorded'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Rain</dt>
            <dd className="text-sm font-medium text-zinc-900">
              {sector.rain_behavior ?? 'Not recorded'}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-sm text-zinc-600">
          {sector.approach_notes ?? 'No approach notes yet.'}
        </p>
      </Card>

      <SeasonalityChart months={monthly} sectorName={sector.name} />

      {sector.notes && (
        <Card>
          <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-500">
            Sector notes
          </h2>
          <p className="mt-1 text-sm text-zinc-700">{sector.notes}</p>
        </Card>
      )}

      <section className="space-y-3" aria-label="Sector routes">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">
            Routes in {sector.name} ({sectorRoutes.length})
          </h2>
          <div className="flex items-center gap-2">
            <span
              id="sector-grade-label"
              className="text-sm font-medium text-zinc-700"
            >
              Grades
            </span>
            <div
              role="group"
              aria-labelledby="sector-grade-label"
              className="inline-flex rounded-lg border border-zinc-300 bg-zinc-100 p-0.5"
            >
              <button
                type="button"
                aria-pressed={gradeSystem === 'yds'}
                onClick={() => chooseGradeSystem('yds')}
                className={`min-h-11 rounded-md px-3 text-sm font-semibold ${
                  gradeSystem === 'yds'
                    ? 'bg-zinc-900 text-zinc-50'
                    : 'text-zinc-700'
                }`}
              >
                YDS
              </button>
              <button
                type="button"
                aria-pressed={gradeSystem === 'french'}
                onClick={() => chooseGradeSystem('french')}
                className={`min-h-11 rounded-md px-3 text-sm font-semibold ${
                  gradeSystem === 'french'
                    ? 'bg-zinc-900 text-zinc-50'
                    : 'text-zinc-700'
                }`}
              >
                French
              </button>
            </div>
          </div>
        </div>

        {sectorRoutes.length === 0 ? (
          <EmptyState title="No indexed routes in this sector yet">
            An admin can add the first route for this wall.
          </EmptyState>
        ) : (
          <RouteTable
            routes={sectorRoutes}
            gradeSystem={gradeSystem}
            ascentCounts={counts}
            ascentsByRoute={ascentsByRoute}
            onLogAscent={session ? setLoggingRoute : undefined}
          />
        )}
      </section>

      <AscentModal
        route={loggingRoute}
        onClose={() => setLoggingRoute(null)}
        onSubmit={logAscent}
      />
    </article>
  )
}
