import { useState } from 'react'
import { Mountain } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { Button, Card, ErrorNotice } from '../components/ui'
import { useAuth } from '../hooks/useAuth'

export default function LoginPage() {
  const { session, profile, signInWithGoogle, signOut } = useAuth()
  const location = useLocation()
  const next = new URLSearchParams(location.search).get('next') ?? '/'
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSignIn = async () => {
    setBusy(true)
    setError(null)
    try {
      await signInWithGoogle(next)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign-in failed.')
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-4 py-8">
      <div className="text-center">
        <Mountain
          aria-hidden="true"
          className="mx-auto size-10 text-emerald-700"
        />
        <h1 className="mt-2 text-2xl font-black">Sign in to CragPH</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Reading crag beta is free and always will be. An account lets you
          confirm info is current and flag access changes, bad bolts or stale
          beta.
        </p>
      </div>

      <Card className="space-y-3">
        {session ? (
          <>
            <p className="text-sm text-zinc-700">
              Signed in as{' '}
              <strong>{profile?.display_name ?? 'Climber'}</strong>
              {profile?.role === 'steward' ? ' (steward)' : ''}.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/"
                className="inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-zinc-50"
              >
                Browse crags
              </Link>
              <Button variant="ghost" onClick={() => void signOut()}>
                Sign out
              </Button>
            </div>
          </>
        ) : (
          <>
            <Button
              variant="primary"
              className="w-full"
              onClick={() => void handleSignIn()}
              disabled={busy}
            >
              {busy ? 'Opening Google…' : 'Continue with Google'}
            </Button>
            {error && <ErrorNotice message={error} />}
            <p className="text-center text-xs text-zinc-500">
              We store a display name and a role. We never publish report
              authors on a public crag page.
            </p>
          </>
        )}
      </Card>
    </div>
  )
}
