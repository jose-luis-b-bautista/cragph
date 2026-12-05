import { ArrowDown, ArrowUp } from 'lucide-react'

import type { SortDirection } from '../lib/sort'

interface SortableHeaderProps {
  label: string
  key: string
  sortKey: string
  direction: SortDirection
  onSort: (key: string) => void
  className?: string
}

/**
 * A `<th>` whose label toggles the table's sort column. The active column
 * shows a direction arrow; inactive columns show a faded up/down pair so
 * every header reads as clickable.
 */
export function SortableHeader({
  label,
  key,
  sortKey,
  direction,
  onSort,
  className,
}: SortableHeaderProps) {
  const active = sortKey === key
  return (
    <th
      scope="col"
      className={className}
      aria-sort={
        active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'
      }
    >
      <button
        type="button"
        onClick={() => onSort(key)}
        aria-label={`Sort by ${label}`}
        className={`flex min-w-[1px] cursor-pointer select-none items-center gap-1 text-xs font-semibold uppercase tracking-wide transition-colors ${
          active ? 'font-black text-zinc-900' : 'text-zinc-500 hover:text-zinc-900'
        }`}
      >
        {label}
        <span
          className={`size-3.5 shrink-0 ${
            active
              ? direction === 'asc'
                ? 'text-sky-700'
                : 'text-rose-700'
              : 'text-zinc-400'
          }`}
        >
          {active ? (
            direction === 'asc' ? (
              <ArrowUp className="size-3.5" aria-hidden="true" />
            ) : (
              <ArrowDown className="size-3.5" aria-hidden="true" />
            )
          ) : (
            <>
              <ArrowUp className="size-3.5" aria-hidden="true" />
              <ArrowDown className="size-3.5" aria-hidden="true" />
            </>
          )}
        </span>
      </button>
    </th>
  )
}