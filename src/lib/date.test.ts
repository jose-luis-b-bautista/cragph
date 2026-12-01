import { describe, expect, it } from 'vitest'
import { formatDate, formatRelativeTime } from './date'

const NOW = new Date('2026-11-30T12:00:00.000Z')
const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

function before(ms: number): Date {
  return new Date(NOW.getTime() - ms)
}

describe('formatRelativeTime', () => {
  it('reads "just now" within a minute', () => {
    expect(formatRelativeTime(before(30 * 1000), NOW)).toBe('just now')
    expect(formatRelativeTime(before(0), NOW)).toBe('just now')
  })

  it('reads "just now" for a future timestamp from clock skew', () => {
    expect(formatRelativeTime(new Date(NOW.getTime() + 5 * MINUTE), NOW)).toBe(
      'just now',
    )
  })

  it('counts minutes, hours and days', () => {
    expect(formatRelativeTime(before(MINUTE), NOW)).toBe('1 minute ago')
    expect(formatRelativeTime(before(5 * MINUTE), NOW)).toBe('5 minutes ago')
    expect(formatRelativeTime(before(HOUR), NOW)).toBe('1 hour ago')
    expect(formatRelativeTime(before(2 * DAY), NOW)).toBe('2 days ago')
  })

  it('counts months and years', () => {
    expect(formatRelativeTime(before(45 * DAY), NOW)).toBe('1 month ago')
    expect(formatRelativeTime(before(400 * DAY), NOW)).toBe('1 year ago')
  })

  it('never renders null or undefined', () => {
    expect(formatRelativeTime(null, NOW)).toBe('unknown')
    expect(formatRelativeTime('not-a-date', NOW)).toBe('unknown')
  })
})

describe('formatDate', () => {
  it('renders an em dash for missing values', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDate('nope')).toBe('—')
  })

  it('renders a readable date', () => {
    expect(formatDate('2026-11-30T12:00:00.000Z')).toMatch(/2026/)
  })
})
