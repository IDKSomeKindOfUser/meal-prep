import { useRef, type MouseEvent, type PointerEvent } from 'react'

/** Width of the "Swap" action revealed behind a dish card. */
export const OPEN_W = 112
/** A flick faster than this (px per ms) decides by direction alone. */
const FLICK = 0.11
/** Settle time with no release velocity, and its limits, in ms. */
const REST_MS = 350
const MIN_SETTLE_MS = 180
const MAX_SETTLE_MS = 420

const damped = (x: number) => (x * OPEN_W * 0.55) / (OPEN_W + 0.55 * x)

const undamped = (y: number) => {
  const clamped = Math.min(Math.max(y, 0), OPEN_W - 1e-6)
  return (clamped * OPEN_W) / (0.55 * (OPEN_W - clamped))
}

/** Card offset while dragging: 1:1 between the stops, damped past both edges. */
export const dragOffset = (start: number, dx: number) => {
  const x = start + dx
  if (x > 0) return damped(x)
  if (x < -OPEN_W) return -OPEN_W - damped(-OPEN_W - x)
  return x
}

/** Duration of the settle in ms: faster and closer releases are shorter; no velocity gives 350. */
export const settleMs = (distance: number, velocity: number) => {
  const speed = Math.abs(velocity)
  if (speed === 0) return REST_MS
  const ms = REST_MS + Math.abs(distance) * 0.3 - speed * 120
  return Math.round(Math.min(MAX_SETTLE_MS, Math.max(MIN_SETTLE_MS, ms)))
}

/** Whether the card stays open after release: a flick wins, otherwise half of the action. */
export const settleOpen = (offset: number, velocity: number) =>
  velocity < -FLICK ? true : velocity > FLICK ? false : -offset > OPEN_W / 2

interface Drag { id: number; x: number; y: number; start: number; cur: number; moved: boolean; samples: { x: number; t: number }[] }

const offsetOf = (el: HTMLElement, open: boolean) => {
  const transform = getComputedStyle(el).transform
  if (transform && transform !== 'none') {
    try {
      return new DOMMatrixReadOnly(transform).m41
    } catch {
      const nums = transform.match(/-?[\d.]+/g)?.map(Number)
      if (nums?.length === 16) return nums[12]!
      if (nums && nums.length >= 6) return nums[4]!
    }
  }
  return open ? -OPEN_W : 0
}

/** A raw drag start that maps to the card's current offset, so a grab never jumps. */
const rawStart = (offset: number) =>
  offset > 0 ? undamped(offset) : offset < -OPEN_W ? -OPEN_W - undamped(-OPEN_W - offset) : offset

const release = (el: HTMLElement) => {
  el.style.transition = ''
  el.style.removeProperty('--overpull')
  el.style.transform = ''
}

/** Touch swipe that reveals the swap action. Mouse is ignored: on a computer the card stays a plain link. */
export function useSwipe(open: boolean, onOpen: (open: boolean) => void) {
  const drag = useRef<Drag | null>(null)
  const swallow = useRef(false)

  const end = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    drag.current = null
    const el = e.currentTarget
    el.classList.remove('dragging')
    if (!d.moved) {
      release(el)
      return
    }
    swallow.current = true
    const first = d.samples[0]!
    const last = d.samples[d.samples.length - 1]!
    const velocity = e.timeStamp - last.t <= 80 ? (last.x - first.x) / Math.max(1, last.t - first.t) : 0
    const nextOpen = settleOpen(d.cur, velocity)
    const target = nextOpen ? -OPEN_W : 0
    el.style.setProperty('--settle', `${settleMs(Math.abs(target - d.cur), velocity)}ms`)
    const spring = Math.abs(velocity) > FLICK && !(nextOpen && d.cur < -OPEN_W)
    el.style.setProperty('--settle-ease', spring ? 'var(--spring)' : 'var(--ease)')
    release(el)
    onOpen(nextOpen)
  }

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      swallow.current = false
      if (e.pointerType === 'mouse' || (e.target as Element).closest('.swipe-action')) return
      const el = e.currentTarget
      const cur = offsetOf(el, open)
      el.style.transition = 'none'
      el.style.transform = `translateX(${cur}px)`
      el.style.setProperty('--overpull', `${Math.max(0, -OPEN_W - cur)}px`)
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: rawStart(cur), cur, moved: false, samples: [{ x: e.clientX, t: e.timeStamp }] }
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const d = drag.current
      if (!d || e.pointerId !== d.id) return
      const dx = e.clientX - d.x
      const dy = e.clientY - d.y
      if (!d.moved) {
        const ax = Math.abs(dx)
        const ay = Math.abs(dy)
        if (ax < 6 && ay < 6) return
        if (ay > ax) {
          drag.current = null
          release(e.currentTarget)
          return
        }
        d.moved = true
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
        e.currentTarget.classList.add('dragging')
      }
      d.cur = dragOffset(d.start, dx)
      e.currentTarget.style.transform = `translateX(${d.cur}px)`
      e.currentTarget.style.setProperty('--overpull', `${Math.max(0, -OPEN_W - d.cur)}px`)
      d.samples.push({ x: e.clientX, t: e.timeStamp })
      while (d.samples.length > 2 && e.timeStamp - d.samples[0]!.t > 100) d.samples.shift()
    },
    onPointerUp: end,
    onPointerCancel: end,
    // A drag must not open the recipe; a tap on an open card closes it instead.
    onClickCapture(e: MouseEvent<HTMLElement>) {
      if ((e.target as Element).closest('.swipe-action')) return
      if (swallow.current || open) {
        e.preventDefault()
        e.stopPropagation()
        if (!swallow.current) onOpen(false)
      }
      swallow.current = false
    },
  }
}
