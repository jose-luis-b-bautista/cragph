import { describe, expect, it } from 'vitest'
import { ageInDays, AGING_DAYS, FRESH_DAYS, freshnessLevel } from './freshness'

const NOW = new Date('2026-11-30T12:00:00.000Z')
const DAY = 24 * 60 * 60 * 1000

function at(daysAgo: number): string {
  return new Date(NOW.getTime() - daysAgo * DAY).toISOString()
}

describe('ageInDays', () => {
  it('counts whole days', () => {
    expect(ageInDays(at(0), NOW)).toBe(0)
    expect(ageInDays(at(1), NOW)).toBe(1)
    expect(ageInDays(at(89), NOW)).toBe(89)
  })

  it('clamps clock skew to zero instead of reading "-1d"', () => {
    expect(ageInDays(at(-2), NOW)).toBe(0)
    expect(freshnessLevel(at(-2), NOW)).toBe('fresh')
  })

  it('treats missing and invalid timestamps as infinitely old', () => {
    expect(ageInDays(null, NOW)).toBe(Number.POSITIVE_INFINITY)
    expect(ageInDays(undefined, NOW)).toBe(Number.POSITIVE_INFINITY)
    expect(ageInDays('not-a-date', NOW)).toBe(Number.POSITIVE_INFINITY)
  })
})

describe('freshnessLevel', () => {
  it('is green below 90 days', () => {
    expect(freshnessLevel(at(0), NOW)).toBe('fresh')
    expect(freshnessLevel(at(FRESH_DAYS - 1), NOW)).toBe('fresh')
  })

  it('is amber from 90 through 365 days', () => {
    expect(freshnessLevel(at(90), NOW)).toBe('aging')
    expect(freshnessLevel(at(AGING_DAYS), NOW)).toBe('aging')
  })

  it('is red past 365 days', () => {
    expect(freshnessLevel(at(366), NOW)).toBe('stale')
  })

  it('renders a missing timestamp as stale, not an error', () => {
    expect(freshnessLevel(null, NOW)).toBe('stale')
  })
})
