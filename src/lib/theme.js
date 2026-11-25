const THEME_STORAGE_KEY = 'theme'
const FONT_SIZE_STORAGE_KEY = 'fontSize'
const ANIMATIONS_STORAGE_KEY = 'animations'

const THEME_MODES = {
  light: 'light',
  dark: 'dark',
  ocean: 'light',
  forest: 'light',
  sunset: 'light',
  high_contrast: 'dark'
}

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
  return THEME_MODES[themePreference] || 'light'
}

export const applyTheme = (themePreference) => {
  if (typeof document === 'undefined') return

  const resolvedTheme = resolveTheme(themePreference)
  const root = document.documentElement

  const changed = root.getAttribute('data-theme') !== themePreference || root.getAttribute('data-theme-mode') !== resolvedTheme
  root.classList.toggle('dark', resolvedTheme === 'dark')
  root.setAttribute('data-theme', themePreference)
  root.setAttribute('data-theme-mode', resolvedTheme)
  if (changed && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('medsync:theme-change', { detail: { preference: themePreference, mode: resolvedTheme } }))
}

export const getSavedFontSize = () => {
  if (typeof window === 'undefined') return 'medium'
  const fontSize = localStorage.getItem(FONT_SIZE_STORAGE_KEY) || 'medium'
  return ['small', 'medium', 'large'].includes(fontSize) ? fontSize : 'medium'
}

export const applyFontSize = (fontSize) => {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-font-size', ['small', 'medium', 'large'].includes(fontSize) ? fontSize : 'medium')
}

export const getSavedAnimations = () => {
  if (typeof window === 'undefined') return true
  return localStorage.getItem(ANIMATIONS_STORAGE_KEY) !== 'false'
}

export const applyAnimations = (animationsEnabled) => {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-animations', animationsEnabled ? 'on' : 'off')
}

export const initializeTheme = () => {
  const savedTheme = getSavedTheme()
  applyTheme(savedTheme)
  applyFontSize(getSavedFontSize())
  applyAnimations(getSavedAnimations())
  return savedTheme
}
