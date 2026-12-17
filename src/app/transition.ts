import { flushSync } from 'react-dom'

/** Name of the dish photo that flies between a card and the dish screen. */
const PHOTO = 'dish-photo'

const still = () => !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches

/** The transition running now; only it may clear the swap mark. */
let current: ViewTransition | null = null

/**
 * Draws a state change as a view transition. `before` names the element that leaves,
 * `after` finds the element that arrives once the new state is drawn.
 * `inPlace`: the screen stays and only part of it changes, so the page fades without moving.
 */
export function transition(change: () => void, photo?: { before?: Element | null; after?: () => Element | null | undefined }, inPlace = false, dir?: 'forward' | 'back' | null) {
  if (still()) { change(); return }
  const root = document.documentElement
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
    if (current === run) { delete root.dataset.swap; delete root.dataset.dir }
  })
}

/** A change inside the screen: a filter, a day, a week, a tab. */
export const swap = (change: () => void) => transition(change, undefined, true)

/** The photo in the dish card whose link leads to `hash`. */
export const cardPhoto = (hash: string) => document.querySelector(`a[href="${hash}"]`)?.closest('.dish')?.querySelector('.art')
/** The photo on the dish screen. */
export const heroPhoto = () => document.querySelector('.hero .art')
