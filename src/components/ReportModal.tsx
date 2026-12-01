import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Database } from '../types/database'
import { Button, ErrorNotice, Field, Select, TextArea } from './ui'

export type ReportType = Database['public']['Enums']['report_type']

const TYPE_OPTIONS: ReadonlyArray<{ value: ReportType; label: string }> = [
  { value: 'bad_bolt', label: 'Bad or missing bolt' },
  { value: 'access_change', label: 'Access change' },
  { value: 'beta_fix', label: 'Beta needs a fix' },
]

export function ReportModal({
  open,
  onClose,
  cragId,
  routes,
}: {
  open: boolean
  onClose: () => void
  cragId: string
  routes: ReadonlyArray<{ id: string; name: string }>
}) {
  const [type, setType] = useState<ReportType>('bad_bolt')
  const [routeId, setRouteId] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{
    kind: 'error' | 'success'
    text: string
  } | null>(null)

  useEffect(() => {
    if (open) {
      setType('bad_bolt')
      setRouteId('')
      setMessage('')
      setFeedback(null)
      setSubmitting(false)
    }
  }, [open])

  if (!open) return null

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = message.trim()
    if (trimmed.length < 1 || trimmed.length > 500) {
      setFeedback({
        kind: 'error',
        text: 'Write 1–500 characters so a steward knows what to check.',
      })
      return
    }

    setSubmitting(true)
    setFeedback(null)
    const { error } = await supabase.from('reports').insert({
      crag_id: cragId,
      route_id: routeId || null,
      type,
      message: trimmed,
    })
    setSubmitting(false)

    if (error) {
      // reports_one_open_per_target: a repeat is a "thanks", not a DB toast.
      if (error.code === '23505' || error.message.includes('duplicate key')) {
        setFeedback({
          kind: 'success',
          text: 'Already reported — thanks. A steward has it on the list.',
        })
      } else {
        setFeedback({ kind: 'error', text: error.message })
      }
      return
    }

    setMessage('')
    setFeedback({
      kind: 'success',
      text: 'Thanks — a steward will review this report.',
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim/60 p-4 sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        className="w-full max-w-lg rounded-xl border border-zinc-200 bg-zinc-100 p-4 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="report-title" className="text-lg font-bold text-zinc-900">
            Flag an issue
          </h2>
          <Button variant="ghost" onClick={onClose} aria-label="Close report form">
            Close
          </Button>
        </div>

        <form className="mt-3 space-y-3" onSubmit={(event) => void handleSubmit(event)}>
          <Field label="Issue type" htmlFor="report-type">
            <Select
              id="report-type"
              value={type}
              onChange={(event) => setType(event.target.value as ReportType)}
              options={TYPE_OPTIONS}
            />
          </Field>

          <Field
            label="Route (optional)"
            htmlFor="report-route"
            hint="Leave blank for a crag-wide issue."
          >
            <Select
              id="report-route"
              value={routeId}
              onChange={(event) => setRouteId(event.target.value)}
              options={[
                { value: '', label: 'Whole crag' },
                ...routes.map((route) => ({
                  value: route.id,
                  label: route.name,
                })),
              ]}
            />
          </Field>

          <Field
            label="What did you see?"
            htmlFor="report-message"
            hint={`${message.trim().length}/500 characters`}
          >
            <TextArea
              id="report-message"
              value={message}
              maxLength={500}
              required
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Bolt hanger missing on the third clip…"
            />
          </Field>

          {feedback &&
            (feedback.kind === 'error' ? (
              <ErrorNotice message={feedback.text} />
            ) : (
              <p
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800"
              >
                {feedback.text}
              </p>
            ))}

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={submitting || message.trim().length === 0}
            >
              {submitting ? 'Sending…' : 'Submit report'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
