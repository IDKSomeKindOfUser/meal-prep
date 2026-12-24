import { curve } from './morph'
import { still } from './Toast'

const SELECTOR = 'details.demo-card, details.cook-products, details.week-summary'
const runs = new WeakMap<HTMLDetailsElement, Animation>()

// Firefox cannot transition block-size to auto (no interpolate-size), so there the card height is animated from JS.
export function detailsMotion(): void {
  if (CSS.supports('interpolate-size', 'allow-keywords')) return
  document.documentElement.classList.add('details-js')
  document.addEventListener('click', (event) => {
    const summary = (event.target as Element | null)?.closest('summary')
    const details = summary?.parentElement
    if (!(details instanceof HTMLDetailsElement) || !details.matches(SELECTOR) || still()) return
    event.preventDefault()
    const from = details.getBoundingClientRect().height
    runs.get(details)?.cancel()
    const opening = !details.open
    // Closing also passes through open = false: without the mark the columns would grow again on the way out.
    details.toggleAttribute('data-closing', !opening)
    details.open = false
    const closed = details.getBoundingClientRect().height
    details.open = true
    const to = opening ? details.getBoundingClientRect().height : closed
    details.style.overflow = 'clip'
    const run = details.animate({ height: [`${from}px`, `${to}px`] }, { duration: 350, easing: curve('--ease') })
    runs.set(details, run)
    run.finished.then(() => {
      details.style.overflow = ''
      if (!opening) details.open = false
      runs.delete(details)
    }, () => {})
  })
}
