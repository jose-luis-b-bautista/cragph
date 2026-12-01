import { useState } from 'react'
import { ExternalLink, MapPin } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { AlertBanner, type AlertItem } from '../components/AlertBanner'
import { ReportModal } from '../components/ReportModal'
import { StatusBadge } from '../components/StatusBadge'
import { VerifiedBadge } from '../components/VerifiedBadge'
import {
  Button,
  Card,
  EmptyState,
  ErrorNotice,
  Field,
  Select,
  Skeleton,
} from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { useCrag } from '../hooks/useCrag'
import {
  displayGrade,
  readGradeSystem,
  writeGradeSystem,
  type GradeSystem,
} from '../lib/grades'
import { googleMapsSearchUrl } from '../lib/maps'
import { supabase } from '../lib/supabase'
import type { Database } from '../types/database'
import NotFoundPage from './NotFoundPage'

type RouteStyle = Database['public']['Enums']['route_style']

const STYLE_LABELS: Record<RouteStyle, string> = {
  sport: 'Sport',
  boulder: 'Boulder',
  trad: 'Trad',
  dws: 'DWS',
  top_rope: 'Top rope',
}

const STYLE_FILTERS: RouteStyle[] = ['sport', 'boulder', 'trad', 'dws']

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading crag">
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-5 w-1/2" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
      <Skeleton className="h-48 w-full" />
    </div>
  )
}

function tabClass(active: boolean): string {
  return [
    'min-h-11 whitespace-nowrap rounded-lg border px-3 text-sm font-semibold',
    active
      ? 'border-zinc-900 bg-zinc-900 text-zinc-50'
      : 'border-zinc-300 bg-zinc-100 text-zinc-700 hover:bg-zinc-200',
  ].join(' ')
}

export default function CragDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { crag, sectors, routes, alerts, reports, loading, error, notFound, reload } =
    useCrag(slug)
  const { session } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [reportOpen, setReportOpen] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [gradeSystem, setGradeSystem] = useState<GradeSystem>(() =>
    readGradeSystem(),
  )
  const [styleFilter, setStyleFilter] = useState<'all' | RouteStyle>('all')

  if (loading) return <DetailSkeleton />
  if (error) {
    return (
      <div className="space-y-3">
        <ErrorNotice message={error} />
        <Button onClick={() => void reload()}>Try again</Button>
      </div>
    )
  }
  if (notFound || !crag) return <NotFoundPage />

  const params = new URLSearchParams(location.search)
  const selectedSector = params.get('sector') ?? 'all'
  const sectorNames = new Map(sectors.map((sector) => [sector.id, sector.name]))
  const openReports = reports.filter((report) => !report.is_resolved)

  // Signed in reads `reports` (message + author); signed out reads the
  // anonymised `crag_alerts` view (type + age only). Never both.
  const alertItems: AlertItem[] = session
    ? openReports.map((report) => ({
        id: report.id,
        type: report.type,
        created_at: report.created_at,
        message: report.message,
        reporter_name: report.author_name,
      }))
    : alerts.map((alert) => ({
        id: alert.id,
        type: alert.type,
        created_at: alert.created_at,
      }))

  const visibleRoutes = routes.filter((route) => {
    const inSector = selectedSector === 'all' || route.sector_id === selectedSector
    const inStyle = styleFilter === 'all' || route.style === styleFilter
    return inSector && inStyle
  })

  const selectSector = (sectorId: string) => {
    const next = new URLSearchParams(location.search)
    if (sectorId === 'all') next.delete('sector')
    else next.set('sector', sectorId)
    const search = next.toString()
    navigate(`/crags/${crag.slug}${search ? `?${search}` : ''}`)
  }

  const chooseGradeSystem = (system: GradeSystem) => {
    setGradeSystem(system)
    writeGradeSystem(system)
  }

  const handleVerify = async () => {
    if (!session) {
      navigate(
        `/login?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`,
      )
      return
    }

    setVerifying(true)
    setActionError(null)
    setActionMessage(null)
    const { error: verifyError } = await supabase.rpc('verify_crag', {
      p_slug: crag.slug,
    })
    setVerifying(false)

    if (verifyError) {
      setActionError(verifyError.message)
      return
    }
    setActionMessage('Thanks — the badge now shows your confirmation.')
    await reload()
  }

  const handleFlag = () => {
    if (!session) {
      navigate(
        `/login?next=${encodeURIComponent(`${location.pathname}${location.search}`)}`,
      )
      return
    }
    setReportOpen(true)
  }

  return (
    <article className="space-y-5">
      <div>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-sky-700 hover:underline"
        >
          ← All crags
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <h1 className="text-3xl font-black tracking-tight">{crag.name}</h1>
            <p className="inline-flex items-center gap-1 text-sm text-zinc-600">
              <MapPin aria-hidden="true" className="size-4" />
              {crag.region} · {crag.province}
            </p>
            <div className="flex flex-wrap gap-2">
              <StatusBadge status={crag.status} />
              <VerifiedBadge lastVerifiedAt={crag.last_verified_at} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => void handleVerify()}
              disabled={verifying}
            >
              {verifying
                ? 'Confirming…'
                : 'Confirm info is still accurate'}
            </Button>
            <Button onClick={handleFlag}>Flag issue</Button>
          </div>
        </div>
      </div>

      {crag.archived_at && (
        <p
          role="status"
          className="rounded-xl border border-zinc-300 bg-zinc-100 p-3 text-sm font-medium text-zinc-700"
        >
          This crag is archived. Its history stays here, but it is hidden from
          the crag list and stewards are no longer updating it.
        </p>
      )}

      {actionError && <ErrorNotice message={actionError} />}
      {actionMessage && (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800"
        >
          {actionMessage}
        </p>
      )}

      <AlertBanner items={alertItems} signedIn={Boolean(session)} />

      <section aria-label="Logistics" className="grid gap-3 sm:grid-cols-2">
        <Card>
          <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-500">
            Access rules
          </h2>
          <p className="mt-1 whitespace-pre-line text-sm text-zinc-700">
            {crag.access_notes ?? '—'}
          </p>
        </Card>
        <Card>
          <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-500">
            Fees
          </h2>
          <p className="mt-1 whitespace-pre-line text-sm text-zinc-700">
            {crag.fees_info ?? '—'}
          </p>
        </Card>
        <Card>
          <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-500">
            Mandatory guide
          </h2>
          <p className="mt-1 whitespace-pre-line text-sm text-zinc-700">
            {crag.guide_info ?? '—'}
          </p>
        </Card>
        <Card>
          <h2 className="text-xs font-bold uppercase tracking-wide text-zinc-500">
            GPS
          </h2>
          <dl className="mt-1 space-y-2 text-sm text-zinc-700">
            <div>
              <dt className="text-xs text-zinc-500">Parking</dt>
              <dd>
                {crag.gps_parking ? (
                  <a
                    href={googleMapsSearchUrl(crag.gps_parking)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 font-medium text-sky-700 hover:underline"
                  >
                    {crag.gps_parking}
                    <ExternalLink aria-hidden="true" className="size-3.5" />
                  </a>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Crag base</dt>
              <dd>
                {crag.gps_base ? (
                  <a
                    href={googleMapsSearchUrl(crag.gps_base)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 font-medium text-sky-700 hover:underline"
                  >
                    {crag.gps_base}
                    <ExternalLink aria-hidden="true" className="size-3.5" />
                  </a>
                ) : (
                  '—'
                )}
              </dd>
            </div>
          </dl>
        </Card>
      </section>

      <section className="space-y-3" aria-label="Routes">
        <div
          role="tablist"
          aria-label="Sectors"
          className="flex gap-1 overflow-x-auto pb-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedSector === 'all'}
            className={tabClass(selectedSector === 'all')}
            onClick={() => selectSector('all')}
          >
            All sectors
          </button>
          {sectors.map((sector) => (
            <button
              key={sector.id}
              type="button"
              role="tab"
              aria-selected={selectedSector === sector.id}
              className={tabClass(selectedSector === sector.id)}
              onClick={() => selectSector(sector.id)}
            >
              {sector.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <Field label="Style" htmlFor="style-filter" className="w-44">
            <Select
              id="style-filter"
              value={styleFilter}
              onChange={(event) =>
                setStyleFilter(event.target.value as 'all' | RouteStyle)
              }
              options={[
                { value: 'all', label: 'All styles' },
                ...STYLE_FILTERS.map((style) => ({
                  value: style,
                  label: STYLE_LABELS[style],
                })),
              ]}
            />
          </Field>

          <div className="ml-auto flex items-center gap-2">
            <span id="grade-label" className="text-sm font-medium text-zinc-700">
              Grades
            </span>
            <div
              role="group"
              aria-labelledby="grade-label"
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

        {visibleRoutes.length === 0 ? (
          <EmptyState
            title={
              routes.length === 0
                ? selectedSector === 'all'
                  ? 'No routes yet'
                  : 'No routes in this sector yet'
                : 'No routes match this filter'
            }
          >
            {routes.length === 0
              ? 'A steward can add the first route for this wall.'
              : 'Try another style or sector.'}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-100">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-zinc-100 text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th scope="col" className="px-3 py-2">#</th>
                  <th scope="col" className="px-3 py-2">Name</th>
                  <th scope="col" className="px-3 py-2">Grade</th>
                  <th scope="col" className="px-3 py-2">Style</th>
                  <th scope="col" className="px-3 py-2">Height</th>
                  <th scope="col" className="px-3 py-2">Draws</th>
                  <th scope="col" className="px-3 py-2">Anchor / Bolts</th>
                  <th scope="col" className="px-3 py-2">Beta / FA</th>
                </tr>
              </thead>
              <tbody>
                {visibleRoutes.map((route, index) => {
                  const anchor =
                    [route.anchor_type, route.bolt_material]
                      .filter(Boolean)
                      .join(' · ') || '—'
                  const beta =
                    [route.description, route.fa_info]
                      .filter(Boolean)
                      .join(' · ') || '—'
                  return (
                    <tr key={route.id} className="border-t border-zinc-200">
                      <td className="px-3 py-2 text-zinc-500">{index + 1}</td>
                      <td className="px-3 py-2">
                        <span className="font-medium text-zinc-900">
                          {route.name}
                        </span>
                        {selectedSector === 'all' && (
                          <span className="block text-xs text-zinc-500">
                            {sectorNames.get(route.sector_id)}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-semibold">
                        {displayGrade(route, gradeSystem)}
                      </td>
                      <td className="px-3 py-2">{STYLE_LABELS[route.style]}</td>
                      <td className="px-3 py-2">
                        {route.height_m === null ? '—' : `${route.height_m} m`}
                      </td>
                      <td className="px-3 py-2">{route.draws_count ?? '—'}</td>
                      <td className="px-3 py-2">{anchor}</td>
                      <td className="px-3 py-2">{beta}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        cragId={crag.id}
        routes={routes.map((route) => ({ id: route.id, name: route.name }))}
      />
    </article>
  )
}
