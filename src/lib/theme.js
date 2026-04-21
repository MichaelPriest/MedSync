const THEME_STORAGE_KEY = 'theme'

const getSystemTheme = () => {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export const getSavedTheme = () => {
  if (typeof window === 'undefined') return 'light'
  return localStorage.getItem(THEME_STORAGE_KEY) || 'light'
}

export const resolveTheme = (themePreference) => {
  if (themePreference === 'system') return getSystemTheme()
  return themePreference === 'dark' ? 'dark' : 'light'
}

export const applyTheme = (themePreference) => {
  if (typeof document === 'undefined') return

  const resolvedTheme = resolveTheme(themePreference)
  const root = document.documentElement

  root.classList.toggle('dark', resolvedTheme === 'dark')
  root.setAttribute('data-theme', themePreference)
  root.setAttribute('data-theme-mode', resolvedTheme)
}

export const initializeTheme = () => {
  const savedTheme = getSavedTheme()
  applyTheme(savedTheme)
  return savedTheme
}

