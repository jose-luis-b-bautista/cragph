/**
 * Must match the `profiles_username_format` check constraint:
 *   username ~ '^[a-z0-9_]{3,24}$'
 * The app normalises before writing so the climber gets a readable message;
 * the constraint (and the case-insensitive unique index) remain the guarantee.
 */
export const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/

export type UsernameResult = { value: string } | { error: string }

/**
 * Normalises a typed handle: trims, lowercases, drops a leading "@".
 * Returns the first problem instead of a value, so a form can show it inline.
 */
export function normaliseUsername(raw: string): UsernameResult {
  const value = raw.trim().toLowerCase().replace(/^@/, '')

  if (value.length === 0) {
    return { error: 'Enter a username.' }
  }
  if (value.length < 3) {
    return { error: 'Username must be at least 3 characters.' }
  }
  if (value.length > 24) {
    return { error: 'Username must be 24 characters or fewer.' }
  }
  if (!USERNAME_PATTERN.test(value)) {
    return {
      error: 'Usernames can only use letters, numbers and underscores.',
    }
  }
  return { value }
}

/** The shareable, public path for a handle. */
export function profileSharePath(username: string): string {
  return `/u/${encodeURIComponent(username)}`
}
