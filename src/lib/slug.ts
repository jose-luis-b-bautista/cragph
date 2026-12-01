/**
 * Must match the database constraint on `crags.slug`:
 *   slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
 * Slugs are generated once, at creation, and frozen by a trigger afterwards
 * (R15): people bookmark and share `/crags/<slug>`.
 */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

export function slugify(input: string): string {
  const ascii = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  const slug = ascii
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  // A name made only of punctuation still needs a valid slug.
  return slug || 'crag'
}

export function isValidSlug(value: string): boolean {
  return SLUG_PATTERN.test(value)
}
