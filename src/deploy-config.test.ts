import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('Cloudflare Pages deploy config', () => {
  it('rewrites every path to the SPA entry', () => {
    const contents = readFileSync(
      join(process.cwd(), 'public', '_redirects'),
      'utf8',
    )
    // A bad source string once failed a whole deployment; this test is the
    // reason a deep link survives a hard refresh (SPEC §8.1).
    expect(contents).toMatch(/^\/\*\s+\/index\.html\s+200\s*$/m)
  })
})
