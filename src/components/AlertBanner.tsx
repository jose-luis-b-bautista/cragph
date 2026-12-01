import { AlertTriangle } from 'lucide-react'
import { formatRelativeTime } from '../lib/date'
import type { Database } from '../types/database'

export type AlertType = Database['public']['Enums']['report_type']

const TYPE_LABEL: Record<AlertType, string> = {
  bad_bolt: 'Bad bolt',
  access_change: 'Access change',
  beta_fix: 'Beta fix',
}

export type AlertItem = {
  id: string
  type: AlertType
  created_at: string
  message?: string | null
  reporter_name?: string | null
}

/**
 * One component, two payloads (SPEC §5.6). Signed out reads the anonymised
 * `crag_alerts` view: type + age only, never the message or the reporter.
 * Signed in reads `reports` and can show both.
 */
export function AlertBanner({
  items,
  signedIn,
}: {
  items: AlertItem[]
  signedIn: boolean
}) {
  if (items.length === 0) return null

  return (
    <div
      role="alert"
      className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3"
    >
      {items.map((item) => (
        <p
          key={item.id}
          className="flex items-start gap-2 text-sm font-medium text-amber-900"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong>{TYPE_LABEL[item.type]}</strong>
            {signedIn ? (
              <>
                {' '}
                · {formatRelativeTime(item.created_at)}
                {item.message ? ` — ${item.message}` : ''}
                {` — reported by ${item.reporter_name ?? 'a climber'}`}
              </>
            ) : (
              <>
                {' '}
                reported {formatRelativeTime(item.created_at)} — sign in for
                details.
              </>
            )}
          </span>
        </p>
      ))}
    </div>
  )
}
