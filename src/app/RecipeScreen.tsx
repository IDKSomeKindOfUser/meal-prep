import { BackLink } from './parts'
import { t } from './i18n'
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, Plus, Trash2, X } from 'lucide-react'
import { ingredients, recipeAllergens } from '../data'
import { ALLERGENS } from '../data/types'
import { TOOLS, type Catalog } from '../planner/types'
import { Checks, Choice, Field, options } from './fields'
import { ALLERGEN, MEAL, num } from './labels'
import {
  amountUnit, changeDraftRow, draftIngredients, EMPTY_RECIPE, newId, nutrition, OWN_CATEGORY, readRecipe,
  type Own, type OwnProduct, type OwnRecipe, type RecipeDraft,
} from './own'
import { ProductDialog } from './ProductDialog'
import { ResetButton } from './ResetButton'
import { askConfirm } from './confirm'
import { clearText } from './recipeText'

const RecipeFromText = lazy(() => import('./RecipeFromText'))

interface Props {
  /** `new` or the id of an own recipe. */
  id: string
  exists: boolean
  saved: RecipeDraft
  own: Own
  catalog: Catalog
  inMenu: boolean
  busy: boolean
  onProduct: (product: OwnProduct) => void
  onSave: (recipe: OwnRecipe) => void
  onDelete: () => void
}

/** What is typed survives a visit to another screen and a reload, until it is saved or cancelled. */
const draftKey = (id: string) => `recipe-draft:${id}`
function loadDraft(id: string, saved: RecipeDraft): RecipeDraft {
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey(id)) ?? 'null') as RecipeDraft | null
    const same = draft && Object.entries(EMPTY_RECIPE).every(([k, v]) => {
      const x = draft[k as keyof RecipeDraft]
      return Array.isArray(v) ? Array.isArray(x) : typeof x === typeof v
    })
    return same ? draft : saved
  } catch {
    return saved
  }
}
export function clearDraft(id: string) {
  if (id === 'new') clearText()
  try {
    sessionStorage.removeItem(draftKey(id))
  } catch {
    // Storage is blocked, so there is no draft either.
  }
}

const categories = [...new Set([...ingredients.values()].map((i) => i.category))]

export function RecipeScreen({ id, exists, saved, own, catalog, inMenu, busy, onProduct, onSave, onDelete }: Props) {
  const [draft, setDraft] = useState(() => loadDraft(id, saved))
  const [submitted, setSubmitted] = useState(false)
  const [addingProduct, setAddingProduct] = useState(false)
  /** The row the person just added: it fades in, the others stay put. */
  const [added, setAdded] = useState<number | null>(null)
  const [filled, setFilled] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)
  const live = useRef(true)
  const latest = useRef({ saved, onDelete, id })
  latest.current = { saved, onDelete, id }
  const changed = JSON.stringify(draft) !== JSON.stringify(saved)
  useEffect(() => {
    live.current = true
    return () => { live.current = false }
  }, [])
  useEffect(() => {
    try {
      if (!changed) return sessionStorage.removeItem(draftKey(id))
      sessionStorage.setItem(draftKey(id), JSON.stringify(draft))
    } catch {
      // The draft then lives only while the screen is open.
    }
  }, [id, draft, changed])

  if (id !== 'new' && !exists)
    return (
      <>
        <div className="top"><BackLink href="#recipes">{t('Назад к своим рецептам')}</BackLink></div>
        <header><h1 tabIndex={-1}>{t('Такого рецепта нет')}</h1></header>
      </>
    )

  const lookup = catalog.ingredient
  const read = readRecipe(draft, exists ? id : '', lookup)
  const errors = submitted && !read.ok ? read.errors : {}
  const set = <K extends keyof RecipeDraft>(key: K) => (value: RecipeDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const typed = (key: 'name' | 'portions' | 'minutes' | 'keepDays') => ({
    value: draft[key], error: errors[key], inputMode: (key === 'name' ? 'text' : 'numeric') as 'text' | 'numeric',
    onChange: (e: { target: { value: string } }) => set(key)(e.target.value),
  })
  const all = [...ingredients.values(), ...own.products]
  const changeRow = (key: number, change: { id?: string; amount?: string }) =>
    setDraft((d) => ({ ...d, rows: d.rows.map((r) => (r.key === key ? changeDraftRow(r, change, all) : r)) }))
  const nextKey = Math.max(0, ...draft.rows.map((r) => r.key)) + 1
  const focusLater = (elementId: string) => requestAnimationFrame(() => document.getElementById(elementId)?.focus())

  const parts = draftIngredients(draft, lookup)
  const portions = Number(draft.portions)
  const perPortion = parts.length > 0 && portions >= 1 ? nutrition(parts, portions, lookup) : null
  const { contains, may } = recipeAllergens(
    { ingredients: parts, spiceAllergens: { contains: draft.spices.trim() ? draft.spiceAllergens : [], may: [] } }, lookup)
  const names = (list: typeof may) => list.map((a) => ALLERGEN[a].toLowerCase()).join(', ')

  return (
    <>
      <div className="top"><BackLink href="#recipes">{t('Назад к своим рецептам')}</BackLink></div>
      <header><h1 tabIndex={-1}>{exists ? t('Изменить рецепт') : t('Новый рецепт')}</h1></header>
      {id === 'new' && (
        <Suspense>
          <RecipeFromText products={all} changed={changed} onDraft={(next) => { setDraft(next); setSubmitted(false); setFilled((n) => n + 1) }} />
        </Suspense>
      )}
      <form ref={formRef} className="settings" noValidate onSubmit={(e) => {
        e.preventDefault()
        setSubmitted(true)
        if (read.ok) onSave({ ...read.value, id: exists ? id : newId() })
        else requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus())
      }}>
        <section className="group">
          <h2>{t('Блюдо')}</h2>
          <Field label={t('Название')} {...typed('name')} />
          <Choice name="type" legend={t('Когда едим')} value={draft.type} error={errors.type} onChange={set('type')} options={options(MEAL)} />
        </section>
        <section className="group">
          <h2>{t('Продукты')}</h2>
          <Field label={t('На сколько порций этот рецепт')} {...typed('portions')} />
          <p className="hint">{t('Вес сырых продуктов на все порции. Соль и обычные специи сюда не входят.')}</p>
          <ul key={filled} className={filled > 0 ? 'rows lines-in' : 'rows'}>
            {draft.rows.map((row, index) => {
              const product = all.find((p) => p.id === row.id)
              const unit = product ? amountUnit(product).label : t('г')
              const error = errors[`row-${row.key}`]
              const described = [error && `row-${row.key}-error`, row.doubt && `row-${row.key}-doubt`].filter(Boolean).join(' ') || undefined
              return (
                <li key={row.key} className={row.key === added ? 'enter' : undefined} style={{ '--i': Math.min(index, 10) } as CSSProperties}>
                  <select id={`row-${row.key}`} aria-label={t('Продукт')} value={product ? row.id : ''} aria-invalid={error && !product ? true : undefined}
                    aria-describedby={described}
                    onChange={(e) => changeRow(row.key, { id: e.target.value })}>
                    <option value="">{t('Выберите продукт')}</option>
                    {own.products.length > 0 && (
                      <optgroup label={t(OWN_CATEGORY)}>{own.products.map((p) => <option key={p.id} value={p.id}>{t(p.name)}</option>)}</optgroup>
                    )}
                    {categories.map((c) => (
                      <optgroup key={c} label={t(c)}>
                        {[...ingredients.values()].filter((p) => p.category === c).map((p) => <option key={p.id} value={p.id}>{t(p.name)}</option>)}
                      </optgroup>
                    ))}
                  </select>
                  <input id={`amount-${row.key}`} inputMode="decimal" autoComplete="off" aria-label={t('Количество, {unit}', { unit })} value={row.amount}
                    aria-invalid={error && product ? true : undefined} aria-describedby={described}
                    onChange={(e) => changeRow(row.key, { amount: e.target.value })} />
                  <span className="unit" aria-hidden="true">{unit}</span>
                  <button type="button" className="remove tip" aria-label={t('Убрать: {name}', { name: (product ? t(product.name) : undefined) ?? t('пустая строка') })} data-tip={t('Убрать: {name}', { name: (product ? t(product.name) : undefined) ?? t('пустая строка') })} onClick={() => {
                    set('rows')(draft.rows.filter((r) => r.key !== row.key))
                    focusLater('add-row')
                  }}><X aria-hidden="true" size={16} strokeWidth={1.5} /></button>
                  {row.source && <p className="hint said">{t('В рецепте: {source}', { source: row.source })}</p>}
                  {row.doubt && <p className="warn" id={`row-${row.key}-doubt`}>{row.doubt}</p>}
                  {error && <p className="warn" id={`row-${row.key}-error`}>{error}</p>}
                </li>
              )
            })}
          </ul>
          {errors.rows && <p className="warn" id="rows-error">{errors.rows}</p>}
          <button type="button" id="add-row" className="textbtn" aria-invalid={errors.rows ? true : undefined} aria-describedby={errors.rows ? 'rows-error' : undefined}
            onClick={() => {
              set('rows')([...draft.rows, { key: nextKey, id: '', amount: '' }])
              setAdded(nextKey)
              focusLater(`row-${nextKey}`)
            }}><Plus className="bi" aria-hidden="true" />{t('Ещё продукт')}</button>
          <button type="button" className="textbtn" onClick={() => setAddingProduct(true)}><Plus className="bi" aria-hidden="true" />{t('Нет в списке? Новый продукт')}</button>
          <div aria-live="polite">
            {perPortion && <p>{t('В порции')} <b>{num(perPortion.kcal)} {t('ккал')}</b>, {t('белки {p} г, жиры {f} г, углеводы {c} г.', { p: num(perPortion.protein), f: num(perPortion.fat), c: num(perPortion.carbs) })}</p>}
            {parts.length > 0 && (
              <p>{t('Аллергены: {list}', { list: contains.length > 0 ? names(contains) : t('нет') })}{may.length > 0 && t('; возможно, есть {list}', { list: names(may) })}.</p>
            )}
          </div>
          <Field label={t('Специи, если нужны')} value={draft.spices} onChange={(e) => set('spices')(e.target.value)} hint={t('Считаются имеющимися дома, в покупки не попадут.')} />
          <div className="reveal" data-open={draft.spices.trim() !== '' || undefined} inert={draft.spices.trim() === ''}><div>
            <Checks legend={t('Аллергены в специях')} value={draft.spiceAllergens} onChange={set('spiceAllergens')}
              options={ALLERGENS.map((a) => [a, ALLERGEN[a]] as const)} hint={t('В готовых смесях бывают кунжут, горчица и сельдерей. Проверьте состав на упаковке.')} />
          </div></div>
        </section>
        <section className="group">
          <h2>{t('Готовка')}</h2>
          <div className="fields">
            <Field label={t('Время')} unit={t('мин')} {...typed('minutes')} />
            <Field label={t('В холодильнике')} unit={t('дней')} {...typed('keepDays')} />
          </div>
          <Choice name="freezable" legend={t('Можно заморозить')} value={draft.freezable ? 'yes' : 'no'} onChange={(v) => set('freezable')(v === 'yes')}
            options={[['yes', t('Да')], ['no', t('Нет')]]} hint={t('Если готовить два раза в неделю, блюдо должно храниться 4 дня или замораживаться.')} />
          <Checks legend={t('Нужная техника')} value={draft.tools} onChange={set('tools')} options={TOOLS.map((tool) => [tool, t(tool)[0]!.toUpperCase() + t(tool).slice(1)] as const)}
            hint={t('Отмечайте только то, без чего не обойтись: отмеченное нужно всё сразу.')} />
          <Choice name="recipeSpicy" legend={t('Острое')} value={draft.spicy ? 'yes' : 'no'} onChange={(v) => set('spicy')(v === 'yes')} options={[['no', t('Нет')], ['yes', t('Да')]]} />
          <div className="field">
            <label htmlFor="steps">{t('Как готовить')}</label>
            <textarea id="steps" rows={6} value={draft.steps} aria-describedby="steps-hint" onChange={(e) => set('steps')(e.target.value)} />
            <p className="hint" id="steps-hint">{t('Каждый шаг с новой строки.')}</p>
          </div>
        </section>
        <div className="build">
          {submitted && !read.ok && <p className="warn" role="alert">{t('Исправьте отмеченные поля.')}</p>}
          {changed && <p className="hint enter">{t('Изменения не сохранены.')}</p>}
          <button type="submit" className="go" disabled={busy}><Check className="bi" aria-hidden="true" />{t('Сохранить рецепт')}</button>
          <ResetButton shown={changed} label={t('Отменить изменения')} icon={<X className="bi" aria-hidden="true" />} onReset={async (e) => {
            // The dialog gives the focus back to this button, not to «Сохранить»: the person may refuse.
            const button = e.currentTarget
            button.focus({ preventScroll: true })
            if (!await askConfirm({ text: t('Отменить изменения? Введённое пропадёт.'), yes: t('Отменить изменения'), no: t('Продолжить правку'), danger: true })) return
            if (!live.current) return
            setDraft(latest.current.saved)
            if (latest.current.id === 'new') clearText()
            setSubmitted(false)
            requestAnimationFrame(() => (button.previousElementSibling as HTMLElement | null)?.focus({ preventScroll: true }))
          }} />
          {exists && (inMenu
            ? <p className="hint">{t('Блюдо есть в текущем меню. Чтобы удалить рецепт, сначала замените блюдо.')}</p>
            : <button type="button" className="textbtn" disabled={busy} onClick={async () => {
              if (!await askConfirm({ text: t('Удалить рецепт? Вернуть его будет нельзя.'), yes: t('Удалить'), danger: true })) return
              if (!live.current) return
              latest.current.onDelete()
            }}><Trash2 className="bi" aria-hidden="true" />{t('Удалить рецепт')}</button>)}
        </div>
      </form>
      {addingProduct && (
        <ProductDialog product={null} onClose={() => setAddingProduct(false)}
          onSave={(product) => {
            onProduct(product)
            const empty = draft.rows.find((r) => r.id === '')
            if (empty) changeRow(empty.key, { id: product.id })
            else {
              set('rows')([...draft.rows, { key: nextKey, id: product.id, amount: '' }])
              setAdded(nextKey)
            }
            focusLater(`amount-${empty?.key ?? nextKey}`)
          }} />
      )}
    </>
  )
}
