import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8')
const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8')

describe('iOS zoom guard', () => {
  it('forces 16px form controls under a coarse pointer', () => {
    expect(css).toContain('@media (hover: none) and (pointer: coarse)')
    expect(css).toMatch(
      /input,\s*select,\s*textarea\s*\{\s*font-size:\s*16px;?\s*\}/,
    )
  })
})

describe('viewport meta', () => {
  it('lets the user pinch-zoom', () => {
    const viewport = /<meta\s+name="viewport"\s+content="([^"]+)"/i.exec(html)
    expect(viewport).not.toBeNull()
    const content = viewport?.[1] ?? ''
    expect(content).toContain('width=device-width')
    expect(content).toContain('initial-scale=1')
    // Blocking pinch-zoom is the wrong fix for the iOS focus zoom bug.
    expect(content).not.toMatch(/maximum-scale|user-scalable/i)
  })
})
