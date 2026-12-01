import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../hooks/useAuth'
import { Skeleton } from './ui'

function PageSkeleton() {
  return (
    <div className="space-y-3" aria-label="Loading">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  )
}

function loginPath(next: string): string {
  return `/login?next=${encodeURIComponent(next)}`
}

/**
 * These are UX guards, not security: every write is refused by RLS for the
 * wrong role (R7). While the session is loading we render a skeleton, never a
 * redirect flash (SPEC §9, Step 3).
 */
export function RequireAuth() {
  const { session, loading } = useAuth()
  const location = useLocation()

  if (loading) return <PageSkeleton />
  if (!session) {
    return <Navigate to={loginPath(`${location.pathname}${location.search}`)} replace />
  }
  return <Outlet />
}

export function RequireSteward() {
  const { session, profile, loading } = useAuth()
  const location = useLocation()

  if (loading) return <PageSkeleton />
  if (!session) {
    return <Navigate to={loginPath(`${location.pathname}${location.search}`)} replace />
  }
  if (profile?.role !== 'steward') {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}
