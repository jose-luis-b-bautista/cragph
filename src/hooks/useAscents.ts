import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './useAuth'
import type { Database } from '../types/database'

export type AscentRow = Database['public']['Tables']['ascents']['Row']
export type AscentWithAuthor = AscentRow & {
  author_name: string | null
}
export type MonthlyAscents = {
  month: string
  ascent_count: number
}

/**
 * Ascent data for a set of routes.
 *
 * - Everyone reads `route_ascent_counts` (an aggregate view; never identities).
 * - Signed-in climbers additionally read `ascents` so the UI can show who
 *   logged each ascent.
 * - `sectorId` adds the monthly aggregate used by the seasonality chart.
 */
export function useAscents({
  routeIds,
  sectorId,
}: {
  routeIds: string[]
  sectorId?: string
}) {
  const { session } = useAuth()
  const routeKey = routeIds.join('|')

  const [counts, setCounts] = useState<Map<string, number>>(new Map())
  const [ascentsByRoute, setAscentsByRoute] = useState<
    Map<string, AscentWithAuthor[]>
  >(new Map())
  const [monthly, setMonthly] = useState<MonthlyAscents[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)

    const ids = routeKey ? routeKey.split('|') : []
    const nextCounts = new Map<string, number>()
    let nextMonthly: MonthlyAscents[] = []
    const nextAscents = new Map<string, AscentWithAuthor[]>()

    if (ids.length > 0) {
      const { data, error: countError } = await supabase
        .from('route_ascent_counts')
        .select('*')
        .in('route_id', ids)

      if (countError) {
        setError(countError.message)
        setLoading(false)
        return
      }
      for (const row of data ?? []) {
        nextCounts.set(row.route_id, row.ascent_count ?? 0)
      }
    }

    if (sectorId) {
      const { data, error: monthlyError } = await supabase
        .from('sector_ascents_monthly')
        .select('*')
        .eq('sector_id', sectorId)
        .order('month')

      if (monthlyError) {
        setError(monthlyError.message)
        setLoading(false)
        return
      }
      nextMonthly = (data ?? []).flatMap((row) =>
        row.month === null
          ? []
          : [{ month: row.month, ascent_count: row.ascent_count ?? 0 }],
      )
    }

    if (session && ids.length > 0) {
      const { data: ascentRows, error: ascentError } = await supabase
        .from('ascents')
        .select('*')
        .in('route_id', ids)
        .order('climbed_on', { ascending: false })

      if (ascentError) {
        setError(ascentError.message)
        setLoading(false)
        return
      }

      const rows = ascentRows ?? []
      const userIds = [
        ...new Set(
          rows
            .map((row) => row.user_id)
            .filter((id): id is string => Boolean(id)),
        ),
      ]
      const names = new Map<string, string>()
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, display_name')
          .in('id', userIds)
        for (const profile of profiles ?? []) {
          names.set(profile.id, profile.display_name)
        }
      }

      for (const row of rows) {
        const withAuthor: AscentWithAuthor = {
          ...row,
          author_name: row.user_id ? names.get(row.user_id) ?? null : null,
        }
        const existing = nextAscents.get(row.route_id) ?? []
        existing.push(withAuthor)
        nextAscents.set(row.route_id, existing)
      }
    }

    setCounts(nextCounts)
    setMonthly(nextMonthly)
    setAscentsByRoute(nextAscents)
    setLoading(false)
  }, [routeKey, sectorId, session])

  useEffect(() => {
    void load()
  }, [load])

  const logAscent = useCallback(
    async (routeId: string, climbedOn: string): Promise<string | null> => {
      const { error: insertError } = await supabase
        .from('ascents')
        .insert({ route_id: routeId, climbed_on: climbedOn })

      if (insertError) {
        if (insertError.code === '23505') {
          return 'You already logged this route for that day.'
        }
        return insertError.message
      }

      await load()
      return null
    },
    [load],
  )

  return {
    counts,
    ascentsByRoute,
    monthly,
    loading,
    error,
    logAscent,
    reload: load,
  }
}
