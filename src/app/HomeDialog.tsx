import { Plus, Sparkles, Trash2, X } from 'lucide-react'
import { LOCALE, t } from './i18n'
import { useEffect, useRef, useState } from 'react'
import { vegPieces } from './labels'
import { isKnown } from './leftovers'
import { useModal } from './modal'
import { amountUnit, number, OWN_CATEGORY, type Own } from './own'
import { ResetButton } from './ResetButton'
import { ORDER } from './ShoppingScreen'
import { ingredients } from '../data'
import type { Catalog } from '../planner/types'

interface Props {
  /** Grams left, by product. */
  left: Record<string, number>
  catalog: Catalog
  own: Own
  onBuild: (home: Record<string, number>) => void
  onClose: () => void
}

const place = (category: string) => (ORDER.indexOf(category) + 100) % 100

/** What should be left at home, for the user to correct before a new menu. Closing it cancels the build. */
export function HomeDialog({ left, catalog, own, onBuild, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const close = useModal(ref, onClose)
  // Otherwise the first amount gets the focus and a phone opens its keyboard over the list.
  useEffect(() => title.current?.focus(), [])
  const [rows, setRows] = useState(() => Object.entries(left)
    .map(([id, grams]) => ({ id, amount: String(Number((grams / amountUnit(catalog.ingredient(id)).grams).toFixed(1))).replace('.', ',') }))
    .sort((a, b) => {
      const [x, y] = [catalog.ingredient(a.id), catalog.ingredient(b.id)]
      return place(x.category) - place(y.category) || t(x.name).localeCompare(t(y.name), LOCALE)
    }))
  const [adding, setAdding] = useState('')
  /** The product the person just added: its row fades in. */
  const [added, setAdded] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const focusLater = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus())

  // The cloud may delete a product while the dialog is open.
  const shown = rows.filter((r) => isKnown(r.id, catalog))
  // An empty field is the same as zero: the product has run out.
  const value = (amount: string) => (amount.trim() === '' ? 0 : number(amount, 0, 50_000))
  const free = (id: string) => !shown.some((r) => r.id === id)
  const groups = [[OWN_CATEGORY, own.products] as const, ...ORDER.map((c) => [c, [...ingredients.values()].filter((p) => p.category === c)] as const)]

  return (
    <dialog ref={ref} className="product" aria-labelledby="home-title" onClose={close}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog itself, but outside its box.
        const r = e.currentTarget.getBoundingClientRect()
        const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        if (e.target === e.currentTarget && outside) e.currentTarget.close()
      }}>
      <div className="grab" aria-hidden="true" />
      <form noValidate onSubmit={(e) => {
        e.preventDefault()
        setSubmitted(true)
        const home: Record<string, number> = {}
        for (const { id, amount } of shown) {
          const n = value(amount)
          if (n === null) return focusLater(`home-${id}`)
          const grams = Math.round(n * amountUnit(catalog.ingredient(id)).grams)
          if (grams > 0) home[id] = grams
        }
        onBuild(home)
        ref.current?.close()
      }}>
        <h2 ref={title} id="home-title" tabIndex={-1}>{t('По расчёту осталось')}</h2>
        {shown.length > 0 && <p className="hint">{t('Эти продукты не придётся покупать снова. Поправьте количество или уберите лишнее.')}</p>}
        {shown.length === 0 ? <p>{t('Список пуст, всё войдёт в покупки.')}</p> : (
          <ul className="rows home">
            {shown.map(({ id, amount }) => {
              const product = catalog.ingredient(id)
              const unit = amountUnit(product)
              const n = value(amount)
              const error = submitted && n === null
              const pieces = product.pieceGrams === null && n ? vegPieces(id, n) : ''
              return (
                <li key={id} className={id === added ? 'enter' : undefined}>
                  <span>{t(product.name)}{pieces && <span className="hint">{pieces}</span>}</span>
                  <input id={`home-${id}`} inputMode="decimal" autoComplete="off" aria-label={`${t(product.name)}, ${unit.label}`} value={amount}
                    aria-invalid={error || undefined} aria-describedby={error ? `home-${id}-error` : undefined}
                    onChange={(e) => setRows(rows.map((r) => (r.id === id ? { ...r, amount: e.target.value } : r)))} />
                  <span className="unit" aria-hidden="true">{unit.label}</span>
                  <button type="button" className="remove tip" aria-label={t('Убрать: {name}', { name: t(product.name) })} data-tip={t('Убрать: {name}', { name: t(product.name) })} onClick={() => {
                    setRows(rows.filter((r) => r.id !== id))
                    focusLater('home-add')
                  }}><X aria-hidden="true" size={16} strokeWidth={1.5} /></button>
                  {error && <p className="warn" id={`home-${id}-error`}>{t('Введите число до 50 000.')}</p>}
                </li>
              )
            })}
          </ul>
        )}
        <ResetButton row="" shown={shown.length > 0} label={t('Убрать всё')} icon={<Trash2 className="bi" aria-hidden="true" />} onReset={() => { setRows([]); focusLater('home-add') }} />
        <div className="add-home">
          <div className="field">
            <label htmlFor="home-add">{t('Есть ещё продукт')}</label>
            <select id="home-add" value={adding} onChange={(e) => setAdding(e.target.value)}>
              <option value="">{t('Выберите продукт')}</option>
              {groups.map(([title, products]) => products.some((p) => free(p.id)) && (
                <optgroup key={title} label={t(title)}>
                  {products.filter((p) => free(p.id)).map((p) => <option key={p.id} value={p.id}>{t(p.name)}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          <button type="button" className="textbtn" disabled={adding === ''} onClick={() => {
            setRows([...rows, { id: adding, amount: '' }])
            setAdded(adding)
            setAdding('')
            focusLater(`home-${adding}`)
          }}><Plus className="bi" aria-hidden="true" />{t('Добавить')}</button>
        </div>
        <div className="actions">
          <button type="submit" className="go"><Sparkles className="bi" aria-hidden="true" />{t('Собрать меню')}</button>
          <button type="button" className="textbtn" onClick={() => ref.current?.close()}><X className="bi" aria-hidden="true" />{t('Отмена')}</button>
        </div>
      </form>
    </dialog>
  )
}
