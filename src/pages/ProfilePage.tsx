import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { MockAvatar } from '../components/MockAvatar'
import {
  Button,
  Card,
  ErrorNotice,
  Field,
  Select,
  Skeleton,
  TextInput,
} from '../components/ui'
import { useAuth, type ProfileVisibility } from '../hooks/useAuth'
import { profileSharePath } from '../lib/username'

const VISIBILITY_OPTIONS: ReadonlyArray<{
  value: ProfileVisibility
  label: string
}> = [
  { value: 'private', label: 'Private — only you' },
  { value: 'public', label: 'Public — anyone with the link' },
]

/**
 * Self-service identity: `display_name`, `username` and `visibility` are the
 * three columns the profiles grant lets a climber write on their own row. Role
 * stays read-only here — `set_role()` is the only path (R15), and an admin uses
 * /admin → People to edit someone else's row.
 */
export default function ProfilePage() {
  const { profile, updateIdentity } = useAuth()
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '')
  const [username, setUsername] = useState(profile?.username ?? '')
  const [visibility, setVisibility] = useState<ProfileVisibility>(
    profile?.visibility ?? 'private',
  )
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setDisplayName(profile?.display_name ?? '')
    setUsername(profile?.username ?? '')
    setVisibility(profile?.visibility ?? 'private')
  }, [profile?.display_name, profile?.username, profile?.visibility])

  if (!profile) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-48 w-full" />
        <p className="text-sm text-zinc-600">
          Your profile could not be loaded. Sign out and back in to retry.
        </p>
      </div>
    )
  }

  const savedUsername = profile.username ?? ''
  const unchanged =
    displayName.trim() === profile.display_name &&
    username.trim().replace(/^@/, '').toLowerCase() === savedUsername &&
    visibility === profile.visibility

  const sharePath = profile.username
    ? profileSharePath(profile.username)
    : null

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)

    try {
      await updateIdentity({
        display_name: displayName,
        username,
        visibility,
      })
      setNotice('Profile saved.')
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not save your profile.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <header className="flex items-start gap-3">
        <MockAvatar
          name={profile.display_name}
          className="size-14 shrink-0 rounded-full border border-zinc-200"
        />
        <div>
          <h1 className="text-2xl font-black tracking-tight">Your profile</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Your display name is what other climbers see next to the ascents and
            reports you log. A username gives you a shareable, read-only page;
            visibility decides whether that page opens for anyone. Email stays
            private and is never shown.
          </p>
        </div>
      </header>

      <Card className="space-y-3">
        <form
          className="space-y-3"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <Field
            label="Display name"
            htmlFor="profile-display-name"
            hint="1–60 characters; leading and trailing spaces are trimmed."
          >
            <TextInput
              id="profile-display-name"
              required
              maxLength={60}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
          </Field>

          <Field
            label="Username (optional)"
            htmlFor="profile-username"
            hint="Lowercase letters, numbers and underscores, 3–24 characters."
          >
            <TextInput
              id="profile-username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={25}
              value={username}
              placeholder="ana_climber"
              onChange={(event) => setUsername(event.target.value)}
            />
          </Field>

          <Field
            label="Profile visibility"
            htmlFor="profile-visibility"
            hint="A private profile has no public page. An admin can still see it."
          >
            <Select
              id="profile-visibility"
              options={VISIBILITY_OPTIONS}
              value={visibility}
              onChange={(event) =>
                setVisibility(event.target.value as ProfileVisibility)
              }
            />
          </Field>

          {sharePath && (
            <p className="text-sm text-zinc-600">
              Public page:{' '}
              <Link
                to={sharePath}
                className="font-mono font-semibold text-emerald-700 hover:underline"
              >
                {sharePath}
              </Link>{' '}
              {visibility === 'public'
                ? '— anyone with this link can open it.'
                : '— it stays closed while your profile is private.'}
            </p>
          )}

          {error && <ErrorNotice message={error} />}
          {notice && (
            <p
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800"
            >
              {notice}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="primary" disabled={busy || unchanged}>
              {busy ? 'Saving…' : 'Save profile'}
            </Button>
            <span className="text-xs text-zinc-500">
              Role:{' '}
              <strong className="text-zinc-700">
                {profile.is_admin ? 'admin' : 'climber'}
              </strong>
              {profile.is_admin
                ? ' — you can open the admin console.'
                : ' — an admin can promote you from Admin → People.'}
            </span>
          </div>
        </form>

        <Link
          to="/"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-sky-700 hover:underline"
        >
          ← Back to crags
        </Link>
      </Card>
    </div>
  )
}
