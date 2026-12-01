import { describe, expect, it } from 'vitest'
import { googleMapsSearchUrl } from './maps'

describe('googleMapsSearchUrl', () => {
  it('builds a Google Maps search link', () => {
    expect(googleMapsSearchUrl('Wawa Dam')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Wawa%20Dam',
    )
  })

  it('encodes spaces, ampersands and hashes', () => {
    const url = googleMapsSearchUrl('Wawa & gate #2')

    expect(url).toContain('Wawa%20%26%20gate%20%232')
    expect(url).not.toContain(' ')
    expect(url).not.toContain('#2')
    // Exactly one query separator survives in the template.
    expect(url.split('?')).toHaveLength(2)
  })
})
