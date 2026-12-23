import { t } from './i18n'
import { BackLink } from './parts'
import { useEffect, useRef, useState } from 'react'
import { askConfirm } from './confirm'
import { ALLERGEN, MEAL, money, num } from './labels'
import type { Own, OwnProduct } from './own'
import { ProductDialog } from './ProductDialog'
import { recipeHash } from './route'

interface Props {
  own: Own
  busy: boolean
  onProduct: (product: OwnProduct) => void
  onDeleteProduct: (id: string) => void
}

export function RecipesScreen({ own, busy, onProduct, onDeleteProduct }: Props) {
  /** `null`: the dialog is closed. */
  const [edited, setEdited] = useState<OwnProduct | 'new' | null>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  const live = useRef(true)
  useEffect(() => {
    live.current = true
    return () => { live.current = false }
  }, [])
  return (
    <>
      <div className="top"><BackLink href="#settings">{t('Назад к настройкам')}</BackLink></div>
      <header>
        <h1 tabIndex={-1}>{t('Свои рецепты')}</h1>
        <p className="sub">{t('Участвуют в подборе наравне с готовыми. Аллергены и калории берутся из продуктов.')}</p>
        {own.recipes.length > 0 && <a className="go" href={recipeHash('new')}>{t('Добавить рецепт')}</a>}
      </header>
      <section>
        {own.recipes.length === 0 && (
          <div className="empty">
            <svg className="empty-art" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <circle cx="24" cy="26" r="12" /><circle cx="24" cy="26" r="6.5" />
              <path d="M8 10v9a3 3 0 0 0 3 3v16M11 10v8M14 10v9a3 3 0 0 1-3 3M38 10c-3 2-4 6-4 10h4v18" />
            </svg>
            <b>{t('Своих рецептов пока нет')}</b>
            <p>{t('Добавьте блюдо, которое готовите сами: оно попадёт в подбор меню наравне с готовыми.')}</p>
            <a className="go" href={recipeHash('new')}>{t('Добавить первый рецепт')}</a>
          </div>
        )}
        <ul className="own">
          {own.recipes.map((r) => (
            <li key={r.id}>
              <span>
                <a className="link" href={recipeHash(r.id)}>{r.name}</a>
                <span className="hint">{t('{meal}, {n} мин, порций: {portions}', { meal: MEAL[r.type], n: r.minutes, portions: r.portions })}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>{t('Свои продукты')}</h2>
        {own.products.length === 0 && <p className="sub">{t('Нужны, только если продукта нет в общем списке.')}</p>}
        <ul className="own">
          {own.products.map((p) => {
            const recipes = own.recipes.filter((r) => r.ingredients.some((i) => i.id === p.id))
            const all = [...p.allergens.contains, ...p.allergens.may].map((a) => ALLERGEN[a].toLowerCase())
            return (
              <li key={p.id}>
                <span>
                  <b>{p.name}</b>
                  <span className="hint">
                    {t('{price} за {unit}, {allergens}', { price: money(p.price.price), unit: p.buyBy === 'pack' ? t('пачку {n} г', { n: num(p.price.grams) }) : t('кг'), allergens: all.length > 0 ? t('аллергены: {list}', { list: all.join(', ') }) : t('аллергенов нет') })}
                    {recipes.length > 0 && t('. Есть в рецептах: {list}', { list: recipes.map((r) => r.name).join(', ') })}
                  </span>
                </span>
                <span className="acts">
                  <button type="button" className="textbtn" disabled={busy} aria-label={t('Изменить: {name}', { name: p.name })} onClick={() => setEdited(p)}>{t('Изменить')}</button>
                  {recipes.length === 0 && (
                    <button type="button" className="textbtn" disabled={busy} aria-label={t('Удалить: {name}', { name: p.name })} onClick={async () => {
                      if (!await askConfirm({ text: t('Удалить продукт «{name}»?', { name: p.name }), yes: t('Удалить'), danger: true })) return
                      if (!live.current) return
                      onDeleteProduct(p.id)
                      addRef.current?.focus()
                    }}>{t('Удалить')}</button>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
        <button ref={addRef} type="button" className="textbtn" disabled={busy} onClick={() => setEdited('new')}>{t('Добавить продукт')}</button>
      </section>
      {edited && <ProductDialog product={edited === 'new' ? null : edited} onSave={onProduct} onClose={() => setEdited(null)} />}
    </>
  )
}
