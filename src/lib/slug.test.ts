import { describe, expect, it } from 'vitest'
import { isValidSlug, SLUG_PATTERN, slugify } from './slug'

describe('slugify', () => {
  it('lowercases and hyphenates spaces', () => {
    expect(slugify('Wawa Dam')).toBe('wawa-dam')
    expect(slugify('Poop Deck Area')).toBe('poop-deck-area')
  })

  it('collapses accents and punctuation', () => {
    expect(slugify('Café & Bar')).toBe('cafe-bar')
    expect(slugify('Ñoño Wall')).toBe('nono-wall')
    expect(slugify('Mount  Pinatubo!!')).toBe('mount-pinatubo')
  })

  it('never leaves a leading or trailing hyphen', () => {
    expect(slugify('  -- Main Wall -- ')).toBe('main-wall')
    expect(slugify('!!!')).toBe('crag')
  })

  it('always matches the database check constraint', () => {
    for (const name of [
      'Wawa Dam',
      'Cantabaco',
      'Café & Bar',
      'Ñoño Wall',
      '...',
      'A—B',
    ]) {
      expect(slugify(name)).toMatch(SLUG_PATTERN)
    }
  })
})

describe('isValidSlug', () => {
  it('accepts database-valid slugs', () => {
    expect(isValidSlug('wawa-dam')).toBe(true)
    expect(isValidSlug('cantabaco')).toBe(true)
    expect(isValidSlug('main-wall-2')).toBe(true)
  })

  it('rejects what the database would reject', () => {
    expect(isValidSlug('Wawa-Dam')).toBe(false)
    expect(isValidSlug('-wawa')).toBe(false)
    expect(isValidSlug('wawa--dam')).toBe(false)
    expect(isValidSlug('wawa dam')).toBe(false)
  })
})
