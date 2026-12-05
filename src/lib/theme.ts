export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'cragph.theme'

export function readStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

export function systemTheme(): Theme {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
  } catch {
    return 'light'
  }
}

export function preferredTheme(): Theme {
  return readStoredTheme() ?? systemTheme()
}

/**
 * The palette is swapped by one class on <html> (SPEC §3.1). `persist = false`
 * is used during boot so the inline script in index.html and React agree
 * without writing a preference the visitor never chose.
 */
export function applyTheme(theme: Theme, persist = true): void {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  if (!persist) return
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Private-mode Safari can refuse storage; the current session still works.
  }
}
