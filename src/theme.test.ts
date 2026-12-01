import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(process.cwd(), 'src', 'index.css'), 'utf8')

/** Return the declarations inside the first block whose selector matches. */
function block(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`(?:^|\\n)${escaped}\\s*\\{`).exec(css)
  expect(match, `missing block ${selector}`).not.toBeNull()
  if (!match) return ''

  const start = css.indexOf('{', match.index)
  let depth = 0
  for (let index = start; index < css.length; index += 1) {
    if (css[index] === '{') depth += 1
    if (css[index] === '}') {
      depth -= 1
      if (depth === 0) return css.slice(start + 1, index)
    }
  }
  return ''
}

function tokens(source: string): Map<string, string> {
  const map = new Map<string, string>()
  for (const match of source.matchAll(
    /--color-([a-z]+-\d+):\s*(#[0-9a-fA-F]{3,8});/g,
  )) {
    const name = match[1]
    const value = match[2]
    if (name && value) map.set(name, value)
  }
  return map
}

function luminance(hex: string): number {
  const clean = hex.replace('#', '')
  const expanded =
    clean.length === 3
      ? clean
          .split('')
          .map((char) => char + char)
          .join('')
      : clean
  const channels = [0, 2, 4].map((offset) => {
    const value = Number.parseInt(expanded.slice(offset, offset + 2), 16) / 255
    return value <= 0.03928
      ? value / 12.92
      : ((value + 0.055) / 1.055) ** 2.4
  })
  return (
    0.2126 * (channels[0] ?? 0) +
    0.7152 * (channels[1] ?? 0) +
    0.0722 * (channels[2] ?? 0)
  )
}

function contrast(foreground: string, background: string): number {
  const a = luminance(foreground)
  const b = luminance(background)
  const lighter = Math.max(a, b)
  const darker = Math.min(a, b)
  return (lighter + 0.05) / (darker + 0.05)
}

const PAIRS: ReadonlyArray<[string, string]> = [
  ['zinc-900', 'zinc-50'],
  ['zinc-600', 'zinc-50'],
  ['zinc-500', 'zinc-50'],
  ['emerald-800', 'emerald-100'],
  ['emerald-700', 'emerald-50'],
  ['amber-800', 'amber-100'],
  ['amber-800', 'amber-50'],
  ['amber-700', 'amber-50'],
  ['rose-800', 'rose-100'],
  ['rose-700', 'rose-50'],
  ['sky-800', 'sky-100'],
  ['sky-700', 'zinc-50'],
  ['zinc-50', 'emerald-700'],
  ['zinc-50', 'rose-700'],
]

describe.each([
  ['light', tokens(block('@theme'))],
  ['dark', tokens(block('.dark'))],
])('%s theme token contrast', (_name, palette) => {
  it.each(PAIRS)(
    '%s on %s passes WCAG AA (>= 4.5)',
    (foreground, background) => {
      const fg = palette.get(foreground)
      const bg = palette.get(background)
      expect(fg, `missing --color-${foreground}`).toBeDefined()
      expect(bg, `missing --color-${background}`).toBeDefined()
      expect(contrast(fg ?? '#000000', bg ?? '#ffffff')).toBeGreaterThanOrEqual(
        4.5,
      )
    },
  )
})
