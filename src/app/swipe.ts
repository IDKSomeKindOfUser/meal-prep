import { useRef, type MouseEvent, type PointerEvent } from 'react'

/** Width of the "Swap" action revealed behind a dish card. */
export const OPEN_W = 112
/** A flick faster than this (px per ms) decides by direction alone. */
const FLICK = 0.11

/** Card offset while dragging: only to the left and never past the action. */
export const dragOffset = (start: number, dx: number) => Math.max(-OPEN_W, Math.min(0, start + dx))

/** Whether the card stays open after release: a flick wins, otherwise half of the action. */
export const settleOpen = (offset: number, velocity: number) =>
  velocity < -FLICK ? true : velocity > FLICK ? false : -offset > OPEN_W / 2

interface Drag { id: number; x: number; start: number; cur: number; moved: boolean; samples: { x: number; t: number }[] }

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
    el.style.transform = ''
    if (!d.moved) return
    swallow.current = true
    const first = d.samples[0]!
    const last = d.samples[d.samples.length - 1]!
    const velocity = e.timeStamp - last.t <= 80 ? (last.x - first.x) / Math.max(1, last.t - first.t) : 0
    onOpen(settleOpen(d.cur, velocity))
  }

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      swallow.current = false
      if (e.pointerType === 'mouse' || (e.target as Element).closest('.swipe-action')) return
      const start = open ? -OPEN_W : 0
      drag.current = { id: e.pointerId, x: e.clientX, start, cur: start, moved: false, samples: [{ x: e.clientX, t: e.timeStamp }] }
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const d = drag.current
      if (!d || e.pointerId !== d.id) return
      const dx = e.clientX - d.x
      if (!d.moved) {
        if (Math.abs(dx) < 6) return
        d.moved = true
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
        e.currentTarget.classList.add('dragging')
      }
      d.cur = dragOffset(d.start, dx)
      e.currentTarget.style.transform = `translateX(${d.cur}px)`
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
