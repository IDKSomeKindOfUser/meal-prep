import { flushSync } from 'react-dom'

/** Old design: the dish photo flies between a card and the dish screen. */
const PHOTO = 'dish-photo'
/** New design: the whole card opens into the dish screen, so nothing can leave its edges. The scene inside is in open.css. */
const CARD = 'dish-card'

const still = () => !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches

/** The transition running now; only it may clear the swap mark. */
let current: ViewTransition | null = null

type Box = { left: number; top: number; width: number; height: number }

/** Elements named for the running transition. The next one frees them before naming its own. */
const named = new Set<HTMLElement>()

/** The dish whose scene is playing, marked `data-arrive`. */
let arriving: HTMLElement | null = null
const settle = () => { delete arriving?.dataset.arrive; arriving = null }

/** Marks the dish that has just come to the screen: open.css plays the scene of the chosen card look once. */
function arrive(dish: HTMLElement) {
  arriving = dish
  dish.dataset.arrive = ''
}

/** Takes the mark off when the scene is over: it may outlast the transition itself. */
function settleAfterScene() {
  const dish = arriving
  if (!dish) return
  const scene = dish.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation && a.animationName.startsWith('open-'))
  Promise.allSettled(scene.map((a) => a.finished)).then(() => { if (arriving === dish) settle() })
}

/** Drops what the previous transition left on the page. A scene outlasts its transition, so only the next change cuts it short. */
function release(root: HTMLElement, ended = false) {
  named.forEach((el) => { el.style.viewTransitionName = '' })
  named.clear()
  if (!ended) settle()
  root.style.removeProperty('--fade')
  delete root.dataset.swap
  delete root.dataset.dir
}

/** Numbers on the card a dish was opened from: the new look moves in those that come back different. */
let opened: (string | null)[] | null = null
const numbersOf = (photo: Element | null | undefined) => [...photo?.closest('.dish')?.querySelectorAll<HTMLElement>('.facts > .ico b') ?? []]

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
  // The page is at the top when the cards are dealt. A long list on a phone gathers in its visible part.
  const { left, top, width, height } = list.getBoundingClientRect()
  const seen = Math.max(200, innerHeight - (top + scrollY))
  const keys = stackTransforms({ left, top, width, height: Math.min(height, seen) }, cards.map((c) => c.getBoundingClientRect()))
    .map((v, i) => { root.style.setProperty(`--deal-${i + 1}`, v); return `--deal-${i + 1}` })
  return keys
}

/** Cards that turn over when the previous menu comes back: the dishes of the day or the open dish. */
const turnable = () => [...document.querySelectorAll<HTMLElement>('.meals[data-view] > li, .recipe > .hero')]
const dishNames = (cards: HTMLElement[]) => cards.map((c) => c.querySelector('h1, h2, h3')?.textContent ?? '')

/** When each card starts to turn, in ms, from the last one to the first. `null`: the dish is the same and stays still. */
export function turnDelays(before: string[], after: string[]): (number | null)[] {
  let n = 0
  return before.map((name, i) => i < after.length && name !== after[i]).reverse().map((turns) => turns ? 70 * n++ : null).reverse()
}

/** The previous menu comes back: every changed card turns over, with the previous dish on its other side. */
export function turnBack(change: () => void) {
  if (still()) { change(); return }
  const root = document.documentElement
  release(root)
  root.dataset.dir = 'undo'
  root.dataset.swap = ''
  const label = (cards: HTMLElement[]) => cards.forEach((el, i) => { el.style.viewTransitionName = `turn-${i + 1}`; named.add(el) })
  const old = turnable()
  const before = dishNames(old)
  // Cards out of sight would only delay the ones the user sees.
  const seen = old.map((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight })
  const depth = Math.round(Math.max(1000, 2.5 * (old[0]?.offsetWidth ?? 0)))
  label(old)
  let delays: (number | null)[] = []
  const run = current = document.startViewTransition(() => {
    flushSync(change)
    if (current !== run) return
    named.forEach((el) => { el.style.viewTransitionName = '' })
    named.clear()
    const cards = turnable()
    label(cards)
    delays = turnDelays(before, dishNames(cards).map((name, i) => seen[i] ? name : before[i]!))
  })
  run.ready.then(() => delays.forEach((delay, i) => {
    if (delay === null) return
    const turn = (deg: number) => `perspective(${depth}px) rotateY(${deg}deg)`
    const play = (side: 'old' | 'new', frames: Keyframe[], options: KeyframeAnimationOptions) =>
      root.animate(frames, { fill: 'both', ...options, pseudoElement: `::view-transition-${side}(turn-${i + 1})` })
    // The edge-on card is invisible, so the sides change places there.
    play('old', [{ transform: turn(0), opacity: 1 }, { transform: turn(90), opacity: 1, offset: 0.999 }, { transform: turn(90), opacity: 0 }],
      { duration: 210, delay, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' })
    play('new', [{ transform: turn(-90), opacity: 0 }, { transform: turn(-90), opacity: 1, offset: 0.001, easing: 'cubic-bezier(0.15, 0.6, 0.3, 1)' }, { transform: turn(7), opacity: 1, offset: 0.68, easing: 'ease-in-out' }, { transform: turn(0), opacity: 1 }],
      { duration: 420, delay: delay + 210 })
  })).catch(() => {})
  run.finished.catch(() => {}).finally(() => { if (current === run) { current = null; release(root, true) } })
}

/**
 * Draws a state change as a view transition. `before` names the element that leaves,
 * `after` finds the element that arrives once the new state is drawn.
 * `inPlace`: the screen stays and only part of it changes, so the page fades without moving.
 */
export function transition(change: () => void, photo?: { before?: Element | null; after?: () => Element | null | undefined }, inPlace = false, dir?: 'forward' | 'back' | 'deal' | null) {
  if (still()) { change(); return }
  const root = document.documentElement
  release(root)
  // Without the old cards on the screen there is nothing to deal from: a plain change.
  const dealt = dir === 'deal' ? markDeal(root) : []
  if (dir === 'deal' && dealt.length === 0) { dir = null; inPlace = root.dataset.look === 'new' }
  if (dir) root.dataset.dir = dir
  if (inPlace) root.dataset.swap = ''
  const whole = root.dataset.look === 'new'
  const name = (photo: Element | null | undefined) => {
    const el = whole ? photo?.closest('.dish') : photo
    if (el instanceof HTMLElement || el instanceof SVGElement) {
      (el as HTMLElement).style.viewTransitionName = whole ? CARD : PHOTO
      named.add(el as HTMLElement)
    }
  }
  name(photo?.before)
  const leaving = numbersOf(photo?.before)
  if (leaving.length > 0) opened = leaving.map((b) => b.textContent)
  const run = current = document.startViewTransition(() => {
    flushSync(change)
    // The old photo is gone from the page by now, so the name is free.
    // A newer change is already waiting: the names are its own now.
    if (current !== run) return
    const arrived = photo?.after?.()
    name(arrived)
    const dish = whole && arrived?.closest<HTMLElement>('.dish')
    if (dish) arrive(dish)
    if (dir !== 'back') return
    const numbers = numbersOf(arrived)
    if (numbers.length === 0) return
    if (opened?.length === numbers.length) numbers.forEach((b, i) => {
      if (b.textContent === opened![i]) return
      b.dataset.changed = ''
      b.addEventListener('animationend', () => delete b.dataset.changed, { once: true })
    })
    opened = null
  })
  // A quick second change skips the first transition: that is fine, not an error.
  run.ready.then(settleAfterScene, () => { if (current === run) settle() })
  run.finished.catch(() => {}).finally(() => {
    dealt.forEach((k) => root.style.removeProperty(k))
    if (current === run) { current = null; release(root, true) }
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
  const root = document.documentElement
  if (still() || !from) { change(); return }
  const r = from.getBoundingClientRect()
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  release(root)
  root.dataset.dir = 'theme'
  const run = current = document.startViewTransition(() => flushSync(change))
  run.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${circleEnd(x, y, innerWidth, innerHeight)}px at ${x}px ${y}px)`] },
      { duration: 600, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  }).catch(() => {})
  run.finished.catch(() => {}).finally(() => { if (current === run) { current = null; release(root, true) } })
}

/** A change of colours or of the look: the new picture fades in over the old one in `ms`. */
export function fade(change: () => void, ms: number) {
  if (still()) { change(); return }
  const root = document.documentElement
  release(root)
  root.dataset.dir = 'fade'
  root.style.setProperty('--fade', `${ms}ms`)
  const run = current = document.startViewTransition(() => flushSync(change))
  run.ready.catch(() => {})
  run.finished.catch(() => {}).finally(() => { if (current === run) { current = null; release(root, true) } })
}

/**
 * While a transition runs, Chromium sends a press to the page root instead of the button under it.
 * The transition ends at once and the button gets its press.
 */
export function passClicks() {
  document.addEventListener('click', (e) => {
    if (!current || !e.isTrusted || e.target !== document.documentElement) return
    current.skipTransition()
    const hit = document.elementFromPoint(e.clientX, e.clientY)
    const target = hit?.closest<HTMLElement>('a, button, label, input, summary, select, textarea')
    target?.focus({ preventScroll: true })
    target?.click()
  })
}
