import type { Database } from '../types/database'

export type CragStatus = Database['public']['Enums']['crag_status']

const STATUS: Record<CragStatus, { label: string; className: string }> = {
  open: {
    label: 'Open',
    className: 'border-emerald-200 bg-emerald-100 text-emerald-800',
  },
  guide_required: {
    label: 'Guide required',
    className: 'border-amber-200 bg-amber-100 text-amber-800',
  },
  closed: {
    label: 'Closed',
    className: 'border-rose-200 bg-rose-100 text-rose-800',
  },
  wet: {
    label: 'Wet',
    className: 'border-sky-200 bg-sky-100 text-sky-800',
  },
}

export function statusLabel(status: CragStatus): string {
  return STATUS[status].label
}

export function StatusBadge({ status }: { status: CragStatus }) {
  const meta = STATUS[status]
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
    >
      {meta.label}
    </span>
  )
}
