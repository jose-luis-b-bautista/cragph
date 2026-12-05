import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Database } from '../types/database'

export type SharedProfileAscent = {
  climbed_on: string
  route_name: string
  grade_yds: string | null
  grade_french: string | null
  style: Database['public']['Enums']['route_style'] | null
  sector_name: string
  crag_name: string
  crag_slug: string
}

export type SharedProfilePayload = {
  profile: {
    username: string
    display_name: string
    created_at: string
  }
  ascent_count: number
  ascents: SharedProfileAscent[]
}

/**
 * The RPC returns `Json`, and `null` for BOTH "unknown handle" and "private
 * profile" (so a share link cannot probe for accounts). Validate the shape we
 * rely on instead of casting blindly — a payload without `profile` is treated
 * as not-found, never rendered as a half-empty page.
 */
function isPayload(value: unknown): value is SharedProfilePayload {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  const profile = candidate.profile
  return (
    typeof profile === 'object' &&
    profile !== null &&
    typeof (profile as Record<string, unknown>).username === 'string' &&
    typeof (profile as Record<string, unknown>).display_name === 'string' &&
    Array.isArray(candidate.ascents)
  )
}

export function useSharedProfile(username: string | undefined) {
  const [payload, setPayload] = useState<SharedProfilePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    const load = async () => {
      if (!username) {
        setPayload(null)
        setNotFound(true)
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)
      setNotFound(false)

      const { data, error: rpcError } = await supabase.rpc('shared_profile', {
        p_username: username,
      })

      if (!active) return
      if (rpcError) {
        setError(rpcError.message)
        setPayload(null)
        setLoading(false)
        return
      }

      if (!isPayload(data)) {
        setPayload(null)
        setNotFound(true)
        setLoading(false)
        return
      }

      setPayload(data)
      setLoading(false)
    }

    void load()
    return () => {
      active = false
    }
  }, [username])

  return { payload, loading, notFound, error }
}
