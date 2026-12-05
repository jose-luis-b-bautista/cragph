/**
 * Deterministic seeds for the mock illustrations that stand in for photos.
 * Image uploads and photo galleries are out of scope for v1 (SPEC §1), so every
 * picture in the app is drawn from a name. The same name must always pick the
 * same picture — a crag's placeholder may not change between renders, and a
 * test has to be able to assert on it. FNV-1a keeps the hash stable and tiny.
 */
export function mockImageSeed(value: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/**
 * Pick one variant for `value`. The tuple type guarantees at least one entry,
 * so the fallback is total and the return type never widens to `undefined`
 * (`noUncheckedIndexedAccess` is on).
 */
export function mockImageVariant<T>(
  value: string,
  variants: readonly [T, ...T[]],
): T {
  return variants[mockImageSeed(value) % variants.length] ?? variants[0]
}

/** One or two uppercase initials for an avatar; '?' when the name is empty. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase()
}
