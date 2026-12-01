import { cleanup, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { VerifiedBadge } from './VerifiedBadge'

const NOW = new Date('2026-11-30T12:00:00.000Z')
const DAY = 24 * 60 * 60 * 1000

function ago(days: number): string {
  return new Date(NOW.getTime() - days * DAY).toISOString()
}

function renderBadge(days: number) {
  render(<VerifiedBadge lastVerifiedAt={ago(days)} now={NOW} />)
  return screen.getByText(/Verified/)
}

describe('VerifiedBadge', () => {
  it('is green below 90 days', () => {
    const badge = renderBadge(89)
    expect(badge.getAttribute('data-level')).toBe('fresh')
    expect(badge.className).toContain('emerald')
  })

  it('is amber at 90 and 365 days', () => {
    const ninety = renderBadge(90)
    expect(ninety.getAttribute('data-level')).toBe('aging')
    expect(ninety.className).toContain('amber')

    cleanup()
    const year = renderBadge(365)
    expect(year.getAttribute('data-level')).toBe('aging')
    expect(year.className).toContain('amber')
  })

  it('is red past 365 days', () => {
    const badge = renderBadge(366)
    expect(badge.getAttribute('data-level')).toBe('stale')
    expect(badge.className).toContain('rose')
  })

  it('reads "just now" for a clock-skewed future timestamp', () => {
    render(<VerifiedBadge lastVerifiedAt={ago(-1)} now={NOW} />)
    expect(screen.getByText('Verified just now')).not.toBeNull()
  })
})
