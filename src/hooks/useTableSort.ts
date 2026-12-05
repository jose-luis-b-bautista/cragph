import { useCallback, useMemo, useState } from 'react'

import type { SortDirection } from '../lib/sort'
import { compare } from '../lib/sort'

export interface UseTableSortOptions<T> {
  data: ReadonlyArray<T>
  getValue: (row: T, key: string) => unknown
  initialKey?: string
  initialDirection?: SortDirection
}

export interface UseTableSortReturn<T> {
  sorted: ReadonlyArray<T>
  sortKey: string
  direction: SortDirection
  setSortKey: (key: string) => void
}

/**
 * Client-side sorting for HTML tables. State lives here so each table owns
 * its sort column and direction: clicking the active header flips the
 * direction, and picking a new column sorts it ascending.
 */
export function useTableSort<T>({
  data,
  getValue,
  initialKey,
  initialDirection = 'asc',
}: UseTableSortOptions<T>): UseTableSortReturn<T> {
  const [sortKey, setSortKeyState] = useState<string>(initialKey ?? '')
  const [direction, setDirection] = useState<SortDirection>(initialDirection)

  const setSortKey = useCallback(
    (key: string) => {
      if (key === sortKey) {
        setDirection((current) => (current === 'asc' ? 'desc' : 'asc'))
      } else {
        setSortKeyState(key)
        setDirection('asc')
      }
    },
    [sortKey],
  )

  const sorted = useMemo(() => {
    if (!sortKey) return data
    const dir = direction === 'asc' ? 1 : -1
    return [...data].sort((a, b) =>
      compare(getValue(a, sortKey), getValue(b, sortKey)) * dir,
    )
  }, [data, sortKey, direction, getValue])

  return { sorted, sortKey, direction, setSortKey }
}