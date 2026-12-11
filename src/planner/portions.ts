import type { Ingredient, Recipe } from '../data/types'
import type { Catalog } from './types'

export interface PortionedDish {
  recipe: Recipe
  scale: number
  /** Raw grams for all portions of the batch, for every person. */
  batch: { id: string; grams: number }[]
  /** Per portion. */
  kcal: number
  protein: number
  fat: number
  carbs: number
}
export interface PortionedDay {
  dishes: PortionedDish[]
  kcal: number
  protein: number
  fat: number
  carbs: number
}

const MIN_SCALE = 0.5
const MAX_SCALE = 2.5
/** A lemon is cut into eight wedges. */
export const LEMON_WEDGES = 8

/** An ingredient of a recipe with its product, looked up once per catalog: the search sizes the same dishes thousands of times. */
interface Part { id: string; grams: number; product: Ingredient; piece: number | null }
const partCache = new WeakMap<Catalog['ingredient'], WeakMap<Recipe, Part[]>>()
function partsOf(recipe: Recipe, lookup: Catalog['ingredient']): Part[] {
  let byRecipe = partCache.get(lookup)
  if (!byRecipe) partCache.set(lookup, (byRecipe = new WeakMap()))
  let parts = byRecipe.get(recipe)
  if (!parts) {
    parts = recipe.ingredients.map(({ id, grams }) => {
      const product = lookup(id)
      const whole = product.pieceGrams
      return { id, grams, product, piece: whole !== null && id === 'lemon' ? whole / LEMON_WEDGES : whole }
    })
    byRecipe.set(recipe, parts)
  }
  return parts
}

/** Raw grams of one ingredient for the whole batch: whole pieces stay whole. */
function batchGrams({ grams, piece }: Part, portions: number, scale: number): number {
  const wanted = grams * scale
  if (piece === null) return Math.round(wanted) * portions
  if (wanted >= piece * 0.75) return Math.round(wanted / piece) * piece * portions
  return Math.max(1, Math.round((wanted * portions) / piece)) * piece
}

/** `portions` is days times people: everyone eats the same portion. */
function portionDish(recipe: Recipe, portions: number, scale: number, lookup: Catalog['ingredient']): PortionedDish {
  const out: PortionedDish = { recipe, scale, batch: [], kcal: 0, protein: 0, fat: 0, carbs: 0 }
  for (const part of partsOf(recipe, lookup)) {
    const { product } = part
    const total = batchGrams(part, portions, scale)
    out.batch.push({ id: part.id, grams: total })
    const share = total / portions / 100
    out.kcal += product.kcal * share
    out.protein += product.protein * share
    out.fat += product.fat * share
    out.carbs += product.carbs * share
  }
  return out
}

function dayAt(recipes: readonly Recipe[], portions: number, scale: number, lookup: Catalog['ingredient']): PortionedDay {
  const dishes = recipes.map((r) => portionDish(r, portions, scale, lookup))
  const sum = (key: 'kcal' | 'protein' | 'fat' | 'carbs') => dishes.reduce((a, d) => a + d[key], 0)
  return { dishes, kcal: sum('kcal'), protein: sum('protein'), fat: sum('fat'), carbs: sum('carbs') }
}

/** Calories and protein of `dayAt`, added up in the same order, without building the dishes. */
export interface DayTotals { kcal: number; protein: number }
function totalsAt(recipes: readonly Recipe[], portions: number, scale: number, lookup: Catalog['ingredient'], protein: boolean): DayTotals {
  let dayKcal = 0
  let dayProtein = 0
  for (const recipe of recipes) {
    let kcal = 0
    let prot = 0
    for (const part of partsOf(recipe, lookup)) {
      const share = batchGrams(part, portions, scale) / portions / 100
      kcal += part.product.kcal * share
      if (protein) prot += part.product.protein * share
    }
    dayKcal += kcal
    dayProtein += prot
  }
  return { kcal: dayKcal, protein: dayProtein }
}

/** Calories of one portion of a recipe at its own size, which only depends on the number of portions. */
const baseCache = new WeakMap<Part[], Map<number, number>>()
function baseKcalOf(recipe: Recipe, portions: number, lookup: Catalog['ingredient']): number {
  const parts = partsOf(recipe, lookup)
  let byPortions = baseCache.get(parts)
  if (!byPortions) baseCache.set(parts, (byPortions = new Map()))
  let kcal = byPortions.get(portions)
  if (kcal === undefined) {
    kcal = 0
    for (const part of parts) kcal += part.product.kcal * (batchGrams(part, portions, 1) / portions / 100)
    byPortions.set(portions, kcal)
  }
  return kcal
}

/** Whole pieces make calories jump, so the scale is corrected a few times and the closest result is kept. */
function bestScale(recipes: readonly Recipe[], portions: number, kcal: number, lookup: Catalog['ingredient']): number {
  // The same sum as `totalsAt(recipes, portions, 1, …).kcal`, in the same order.
  let baseKcal = 0
  for (const recipe of recipes) baseKcal += baseKcalOf(recipe, portions, lookup)
  const clamp = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s))
  let scale = clamp(kcal / baseKcal)
  let best = 1
  let bestKcal = baseKcal
  for (let i = 0; i < 4; i++) {
    const nextKcal = totalsAt(recipes, portions, scale, lookup, false).kcal
    if (Math.abs(nextKcal - kcal) < Math.abs(bestKcal - kcal)) {
      best = scale
      bestKcal = nextKcal
    }
    if (Math.abs(bestKcal / kcal - 1) < 0.01) break
    scale = clamp((scale * kcal) / nextKcal)
  }
  return best
}

/** Calories and protein per day of `portionDay`, for the search, which needs nothing else when money does not count. */
export function portionTotals(
  recipes: readonly Recipe[], days: number, kcal: number, lookup: Catalog['ingredient'], people = 1,
): DayTotals {
  const portions = days * people
  return totalsAt(recipes, portions, bestScale(recipes, portions, kcal, lookup), lookup, true)
}

/** Sizes the dishes of one day, eaten `days` days in a row by `people`, to the calorie target of one person. */
export function portionDay(
  recipes: readonly Recipe[], days: number, kcal: number, lookup: Catalog['ingredient'], people = 1,
): PortionedDay {
  const portions = days * people
  return dayAt(recipes, portions, bestScale(recipes, portions, kcal, lookup), lookup)
}
