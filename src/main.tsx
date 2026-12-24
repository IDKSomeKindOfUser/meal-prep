import '@fontsource-variable/sofia-sans'
import '@fontsource-variable/playfair-display'
import './styles/tokens.css'
import './styles/schemes.css'
import './styles/app.css'
import './styles/buttons.css'
import './styles/controls.css'
import './styles/chips.css'
import './styles/look-new.css'
import './styles/cards.css'
import './styles/dish-look.css'
import './styles/open.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { lang, loadWords } from './app/i18n'

document.documentElement.lang = lang
await loadWords()
// Some modules take their texts while loading, so the app comes after the dictionary.
const { App } = await import('./App')
const { detailsMotion } = await import('./app/detailsMotion')
const { passClicks } = await import('./app/transition')
detailsMotion()
passClicks()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
