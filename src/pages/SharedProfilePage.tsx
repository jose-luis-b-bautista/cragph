import { Link, useParams } from 'react-router'
import { MockAvatar } from '../components/MockAvatar'
import {
  Card,
  EmptyState,
  ErrorNotice,
  Skeleton,
} from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { SortableHeader } from '../components/SortableHeader'
import { useTableSort } from '../hooks/useTableSort'
import { useSharedProfile } from '../hooks/useSharedProfile'
import type { SharedProfileAscent } from '../hooks/useSharedProfile'
import { formatDate } from '../lib/date'
import { displayGrade } from '../lib/grades'

function SharedProfileSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading shared profile">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-56 w-full" />
    </div>
  )
}

export default function SharedProfilePage() {
  const { username } = useParams<{ username: string }>()
  const { payload, loading, notFound, error } = useSharedProfile(username)
  const { profile, session } = useAuth()

  if (loading) return <SharedProfileSkeleton />

  if (error) {
    return (
      <div className="space-y-3">
        <ErrorNotice message={error} />
        <Link to="/" className="text-sm font-semibold text-emerald-700">
          ← Back to crags
        </Link>
      </div>
    )
  }

  // Unknown and private are the same answer on purpose: a share link must not
  // reveal whether an account exists.
  if (notFound || !payload) {
    return (
      <EmptyState title="This profile isn’t public">
        There is no public climbing log at{' '}
        <span className="font-mono text-zinc-700">/u/{username}</span>. The
        climber may not have chosen a username, or may keep their log private.
      </EmptyState>
    )
  }

  const isOwner =
    Boolean(session) && profile?.username === payload.profile.username
  const ascents = payload.ascents

  const getAscentValue = (
    ascent: SharedProfileAscent,
    key: string,
  ) => {
    switch (key) {
      case 'date':
        return ascent.climbed_on
      case 'route':
        return ascent.route_name
      case 'grade':
        return displayGrade(ascent, 'yds')
      case 'where':
        return `${ascent.sector_name} · ${ascent.crag_name}`
    }
    return undefined
  }

  const { sorted: sortedAscents, sortKey, direction, setSortKey } =
    useTableSort({
      data: ascents,
      initialKey: 'date',
      initialDirection: 'desc',
      getValue: getAscentValue,
    })

  return (
    <div className="space-y-4">
      <header className="flex items-start gap-3">
        <MockAvatar
          name={payload.profile.display_name}
          className="size-16 shrink-0 rounded-full border border-zinc-200"
        />
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Public climbing log
          </p>
          <h1 className="text-3xl font-black tracking-tight">
            {payload.profile.display_name}
          </h1>
          <p className="text-sm text-zinc-600">
            @{payload.profile.username} · joined{' '}
            {formatDate(payload.profile.created_at)} ·{' '}
            <span className="font-semibold text-zinc-900">
              {payload.ascent_count}{' '}
              {payload.ascent_count === 1 ? 'ascent' : 'ascents'} logged
            </span>
          </p>
        </div>
      </header>

      {isOwner && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          This is what visitors see. Change who can see it at{' '}
          <Link to="/profile" className="font-semibold underline">
            your profile
          </Link>
          .
        </p>
      )}

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">Recent ascents</h2>
        {sortedAscents.length === 0 ? (
          <p className="text-sm text-zinc-600">
            No ascents logged yet. The count above is live, so this page fills
            in as the climber ticks routes.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <SortableHeader label="Date" column="date" sortKey={sortKey} direction={direction} onSort={setSortKey} className="py-2 pr-3" />
                  <SortableHeader label="Route" column="route" sortKey={sortKey} direction={direction} onSort={setSortKey} className="py-2 pr-3" />
                  <SortableHeader label="Grade" column="grade" sortKey={sortKey} direction={direction} onSort={setSortKey} className="py-2 pr-3" />
                  <SortableHeader label="Where" column="where" sortKey={sortKey} direction={direction} onSort={setSortKey} className="py-2 pr-3" />
                </tr>
              </thead>
              <tbody>
                {sortedAscents.map((ascent, index) => (
                  <tr
                    key={`${ascent.crag_slug}-${ascent.route_name}-${ascent.climbed_on}-${index}`}
                    className="border-t border-zinc-200"
                  >
                    <td className="whitespace-nowrap py-2 pr-3 text-zinc-600">
                      {formatDate(ascent.climbed_on)}
                    </td>
                    <td className="py-2 pr-3 font-medium text-zinc-900">
                      {ascent.route_name}
                    </td>
                    <td className="py-2 pr-3 text-zinc-700">
                      {displayGrade(ascent, 'yds')}
                    </td>
                    <td className="py-2 text-zinc-700">
                      {ascent.sector_name} ·{' '}
                      <Link
                        to={`/crags/${ascent.crag_slug}`}
                        className="font-semibold text-emerald-700 hover:underline"
                      >
                        {ascent.crag_name}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {payload.ascent_count > ascents.length && (
          <p className="text-xs text-zinc-500">
            Showing the {ascents.length} most recent ascents.
          </p>
        )}
      </Card>

      {!session && (
        <p className="text-sm text-zinc-600">
          <Link to="/login" className="font-semibold text-emerald-700">
            Sign in
          </Link>{' '}
          to log your own ascents and share a link like this one.
        </p>
      )}

      <Link
        to="/"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-700 hover:underline"
      >
        ← Back to crags
      </Link>
    </div>
  )
}
