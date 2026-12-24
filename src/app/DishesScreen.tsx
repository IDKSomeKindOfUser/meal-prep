import { useEffect, useRef, useState } from 'react'
import { FilterDialog } from './FilterPanel'
import { activeFilters, applyFilters, NO_FILTERS, type DishFilters } from './dishFilters'
import { lang, spiceText, stepsOf, t } from './i18n'
import { ChefHat, Clock, Milk, Pencil, Refrigerator, Scale, Search, ShoppingBasket, SlidersHorizontal, Snowflake, TriangleAlert, X } from 'lucide-react'
import { recipeAllergens, recipeLactose } from '../data'
import type { Allergen, MealType, Recipe } from '../data/types'
import type { Catalog, Slot } from '../planner/types'
import { Ingredients } from './DishScreen'
import { DishPicture } from './DishPicture'
import { findDishes, isNew, type DishFilter } from './dishes'
import { ALLERGEN, amount, daysCount, MEAL, num } from './labels'
import { EmptyArt } from './EmptyArt'
import { BackLink, GoIcon, MacroFacts, MealTag, Measure, tintProps, WeightChip, WeightNote } from './parts'
import { cardHash, recipeHash } from './route'
import { Steps } from './Steps'
import { swap } from './transition'
import { tiltProps } from './tilt'
import { dishTints } from './tints'

/** The meal color of a dish type. */
const COLOR: Record<MealType, Slot> = { breakfast: 'breakfast', main: 'lunch', snack: 'snack' }
const FILTERS: { value: DishFilter; label: string }[] = [
  { value: 'all', label: t('Все') }, { value: 'breakfast', label: t('Завтраки') }, { value: 'main', label: t('Обеды и ужины') }, { value: 'snack', label: t('Перекусы') },
]

/** How long the search field takes to fold; matches `.find input` in app.css. */
const CLOSE_MS = 260
const LACTOSE = { yes: t('лактоза'), low: t('мало лактозы'), none: t('без лактозы') } as const
const names = (list: readonly Allergen[]) => list.map((a) => ALLERGEN[a].toLowerCase()).join(', ')

// Каскад карточек играет только при первом показе списка рецептов за сессию.
let cascaded = false

interface ListProps {
  catalog: Catalog
  today: string
  filter: DishFilter
  onFilter: (filter: DishFilter) => void
  query: string
  onQuery: (query: string) => void
  filters: DishFilters
  onFilters: (filters: DishFilters) => void
}

export function DishesScreen({ catalog, today, filter, onFilter, query, onQuery, filters, onFilters }: ListProps) {
  const [cascade] = useState(() => !cascaded)
  useEffect(() => { cascaded = true }, [])
  const [searching, setSearching] = useState(query !== '')
  const [closing, setClosing] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const [choosing, setChoosing] = useState(false)
  const active = activeFilters(filters, catalog.ingredient)
  const found = applyFilters(findDishes(catalog.recipes, filter, query, today), filters, catalog.ingredient)
  const finish = () => { setSearching(false); setClosing(false); requestAnimationFrame(() => opener.current?.focus()) }
  // The field folds back into the round button first, then the button takes its place.
  const close = () => {
    onQuery('')
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return }
    setClosing(true)
    timer.current = window.setTimeout(finish, CLOSE_MS)
  }
  return (
    <>
      <header className="dishes-head">
        <div className="title-row">
          <h1 tabIndex={-1}>{t('Рецепты')}</h1>
          <search className="find" data-open={searching || undefined} data-closing={closing || undefined}>
            {searching ? (
              <>
                <Search className="find-icon" aria-hidden="true" />
                <input ref={input} type="search" autoFocus aria-label={t('Поиск по названию')} placeholder={t('Например, плов…')} value={query}
                  onChange={(e) => onQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); close() } }} />
                {query && <span className="find-count" aria-hidden="true">{num(found.length)}</span>}
                <button type="button" className="find-clear tip" aria-label={query ? t('Очистить поиск') : t('Закрыть поиск')} data-tip={query ? t('Очистить поиск') : t('Закрыть поиск')}
                  onClick={() => { if (query) { onQuery(''); input.current?.focus() } else close() }}><X aria-hidden="true" /></button>
              </>
            ) : (
              <button ref={opener} type="button" className="find-open tip" aria-label={t('Искать по названию')} data-tip={t('Искать по названию')} onClick={() => setSearching(true)}><Search aria-hidden="true" /></button>
            )}
          </search>
        </div>
        <p className="sub">{t('Все блюда планировщика: что в них есть и сколько они хранятся.')}</p>
        <div className="filter-row">
          <div className="tabs filters" role="group" aria-label={t('Тип блюда')}>
            {FILTERS.map((f) => (
              <button key={f.value} type="button" aria-pressed={f.value === filter} onClick={() => swap(() => onFilter(f.value))}>{f.label}</button>
            ))}
          </div>
          <button type="button" className="textbtn filter-open" aria-haspopup="dialog" onClick={() => setChoosing(true)}><SlidersHorizontal className="bi" aria-hidden="true" />{active.length > 0 ? t('Фильтры: {n}', { n: active.length }) : t('Фильтры')}</button>
          <p className="found" role="status">{query || active.length > 0 ? t('Найдено: {n}', { n: num(found.length) }) : ''}</p>
        </div>
        {active.length > 0 && (
          <ul className="active-filters" aria-label={t('Включённые фильтры')}>
            {active.map((a) => <li key={a.key}><button type="button" aria-label={t('Снять фильтр «{name}»', { name: a.label })} onClick={() => onFilters(a.without)}>{a.label}<X aria-hidden="true" /></button></li>)}
          </ul>
        )}
      </header>
      {found.length === 0 ? (
        <div className="empty dishes-empty">
          <EmptyArt name="beet" />
          <b>{t('Ничего не нашлось')}</b>
          <p>{active.length > 0 ? t('Под все фильтры сразу не подходит ни одно блюдо. Снимите часть из них.') : filter === 'all' ? t('Нет блюд со словами «{query}». Проверьте написание или поищите по одному слову.', { query: query.trim() }) : t('Нет блюд со словами «{query}» среди выбранного типа. Проверьте написание или поищите по одному слову.', { query: query.trim() })}</p>
          {active.length > 0 && <button type="button" className="textbtn" onClick={() => onFilters(NO_FILTERS)}><X className="bi" aria-hidden="true" />{t('Сбросить фильтры')}</button>}
          {active.length === 0 && filter !== 'all' && <button type="button" className="textbtn" onClick={() => onFilter('all')}><Search className="bi" aria-hidden="true" />{t('Искать среди всех блюд')}</button>}
        </div>
      ) : (
        <ul className={cascade ? 'meals all-dishes cascade' : 'meals all-dishes'}>
          {found.map((r) => {
            const { contains, may } = recipeAllergens(r, catalog.ingredient)
            const fresh = isNew(r, today)
            return (
              <li key={r.id} className="dish tilt" data-slot={COLOR[r.type]} data-new={fresh || undefined} {...tintProps(dishTints(r))} {...tiltProps}>
                <div>
                  <h2><a href={cardHash(r.id)}>{t(r.name)}<GoIcon /></a></h2>
                  <ul className="facts">
                    <MealTag slot={COLOR[r.type]}>{MEAL[r.type]}</MealTag>
                    {fresh && <li className="new">{t('Новое')}</li>}
                    <MacroFacts kcal={r.kcal} minutes={r.minutes} keepDays={r.keepDays} />
                    {contains.length > 0 && <li className="ico warn"><TriangleAlert aria-hidden="true" />{names(contains)}</li>}
                    {may.length > 0 && <li className="ico warn maybe"><TriangleAlert aria-hidden="true" />{t('возможно, {list}', { list: names(may) })}</li>}
                  </ul>
                </div>
                <DishPicture recipe={r} />
              </li>
            )
          })}
        </ul>
      )}
      {choosing && <FilterDialog catalog={catalog} value={filters} onChange={onFilters} found={found.length} onClose={() => setChoosing(false)} />}
    </>
  )
}

interface CardProps {
  recipe: Recipe
  catalog: Catalog
  isOwn: boolean
}

/** A dish as written in the recipe: one portion, outside of any menu. */
export function CardScreen({ recipe, catalog, isOwn }: CardProps) {
  const { contains, may } = recipeAllergens(recipe, catalog.ingredient)
  const lactose = recipeLactose(recipe, catalog.ingredient)
  const source = recipe.source as { name: string; url: string } | null
  const slot = COLOR[recipe.type]
  return (
    <article className="recipe">
      <div className="top"><BackLink href="#dishes">{t('Назад к рецептам')}</BackLink></div>
      <div className="dish hero" data-slot={slot} {...tintProps(dishTints(recipe))}>
        <h1 tabIndex={-1}>{t(recipe.name)}</h1>
        <p>{MEAL[recipe.type]}, {t('{cuisine} кухня', { cuisine: lang === 'en' ? t(recipe.cuisine) : t(recipe.cuisine).toLowerCase() })}</p>
        <dl className="macros" aria-label={t('Одна порция')}>
          <div><dt>{t('ккал')}</dt><dd>{num(recipe.kcal)}</dd></div>
          <div><dt>{t('белки, г')}</dt><dd>{num(recipe.protein)}</dd></div>
          <div><dt>{t('жиры, г')}</dt><dd>{num(recipe.fat)}</dd></div>
          <div><dt>{t('углеводы, г')}</dt><dd>{num(recipe.carbs)}</dd></div>
        </dl>
        <DishPicture recipe={recipe} />
        <ul className="chips-info" aria-label={t('Коротко о блюде')}>
          <li className="mins"><Clock aria-hidden="true" /><Measure text={t('около {n} мин.', { n: recipe.minutes })} n={String(recipe.minutes)} /></li>
          <li className="mins"><Scale aria-hidden="true" /><Measure text={t('порция ≈ {n} г', { n: num(Math.round(recipe.cookedGrams / 10) * 10) })} n={num(Math.round(recipe.cookedGrams / 10) * 10)} /></li>
          <WeightChip recipe={recipe} />
          <li className="keep"><Refrigerator aria-hidden="true" /><Measure text={t('в холодильнике {days}', { days: daysCount(recipe.keepDays) })} n={String(recipe.keepDays)} /></li>
          {recipe.freezable && <li className="cold"><Snowflake aria-hidden="true" /><span>{t('можно заморозить')}</span></li>}
          {(lactose !== 'none' || contains.includes('milk')) && <li className="cold"><Milk aria-hidden="true" /><span>{LACTOSE[lactose]}</span></li>}
          {contains.length > 0 && <li className="warnchip"><TriangleAlert aria-hidden="true" />{names(contains)}</li>}
          {may.length > 0 && <li className="warnchip maybe"><TriangleAlert aria-hidden="true" />{t('возможно, {list}', { list: names(may) })}</li>}
        </ul>
        {isOwn && <div className="actions"><a className="back" href={recipeHash(recipe.id)}><Pencil aria-hidden="true" />{t('Изменить рецепт')}</a></div>}
      </div>
      <div className="cols" data-slot-mark={slot}>
        <section className="panel">
          <h2><ShoppingBasket aria-hidden="true" />{t('Продукты')}</h2>
          <p>{t('На одну порцию, вес сырых продуктов. В меню порция подгоняется под вашу норму.')}</p>
          <Ingredients key={recipe.id} items={recipe.ingredients.map(({ id, grams }) => { const product = catalog.ingredient(id); return { id, name: t(product.name), text: amount(product, grams) } })} />
          {recipe.spices && <p className="note">{t('Специи: {list}.', { list: spiceText(recipe.spices) })}</p>}
          <WeightNote recipe={recipe} />
        </section>
        <section className="panel">
          <h2><ChefHat aria-hidden="true" />{t('Как готовить')}</h2>
          {recipe.steps.length === 0 && <p>{t('Шаги не записаны.')}</p>}
          <Steps key={recipe.id} steps={stepsOf(recipe)} />
          <p className="note">{t('Готового блюда ≈ {one} г на порцию, на 4 порции ≈ {four} г.', { one: num(Math.round(recipe.cookedGrams / 10) * 10), four: num(Math.round(recipe.cookedGrams * 4 / 10) * 10) })}</p>
          {source && <p className="note">{t('Источник:')} <a href={source.url} target="_blank" rel="noreferrer">{source.name}</a></p>}
        </section>
      </div>
    </article>
  )
}
