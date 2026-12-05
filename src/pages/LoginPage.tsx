import { useState } from 'react'
import { Mountain } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import {
  Button,
  Card,
  ErrorNotice,
  Field,
  TextInput,
} from '../components/ui'
import { useAuth } from '../hooks/useAuth'

type Mode = 'signin' | 'signup'

export default function LoginPage() {
  const {
    session,
    profile,
    isAdmin,
    signInWithEmail,
    signUpWithEmail,
    signOut,
  } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const nextParam = new URLSearchParams(location.search).get('next') ?? '/'
  const safeNext = nextParam.startsWith('/') ? nextParam : '/'

  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const switchMode = (nextMode: Mode) => {
    setMode(nextMode)
    setError(null)
    setNotice(null)
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)

    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password)
        navigate(safeNext, { replace: true })
      } else {
        const { needsConfirmation } = await signUpWithEmail(email, password)
        if (needsConfirmation) {
          setNotice(
            'Check your inbox — confirm your email address, then sign in.',
          )
        } else {
          navigate(safeNext, { replace: true })
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign-in failed.')
    } finally {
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
              {isAdmin ? ' (admin)' : ''}.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                to={safeNext}
                className="inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-zinc-50"
              >
                {safeNext === '/' ? 'Browse crags' : 'Continue'}
              </Link>
              <Link
                to="/profile"
                className="inline-flex min-h-11 items-center rounded-lg border border-zinc-300 px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
              >
                Edit display name
              </Link>
              <Button variant="ghost" onClick={() => void signOut()}>
                Sign out
              </Button>
            </div>
          </>
        ) : (
          <form className="space-y-3" onSubmit={(event) => void handleSubmit(event)}>
            <p className="text-sm font-semibold text-zinc-700">
              {mode === 'signin' ? 'Sign in with email' : 'Create an account'}
            </p>

            <Field label="Email" htmlFor="auth-email">
              <TextInput
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>

            <Field
              label="Password"
              htmlFor="auth-password"
              hint="At least 6 characters."
            >
              <TextInput
                id="auth-password"
                type="password"
                autoComplete={
                  mode === 'signin' ? 'current-password' : 'new-password'
                }
                minLength={6}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>

            {error && <ErrorNotice message={error} />}
            {notice && (
              <p
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800"
              >
                {notice}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={busy}
            >
              {busy
                ? 'Please wait…'
                : mode === 'signin'
                  ? 'Sign in with email'
                  : 'Create account'}
            </Button>

            <button
              type="button"
              onClick={() =>
                switchMode(mode === 'signin' ? 'signup' : 'signin')
              }
              className="min-h-11 w-full text-center text-sm font-semibold text-sky-700 hover:underline"
            >
              {mode === 'signin'
                ? 'Need an account? Create one'
                : 'Already have an account? Sign in'}
            </button>

            <p className="text-center text-xs text-zinc-500">
              Email is the only sign-in method. We store a display name and a
              role, and never publish report authors on a public crag page.
            </p>
          </form>
        )}
      </Card>
    </div>
  )
}
