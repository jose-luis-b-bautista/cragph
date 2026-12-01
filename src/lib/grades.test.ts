import { beforeEach, describe, expect, it } from 'vitest'
import {
  convertGrade,
  displayGrade,
  GRADE_SYSTEM_STORAGE_KEY,
  readGradeSystem,
  writeGradeSystem,
} from './grades'

beforeEach(() => {
  window.localStorage.clear()
})

describe('displayGrade', () => {
  const route = { grade_yds: '5.10a', grade_french: '6a' }

  it('shows the selected system', () => {
    expect(displayGrade(route, 'yds')).toBe('5.10a')
    expect(displayGrade(route, 'french')).toBe('6a')
  })

  it('falls back to the conversion table when one side is missing', () => {
    expect(displayGrade({ grade_yds: '5.11a', grade_french: null }, 'french')).toBe(
      '6b+',
    )
    expect(displayGrade({ grade_yds: null, grade_french: '6c' }, 'yds')).toBe(
      '5.11b',
    )
  })

  it('renders an em dash when both grades are null, never "null"', () => {
    expect(displayGrade({ grade_yds: null, grade_french: null }, 'yds')).toBe('—')
    expect(displayGrade({ grade_yds: null, grade_french: null }, 'french')).toBe(
      '—',
    )
  })
})

describe('convertGrade', () => {
  it('maps both directions', () => {
    expect(convertGrade('5.12a', 'french')).toBe('7a+')
    expect(convertGrade('7a+', 'yds')).toBe('5.12a')
  })

  it('leaves an unknown grade untouched rather than losing it', () => {
    expect(convertGrade('V4', 'french')).toBe('V4')
    expect(convertGrade('  ', 'french')).toBe('—')
  })
})

describe('grade system preference', () => {
  it('defaults to YDS', () => {
    expect(readGradeSystem()).toBe('yds')
  })

  it('persists the French toggle per browser', () => {
    writeGradeSystem('french')
    expect(window.localStorage.getItem(GRADE_SYSTEM_STORAGE_KEY)).toBe('french')
    expect(readGradeSystem()).toBe('french')
  })
})
