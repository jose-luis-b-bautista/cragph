import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { ReportWithAuthor } from './useCrag'
import type { Database } from '../types/database'

export type CragRow = Database['public']['Tables']['crags']['Row']
export type SectorRow = Database['public']['Tables']['sectors']['Row']
export type RouteRow = Database['public']['Tables']['routes']['Row']
export type ProfileRow = Database['public']['Tables']['profiles']['Row']
export type AuditRow = Database['public']['Tables']['audit_log']['Row'] & {
  actor_name: string | null
}
export type CragStatus = Database['public']['Enums']['crag_status']
export type UserRole = Database['public']['Enums']['user_role']
export type RouteStyle = Database['public']['Enums']['route_style']
export type ReportType = Database['public']['Enums']['report_type']

export type CragInput = {
  slug: string
  name: string
  region: string
  province: string
  status: CragStatus
  access_notes: string | null
  fees_info: string | null
  guide_info: string | null
  gps_parking: string | null
  gps_base: string | null
  grade_range: string | null
}

export type SectorInput = {
  name: string
  approach_minutes: number | null
  approach_notes: string | null
  aspect: string | null
  rain_behavior: string | null
  notes: string | null
  max_height_m: number | null
}

export type RouteInput = {
  name: string
  grade_yds: string | null
  grade_french: string | null
  style: RouteStyle | null
  height_m: number | null
  draws_count: number | null
  anchor_type: string | null
  bolt_material: string | null
  description: string | null
  fa_info: string | null
}

export type PersonInput = {
  display_name: string
  username: string | null
  visibility: Database['public']['Enums']['visibility']
}

export type MoveDirection = 'up' | 'down'

function byOrder<T extends { order_index: number; name: string }>(
  a: T,
  b: T,
): number {
  return a.order_index - b.order_index || a.name.localeCompare(b.name)
}

/**
 * One load for the whole console, one mutation per §6.5 row. Every mutation
 * returns the database's own error message (or null) and reloads on success, so
 * an admin sees `sectors_crag_name_key` rather than "save failed" (SPEC §6.6).
 */
export function useAdmin() {
  const [crags, setCrags] = useState<CragRow[]>([])
  const [sectors, setSectors] = useState<SectorRow[]>([])
  const [routes, setRoutes] = useState<RouteRow[]>([])
  const [reports, setReports] = useState<ReportWithAuthor[]>([])
  const [people, setPeople] = useState<ProfileRow[]>([])
  const [audit, setAudit] = useState<AuditRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)

    const [
      cragResult,
      sectorResult,
      routeResult,
      reportResult,
      peopleResult,
      auditResult,
    ] = await Promise.all([
      supabase.from('crags').select('*').order('name'),
      supabase.from('sectors').select('*').order('order_index'),
      supabase.from('routes').select('*').order('order_index'),
      supabase
        .from('reports')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').order('display_name'),
      supabase
        .from('audit_log')
        .select('*')
        .order('at', { ascending: false })
        .limit(100),
    ])

    const failure = [
      cragResult.error,
      sectorResult.error,
      routeResult.error,
      reportResult.error,
      peopleResult.error,
      auditResult.error,
    ].find((candidate) => candidate !== null)

    if (failure) {
      setError(failure.message)
      setLoading(false)
      return
    }

    const nextPeople = peopleResult.data ?? []
    const names = new Map(
      nextPeople.map((person) => [person.id, person.display_name]),
    )

    setCrags(cragResult.data ?? [])
    setSectors(sectorResult.data ?? [])
    setRoutes(routeResult.data ?? [])
    setPeople(nextPeople)
    setReports(
      (reportResult.data ?? []).map((report) => ({
        ...report,
        author_name: report.user_id
          ? names.get(report.user_id) ?? null
          : null,
      })),
    )
    setAudit(
      (auditResult.data ?? []).map((row) => ({
        ...row,
        actor_name: row.actor ? names.get(row.actor) ?? null : null,
      })),
    )
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const finish = useCallback(
    async (mutationError: { message: string } | null): Promise<string | null> => {
      if (mutationError) return mutationError.message
      await load()
      return null
    },
    [load],
  )

  // ── Crags ────────────────────────────────────────────────────────────────
  const createCrag = useCallback(
    async (input: CragInput) => {
      const { error: mutationError } = await supabase
        .from('crags')
        .insert(input)
      return finish(mutationError)
    },
    [finish],
  )

  const updateCrag = useCallback(
    async (id: string, input: Partial<CragInput>) => {
      const { error: mutationError } = await supabase
        .from('crags')
        .update(input)
        .eq('id', id)
      return finish(mutationError)
    },
    [finish],
  )

  const setCragArchived = useCallback(
    async (id: string, archived: boolean) => {
      const { error: mutationError } = await supabase
        .from('crags')
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq('id', id)
      return finish(mutationError)
    },
    [finish],
  )

  const verifyCrag = useCallback(
    async (slug: string) => {
      const { error: mutationError } = await supabase.rpc('verify_crag', {
        p_slug: slug,
      })
      return finish(mutationError)
    },
    [finish],
  )

  // ── Sectors ──────────────────────────────────────────────────────────────
  const createSector = useCallback(
    async (cragId: string, input: SectorInput) => {
      const siblings = sectors.filter((sector) => sector.crag_id === cragId)
      const nextOrder =
        siblings.reduce((max, sector) => Math.max(max, sector.order_index), 0) + 1
      const { error: mutationError } = await supabase
        .from('sectors')
        .insert({ ...input, crag_id: cragId, order_index: nextOrder })
      return finish(mutationError)
    },
    [finish, sectors],
  )

  const updateSector = useCallback(
    async (id: string, input: SectorInput) => {
      const { error: mutationError } = await supabase
        .from('sectors')
        .update(input)
        .eq('id', id)
      return finish(mutationError)
    },
    [finish],
  )

  const deleteSector = useCallback(
    async (id: string) => {
      const { error: mutationError } = await supabase
        .from('sectors')
        .delete()
        .eq('id', id)
      return finish(mutationError)
    },
    [finish],
  )

  const moveSector = useCallback(
    async (cragId: string, sectorId: string, direction: MoveDirection) => {
      const siblings = sectors
        .filter((sector) => sector.crag_id === cragId)
        .sort(byOrder)
      const index = siblings.findIndex((sector) => sector.id === sectorId)
      const target = index + (direction === 'up' ? -1 : 1)
      if (index < 0 || target < 0 || target >= siblings.length) return null

      const next = [...siblings]
      const [moved] = next.splice(index, 1)
      if (!moved) return null
      next.splice(target, 0, moved)

      const results = await Promise.all(
        next.map((sector, position) =>
          supabase
            .from('sectors')
            .update({ order_index: position + 1 })
            .eq('id', sector.id),
        ),
      )
      const firstError = results.find((result) => result.error)?.error ?? null
      return finish(firstError)
    },
    [finish, sectors],
  )

  // ── Routes ───────────────────────────────────────────────────────────────
  const createRoute = useCallback(
    async (sectorId: string, input: RouteInput) => {
      const siblings = routes.filter((route) => route.sector_id === sectorId)
      const nextOrder =
        siblings.reduce((max, route) => Math.max(max, route.order_index), 0) + 1
      const { error: mutationError } = await supabase
        .from('routes')
        .insert({ ...input, sector_id: sectorId, order_index: nextOrder })
      return finish(mutationError)
    },
    [finish, routes],
  )

  const updateRoute = useCallback(
    async (id: string, input: RouteInput) => {
      const { error: mutationError } = await supabase
        .from('routes')
        .update(input)
        .eq('id', id)
      return finish(mutationError)
    },
    [finish],
  )

  const deleteRoute = useCallback(
    async (id: string) => {
      const { error: mutationError } = await supabase
        .from('routes')
        .delete()
        .eq('id', id)
      return finish(mutationError)
    },
    [finish],
  )

  const moveRoute = useCallback(
    async (sectorId: string, routeId: string, direction: MoveDirection) => {
      const siblings = routes
        .filter((route) => route.sector_id === sectorId)
        .sort(byOrder)
      const index = siblings.findIndex((route) => route.id === routeId)
      const target = index + (direction === 'up' ? -1 : 1)
      if (index < 0 || target < 0 || target >= siblings.length) return null

      const next = [...siblings]
      const [moved] = next.splice(index, 1)
      if (!moved) return null
      next.splice(target, 0, moved)

      const results = await Promise.all(
        next.map((route, position) =>
          supabase
            .from('routes')
            .update({ order_index: position + 1 })
            .eq('id', route.id),
        ),
      )
      const firstError = results.find((result) => result.error)?.error ?? null
      return finish(firstError)
    },
    [finish, routes],
  )

  // ── Reports & people (the two RPCs) ──────────────────────────────────────
  const resolveReport = useCallback(
    async (reportId: string, resolved: boolean) => {
      const { error: mutationError } = await supabase.rpc('resolve_report', {
        p_report: reportId,
        p_resolved: resolved,
      })
      return finish(mutationError)
    },
    [finish],
  )

  const setRole = useCallback(
    async (userId: string, role: UserRole) => {
      const { error: mutationError } = await supabase.rpc('set_role', {
        p_user: userId,
        p_role: role,
      })
      return finish(mutationError)
    },
    [finish],
  )

  /**
   * Writes the three profile columns an admin may edit on anyone: display_name,
   * username, visibility. `role` is deliberately not here — set_role() owns it.
   *
   * RLS `USING` filters silently, so a non-admin's UPDATE matches 0 rows and
   * PostgREST reports success. `.select('id')` makes the affected rows visible,
   * which turns that silent no-op into a sentence the console can show.
   */
  const updatePerson = useCallback(
    async (userId: string, input: PersonInput): Promise<string | null> => {
      const { data, error: mutationError } = await supabase
        .from('profiles')
        .update(input)
        .eq('id', userId)
        .select('id')

      if (mutationError) {
        if (mutationError.code === '23505') {
          return 'That username is already taken — try another one.'
        }
        return mutationError.message
      }
      if (!data || data.length === 0) {
        return 'Only an admin can edit another climber. Your profile row is not an admin.'
      }

      await load()
      return null
    },
    [load],
  )

  return {
    crags,
    sectors,
    routes,
    reports,
    people,
    audit,
    loading,
    error,
    reload: load,
    createCrag,
    updateCrag,
    setCragArchived,
    verifyCrag,
    createSector,
    updateSector,
    deleteSector,
    moveSector,
    createRoute,
    updateRoute,
    deleteRoute,
    moveRoute,
    resolveReport,
    setRole,
    updatePerson,
  }
}
