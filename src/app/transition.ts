import { flushSync } from 'react-dom'

/** Name of the dish photo that flies between a card and the dish screen. */
const PHOTO = 'dish-photo'

const still = () => !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches

/** The transition running now; only it may clear the swap mark. */
let current: ViewTransition | null = null

type Box = { left: number; top: number; width: number; height: number }

/** Where each card goes to lie in a fanned stack at the middle of the list. */
export function stackTransforms(list: Box, cards: Box[]): string[] {
  const cx = list.left + list.width / 2
  const cy = list.top + list.height / 2
  return cards.map((r, i) => {
    const dx = Math.round(cx - (r.left + r.width / 2))
    const dy = Math.round(cy - (r.top + r.height / 2))
    return `translate(${dx}px, ${dy}px) rotate(${+(-6 + i * 2.4).toFixed(1)}deg) scale(.9)`
  })
}

/** Before a new menu is dealt: the stack the old cards fly to, as `--deal-N` on the root. */
function markDeal(root: HTMLElement): string[] {
  const list = document.querySelector('.meals')
  const cards = list ? [...list.children] : []
  if (!list || cards.length === 0) return []
  const keys = stackTransforms(list.getBoundingClientRect(), cards.map((c) => c.getBoundingClientRect()))
    .map((v, i) => { root.style.setProperty(`--deal-${i + 1}`, v); return `--deal-${i + 1}` })
  return keys
}

/**
 * Draws a state change as a view transition. `before` names the element that leaves,
 * `after` finds the element that arrives once the new state is drawn.
 * `inPlace`: the screen stays and only part of it changes, so the page fades without moving.
 */
export function transition(change: () => void, photo?: { before?: Element | null; after?: () => Element | null | undefined }, inPlace = false, dir?: 'forward' | 'back' | 'deal' | null) {
  if (still()) { change(); return }
  const root = document.documentElement
  // Without the old cards on the screen there is nothing to deal from: a plain change.
  const dealt = dir === 'deal' ? markDeal(root) : []
  if (dir === 'deal' && dealt.length === 0) dir = null
  if (dir) root.dataset.dir = dir
  else delete root.dataset.dir
  if (inPlace) root.dataset.swap = ''
  else delete root.dataset.swap
  const named: HTMLElement[] = []
  const name = (el: Element | null | undefined) => {
    if (el instanceof HTMLElement || el instanceof SVGElement) {
      (el as HTMLElement).style.viewTransitionName = PHOTO
      named.push(el as HTMLElement)
    }
  }
  name(photo?.before)
  const run = current = document.startViewTransition(() => {
    flushSync(change)
    // The old photo is gone from the page by now, so the name is free.
    if (photo?.after) name(photo.after())
  })
  // A quick second change skips the first transition: that is fine, not an error.
  run.ready.catch(() => {})
  run.finished.catch(() => {}).finally(() => {
    named.forEach((el) => { el.style.viewTransitionName = '' })
    dealt.forEach((k) => root.style.removeProperty(k))
    if (current === run) { delete root.dataset.swap; delete root.dataset.dir }
  })
}

/**
 * Resolves once the running screen change is on screen. While a view transition builds the new
 * screen nothing is painted, so motion started inside it would be half over before it is seen.
 */
export const whenShown = (): Promise<unknown> => (current?.ready ?? Promise.resolve()).catch(() => {})

/** A change inside the screen: a filter, a day, a week, a tab. */
export const swap = (change: () => void) => transition(change, undefined, true)

/** The photo in the dish card whose link leads to `hash`. */
export const cardPhoto = (hash: string) => document.querySelector(`a[href="${hash}"]`)?.closest('.dish')?.querySelector('.art')
/** The photo on the dish screen. */
export const heroPhoto = () => document.querySelector('.hero .art')

/** Radius at which a circle from (x, y) covers the whole w × h screen. */
export const circleEnd = (x: number, y: number, w: number, h: number) => Math.hypot(Math.max(x, w - x), Math.max(y, h - y))

/** Theme change: the new theme spreads as a circle from `from`. Without motion it just switches. */
export function themeCircle(change: () => void, from: Element | null | undefined) {
  if (still() || !from) { change(); return }
  const root = document.documentElement
  const r = from.getBoundingClientRect()
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  root.dataset.dir = 'theme'
  delete root.dataset.swap
  const run = current = document.startViewTransition(() => flushSync(change))
  run.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${circleEnd(x, y, innerWidth, innerHeight)}px at ${x}px ${y}px)`] },
      { duration: 600, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  }).catch(() => {})
  run.finished.catch(() => {}).finally(() => { if (current === run) delete root.dataset.dir })
}
