import '@fontsource-variable/sofia-sans'
import '@fontsource-variable/playfair-display'
import './styles/tokens.css'
import './styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { lang, loadWords } from './app/i18n'

document.documentElement.lang = lang
await loadWords()
// Some modules take their texts while loading, so the app comes after the dictionary.
const { App } = await import('./App')
const { detailsMotion } = await import('./app/detailsMotion')
detailsMotion()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
