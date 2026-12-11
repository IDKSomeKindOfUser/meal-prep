import type { Recipe } from '../data/types'

export const MEATS = ['chicken', 'turkey', 'beef', 'pork', 'fish', 'none'] as const
export type Meat = (typeof MEATS)[number]
export const KINDS = ['porridge', 'soup', 'pasta', 'rice', 'buckwheat', 'potato', 'legumes', 'wrap', 'bake', 'eggs', 'cottage', 'spicy', 'vegetables', 'sweet', 'dairy'] as const
export type Kind = (typeof KINDS)[number]

/** Soft wishes: matching dishes are chosen more often, others stay possible. Empty lists mean no wish. */
export interface Prefer {
  meats: Meat[]
  kinds: Kind[]
  /** Dishes that are not wanted: chosen only when nothing else fits. */
  avoid?: Kind[]
}

/** A copy without empty extras, so plans without them are saved as before. */
export const copyPrefer = ({ meats, kinds, avoid }: Prefer): Prefer =>
  ({ meats: [...meats], kinds: [...kinds], ...(avoid?.length && { avoid: [...avoid] }) })

export const isWish = ({ meats, kinds, avoid }: Prefer): boolean => meats.length + kinds.length + (avoid?.length ?? 0) > 0

const MEAT_OF: Record<string, Meat> = {
  chicken: 'chicken', thigh: 'chicken', turkey: 'turkey',
  beef: 'beef', bmince: 'beef', bfat: 'beef', pork: 'pork',
  salmon: 'fish', pink: 'fish', salmsalt: 'fish', shrimp: 'fish',
}

/** Meat and fish in the dish; `none` when there is neither. */
export function meatsOf(recipe: Recipe): Meat[] {
  const found = new Set(recipe.ingredients.map((i) => MEAT_OF[i.id]).filter((m) => m !== undefined))
  return found.size > 0 ? [...found] : ['none']
}

const KIND_BY_NAME: [Kind, RegExp][] = [
  ['porridge', /каш|овсянк|манк/i],
  ['soup', /суп|харчо|лагман|борщ/i],
  ['bake', /запеканк|запеч|маффин|печень/i],
]
const KIND_BY_INGREDIENT: [Kind, string[]][] = [
  ['pasta', ['pasta', 'noodle']],
  ['rice', ['rice']],
  ['buckwheat', ['buckw']],
  ['potato', ['potato']],
  ['legumes', ['lentr', 'lentg', 'beans', 'chickpea', 'tofu', 'soymince', 'peas']],
  ['wrap', ['lavash', 'tortilla']],
  ['cottage', ['cottage']],
  ['dairy', ['cottage', 'milk', 'cowmilk', 'kefir', 'yogurt', 'cheese']],
]
/** Grams in a portion, about two eggs: less only binds a dough. */
const EGG_DISH = 100
const VEGETABLES = ['onion', 'carrot', 'pepper', 'tomato', 'ctomato', 'cucumber', 'zucchini', 'broccoli', 'cabbage', 'peking', 'iceberg', 'spinach', 'daikon', 'vegmix', 'greens', 'mush', 'gbeans', 'corn', 'peas']
/** Grams in a portion: less is just the onion and the sauce of an ordinary dish. */
const VEGETABLE_DISH = 200
/** In a main dish these are only a part of the sauce. */
const SWEET = ['banana', 'apple', 'berries', 'dates', 'mandarin', 'choc', 'honey']

export function kindsOf(recipe: Recipe): Kind[] {
  const ids = new Set(recipe.ingredients.map((i) => i.id))
  return [
    ...KIND_BY_NAME.filter(([, name]) => name.test(recipe.name)).map(([kind]) => kind),
    ...KIND_BY_INGREDIENT.filter(([, list]) => list.some((id) => ids.has(id))).map(([kind]) => kind),
    ...(recipe.ingredients.some((i) => i.id === 'egg' && i.grams >= EGG_DISH) ? ['eggs' as const] : []),
    ...(recipe.spicy ? ['spicy' as const] : []),
    ...(recipe.ingredients.reduce((sum, i) => sum + (VEGETABLES.includes(i.id) ? i.grams : 0), 0) >= VEGETABLE_DISH ? ['vegetables' as const] : []),
    ...(recipe.type !== 'main' && SWEET.some((id) => ids.has(id)) ? ['sweet' as const] : []),
  ]
}

/** How much a matching dish is preferred; enough to tip the choice, not to break the norm or the budget. */
const BONUS = 3
/** An unwanted dish gives way to any other, but not at the price of an empty menu. */
const PENALTY = 12

/**
 * The wishes that count for one cooking: its own when it was rebuilt alone, otherwise the common ones.
 * Without `cookDay` only the common ones are meant (the whole menu is being built).
 */
export function wishesFor(
  settings: { prefer?: Prefer; preferAt?: Record<number, Prefer> }, cookDay?: number,
): Prefer | undefined {
  return cookDay === undefined ? settings.prefer : settings.preferAt?.[cookDay] ?? settings.prefer
}

/** A score the search subtracts: higher for dishes that match the wishes. */
export function preference(prefer: Prefer | undefined): (recipe: Recipe) => number {
  if (!prefer || !isWish(prefer)) return () => 0
  const cache = new Map<string, number>()
  return (r) => {
    let value = cache.get(r.id)
    if (value === undefined) {
      value = (meatsOf(r).some((m) => prefer.meats.includes(m)) ? BONUS : 0)
        + (kindsOf(r).some((k) => prefer.kinds.includes(k)) ? BONUS : 0)
        - (kindsOf(r).some((k) => prefer.avoid?.includes(k)) ? PENALTY : 0)
      cache.set(r.id, value)
    }
    return value
  }
}
