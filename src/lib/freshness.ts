/**
 * Freshness thresholds. These four numbers are the whole product promise:
 * beta under 90 days old is green, 90–365 is amber, older than a year is red.
 * They live here so the badge, the list card and the tests cannot disagree.
 */
export const FRESH_DAYS = 90
export const AGING_DAYS = 365

const DAY_MS = 24 * 60 * 60 * 1000

export type FreshnessLevel = 'fresh' | 'aging' | 'stale'

/**
 * Whole days since `value`. A missing or unparseable timestamp is infinitely
 * old; a future timestamp (clock skew between browser and Postgres) clamps to
 * 0 so it reads "just now", never "-1d" (SPEC §7.2).
 */
export function ageInDays(
  value: string | Date | null | undefined,
  now: Date = new Date(),
): number {
  if (value === null || value === undefined) return Number.POSITIVE_INFINITY
  const then = value instanceof Date ? value : new Date(value)
  const ms = then.getTime()
  if (Number.isNaN(ms)) return Number.POSITIVE_INFINITY
  return Math.max(0, Math.floor((now.getTime() - ms) / DAY_MS))
}

/** `< 90d` fresh (green), `90–365d` aging (amber), `> 365d` stale (red). */
export function freshnessLevel(
  value: string | Date | null | undefined,
  now: Date = new Date(),
): FreshnessLevel {
  const days = ageInDays(value, now)
  if (days < FRESH_DAYS) return 'fresh'
  if (days <= AGING_DAYS) return 'aging'
  return 'stale'
}
