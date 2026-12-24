import { useLayoutEffect, useRef, type RefObject } from 'react'

/** Grows or shrinks an element smoothly when `key` changes its size, instead of a jump. */
export function useMorph(ref: RefObject<HTMLElement | null>, key: unknown) {
  const last = useRef<{ key: unknown; width: number; height: number } | null>(null)
  const running = useRef<Animation | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const moving = running.current?.playState === 'running'
    const was = last.current
    if (was && was.key === key) {
      // Mid-animation the size is not the real one: keep the target measured at the change.
      if (!moving) last.current = { key, ...size(el) }
      return
    }
    // Interrupted: start from where the element is on screen now.
    const from = moving ? size(el) : was
    running.current?.cancel()
    const to = size(el)
    last.current = { key, ...to }
    if (!from || (from.width === to.width && from.height === to.height)) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    running.current = el.animate(
      // One line stays one line: in a box that is still narrow the last letters would wrap.
      [from, to].map(({ width, height }) => ({ width: `${width}px`, height: `${height}px`, ...(from.height === to.height && { whiteSpace: 'nowrap' }) })),
      { duration: 420, easing: curve('--ease') },
    )
  })
}

function size(el: HTMLElement) {
  const { width, height } = el.getBoundingClientRect()
  return { width, height }
}

/** A timing curve from tokens.css, so scripted motion matches the CSS. */
export function curve(token: '--ease' | '--spring'): string {
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim() || 'ease-out'
}
