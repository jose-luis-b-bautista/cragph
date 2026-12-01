export type GradeSystem = 'yds' | 'french'

export const GRADE_SYSTEM_STORAGE_KEY = 'cragph.gradeSystem'

/** Conversion table for routes that only carry one system. */
export const YDS_TO_FRENCH: Record<string, string> = {
  '5.5': '4b',
  '5.6': '4c',
  '5.7': '5a',
  '5.8': '5b',
  '5.9': '5c',
  '5.10a': '6a',
  '5.10b': '6a+',
  '5.10c': '6b',
  '5.10d': '6b+',
  '5.11a': '6b+',
  '5.11b': '6c',
  '5.11c': '6c+',
  '5.11d': '7a',
  '5.12a': '7a+',
  '5.12b': '7b',
  '5.12c': '7b+',
  '5.12d': '7c',
  '5.13a': '7c+',
  '5.13b': '8a',
  '5.13c': '8a+',
  '5.13d': '8b',
  '5.14a': '8b+',
  '5.14b': '8c',
  '5.14c': '8c+',
  '5.14d': '9a',
  '5.15a': '9a+',
}

export const FRENCH_TO_YDS: Record<string, string> = Object.fromEntries(
  Object.entries(YDS_TO_FRENCH).map(([yds, french]) => [french, yds]),
)

export const MISSING_GRADE = '—'

export function convertGrade(grade: string, to: GradeSystem): string {
  const trimmed = grade.trim()
  if (!trimmed) return MISSING_GRADE
  const table = to === 'french' ? YDS_TO_FRENCH : FRENCH_TO_YDS
  return table[trimmed] ?? trimmed
}

type GradeFields = {
  grade_yds: string | null
  grade_french: string | null
}

/**
 * Pick the grade to display in the chosen system. The stored value wins; a
 * missing column falls back to the conversion table; both missing renders an
 * em dash, never `null` or `undefined` (SPEC §6.3).
 */
export function displayGrade(route: GradeFields, system: GradeSystem): string {
  const yds = route.grade_yds?.trim() ?? ''
  const french = route.grade_french?.trim() ?? ''

  if (system === 'french') {
    if (french) return french
    if (yds) return convertGrade(yds, 'french')
    return MISSING_GRADE
  }

  if (yds) return yds
  if (french) return convertGrade(french, 'yds')
  return MISSING_GRADE
}

export function readGradeSystem(): GradeSystem {
  try {
    return window.localStorage.getItem(GRADE_SYSTEM_STORAGE_KEY) === 'french'
      ? 'french'
      : 'yds'
  } catch {
    return 'yds'
  }
}

export function writeGradeSystem(system: GradeSystem): void {
  try {
    window.localStorage.setItem(GRADE_SYSTEM_STORAGE_KEY, system)
  } catch {
    // Private-mode Safari can refuse storage; the toggle still works this session.
  }
}
