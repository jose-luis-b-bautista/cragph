import { useEffect, useState } from 'react'
import { Button, ErrorNotice, Field, TextInput } from './ui'

function localToday(): string {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
}

export function AscentModal({
  route,
  onClose,
  onSubmit,
}: {
  route: { id: string; name: string } | null
  onClose: () => void
  onSubmit: (routeId: string, climbedOn: string) => Promise<string | null>
}) {
  const [climbedOn, setClimbedOn] = useState(localToday)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (route) {
      setClimbedOn(localToday())
      setError(null)
      setBusy(false)
    }
  }, [route])

  if (!route) return null

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const message = await onSubmit(route.id, climbedOn)
    setBusy(false)
    if (message) {
      setError(message)
      return
    }
    onClose()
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
        aria-labelledby="ascent-title"
        className="w-full max-w-md rounded-xl border border-zinc-200 bg-zinc-100 p-4 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="ascent-title" className="text-lg font-bold text-zinc-900">
            Log an ascent
          </h2>
          <Button variant="ghost" onClick={onClose} aria-label="Close ascent form">
            Close
          </Button>
        </div>

        <p className="mt-1 text-sm text-zinc-600">{route.name}</p>

        <form className="mt-3 space-y-3" onSubmit={(event) => void handleSubmit(event)}>
          <Field
            label="Date climbed"
            htmlFor="ascent-date"
            hint="Today or an earlier date."
          >
            <TextInput
              id="ascent-date"
              type="date"
              required
              max={localToday()}
              value={climbedOn}
              onChange={(event) => setClimbedOn(event.target.value)}
            />
          </Field>

          {error && <ErrorNotice message={error} />}

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Logging…' : 'Log ascent'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
