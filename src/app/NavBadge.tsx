import { useEffect, useRef } from 'react'
import { t } from './i18n'
import { checkKey } from './ShoppingScreen'

const calm = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function leftToBuy(list: { market: { id: string }[]; store: { id: string }[] }, checked: readonly string[] | undefined, week: number): number {
  const done = new Set(checked ?? [])
  return [...list.market, ...list.store].filter((item) => !done.has(checkKey(week, item.id))).length
}

/** How many products of the week are still to buy, shown at the shopping nav icon. */
export function NavBadge({ n }: { n: number }) {
  const num = useRef<HTMLSpanElement>(null)
  const prev = useRef(n)
  useEffect(() => {
    if (prev.current === n) return
    prev.current = n
    const el = num.current
    el?.classList.remove('is-bump')
    if (!el || calm()) return
    void el.offsetWidth
    el.classList.add('is-bump')
    const id = setTimeout(() => el.classList.remove('is-bump'), 420)
    return () => clearTimeout(id)
  }, [n])
  return (
    <span className={n > 0 ? 'nav-badge' : 'nav-badge is-gone'}>
      <span ref={num} className="nav-badge-num" aria-hidden="true"><span>{n}</span></span>
      <span className="sr-only">{n > 0 ? t('осталось купить: {n}', { n }) : ''}</span>
    </span>
  )
}
