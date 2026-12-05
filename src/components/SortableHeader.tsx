import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'

import type { SortDirection } from '../lib/sort'

interface SortableHeaderProps {
  label: string
  column: string
  sortKey: string
  direction: SortDirection
  onSort: (column: string) => void
  className?: string
}

/**
 * A `<th>` whose label toggles the table's sort column. The active column
 * shows a direction arrow; inactive columns show a single muted up/down
 * glyph so every header reads as clickable without visual noise.
 *
 * NOTE: the sort key prop is called `column`, never `key` — React reserves
 * `key` for reconciliation and would strip it before it reaches this
 * component, silently disabling sorting.
 */
export function SortableHeader({
  label,
  column,
  sortKey,
  direction,
  onSort,
  className,
}: SortableHeaderProps) {
  const active = sortKey === column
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
        onClick={() => onSort(column)}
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
            <ArrowUpDown className="size-3" aria-hidden="true" />
          )}
        </span>
      </button>
    </th>
  )
}