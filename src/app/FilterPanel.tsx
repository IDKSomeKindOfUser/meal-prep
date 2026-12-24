import { useId, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import type { Ingredient, Recipe } from '../data/types'
import { TOOLS, type Catalog } from '../planner/types'
import { activeFilters, EXTRA, NO_FILTERS, type DishFilters } from './dishFilters'
import { Checks, Choice, Disclose, options, ProductChecks } from './fields'
import { t } from './i18n'
import { ALLERGEN, count } from './labels'
import { useModal } from './modal'
import { ResetButton } from './ResetButton'

interface Props {
  catalog: Catalog
  value: DishFilters
  onChange: (value: DishFilters) => void
}

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const inDishes = (recipes: readonly Recipe[], ingredient: Catalog['ingredient']): Ingredient[] =>
  [...new Set(recipes.flatMap((r) => r.ingredients.map((i) => i.id)))].map(ingredient)

/** Products by category with a field that narrows the list. */
function ProductPick({ products, value, onChange }: { products: Ingredient[]; value: string[]; onChange: (value: string[]) => void }) {
  const [text, setText] = useState('')
  const words = text.trim().toLowerCase().replaceAll('ё', 'е')
  const found = products.filter((p) => t(p.name).toLowerCase().replaceAll('ё', 'е').includes(words))
  return (
    <>
      <input type="search" className="narrow" aria-label={t('Найти продукт')} placeholder={t('Найти продукт')} value={text}
        onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }} />
      {found.length === 0 && <p className="hint">{t('Такого продукта нет ни в одном блюде.')}</p>}
      <ProductChecks products={found} value={value} onChange={onChange} />
    </>
  )
}

const ANY = 'any'
/** A limit as a row of chips; `null` is «any». */
function Limit({ name, legend, steps, label, value, onChange }: { name: string; legend: string; steps: number[]; label: (n: number) => string; value: number | null; onChange: (value: number | null) => void }) {
  return <Choice<string> name={name} legend={legend} value={value === null ? ANY : String(value)} onChange={(v) => onChange(v === ANY ? null : Number(v))}
    options={[[ANY, t('Любое')], ...steps.map((n) => [String(n), label(n)] as const)]} />
}

function Fields({ catalog, value, onChange }: Props) {
  const id = useId()
  const products = inDishes(catalog.recipes, catalog.ingredient)
  const cuisines = [...new Set(catalog.recipes.map((r) => r.cuisine))].sort((a, b) => t(a).localeCompare(t(b)))
  const set = <K extends keyof DishFilters>(key: K) => (next: DishFilters[K]) => onChange({ ...value, [key]: next })
  const titled = (title: string, n: number) => n > 0 ? `${title}: ${n}` : title
  return (
    <>
      <Disclose id={`${id}-with`} title={titled(t('Есть продукты'), value.with.length)}>
        <p className="hint">{t('В блюде будет всё, что вы отметите.')}</p>
        <ProductPick products={products} value={value.with} onChange={(next) => onChange({ ...value, with: next, without: value.without.filter((x) => !next.includes(x)) })} />
      </Disclose>
      <Disclose id={`${id}-without`} title={titled(t('Нет продуктов'), value.without.length)}>
        <p className="hint">{t('Блюда хотя бы с одним из них не покажем.')}</p>
        <ProductPick products={products} value={value.without} onChange={(next) => onChange({ ...value, without: next, with: value.with.filter((x) => !next.includes(x)) })} />
      </Disclose>
      <Limit name={`${id}-minutes`} legend={t('Время')} steps={[15, 30, 45]} label={(n) => t('до {n} мин', { n })} value={value.minutes} onChange={set('minutes')} />
      <Checks legend={t('Техника')} value={value.tools} onChange={set('tools')} options={[...TOOLS, 'без готовки'].map((x) => [x as string, upper(t(x))] as const)} />
      <Checks legend={t('Особенности')} value={value.extra} onChange={set('extra')} options={options(EXTRA)} />
      <Limit name={`${id}-kcal`} legend={t('Калории')} steps={[400, 500, 550]} label={(n) => t('до {n} ккал', { n })} value={value.kcal} onChange={set('kcal')} />
      <Limit name={`${id}-protein`} legend={t('Белок')} steps={[30, 40, 50]} label={(n) => t('от {n} г', { n })} value={value.protein} onChange={set('protein')} />
      <Disclose id={`${id}-allergens`} title={titled(t('Без аллергенов'), value.allergens.length)}>
        <Checks legend={t('Убрать блюда, где есть или возможны')} value={value.allergens} onChange={set('allergens')} options={options(ALLERGEN)} />
      </Disclose>
      <Disclose id={`${id}-cuisines`} title={titled(t('Кухня'), value.cuisines.length)}>
        <Checks legend={t('Любая из отмеченных')} value={value.cuisines} onChange={set('cuisines')} options={cuisines.map((x) => [x, t(x)] as const)} />
      </Disclose>
    </>
  )
}

/** The column beside the list on a wide screen; app.css hides it on the others, where the dialog takes over. */
export function FilterSide(props: Props) {
  return (
    <aside className="side filter-side" aria-label={t('Фильтры')}>
      <div className="actions"><h2 tabIndex={-1}>{t('Фильтры')}</h2><ResetButton shown={activeFilters(props.value, props.catalog.ingredient).length > 0} onReset={() => props.onChange(NO_FILTERS)} /></div>
      <Fields {...props} />
    </aside>
  )
}

/** The same filters on a phone and a tablet. They work at once, the button only closes the sheet. */
export function FilterDialog({ found, onClose, ...props }: Props & { found: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = useModal(ref, onClose)
  return (
    <dialog ref={ref} className="product filter-dialog" aria-labelledby="filters-title" onClose={close}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        if (e.target === e.currentTarget && outside) e.currentTarget.close()
      }}>
      <div className="grab" aria-hidden="true" />
      <form noValidate onSubmit={(e) => { e.preventDefault(); ref.current?.close() }}>
        <h2 id="filters-title">{t('Фильтры')}</h2>
        <Fields {...props} />
        <div className="actions">
          <button type="submit" className="go"><Check className="bi" aria-hidden="true" />{found > 0 ? t('Показать {dishes}', { dishes: count(found, 'блюдо', 'блюда', 'блюд') }) : t('Таких блюд нет')}</button>
          <ResetButton shown={activeFilters(props.value, props.catalog.ingredient).length > 0} onReset={() => props.onChange(NO_FILTERS)} />
        </div>
      </form>
    </dialog>
  )
}
