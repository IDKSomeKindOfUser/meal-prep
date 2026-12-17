import type { PointerEvent } from 'react'

/** Largest tilt of a dish card, in degrees. */
export const TILT_MAX = 4

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/** Tilt for a pointer at (px, py), both from 0 to 1 across the card. */
export function tiltAt(px: number, py: number) {
  const x = clamp01(px)
  const y = clamp01(py)
  return { rx: (0.5 - y) * TILT_MAX * 2, ry: (x - 0.5) * TILT_MAX * 2 }
}

/**
 * Card follows the mouse. JS only writes the angles; CSS applies them
 * on fine-pointer screens without reduced motion, so touch and keyboard see a flat card.
 */
export const tiltProps = {
  onPointerMove(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== 'mouse') return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width
    const py = (e.clientY - r.top) / r.height
    const { rx, ry } = tiltAt(px, py)
    el.classList.add('tilting')
    el.style.setProperty('--rx', `${rx.toFixed(2)}deg`)
    el.style.setProperty('--ry', `${ry.toFixed(2)}deg`)
    el.style.setProperty('--gx', `${(clamp01(px) * 100).toFixed(1)}%`)
    el.style.setProperty('--gy', `${(clamp01(py) * 100).toFixed(1)}%`)
  },
  onPointerLeave(e: PointerEvent<HTMLElement>) {
    const el = e.currentTarget
    el.classList.remove('tilting')
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  },
}
