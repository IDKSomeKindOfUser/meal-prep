import type { Look } from './look'

/** How a dish card looks in the lists of the new design. Set on <html> as `data-cards`; `public/look.js` repeats the list. */
export const CARDS = ['side', 'top', 'photo', 'time', 'pocket', 'box', 'juice'] as const
export type Cards = (typeof CARDS)[number]

/** «Контейнер» and «Сок» draw the numbers themselves, so the chip look changes nothing there. The old design has no card looks. */
export const chipsMatter = (look: Look['look'], cards: Cards) => look !== 'new' || (cards !== 'box' && cards !== 'juice')

export function currentCards(): Cards {
  return CARDS.find((v) => v === document.documentElement.dataset.cards) ?? 'side'
}

export function applyCards(cards: Cards) {
  document.documentElement.dataset.cards = cards
  try {
    localStorage.setItem('cards', cards)
  } catch { /* The choice still applies until the page is closed. */ }
}
