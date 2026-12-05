export type SortDirection = 'asc' | 'desc'

/**
 * Compare two cell values for client-side table sorting.
 *
 * `null`/`undefined` values sort last in both directions. Numbers compare
 * numerically; everything else compares as strings using numeric-aware
 * `localeCompare`, so "5.9" sorts below "5.10a" and dates order sensibly.
 */
export function compare(a: unknown, b: unknown): number {
  if (a === null || a === undefined) return 1
  if (b === null || b === undefined) return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), undefined, { numeric: true })
}