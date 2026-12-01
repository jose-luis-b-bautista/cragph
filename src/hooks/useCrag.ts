import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './useAuth'
import type { Database } from '../types/database'

export type CragDetail = Database['public']['Tables']['crags']['Row']
export type Sector = Database['public']['Tables']['sectors']['Row']
export type Route = Database['public']['Tables']['routes']['Row']
export type CragAlert = Database['public']['Views']['crag_alerts']['Row']
export type ReportWithAuthor =
  Database['public']['Tables']['reports']['Row'] & {
    author_name: string | null
  }

async function hydrateAuthors(
  reports: Database['public']['Tables']['reports']['Row'][],
): Promise<ReportWithAuthor[]> {
  const userIds = [
    ...new Set(
      reports
        .map((report) => report.user_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ]

  const authors = new Map<string, string>()
  if (userIds.length > 0) {
    const { data } = await supabase
      .from('profiles')
      .select('id, display_name')
      .in('id', userIds)
    for (const profile of data ?? []) {
      authors.set(profile.id, profile.display_name)
    }
  }

  return reports.map((report) => ({
    ...report,
    author_name: report.user_id ? authors.get(report.user_id) ?? null : null,
  }))
}

export function useCrag(slug: string | undefined) {
  const { session } = useAuth()
  const isMember = Boolean(session)

  const [crag, setCrag] = useState<CragDetail | null>(null)
  const [sectors, setSectors] = useState<Sector[]>([])
  const [routes, setRoutes] = useState<Route[]>([])
  const [alerts, setAlerts] = useState<CragAlert[]>([])
  const [reports, setReports] = useState<ReportWithAuthor[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notFound, setNotFound] = useState(false)

  const load = useCallback(async () => {
    if (!slug) {
      setNotFound(true)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    setNotFound(false)

    const { data: cragData, error: cragError } = await supabase
      .from('crags')
      .select('*')
      .eq('slug', slug)
      .maybeSingle()

    if (cragError) {
      setError(cragError.message)
      setLoading(false)
      return
    }
    if (!cragData) {
      setCrag(null)
      setNotFound(true)
      setLoading(false)
      return
    }

    setCrag(cragData)

    const [sectorResult, alertResult] = await Promise.all([
      supabase
        .from('sectors')
        .select('*')
        .eq('crag_id', cragData.id)
        .order('order_index'),
      supabase.from('crag_alerts').select('*').eq('crag_id', cragData.id),
    ])

    if (sectorResult.error || alertResult.error) {
      setError(
        (sectorResult.error ?? alertResult.error)?.message ??
          'Could not load this crag.',
      )
      setLoading(false)
      return
    }

    const nextSectors = sectorResult.data ?? []
    setSectors(nextSectors)
    setAlerts(alertResult.data ?? [])

    const sectorIds = nextSectors.map((sector) => sector.id)
    if (sectorIds.length > 0) {
      const { data: routeData, error: routeError } = await supabase
        .from('routes')
        .select('*')
        .in('sector_id', sectorIds)
        .order('order_index')

      if (routeError) {
        setError(routeError.message)
        setLoading(false)
        return
      }
      setRoutes(routeData ?? [])
    } else {
      setRoutes([])
    }

    // `reports` is closed to signed-out visitors; the anonymous banner reads
    // the crag_alerts view instead (SPEC §5.6).
    if (isMember) {
      const { data: reportData, error: reportError } = await supabase
        .from('reports')
        .select('*')
        .eq('crag_id', cragData.id)
        .order('created_at', { ascending: false })

      if (reportError) {
        setError(reportError.message)
        setLoading(false)
        return
      }
      setReports(await hydrateAuthors(reportData ?? []))
    } else {
      setReports([])
    }

    setLoading(false)
  }, [slug, isMember])

  useEffect(() => {
    void load()
  }, [load])

  return {
    crag,
    sectors,
    routes,
    alerts,
    reports,
    loading,
    error,
    notFound,
    reload: load,
  }
}
