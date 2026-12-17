import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { t } from './i18n'

const calm = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A number that changes softly: the old value leaves, the new one takes its place (Б1, Б2). */
export function Num({ text, pop }: { text: string; pop?: boolean }) {
  const [shown, setShown] = useState(text)
  const [old, setOld] = useState('')
  const root = useRef<HTMLSpanElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  if (shown !== text) {
    setShown(text)
    setOld(calm() ? '' : shown)
  }

  useLayoutEffect(() => {
    if (!old) return
    const el = root.current
    if (el) {
      el.classList.add('is-swapping')
      void el.offsetWidth
      el.classList.remove('is-swapping')
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setOld(''), 350)
    return () => clearTimeout(timer.current)
  }, [old])

  return (
    <span ref={root} className={pop ? 'subtle pop' : 'subtle'}>
      <span className="subtle-old" aria-hidden="true">{old}</span>
      <span className="subtle-new">{text}</span>
    </span>
  )
}

/** A translated phrase split into text and nodes at its `{name}` holes. */
export function tNodes(ru: string, nodes: Record<string, ReactNode>): ReactNode[] {
  const text = t(ru)
  const out: ReactNode[] = []
  let rest = 0
  let buffer = ''
  for (const match of text.matchAll(/\{(\w+)\}/g)) {
    const at = match.index!
    buffer += text.slice(rest, at)
    const name = match[1]!
    if (Object.prototype.hasOwnProperty.call(nodes, name)) {
      if (buffer !== '') out.push(buffer)
      buffer = ''
      const node = nodes[name]
      if (node !== '' && node !== null && node !== undefined && node !== false) out.push(node)
    } else {
      buffer += match[0]
    }
    rest = at + match[0].length
  }
  buffer += text.slice(rest)
  if (buffer !== '') out.push(buffer)
  return out
}

export function Phrase({ ru, nodes }: { ru: string; nodes: Record<string, ReactNode> }) {
  return <>{tNodes(ru, nodes).map((node, i) => <Fragment key={i}>{node}</Fragment>)}</>
}

/** Market and store shares of a bill in whole percent; they always add up to 100. */
export function splitShares(market: number, store: number): { market: number; store: number } {
  const sum = market + store
  if (sum <= 0) return { market: 0, store: 0 }
  const share = Math.round((market / sum) * 100)
  return { market: share, store: 100 - share }
}
