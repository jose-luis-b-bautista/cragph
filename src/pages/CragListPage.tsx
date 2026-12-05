import { useMemo, useState } from 'react'
import { Layers, MapPin, Route as RouteIcon } from 'lucide-react'
import { Link } from 'react-router'
import { MockCragImage } from '../components/MockCragImage'
import { StatusBadge, statusLabel } from '../components/StatusBadge'
import { VerifiedBadge } from '../components/VerifiedBadge'
import {
  Button,
  EmptyState,
  ErrorNotice,
  Field,
  Select,
  Skeleton,
  TextInput,
} from '../components/ui'
import { useCrags } from '../hooks/useCrags'
import type { Database } from '../types/database'

type CragStatus = Database['public']['Enums']['crag_status']

const STATUS_VALUES: CragStatus[] = [
  'open',
  'guide_required',
  'closed',
  'wet',
]

export default function CragListPage() {
  const { crags, loading, error, reload } = useCrags()
  const [query, setQuery] = useState('')
  const [region, setRegion] = useState('all')
  const [status, setStatus] = useState('all')

  const regions = useMemo(
    () => [...new Set(crags.map((crag) => crag.region))].sort(),
    [crags],
  )

  // CEILING: client-side filtering is fine to ~200 crags / ~5k routes. Past
  // that, move search to `ilike` + a trigram index (SPEC §6.2).
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return crags.filter((crag) => {
      const haystack = `${crag.name} ${crag.province}`.toLowerCase()
      const matchesQuery = needle.length === 0 || haystack.includes(needle)
      const matchesRegion = region === 'all' || crag.region === region
      const matchesStatus = status === 'all' || crag.status === status
      return matchesQuery && matchesRegion && matchesStatus
    })
  }, [crags, query, region, status])

  const clearFilters = () => {
    setQuery('')
    setRegion('all')
    setStatus('all')
  }

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <h1 className="text-3xl font-black tracking-tight">
          Crags in the Philippines
        </h1>
        <p className="text-sm text-zinc-600">
          Crags, sectors and routes — kept current by the people who climb them.
        </p>
      </header>

      <div className="grid gap-3 rounded-xl border border-zinc-200 bg-zinc-100 p-3 sm:grid-cols-3">
        <Field label="Search" htmlFor="crag-search">
          <TextInput
            id="crag-search"
            type="search"
            value={query}
            placeholder="Search crags or provinces"
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>

        <Field label="Region" htmlFor="filter-region">
          <Select
            id="filter-region"
            value={region}
            onChange={(event) => setRegion(event.target.value)}
            options={[
              { value: 'all', label: 'All regions' },
              ...regions.map((value) => ({ value, label: value })),
            ]}
          />
        </Field>

        <Field label="Status" htmlFor="filter-status">
          <Select
            id="filter-status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            options={[
              { value: 'all', label: 'All statuses' },
              ...STATUS_VALUES.map((value) => ({
                value,
                label: statusLabel(value),
              })),
            ]}
          />
        </Field>
      </div>

      {error && (
        <div className="space-y-2">
          <ErrorNotice message={error} />
          <Button onClick={() => void reload()}>Try again</Button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3" aria-label="Loading crags">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : crags.length === 0 ? (
        <EmptyState title="No crags yet">
          An admin can add the first crag from the admin console.
        </EmptyState>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No crags match — clear filters"
          action={<Button onClick={clearFilters}>Clear filters</Button>}
        >
          Nothing in {region === 'all' ? 'any region' : region} matches that
          search.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {filtered.map((crag) => (
            <li key={crag.id}>
              <Link
                to={`/crags/${crag.slug}`}
                className="flex gap-3 rounded-xl border border-zinc-200 bg-zinc-100 p-3 shadow-sm transition-colors hover:border-emerald-300 hover:bg-zinc-50 sm:p-4"
              >
                <MockCragImage
                  name={crag.name}
                  className="h-24 w-20 shrink-0 rounded-lg sm:h-28 sm:w-36"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-zinc-900">
                        {crag.name}
                      </h2>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-zinc-600">
                        <MapPin aria-hidden="true" className="size-4" />
                        {crag.region} · {crag.province}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <StatusBadge status={crag.status} />
                      <VerifiedBadge lastVerifiedAt={crag.last_verified_at} />
                    </div>
                  </div>
                  <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-zinc-600">
                    <span className="inline-flex items-center gap-1">
                      <Layers aria-hidden="true" className="size-4" />
                      {crag.sector_count ?? 0} sectors
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <RouteIcon aria-hidden="true" className="size-4" />
                      {crag.route_count ?? 0} routes
                    </span>
                    {crag.grade_range && <span>{crag.grade_range}</span>}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
