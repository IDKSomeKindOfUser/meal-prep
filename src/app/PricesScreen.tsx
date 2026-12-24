import { LOCALE, t } from './i18n'
import { BackLink } from './parts'
import { useEffect, useId, useRef, useState } from 'react'
import { askConfirm } from './confirm'
import { getIngredient, ingredients, prices } from '../data'
import { defaultCatalog } from '../planner'
import { ResetButton } from './ResetButton'
import { num } from './labels'
import { validOverride, type PriceOverrides } from './catalog'

interface Props {
  overrides: PriceOverrides
  onChange: (next: PriceOverrides) => void
}

const products = [...ingredients.values()].filter((i) => i.place).sort((a, b) => t(a.name).localeCompare(t(b.name), LOCALE))
const round = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')

function Row({ id, own, onChange }: { id: string; own: PriceOverrides[string] | undefined; onChange: (next: PriceOverrides[string] | null) => void }) {
  const base = defaultCatalog.price(id)!
  const packed = base.pack !== null
  const shown = own ?? { price: packed ? base.pack!.price : base.perKg, grams: packed ? base.pack!.grams : 1000 }
  const [price, setPrice] = useState(round(shown.price))
  const [grams, setGrams] = useState(String(Math.round(shown.grams)))
  const commit = (p: string, g: string) => {
    const next = { price: Number(p.replace(',', '.')), grams: packed ? Number(g.replace(',', '.')) : 1000 }
    if (validOverride(next)) onChange(next)
  }
  const bad = (v: string) => !(Number(v.replace(',', '.')) > 0)
  const errId = useId()
  const wrong = bad(price) || (packed && bad(grams))
  const name = t(getIngredient(id).name)
  const estimated = prices[id]?.records.some((r) => r.status === 'estimate')
  return (
    <li>
      <div className="what">
        <span className="name" tabIndex={-1}>{name}</span>
        {own ? <span className="hint">{t('Ваша цена')}</span> : estimated && <span className="hint">{t('Цена примерная')}</span>}
      </div>
      <label>
        <span className="hint">{packed ? t('₽ за пачку') : t('₽ за кг')}</span>
        <input inputMode="decimal" autoComplete="off" aria-label={`${name}, ${packed ? t('рублей за пачку') : t('рублей за килограмм')}`} value={price} aria-invalid={bad(price) || undefined} aria-describedby={bad(price) ? errId : undefined}
          onChange={(e) => { setPrice(e.target.value); commit(e.target.value, grams) }} />
      </label>
      {packed && (
        <label>
          <span className="hint">{t('г в пачке')}</span>
          <input inputMode="decimal" autoComplete="off" aria-label={`${name}, ${t('граммов в пачке')}`} value={grams} aria-invalid={bad(grams) || undefined} aria-describedby={bad(grams) ? errId : undefined}
            onChange={(e) => { setGrams(e.target.value); commit(price, e.target.value) }} />
        </label>
      )}
      {wrong && <p className="warn" id={errId}>{t('Введите число больше нуля')}</p>}
      <ResetButton row="" shown={Boolean(own)} label={t('Вернуть {n} ₽', { n: num(Math.round(packed ? base.pack!.price : base.perKg)) })} onReset={(e) => {
        e.currentTarget.closest('li')?.querySelector<HTMLElement>('.name')?.focus({ preventScroll: true })
        onChange(null)
        setPrice(round(packed ? base.pack!.price : base.perKg)); setGrams(String(Math.round(packed ? base.pack!.grams : 1000)))
      }} />
    </li>
  )
}

export function PricesScreen({ overrides, onChange }: Props) {
  const count = Object.keys(overrides).length
  /** Rows keep what is typed; a reset of everything starts them over. */
  const [resets, setRound] = useState(0)
  const [query, setQuery] = useState('')
  const title = useRef<HTMLHeadingElement>(null)
  const live = useRef(true)
  useEffect(() => {
    live.current = true
    return () => { live.current = false }
  }, [])
  const q = query.trim().toLowerCase()
  const shown = q ? products.filter((p) => t(p.name).toLowerCase().includes(q)) : products
  return (
    <>
      <div className="top"><BackLink href="#shopping">{t('Назад к покупкам')}</BackLink></div>
      <header>
        <h1 ref={title} tabIndex={-1}>{t('Цены и пачки')}</h1>
        <p className="sub">{t('Исправьте цену или вес пачки, меню и чек пересчитаются. Новое меню подберётся уже по вашим ценам.')}</p>
        <ResetButton row="" shown={count > 0} label={t('Вернуть все цены ({n})', { n: count })} onReset={async () => {
          if (!await askConfirm({ text: t('Вернуть все цены к исходным?'), yes: t('Вернуть цены') })) return
          if (!live.current) return
          onChange({})
          setRound((n) => n + 1)
          // After the dialog has given the focus back to the button, which is leaving.
          requestAnimationFrame(() => title.current?.focus({ preventScroll: true }))
        }} />
      </header>
      <section>
        <input type="search" className="price-find" autoComplete="off" aria-label={t('Поиск по продукту')} placeholder={t('Найти продукт…')} value={query} onChange={(e) => setQuery(e.target.value)} />
        {shown.length === 0 && <p className="hint" role="status">{t('Такого продукта нет.')}</p>}
        <ul className="priced">
          {shown.map((p) => (
            <Row key={`${p.id}-${resets}`} id={p.id} own={overrides[p.id]}
              onChange={(next) => {
                const copy = { ...overrides }
                if (next) copy[p.id] = next
                else delete copy[p.id]
                onChange(copy)
              }} />
          ))}
        </ul>
        <p className="note hint">{t('Цены продуктов, которые вы добавили сами, меняются на экране')} <a href="#recipes">{t('«Свои рецепты»')}</a>.</p>
      </section>
    </>
  )
}
