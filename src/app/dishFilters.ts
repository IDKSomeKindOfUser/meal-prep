import { recipeAllergens } from '../data'
import type { Allergen, Recipe } from '../data/types'
import type { Catalog } from '../planner/types'
import { weightOf } from '../planner/weight'
import { t } from './i18n'
import { ALLERGEN } from './labels'

export type Extra = 'freezable' | 'keeps' | 'mild' | 'light'

/** Filters of the recipe list. Groups add up; inside tools and cuisines any marked one fits, products must all be there. */
export interface DishFilters {
  with: string[]
  without: string[]
  allergens: Allergen[]
  /** At most this many minutes. */
  minutes: number | null
  tools: string[]
  extra: Extra[]
  /** At most this many calories a portion. */
  kcal: number | null
  /** At least this many grams of protein a portion. */
  protein: number | null
  cuisines: string[]
}

export const NO_FILTERS: DishFilters = { with: [], without: [], allergens: [], minutes: null, tools: [], extra: [], kcal: null, protein: null, cuisines: [] }

/** Days in the fridge from which a dish counts as keeping long. */
const KEEPS_DAYS = 4
export const EXTRA: Record<Extra, string> = { freezable: t('Можно заморозить'), keeps: t('Хранится от 4 дней'), mild: t('Не острое'), light: t('Лёгкое') }
const FITS: Record<Extra, (r: Recipe) => boolean> = {
  freezable: (r) => r.freezable, keeps: (r) => r.keepDays >= KEEPS_DAYS, mild: (r) => !r.spicy, light: (r) => weightOf(r) === 'light',
}

export function applyFilters(recipes: readonly Recipe[], f: DishFilters, ingredient: Catalog['ingredient']): Recipe[] {
  return recipes.filter((r) => {
    const has = (id: string) => r.ingredients.some((i) => i.id === id)
    if (!f.with.every(has) || f.without.some(has)) return false
    if (f.minutes !== null && r.minutes > f.minutes) return false
    if (f.kcal !== null && r.kcal > f.kcal) return false
    if (f.protein !== null && r.protein < f.protein) return false
    if (f.tools.length > 0 && !r.tools.some((x) => f.tools.includes(x))) return false
    if (f.cuisines.length > 0 && !f.cuisines.includes(r.cuisine)) return false
    if (!f.extra.every((x) => FITS[x](r))) return false
    if (f.allergens.length === 0) return true
    const { contains, may } = recipeAllergens(r, ingredient)
    return !f.allergens.some((a) => contains.includes(a) || may.includes(a))
  })
}

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** What is switched on, one entry a chip; `without` is the same set with this one taken off. */
export function activeFilters(f: DishFilters, ingredient: Catalog['ingredient']): { key: string; label: string; without: DishFilters }[] {
  const name = (id: string) => { try { return t(ingredient(id).name) } catch { return id } }
  const list = <K extends 'with' | 'without' | 'allergens' | 'tools' | 'extra' | 'cuisines'>(key: K, label: (x: DishFilters[K][number]) => string) =>
    (f[key] as DishFilters[K][number][]).map((x) => ({ key: `${key}-${x}`, label: label(x), without: { ...f, [key]: (f[key] as DishFilters[K][number][]).filter((y) => y !== x) } }))
  const one = (key: 'minutes' | 'kcal' | 'protein', label: string) => f[key] === null ? [] : [{ key, label, without: { ...f, [key]: null } }]
  return [
    ...list('with', name),
    ...list('without', (id) => t('без: {name}', { name: name(id).toLowerCase() })),
    ...list('allergens', (a) => t('без: {name}', { name: ALLERGEN[a].toLowerCase() })),
    ...one('minutes', t('до {n} мин', { n: f.minutes ?? 0 })),
    ...list('tools', (x) => upper(t(x))),
    ...list('extra', (x) => EXTRA[x]),
    ...one('kcal', t('до {n} ккал', { n: f.kcal ?? 0 })),
    ...one('protein', t('белка от {n} г', { n: f.protein ?? 0 })),
    ...list('cuisines', (x) => t(x)),
  ]
}
