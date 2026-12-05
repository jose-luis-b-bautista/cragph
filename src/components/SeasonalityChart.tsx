import type { MonthlyAscents } from '../hooks/useAscents'

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

function monthKey(date: Date): string {
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  return `${date.getUTCFullYear()}-${month}`
}

/**
 * Native SVG-free seasonality chart. No chart library: twelve proportional
 * bars, each labelled, with the count available via title/aria text.
 */
export function SeasonalityChart({
  months,
  sectorName,
}: {
  months: MonthlyAscents[]
  sectorName: string
}) {
  const now = new Date()
  const byMonth = new Map(
    months.map((month) => [month.month.slice(0, 7), month.ascent_count]),
  )
  const series = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (11 - index), 1),
    )
    const key = monthKey(date)
    return {
      key,
      label: MONTH_LABELS[date.getUTCMonth()] ?? '',
      count: byMonth.get(key) ?? 0,
    }
  })
  const max = Math.max(1, ...series.map((point) => point.count))
  const total = series.reduce((sum, point) => sum + point.count, 0)

  return (
    <figure className="rounded-xl border border-zinc-200 bg-zinc-100 p-3">
      <figcaption>
        <h2 className="text-sm font-bold text-zinc-900">
          Seasonality — {sectorName}
        </h2>
        <p className="text-xs text-zinc-500">
          Logged ascents by month, last 12 months.
        </p>
      </figcaption>

      <div
        role="img"
        aria-label={`Monthly ascents for ${sectorName}: ${series
          .map((point) => `${point.label} ${point.count}`)
          .join(', ')}`}
        className="mt-3 flex h-40 items-end gap-1"
      >
        {series.map((point) => (
          <div
            key={point.key}
            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
            title={`${point.label}: ${point.count} ascent${point.count === 1 ? '' : 's'}`}
          >
            <span className="text-[10px] font-semibold text-zinc-600">
              {point.count > 0 ? point.count : ''}
            </span>
            <div
              className="w-full rounded-t bg-emerald-700"
              style={{
                height: `${point.count === 0 ? 2 : Math.max(8, (point.count / max) * 100)}%`,
              }}
            />
            <span className="text-[10px] text-zinc-500">{point.label}</span>
          </div>
        ))}
      </div>

      <p className="mt-2 text-xs text-zinc-500">
        {total === 0
          ? 'No ascents logged yet — the chart fills in as climbers log sends.'
          : `${total} logged ascent${total === 1 ? '' : 's'} in the last 12 months.`}
      </p>
    </figure>
  )
}
