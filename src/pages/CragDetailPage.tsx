import { useState } from 'react'
import { ExternalLink, MapPin } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { AlertBanner, type AlertItem } from '../components/AlertBanner'
import { MockCragImage } from '../components/MockCragImage'
import { ReportModal } from '../components/ReportModal'
import { SectorTable } from '../components/SectorTable'
import { StatusBadge } from '../components/StatusBadge'
import { VerifiedBadge } from '../components/VerifiedBadge'
import { Button, Card, EmptyState, ErrorNotice, Skeleton } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { useCrag } from '../hooks/useCrag'
import { googleMapsSearchUrl } from '../lib/maps'
import { supabase } from '../lib/supabase'
import NotFoundPage from './NotFoundPage'

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading crag">
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-40 w-full sm:h-60" />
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
            {(crag.grade_range || routes.length > 0) && (
              <p className="text-sm text-zinc-600">
                {crag.grade_range}
                {crag.grade_range && routes.length > 0 ? ' · ' : ''}
                {routes.length > 0 ? `${routes.length} routes` : ''}
              </p>
            )}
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

      <figure className="space-y-1">
        <MockCragImage
          name={crag.name}
          className="h-40 w-full rounded-xl border border-zinc-200 sm:h-60"
        />
        <figcaption className="text-xs text-zinc-500">
          Photo preview (mock) — photo uploads are out of scope for v1.
        </figcaption>
      </figure>

      {crag.archived_at && (
        <p
          role="status"
          className="rounded-xl border border-zinc-300 bg-zinc-100 p-3 text-sm font-medium text-zinc-700"
        >
          This crag is archived. Its history stays here, but it is hidden from
          the crag list and admins are no longer updating it.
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

      <section className="space-y-3" aria-label="Sectors">
        <div className="space-y-2">
          <h2 className="text-xl font-bold">
            Sectors ({sectors.length})
          </h2>
        </div>

        {sectors.length === 0 ? (
          <EmptyState title="No sectors yet">
            An admin can add the first sector for this crag.
          </EmptyState>
        ) : (
          <SectorTable
            sectors={sectors}
            routes={routes}
            cragSlug={crag.slug}
          />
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
