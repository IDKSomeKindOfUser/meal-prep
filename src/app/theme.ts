import { currentLook, SCHEME_GROUND } from './look'

export type Theme = 'system' | 'light' | 'dark'

export function currentTheme(): Theme {
  const set = document.documentElement.dataset.theme
  return set === 'light' || set === 'dark' ? set : 'system'
}
export function applyTheme(theme: Theme) {
  if (theme === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = theme
  try {
    if (theme === 'system') localStorage.removeItem('theme')
    else localStorage.setItem('theme', theme)
  } catch { /* The theme still applies until the page is closed. */ }
}

/** Sets the status bar color of the color scheme for a manual theme and gives each meta its own media color when the theme is system. */
export function syncThemeColor() {
  const set = document.documentElement.dataset.theme
  const [light, dark] = SCHEME_GROUND[currentLook().scheme]
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    if (set === 'light' || set === 'dark') meta.content = set === 'dark' ? dark : light
    else meta.content = meta.media.includes('dark') ? dark : light
  }
}
