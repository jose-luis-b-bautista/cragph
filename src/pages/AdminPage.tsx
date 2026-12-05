import { useMemo, useState } from 'react'
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ConfirmButton } from '../components/ConfirmButton'
import { MockCragImage } from '../components/MockCragImage'
import { SortableHeader } from '../components/SortableHeader'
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
  TextArea,
  TextInput,
  Toast,
} from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { useTableSort } from '../hooks/useTableSort'
import {
  useAdmin,
  type AuditRow,
  type CragInput,
  type CragRow,
  type CragStatus,
  type MoveDirection,
  type PersonInput,
  type ProfileRow,
  type ReportType,
  type RouteInput,
  type RouteRow,
  type RouteStyle,
  type SectorInput,
  type SectorRow,
  type UserRole,
} from '../hooks/useAdmin'
import type { ReportWithAuthor } from '../hooks/useCrag'
import { formatDate, formatRelativeTime } from '../lib/date'
import { isValidSlug, slugify } from '../lib/slug'
import { normaliseUsername, profileSharePath } from '../lib/username'

type TabKey = 'reports' | 'crags' | 'content' | 'people' | 'audit'

const TABS: ReadonlyArray<{ key: TabKey; label: string }> = [
  { key: 'reports', label: 'Reports' },
  { key: 'crags', label: 'Crags' },
  { key: 'content', label: 'Sectors & routes' },
  { key: 'people', label: 'People' },
  { key: 'audit', label: 'Audit' },
]

const CRAG_STATUS_OPTIONS: ReadonlyArray<{ value: CragStatus; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'guide_required', label: 'Guide required' },
  { value: 'closed', label: 'Closed' },
  { value: 'wet', label: 'Wet' },
]

const REPORT_TYPE_LABEL: Record<ReportType, string> = {
  bad_bolt: 'Bad bolt',
  access_change: 'Access change',
  beta_fix: 'Beta fix',
}

const REPORT_TYPE_OPTIONS = (
  Object.keys(REPORT_TYPE_LABEL) as ReportType[]
).map((value) => ({ value, label: REPORT_TYPE_LABEL[value] }))

const STYLE_OPTIONS: ReadonlyArray<{ value: RouteStyle; label: string }> = [
  { value: 'sport', label: 'Sport' },
  { value: 'boulder', label: 'Boulder' },
  { value: 'trad', label: 'Trad' },
  { value: 'dws', label: 'DWS' },
  { value: 'top_rope', label: 'Top rope' },
]

function textOrNull(value: string): string | null {
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function numberOrNull(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed.length === 0) return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : null
}

function normalizeTab(value: string | null): TabKey {
  return TABS.some((tab) => tab.key === value) ? (value as TabKey) : 'reports'
}

function reportTypeBadgeClass(type: ReportType): string {
  if (type === 'bad_bolt') return 'border-rose-200 bg-rose-100 text-rose-800'
  if (type === 'access_change')
    return 'border-amber-200 bg-amber-100 text-amber-800'
  return 'border-sky-200 bg-sky-100 text-sky-800'
}

export default function AdminPage() {
  const data = useAdmin()
  const { session } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [actionError, setActionError] = useState<string | null>(null)
  const [toasts, setToasts] = useState<Array<{ id: number; message: string }>>([])

  const pushToast = (message: string) => {
    const id = Date.now()
    setToasts((prev) => [...prev, { id, message }])
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3000)
  }

  const params = new URLSearchParams(location.search)
  const tab = normalizeTab(params.get('tab'))
  const cragSlug = params.get('crag') ?? ''

  const goToTab = (next: TabKey, nextCrag?: string) => {
    const search = new URLSearchParams()
    search.set('tab', next)
    if (next === 'content') {
      const slug = nextCrag || cragSlug || data.crags[0]?.slug
      if (slug) search.set('crag', slug)
    }
    navigate(`/admin?${search.toString()}`)
  }

  const run = async (action: () => Promise<string | null>) => {
    setActionError(null)
    const message = await action()
    if (message) setActionError(message)
    else pushToast('Saved.')
  }

  const initialLoading =
    data.loading && data.crags.length === 0 && data.reports.length === 0

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl font-black tracking-tight">Admin console</h1>
      </header>

      <nav
        role="tablist"
        aria-label="Admin console"
        className="flex gap-1 overflow-x-auto border-b border-zinc-200 pb-1"
      >
        {TABS.map((item) => {
          const active = tab === item.key
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => goToTab(item.key)}
              className={`min-h-11 whitespace-nowrap rounded-t-lg px-3 text-sm font-semibold ${
                active
                  ? 'bg-zinc-900 text-zinc-50'
                  : 'text-zinc-600 hover:bg-zinc-100'
              }`}
            >
              {item.label}
            </button>
          )
        })}
      </nav>

      {actionError && <ErrorNotice message={actionError} />}

      {toasts.map((toast) => (
        <Toast key={toast.id} message={toast.message} onDismiss={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))} />
      ))}

      {data.error && <ErrorNotice message={data.error} />}

      {initialLoading ? (
        <div className="space-y-3" aria-label="Loading admin console">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : tab === 'reports' ? (
        <ReportsTab
          reports={data.reports}
          crags={data.crags}
          sectors={data.sectors}
          routes={data.routes}
          onResolve={(id, resolved) =>
            void run(() => data.resolveReport(id, resolved))
          }
        />
      ) : tab === 'crags' ? (
        <CragsTab
          crags={data.crags}
          sectors={data.sectors}
          routes={data.routes}
          onCreate={data.createCrag}
          onUpdate={data.updateCrag}
          onArchive={data.setCragArchived}
          onVerify={data.verifyCrag}
          onError={setActionError}
          onSuccess={pushToast}
        />
      ) : tab === 'content' ? (
        <ContentTab
          crags={data.crags}
          sectors={data.sectors}
          routes={data.routes}
          cragSlug={cragSlug}
          onSelectCrag={(slug) => goToTab('content', slug)}
          onCreateSector={data.createSector}
          onUpdateSector={data.updateSector}
          onDeleteSector={data.deleteSector}
          onMoveSector={data.moveSector}
          onCreateRoute={data.createRoute}
          onUpdateRoute={data.updateRoute}
          onDeleteRoute={data.deleteRoute}
          onMoveRoute={data.moveRoute}
          onError={setActionError}
          onSuccess={pushToast}
        />
      ) : tab === 'people' ? (
        <PeopleTab
          people={data.people}
          currentUserId={session?.user.id ?? ''}
          onSetRole={(userId, role) =>
            void run(() => data.setRole(userId, role))
          }
          onUpdatePerson={data.updatePerson}
          onSuccess={pushToast}
        />
      ) : (
        <AuditTab
          audit={data.audit}
          crags={data.crags}
          sectors={data.sectors}
          routes={data.routes}
        />
      )}
    </div>
  )
}

function ReportsTab({
  reports,
  crags,
  sectors,
  routes,
  onResolve,
}: {
  reports: ReportWithAuthor[]
  crags: CragRow[]
  sectors: SectorRow[]
  routes: RouteRow[]
  onResolve: (id: string, resolved: boolean) => void
}) {
  const [cragId, setCragId] = useState('all')
  const [type, setType] = useState('all')
  const [showResolved, setShowResolved] = useState(false)

  const cragNames = useMemo(
    () => new Map(crags.map((crag) => [crag.id, crag.name])),
    [crags],
  )
  const sectorNames = useMemo(
    () => new Map(sectors.map((sector) => [sector.id, sector.name])),
    [sectors],
  )
  const routeNames = useMemo(
    () => new Map(routes.map((route) => [route.id, route.name])),
    [routes],
  )
  const routeSectors = useMemo(
    () => new Map(routes.map((route) => [route.id, route.sector_id])),
    [routes],
  )

  const visible = reports.filter((report) => {
    if (!showResolved && report.is_resolved) return false
    if (cragId !== 'all' && report.crag_id !== cragId) return false
    if (type !== 'all' && report.type !== type) return false
    return true
  })

  const openCount = reports.filter((report) => !report.is_resolved).length

  return (
    <div className="space-y-3">
      <div className="grid gap-3 rounded-xl border border-zinc-200 bg-zinc-100 p-3 sm:grid-cols-3">
        <Field label="Crag" htmlFor="report-filter-crag">
          <Select
            id="report-filter-crag"
            value={cragId}
            onChange={(event) => setCragId(event.target.value)}
            options={[
              { value: 'all', label: 'All crags' },
              ...crags.map((crag) => ({ value: crag.id, label: crag.name })),
            ]}
          />
        </Field>
        <Field label="Type" htmlFor="report-filter-type">
          <Select
            id="report-filter-type"
            value={type}
            onChange={(event) => setType(event.target.value)}
            options={[{ value: 'all', label: 'All types' }, ...REPORT_TYPE_OPTIONS]}
          />
        </Field>
        <label className="flex min-h-11 items-center gap-2 self-end text-sm font-medium text-zinc-700">
          <input
            type="checkbox"
            className="size-5 rounded border-zinc-300"
            checked={showResolved}
            onChange={(event) => setShowResolved(event.target.checked)}
          />
          Show resolved
        </label>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={
            !showResolved && openCount === 0
              ? 'No open reports — the beta is current.'
              : 'No reports match these filters'
          }
        />
      ) : (
        <ul className="space-y-2">
          {visible.map((report) => {
            const routeId = report.route_id
            const sectorName = routeId
              ? sectorNames.get(routeSectors.get(routeId) ?? '')
              : undefined
            return (
              <li key={report.id}>
                <Card className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${reportTypeBadgeClass(report.type)}`}
                    >
                      {REPORT_TYPE_LABEL[report.type]}
                    </span>
                    <strong className="text-zinc-900">
                      {cragNames.get(report.crag_id) ?? 'Unknown crag'}
                    </strong>
                    {routeId && (
                      <span className="text-sm text-zinc-600">
                        {sectorName ? `${sectorName} › ` : ''}
                        {routeNames.get(routeId) ?? 'Route'}
                      </span>
                    )}
                    <span className="ml-auto text-xs text-zinc-500">
                      {formatRelativeTime(report.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-700">{report.message}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-zinc-500">
                      Reported by {report.author_name ?? 'a climber'}
                      {report.is_resolved && report.resolved_at
                        ? ` · resolved ${formatRelativeTime(report.resolved_at)}`
                        : ''}
                    </span>
                    <Button
                      variant={report.is_resolved ? 'secondary' : 'primary'}
                      onClick={() => onResolve(report.id, !report.is_resolved)}
                    >
                      {report.is_resolved ? 'Reopen' : 'Resolve'}
                    </Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}


function CragsTab({
  crags,
  sectors,
  routes,
  onCreate,
  onUpdate,
  onArchive,
  onVerify,
  onError,
  onSuccess,
}: {
  crags: CragRow[]
  sectors: SectorRow[]
  routes: RouteRow[]
  onCreate: (input: CragInput) => Promise<string | null>
  onUpdate: (id: string, input: Partial<CragInput>) => Promise<string | null>
  onArchive: (id: string, archived: boolean) => Promise<string | null>
  onVerify: (slug: string) => Promise<string | null>
  onError: (message: string | null) => void
  onSuccess: (message: string) => void
}) {
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = crags.find((crag) => crag.id === editingId) ?? null

  const getCragValue = (crag: CragRow, key: string) => {
    switch (key) {
      case 'crag':
        return crag.name
      case 'status':
        return crag.status
      case 'last_verified':
        return crag.last_verified_at
    }
    return undefined
  }

  const { sorted: sortedCrags, sortKey, direction, setSortKey } =
    useTableSort({
      data: crags,
      getValue: getCragValue,
    })

  const archive = async (id: string, archived: boolean) => {
    const message = await onArchive(id, archived)
    if (message) onError(message)
    else onSuccess('Saved.')
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">All crags ({crags.length})</h2>
        <Button
          variant="primary"
          onClick={() => {
            setCreating(true)
            setEditingId(null)
          }}
        >
          <Plus aria-hidden="true" className="size-4" />
          Create crag
        </Button>
      </div>

      {creating && (
        <CragForm
          key="create"
          mode="create"
          onCancel={() => setCreating(false)}
          onSubmit={async (input) => {
            const message = await onCreate(input)
            if (!message) {
              setCreating(false)
              onSuccess('Saved.')
            }
            return message
          }}
        />
      )}

      {editing && (
        <CragForm
          key={editing.id}
          mode="edit"
          crag={editing}
          onCancel={() => setEditingId(null)}
          onSubmit={async (input) => {
            const message = await onUpdate(editing.id, input)
            if (!message) {
              setEditingId(null)
              onSuccess('Saved.')
            }
            return message
          }}
          onVerify={async () => {
            const message = await onVerify(editing.slug)
            if (!message) onSuccess('Saved.')
            return message
          }}
        />
      )}

      {crags.length === 0 ? (
        <EmptyState title="No crags yet">
          Create the first one above — a fresh install starts here.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-100">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-zinc-100 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <SortableHeader label="Crag" column="crag" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
                <SortableHeader label="Status" column="status" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
                <SortableHeader label="Last verified" column="last_verified" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
                <th scope="col" className="px-3 py-2">Content</th>
                <th scope="col" className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedCrags.map((crag) => {
                const sectorCount = sectors.filter(
                  (sector) => sector.crag_id === crag.id,
                ).length
                const routeCount = routes.filter((route) =>
                  sectors.some(
                    (sector) =>
                      sector.id === route.sector_id && sector.crag_id === crag.id,
                  ),
                ).length
                return (
                  <tr key={crag.id} className="border-t border-zinc-200">
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <MockCragImage
                          name={crag.name}
                          className="h-10 w-14 shrink-0 rounded-md"
                        />
                        <div>
                          <span className="font-semibold text-zinc-900">
                            {crag.name}
                          </span>
                          <span className="block text-xs text-zinc-500">
                            /crags/{crag.slug}
                            {crag.archived_at ? ' · archived' : ''}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge status={crag.status} />
                    </td>
                    <td className="px-3 py-2">
                      <VerifiedBadge lastVerifiedAt={crag.last_verified_at} />
                    </td>
                    <td className="px-3 py-2 text-zinc-700">
                      {sectorCount} sectors · {routeCount} routes
                      {crag.grade_range && (
                        <span className="block text-xs text-zinc-500">
                          {crag.grade_range}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        <Button
                          variant="ghost"
                          onClick={() => {
                            setCreating(false)
                            setEditingId(crag.id)
                          }}
                        >
                          <Pencil aria-hidden="true" className="size-4" />
                          Edit
                        </Button>
                        <Link
                          to={`/crags/${crag.slug}`}
                          className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-sky-700 hover:bg-zinc-200"
                        >
                          View
                        </Link>
                        {crag.archived_at ? (
                          <ConfirmButton
                            variant="secondary"
                            onConfirm={() => archive(crag.id, false)}
                          >
                            <RotateCcw aria-hidden="true" className="size-4" />
                            Restore
                          </ConfirmButton>
                        ) : (
                          <ConfirmButton
                            confirmLabel="Tap again to archive"
                            onConfirm={() => archive(crag.id, true)}
                          >
                            <Archive aria-hidden="true" className="size-4" />
                            Archive
                          </ConfirmButton>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function CragForm({
  mode,
  crag,
  onSubmit,
  onCancel,
  onVerify,
}: {
  mode: 'create' | 'edit'
  crag?: CragRow
  onSubmit: (input: CragInput) => Promise<string | null>
  onCancel: () => void
  onVerify?: () => Promise<string | null>
}) {
  const [name, setName] = useState(crag?.name ?? '')
  const [slug, setSlug] = useState(crag?.slug ?? '')
  const [slugTouched, setSlugTouched] = useState(mode === 'edit')
  const [region, setRegion] = useState(crag?.region ?? '')
  const [province, setProvince] = useState(crag?.province ?? '')
  const [status, setStatus] = useState<CragStatus>(crag?.status ?? 'open')
  const [accessNotes, setAccessNotes] = useState(crag?.access_notes ?? '')
  const [fees, setFees] = useState(crag?.fees_info ?? '')
  const [guide, setGuide] = useState(crag?.guide_info ?? '')
  const [gpsParking, setGpsParking] = useState(crag?.gps_parking ?? '')
  const [gpsBase, setGpsBase] = useState(crag?.gps_base ?? '')
  const [gradeRange, setGradeRange] = useState(crag?.grade_range ?? '')
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleName = (value: string) => {
    setName(value)
    if (mode === 'create' && !slugTouched) setSlug(slugify(value))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (name.trim().length === 0 || region.trim().length === 0 || province.trim().length === 0) {
      setFormError('Name, region and province are required.')
      return
    }
    if (!isValidSlug(slug.trim())) {
      setFormError('Slug must match ^[a-z0-9]+(-[a-z0-9]+)*$ — lowercase words joined by single hyphens.')
      return
    }

    setBusy(true)
    setFormError(null)
    const message = await onSubmit({
      slug: slug.trim(),
      name: name.trim(),
      region: region.trim(),
      province: province.trim(),
      status,
      access_notes: textOrNull(accessNotes),
      fees_info: textOrNull(fees),
      guide_info: textOrNull(guide),
      gps_parking: textOrNull(gpsParking),
      gps_base: textOrNull(gpsBase),
      grade_range: textOrNull(gradeRange),
    })
    setBusy(false)
    if (message) setFormError(message)
  }

  const handleVerify = async () => {
    if (!onVerify) return
    setBusy(true)
    setFormError(null)
    const message = await onVerify()
    setBusy(false)
    if (message) setFormError(message)
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-bold">
        {mode === 'create' ? 'Create crag' : `Edit ${crag?.name ?? 'crag'}`}
      </h2>
      <form className="space-y-3" onSubmit={(event) => void handleSubmit(event)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" htmlFor="crag-name">
            <TextInput
              id="crag-name"
              value={name}
              required
              onChange={(event) => handleName(event.target.value)}
            />
          </Field>

          {mode === 'create' ? (
            <Field
              label="Slug"
              htmlFor="crag-slug"
              hint="Editable at creation only — it is the shared public URL."
            >
              <TextInput
                id="crag-slug"
                value={slug}
                required
                onChange={(event) => {
                  setSlugTouched(true)
                  setSlug(event.target.value)
                }}
              />
            </Field>
          ) : (
            <Field label="Slug" htmlFor="crag-slug-readonly" hint="Immutable after creation (trigger-enforced).">
              <p
                id="crag-slug-readonly"
                className="min-h-11 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-600"
              >
                /crags/{crag?.slug}
              </p>
            </Field>
          )}

          <Field label="Region" htmlFor="crag-region">
            <TextInput
              id="crag-region"
              value={region}
              required
              onChange={(event) => setRegion(event.target.value)}
            />
          </Field>
          <Field label="Province" htmlFor="crag-province">
            <TextInput
              id="crag-province"
              value={province}
              required
              onChange={(event) => setProvince(event.target.value)}
            />
          </Field>
          <Field label="Status" htmlFor="crag-status">
            <Select
              id="crag-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as CragStatus)}
              options={CRAG_STATUS_OPTIONS}
            />
          </Field>
          <Field
            label="Grade range"
            htmlFor="crag-grade-range"
            hint="Free-text range, e.g. “FR 4c – 8b”."
          >
            <TextInput
              id="crag-grade-range"
              value={gradeRange}
              onChange={(event) => setGradeRange(event.target.value)}
            />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Access notes" htmlFor="crag-access">
            <TextArea
              id="crag-access"
              value={accessNotes}
              onChange={(event) => setAccessNotes(event.target.value)}
            />
          </Field>
          <Field label="Fees" htmlFor="crag-fees">
            <TextArea
              id="crag-fees"
              value={fees}
              onChange={(event) => setFees(event.target.value)}
            />
          </Field>
          <Field label="Guide info" htmlFor="crag-guide">
            <TextArea
              id="crag-guide"
              value={guide}
              onChange={(event) => setGuide(event.target.value)}
            />
          </Field>
          <div className="space-y-3">
            <Field label="GPS parking" htmlFor="crag-gps-parking">
              <TextInput
                id="crag-gps-parking"
                value={gpsParking}
                onChange={(event) => setGpsParking(event.target.value)}
              />
            </Field>
            <Field label="GPS base" htmlFor="crag-gps-base">
              <TextInput
                id="crag-gps-base"
                value={gpsBase}
                onChange={(event) => setGpsBase(event.target.value)}
              />
            </Field>
          </div>
        </div>

        {formError && <ErrorNotice message={formError} />}

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          {mode === 'edit' && onVerify && (
            <Button variant="secondary" onClick={() => void handleVerify()} disabled={busy}>
              Mark verified
            </Button>
          )}
          <Button type="submit" variant="primary" disabled={busy}>
            {mode === 'create' ? 'Save crag' : 'Save changes'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function byOrderLocal<T extends { order_index: number; name: string }>(a: T, b: T) {
  return a.order_index - b.order_index || a.name.localeCompare(b.name)
}

function ContentTab({
  crags,
  sectors,
  routes,
  cragSlug,
  onSelectCrag,
  onCreateSector,
  onUpdateSector,
  onDeleteSector,
  onMoveSector,
  onCreateRoute,
  onUpdateRoute,
  onDeleteRoute,
  onMoveRoute,
  onError,
  onSuccess,
}: {
  crags: CragRow[]
  sectors: SectorRow[]
  routes: RouteRow[]
  cragSlug: string
  onSelectCrag: (slug: string) => void
  onCreateSector: (cragId: string, input: SectorInput) => Promise<string | null>
  onUpdateSector: (id: string, input: SectorInput) => Promise<string | null>
  onDeleteSector: (id: string) => Promise<string | null>
  onMoveSector: (
    cragId: string,
    sectorId: string,
    direction: MoveDirection,
  ) => Promise<string | null>
  onCreateRoute: (sectorId: string, input: RouteInput) => Promise<string | null>
  onUpdateRoute: (id: string, input: RouteInput) => Promise<string | null>
  onDeleteRoute: (id: string) => Promise<string | null>
  onMoveRoute: (
    sectorId: string,
    routeId: string,
    direction: MoveDirection,
  ) => Promise<string | null>
  onError: (message: string | null) => void
  onSuccess: (message: string) => void
}) {
  const activeCrag = crags.find((crag) => crag.slug === cragSlug) ?? crags[0]
  const [selectedSectorId, setSelectedSectorId] = useState('')
  const [sectorCreating, setSectorCreating] = useState(false)
  const [sectorEditingId, setSectorEditingId] = useState<string | null>(null)
  const [routeCreating, setRouteCreating] = useState(false)
  const [routeEditingId, setRouteEditingId] = useState<string | null>(null)

  const cragSectors = useMemo(
    () =>
      sectors
        .filter((sector) => sector.crag_id === activeCrag?.id)
        .sort(byOrderLocal),
    [sectors, activeCrag?.id],
  )
  const activeSector =
    cragSectors.find((sector) => sector.id === selectedSectorId) ?? cragSectors[0]
  const sectorRoutes = useMemo(
    () =>
      routes
        .filter((route) => route.sector_id === activeSector?.id)
        .sort(byOrderLocal),
    [routes, activeSector?.id],
  )

  const act = async (action: () => Promise<string | null>) => {
    const message = await action()
    if (message) onError(message)
    else onSuccess('Saved.')
    return message
  }

  if (!activeCrag) {
    return <EmptyState title="No crags yet">Create a crag first.</EmptyState>
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Crag" htmlFor="content-crag" className="w-64">
          <Select
            id="content-crag"
            value={activeCrag.slug}
            onChange={(event) => onSelectCrag(event.target.value)}
            options={crags.map((crag) => ({
              value: crag.slug,
              label: crag.archived_at ? `${crag.name} (archived)` : crag.name,
            }))}
          />
        </Field>
        <Button
          variant="primary"
          className="ml-auto"
          onClick={() => {
            setSectorCreating(true)
            setSectorEditingId(null)
          }}
        >
          <Plus aria-hidden="true" className="size-4" />
          Add sector
        </Button>
      </div>

      <h2 className="text-xl font-bold">Sectors in {activeCrag.name}</h2>

      {sectorCreating && (
        <SectorForm
          onCancel={() => setSectorCreating(false)}
          onSubmit={async (input) => {
            const message = await act(() => onCreateSector(activeCrag.id, input))
            if (!message) setSectorCreating(false)
            return message
          }}
        />
      )}

      {cragSectors.length === 0 ? (
        <EmptyState title="No sectors yet">
          Add the first wall or area for {activeCrag.name}.
        </EmptyState>
      ) : (
        <ul className="space-y-2">
          {cragSectors.map((sector, index) => {
            const routeCount = routes.filter(
              (route) => route.sector_id === sector.id,
            ).length
            return (
              <li key={sector.id}>
                <Card className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-zinc-900">{sector.name}</strong>
                    <span className="text-xs text-zinc-500">
                      {sector.approach_minutes === null
                        ? '— min approach'
                        : `${sector.approach_minutes} min approach`}
                      {sector.aspect ? ` · ${sector.aspect}` : ''}
                      {sector.rain_behavior ? ` · ${sector.rain_behavior}` : ''}
                    </span>
                    <span className="ml-auto text-xs text-zinc-500">
                      {routeCount} routes
                    </span>
                  </div>
                  {sector.notes && (
                    <p className="text-xs text-zinc-600">{sector.notes}</p>
                  )}
                  <div className="flex flex-wrap gap-1">
                    <Button
                      variant="ghost"
                      aria-label={`Move ${sector.name} up`}
                      disabled={index === 0}
                      onClick={() =>
                        void act(() => onMoveSector(activeCrag.id, sector.id, 'up'))
                      }
                    >
                      <ArrowUp aria-hidden="true" className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      aria-label={`Move ${sector.name} down`}
                      disabled={index === cragSectors.length - 1}
                      onClick={() =>
                        void act(() => onMoveSector(activeCrag.id, sector.id, 'down'))
                      }
                    >
                      <ArrowDown aria-hidden="true" className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setSectorCreating(false)
                        setSectorEditingId(sector.id)
                      }}
                    >
                      <Pencil aria-hidden="true" className="size-4" />
                      Edit
                    </Button>
                    <ConfirmButton
                      confirmLabel={
                        routeCount > 0
                          ? `Tap again: deletes ${routeCount} routes`
                          : 'Tap again to delete'
                      }
                      onConfirm={() => act(() => onDeleteSector(sector.id))}
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                      Delete
                    </ConfirmButton>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setSelectedSectorId(sector.id)
                        setRouteCreating(false)
                        setRouteEditingId(null)
                      }}
                    >
                      Open routes
                    </Button>
                    <Link
                      to={`/crags/${activeCrag.slug}/sectors/${sector.id}`}
                      className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-sky-700 hover:bg-zinc-200"
                    >
                      View page
                    </Link>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      {sectorEditingId &&
        (() => {
          const editingSector = cragSectors.find(
            (sector) => sector.id === sectorEditingId,
          )
          if (!editingSector) return null
          return (
            <SectorForm
              key={editingSector.id}
              sector={editingSector}
              onCancel={() => setSectorEditingId(null)}
              onSubmit={async (input) => {
                const message = await act(() =>
                  onUpdateSector(editingSector.id, input),
                )
                if (!message) setSectorEditingId(null)
                return message
              }}
            />
          )
        })()}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-4">
        <h2 className="text-xl font-bold">
          Routes{activeSector ? ` in ${activeSector.name}` : ''}
        </h2>
        {activeSector && (
          <Button
            variant="primary"
            onClick={() => {
              setRouteCreating(true)
              setRouteEditingId(null)
            }}
          >
            <Plus aria-hidden="true" className="size-4" />
            Add route
          </Button>
        )}
      </div>

      {cragSectors.length > 1 && (
        <Field label="Sector" htmlFor="content-sector" className="w-64">
          <Select
            id="content-sector"
            value={activeSector?.id ?? ''}
            onChange={(event) => {
              setSelectedSectorId(event.target.value)
              setRouteCreating(false)
              setRouteEditingId(null)
            }}
            options={cragSectors.map((sector) => ({
              value: sector.id,
              label: sector.name,
            }))}
          />
        </Field>
      )}

      {!activeSector ? (
        <EmptyState title="Add a sector first">
          Routes live inside a sector, so create one above.
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {routeCreating && (
            <RouteForm
              onCancel={() => setRouteCreating(false)}
              onSubmit={async (input) => {
                const message = await act(() =>
                  onCreateRoute(activeSector.id, input),
                )
                if (!message) setRouteCreating(false)
                return message
              }}
            />
          )}

          {routeEditingId &&
            (() => {
              const editingRoute = sectorRoutes.find(
                (route) => route.id === routeEditingId,
              )
              if (!editingRoute) return null
              return (
                <RouteForm
                  key={editingRoute.id}
                  route={editingRoute}
                  onCancel={() => setRouteEditingId(null)}
                  onSubmit={async (input) => {
                    const message = await act(() =>
                      onUpdateRoute(editingRoute.id, input),
                    )
                    if (!message) setRouteEditingId(null)
                    return message
                  }}
                />
              )
            })()}

          {sectorRoutes.length === 0 ? (
            <EmptyState title="No routes in this sector yet">
              Add the first line above.
            </EmptyState>
          ) : (
            <ul className="space-y-2">
              {sectorRoutes.map((route, index) => (
                <li key={route.id}>
                  <Card className="flex flex-wrap items-center gap-2">
                    <div className="min-w-40 flex-1">
                      <strong className="text-zinc-900">{route.name}</strong>
                      <span className="block text-xs text-zinc-500">
                        {route.grade_yds ?? '—'} / {route.grade_french ?? '—'} ·{' '}
                        {route.style
                          ? STYLE_OPTIONS.find(
                              (option) => option.value === route.style,
                            )?.label ?? route.style
                          : 'Style unspecified'}
                        {route.height_m === null ? '' : ` · ${route.height_m} m`}
                        {route.draws_count === null
                          ? ''
                          : ` · ${route.draws_count} draws`}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Button
                        variant="ghost"
                        aria-label={`Move ${route.name} up`}
                        disabled={index === 0}
                        onClick={() =>
                          void act(() =>
                            onMoveRoute(activeSector.id, route.id, 'up'),
                          )
                        }
                      >
                        <ArrowUp aria-hidden="true" className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        aria-label={`Move ${route.name} down`}
                        disabled={index === sectorRoutes.length - 1}
                        onClick={() =>
                          void act(() =>
                            onMoveRoute(activeSector.id, route.id, 'down'),
                          )
                        }
                      >
                        <ArrowDown aria-hidden="true" className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setRouteCreating(false)
                          setRouteEditingId(route.id)
                        }}
                      >
                        <Pencil aria-hidden="true" className="size-4" />
                        Edit
                      </Button>
                      <ConfirmButton
                        onConfirm={() => act(() => onDeleteRoute(route.id))}
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                        Delete
                      </ConfirmButton>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

function SectorForm({
  sector,
  onSubmit,
  onCancel,
}: {
  sector?: SectorRow
  onSubmit: (input: SectorInput) => Promise<string | null>
  onCancel: () => void
}) {
  const [name, setName] = useState(sector?.name ?? '')
  const [approach, setApproach] = useState(
    sector?.approach_minutes === null || sector?.approach_minutes === undefined
      ? ''
      : String(sector.approach_minutes),
  )
  const [aspect, setAspect] = useState(sector?.aspect ?? '')
  const [rain, setRain] = useState(sector?.rain_behavior ?? '')
  const [approachNotes, setApproachNotes] = useState(
    sector?.approach_notes ?? '',
  )
  const [notes, setNotes] = useState(sector?.notes ?? '')
  const [maxHeight, setMaxHeight] = useState(
    sector?.max_height_m === null || sector?.max_height_m === undefined
      ? ''
      : String(sector.max_height_m),
  )
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (name.trim().length === 0) {
      setFormError('A sector needs a name.')
      return
    }
    setBusy(true)
    setFormError(null)
    const message = await onSubmit({
      name: name.trim(),
      approach_minutes: numberOrNull(approach),
      approach_notes: textOrNull(approachNotes),
      aspect: textOrNull(aspect),
      rain_behavior: textOrNull(rain),
      notes: textOrNull(notes),
      max_height_m: numberOrNull(maxHeight),
    })
    setBusy(false)
    if (message) setFormError(message)
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-bold">
        {sector ? `Edit ${sector.name}` : 'Create sector'}
      </h2>
      <form className="space-y-3" onSubmit={(event) => void handleSubmit(event)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Sector name" htmlFor="sector-name">
            <TextInput
              id="sector-name"
              value={name}
              required
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field
            label="Approach minutes"
            htmlFor="sector-approach"
            hint="Whole minutes from the parking area."
          >
            <TextInput
              id="sector-approach"
              type="number"
              min={0}
              max={1440}
              value={approach}
              onChange={(event) => setApproach(event.target.value)}
            />
          </Field>
          <Field label="Aspect" htmlFor="sector-aspect">
            <TextInput
              id="sector-aspect"
              value={aspect}
              placeholder="North, West…"
              onChange={(event) => setAspect(event.target.value)}
            />
          </Field>
          <Field label="Rain behaviour" htmlFor="sector-rain">
            <TextInput
              id="sector-rain"
              value={rain}
              placeholder="Dries quickly, seeps after storms…"
              onChange={(event) => setRain(event.target.value)}
            />
          </Field>
          <Field label="Max height (m)" htmlFor="sector-max-height">
            <TextInput
              id="sector-max-height"
              type="number"
              min={0}
              max={2000}
              value={maxHeight}
              onChange={(event) => setMaxHeight(event.target.value)}
            />
          </Field>
        </div>
        <Field
          label="Approach notes"
          htmlFor="sector-approach-notes"
          hint="Trailhead, river crossing, guide meeting point, etc."
        >
          <TextArea
            id="sector-approach-notes"
            value={approachNotes}
            onChange={(event) => setApproachNotes(event.target.value)}
          />
        </Field>
        <Field label="Sector notes" htmlFor="sector-notes">
          <TextArea
            id="sector-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </Field>
        {formError && <ErrorNotice message={formError} />}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {sector ? 'Save sector' : 'Create sector'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function RouteForm({
  route,
  onSubmit,
  onCancel,
}: {
  route?: RouteRow
  onSubmit: (input: RouteInput) => Promise<string | null>
  onCancel: () => void
}) {
  const [name, setName] = useState(route?.name ?? '')
  const [gradeYds, setGradeYds] = useState(route?.grade_yds ?? '')
  const [gradeFrench, setGradeFrench] = useState(route?.grade_french ?? '')
  const [style, setStyle] = useState<RouteStyle | ''>(route?.style ?? '')
  const [height, setHeight] = useState(
    route?.height_m === null || route?.height_m === undefined ? '' : String(route.height_m),
  )
  const [draws, setDraws] = useState(
    route?.draws_count === null || route?.draws_count === undefined
      ? ''
      : String(route.draws_count),
  )
  const [anchor, setAnchor] = useState(route?.anchor_type ?? '')
  const [bolts, setBolts] = useState(route?.bolt_material ?? '')
  const [description, setDescription] = useState(route?.description ?? '')
  const [faInfo, setFaInfo] = useState(route?.fa_info ?? '')
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (name.trim().length === 0) {
      setFormError('A route needs a name.')
      return
    }
    setBusy(true)
    setFormError(null)
    const message = await onSubmit({
      name: name.trim(),
      grade_yds: textOrNull(gradeYds),
      grade_french: textOrNull(gradeFrench),
      style: style === '' ? null : style,
      height_m: numberOrNull(height),
      draws_count: numberOrNull(draws),
      anchor_type: textOrNull(anchor),
      bolt_material: textOrNull(bolts),
      description: textOrNull(description),
      fa_info: textOrNull(faInfo),
    })
    setBusy(false)
    if (message) setFormError(message)
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-bold">
        {route ? `Edit ${route.name}` : 'Create route'}
      </h2>
      <form className="space-y-3" onSubmit={(event) => void handleSubmit(event)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Route name" htmlFor="route-name">
            <TextInput
              id="route-name"
              value={name}
              required
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field
            label="Style (optional)"
            htmlFor="route-style"
            hint="Leave unspecified for the sport default."
          >
            <Select
              id="route-style"
              value={style}
              onChange={(event) =>
                setStyle(event.target.value as RouteStyle | '')
              }
              options={[
                { value: '', label: 'Unspecified (sport default)' },
                ...STYLE_OPTIONS,
              ]}
            />
          </Field>
          <Field label="YDS grade" htmlFor="route-yds">
            <TextInput
              id="route-yds"
              value={gradeYds}
              placeholder="5.10a"
              onChange={(event) => setGradeYds(event.target.value)}
            />
          </Field>
          <Field label="French grade" htmlFor="route-french">
            <TextInput
              id="route-french"
              value={gradeFrench}
              placeholder="6a"
              onChange={(event) => setGradeFrench(event.target.value)}
            />
          </Field>
          <Field label="Height (m)" htmlFor="route-height">
            <TextInput
              id="route-height"
              type="number"
              min={0}
              max={2000}
              value={height}
              onChange={(event) => setHeight(event.target.value)}
            />
          </Field>
          <Field label="Draws" htmlFor="route-draws">
            <TextInput
              id="route-draws"
              type="number"
              min={0}
              max={200}
              value={draws}
              onChange={(event) => setDraws(event.target.value)}
            />
          </Field>
          <Field label="Anchor type" htmlFor="route-anchor">
            <TextInput
              id="route-anchor"
              value={anchor}
              placeholder="2-bolt chain anchor"
              onChange={(event) => setAnchor(event.target.value)}
            />
          </Field>
          <Field label="Bolt material" htmlFor="route-bolts">
            <TextInput
              id="route-bolts"
              value={bolts}
              placeholder="stainless steel"
              onChange={(event) => setBolts(event.target.value)}
            />
          </Field>
        </div>
        <Field label="Description / beta" htmlFor="route-description">
          <TextArea
            id="route-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        <Field label="FA info" htmlFor="route-fa">
          <TextInput
            id="route-fa"
            value={faInfo}
            onChange={(event) => setFaInfo(event.target.value)}
          />
        </Field>
        {formError && <ErrorNotice message={formError} />}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {route ? 'Save route' : 'Create route'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function PeopleTab({
  people,
  currentUserId,
  onSetRole,
  onUpdatePerson,
  onSuccess,
}: {
  people: ProfileRow[]
  currentUserId: string
  onSetRole: (userId: string, role: UserRole) => void
  onUpdatePerson: (userId: string, input: PersonInput) => Promise<string | null>
  onSuccess: (message: string) => void
}) {
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = people.find((person) => person.id === editingId) ?? null

  const needle = search.trim().toLowerCase().replace(/^@/, '')
  const visible = people.filter(
    (person) =>
      person.display_name.toLowerCase().includes(needle) ||
      (person.username ?? '').includes(needle),
  )

  const getPersonValue = (person: ProfileRow, key: string) => {
    switch (key) {
      case 'climber':
        return person.display_name
      case 'role':
        return person.is_admin ? 'Admin' : 'Climber'
      case 'joined':
        return person.created_at
    }
    return undefined
  }

  const {
    sorted: sortedPeople,
    sortKey: peopleSortKey,
    direction: peopleDirection,
    setSortKey: setPeopleSortKey,
  } = useTableSort({
    data: visible,
    getValue: getPersonValue,
  })

  return (
    <div className="space-y-3">
      <Field label="Search climbers" htmlFor="people-search" className="max-w-sm">
        <TextInput
          id="people-search"
          type="search"
          value={search}
          placeholder="Search by display name or @username"
          onChange={(event) => setSearch(event.target.value)}
        />
      </Field>

      <p className="text-xs text-zinc-500">
        An admin can edit any climber’s display name, username and visibility
        here. Role still changes only through <code>set_role()</code>, and an
        admin cannot demote themselves — the database refuses it. Ask a second
        admin.
      </p>

      {editing && (
        <PersonForm
          key={editing.id}
          person={editing}
          onSubmit={async (input) => {
            const message = await onUpdatePerson(editing.id, input)
            if (!message) {
              setEditingId(null)
              onSuccess('Saved.')
            }
            return message
          }}
          onCancel={() => setEditingId(null)}
        />
      )}

      {visible.length === 0 ? (
        <EmptyState title="No climbers match that search" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-100">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-zinc-100 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <SortableHeader label="Climber" column="climber" sortKey={peopleSortKey} direction={peopleDirection} onSort={setPeopleSortKey} className="px-3 py-2" />
                <th scope="col" className="px-3 py-2">Public page</th>
                <SortableHeader label="Role" column="role" sortKey={peopleSortKey} direction={peopleDirection} onSort={setPeopleSortKey} className="px-3 py-2" />
                <SortableHeader label="Joined" column="joined" sortKey={peopleSortKey} direction={peopleDirection} onSort={setPeopleSortKey} className="px-3 py-2" />
                <th scope="col" className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedPeople.map((person) => {
                const isSelf = person.id === currentUserId
                const isAdmin = person.is_admin
                return (
                  <tr key={person.id} className="border-t border-zinc-200">
                    <td className="px-3 py-2 font-medium text-zinc-900">
                      {person.display_name}
                      {isSelf ? ' (you)' : ''}
                      <span className="block text-xs font-normal text-zinc-500">
                        {person.username
                          ? `@${person.username}`
                          : 'No username yet'}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {person.username && person.visibility === 'public' ? (
                        <Link
                          to={profileSharePath(person.username)}
                          className="font-semibold text-sky-700 hover:underline"
                        >
                          /u/{person.username}
                        </Link>
                      ) : (
                        <span className="text-zinc-500">
                          {person.visibility === 'public'
                            ? 'public (no handle)'
                            : 'private'}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          isAdmin
                            ? 'border-emerald-200 bg-emerald-100 text-emerald-800'
                            : 'border-zinc-200 bg-zinc-100 text-zinc-700'
                        }`}
                      >
                        {isAdmin ? 'Admin' : 'Climber'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-zinc-600">
                      {formatDate(person.created_at)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        <Button
                          variant="ghost"
                          onClick={() => setEditingId(person.id)}
                        >
                          <Pencil aria-hidden="true" className="size-4" />
                          Edit
                        </Button>
                        {isAdmin ? (
                          <ConfirmButton
                            variant="secondary"
                            disabled={isSelf}
                            title={
                              isSelf
                                ? 'An admin cannot demote themselves; ask another admin'
                                : undefined
                            }
                            onConfirm={() => onSetRole(person.id, 'climber')}
                          >
                            Demote
                          </ConfirmButton>
                        ) : (
                          <Button
                            variant="primary"
                            onClick={() => onSetRole(person.id, 'admin')}
                          >
                            Promote to admin
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/**
 * Admin edit of another climber's profile. Only the three granted columns are
 * here: `role` is a set_role() button and `is_admin` is generated. Failures
 * arrive as the database's own sentence — 23505 for a taken handle, and a
 * "not an admin" message when RLS filtered the update to zero rows.
 */
function PersonForm({
  person,
  onSubmit,
  onCancel,
}: {
  person: ProfileRow
  onSubmit: (input: PersonInput) => Promise<string | null>
  onCancel: () => void
}) {
  const [displayName, setDisplayName] = useState(person.display_name)
  const [username, setUsername] = useState(person.username ?? '')
  const [visibility, setVisibility] = useState<PersonInput['visibility']>(
    person.visibility,
  )
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (displayName.trim().length === 0) {
      setFormError('A climber needs a display name.')
      return
    }

    let nextUsername: string | null = null
    if (username.trim().length > 0) {
      const result = normaliseUsername(username)
      if ('error' in result) {
        setFormError(result.error)
        return
      }
      nextUsername = result.value
    }

    setBusy(true)
    setFormError(null)
    const message = await onSubmit({
      display_name: displayName.trim(),
      username: nextUsername,
      visibility,
    })
    setBusy(false)
    if (message) setFormError(message)
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-bold">Edit {person.display_name}</h2>
      <form className="space-y-3" onSubmit={(event) => void handleSubmit(event)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Display name" htmlFor="person-display-name">
            <TextInput
              id="person-display-name"
              required
              maxLength={60}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
          </Field>
          <Field
            label="Username"
            htmlFor="person-username"
            hint="Leave empty to remove the handle. Saved lowercase."
          >
            <TextInput
              id="person-username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={25}
              value={username}
              placeholder="ana_climber"
              onChange={(event) => setUsername(event.target.value)}
            />
          </Field>
        </div>

        <Field
          label="Profile visibility"
          htmlFor="person-visibility"
          hint="Public opens /u/<username> to anyone with the link."
        >
          <Select
            id="person-visibility"
            options={[
              { value: 'private', label: 'Private — only the owner' },
              { value: 'public', label: 'Public — anyone with the link' },
            ]}
            value={visibility}
            onChange={(event) =>
              setVisibility(event.target.value as PersonInput['visibility'])
            }
          />
        </Field>

        {formError && <ErrorNotice message={formError} />}

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save climber'}
          </Button>
        </div>
      </form>
    </Card>
  )
}


function AuditTab({
  audit,
  crags,
  sectors,
  routes,
}: {
  audit: AuditRow[]
  crags: CragRow[]
  sectors: SectorRow[]
  routes: RouteRow[]
}) {
  const linkFor = (row: AuditRow): string | null => {
    if (row.target_table === 'crags') {
      const crag = crags.find((candidate) => candidate.id === row.target_id)
      return crag ? `/crags/${crag.slug}` : null
    }
    if (row.target_table === 'sectors') {
      const sector = sectors.find((candidate) => candidate.id === row.target_id)
      const crag = crags.find((candidate) => candidate.id === sector?.crag_id)
      return crag ? `/admin?tab=content&crag=${crag.slug}` : null
    }
    if (row.target_table === 'routes') {
      const route = routes.find((candidate) => candidate.id === row.target_id)
      const sector = sectors.find((candidate) => candidate.id === route?.sector_id)
      const crag = crags.find((candidate) => candidate.id === sector?.crag_id)
      return crag ? `/admin?tab=content&crag=${crag.slug}` : null
    }
    if (row.target_table === 'reports') return '/admin?tab=reports'
    if (row.target_table === 'profiles') return '/admin?tab=people'
    return null
  }

  const getAuditValue = (row: AuditRow, key: string) => {
    switch (key) {
      case 'when':
        return row.at
      case 'actor':
        return row.actor_name ?? ''
      case 'action':
        return row.action
      case 'target':
        return row.target_table
    }
    return undefined
  }

  const { sorted: sortedAudit, sortKey, direction, setSortKey } =
    useTableSort({
      data: audit,
      getValue: getAuditValue,
    })

  if (audit.length === 0) {
    return <EmptyState title="No audit entries yet" />
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-zinc-500">
        The 100 most recent changes. An amber “outside the app” actor means the
        write bypassed the console — the signal R1 exists to make rare.
      </p>
      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-100">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-zinc-100 text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <SortableHeader label="When" column="when" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
              <SortableHeader label="Actor" column="actor" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
              <SortableHeader label="Action" column="action" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
              <SortableHeader label="Target" column="target" sortKey={sortKey} direction={direction} onSort={setSortKey} className="px-3 py-2" />
              <th scope="col" className="px-3 py-2">Row</th>
            </tr>
          </thead>
          <tbody>
            {sortedAudit.map((row) => {
              const href = linkFor(row)
              return (
                <tr key={row.id} className="border-t border-zinc-200">
                  <td
                    className="whitespace-nowrap px-3 py-2 text-zinc-600"
                    title={formatDate(row.at)}
                  >
                    {formatRelativeTime(row.at)}
                  </td>
                  <td className="px-3 py-2">
                    {row.actor === null ? (
                      <span className="font-semibold text-amber-700">
                        outside the app
                      </span>
                    ) : (
                      <span className="text-zinc-700">
                        {row.actor_name ?? 'a climber'}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 font-medium text-zinc-900">
                    {row.action}
                  </td>
                  <td className="px-3 py-2 text-zinc-600">
                    {row.target_table}
                  </td>
                  <td className="px-3 py-2">
                    {href ? (
                      <Link
                        to={href}
                        className="inline-flex min-h-11 items-center font-semibold text-sky-700 hover:underline"
                      >
                        Open
                      </Link>
                    ) : (
                      <span className="text-zinc-500">—</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
