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

const THEME_COLORS = { light: '#f7f2ec', dark: '#15110f' } as const

/** Sets the status bar color for a manual theme and gives each meta its own media color when the theme is system. */
export function syncThemeColor() {
  const set = document.documentElement.dataset.theme
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    if (set === 'light' || set === 'dark') meta.content = THEME_COLORS[set]
    else meta.content = meta.media.includes('dark') ? THEME_COLORS.dark : THEME_COLORS.light
  }
}
