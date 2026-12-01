import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Database } from '../types/database'

export type CragSummary = Database['public']['Views']['crag_summary']['Row']

export function useCrags() {
  const [crags, setCrags] = useState<CragSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    // One query against the view: counts are already in it, so there is no N+1
    // and no client-side join (SPEC §6.2).
    const { data, error: queryError } = await supabase
      .from('crag_summary')
      .select('*')
      .order('name')

    if (queryError) {
      setError(queryError.message)
      setCrags([])
    } else {
      setCrags(data ?? [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return { crags, loading, error, reload: load }
}
