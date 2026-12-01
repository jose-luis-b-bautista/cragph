import { BadgeCheck } from 'lucide-react'
import { formatRelativeTime } from '../lib/date'
import { freshnessLevel, type FreshnessLevel } from '../lib/freshness'

const LEVEL_CLASSES: Record<FreshnessLevel, string> = {
  fresh: 'border-emerald-200 bg-emerald-100 text-emerald-800',
  aging: 'border-amber-200 bg-amber-100 text-amber-800',
  stale: 'border-rose-200 bg-rose-100 text-rose-800',
}

/**
 * The freshness pill. `now` is injectable so tests can sit exactly on the
 * 90/365-day boundaries instead of sleeping a year (SPEC §7.2).
 */
export function VerifiedBadge({
  lastVerifiedAt,
  now,
}: {
  lastVerifiedAt: string | Date | null | undefined
  now?: Date
}) {
  const level = freshnessLevel(lastVerifiedAt, now)
  const relative = formatRelativeTime(lastVerifiedAt, now)
  return (
    <span
      data-level={level}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${LEVEL_CLASSES[level]}`}
    >
      <BadgeCheck aria-hidden="true" className="size-3.5" />
      {relative === 'just now'
        ? 'Verified just now'
        : `Verified ${relative}`}
    </span>
  )
}
