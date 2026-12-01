const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS
const YEAR_DAYS = 365

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'} ago`
}

/**
 * Human relative time. `now` is injectable on purpose: every test supplies a
 * fixed clock instead of calling `new Date()` (SPEC §7.2). A future timestamp
 * reads "just now" so clock skew never renders "-1d".
 */
export function formatRelativeTime(
  value: string | Date | null | undefined,
  now: Date = new Date(),
): string {
  if (value === null || value === undefined) return 'unknown'
  const date = value instanceof Date ? value : new Date(value)
  const ms = date.getTime()
  if (Number.isNaN(ms)) return 'unknown'

  const elapsed = now.getTime() - ms
  if (elapsed < MINUTE_MS) return 'just now'
  if (elapsed < HOUR_MS) return plural(Math.floor(elapsed / MINUTE_MS), 'minute')
  if (elapsed < DAY_MS) return plural(Math.floor(elapsed / HOUR_MS), 'hour')

  const days = Math.floor(elapsed / DAY_MS)
  if (days < 30) return plural(days, 'day')
  if (days < YEAR_DAYS) return plural(Math.floor(days / 30), 'month')
  return plural(Math.floor(days / YEAR_DAYS), 'year')
}

/** Short absolute date for join dates and audit timestamps. */
export function formatDate(value: string | Date | null | undefined): string {
  if (value === null || value === undefined) return '—'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}
