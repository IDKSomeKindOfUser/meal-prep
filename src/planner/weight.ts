import type { Recipe } from '../data/types'
import type { Profile } from './norm'

/** How easy a dish is to digest; a rough guess by its composition, not medical advice. */
export type Weight = 'light' | 'heavy'

/** Shares of the calories that come from fat. */
const HEAVY_FAT = 0.38
const LIGHT_FAT = 0.22
/** Soups, porridges and steamed dishes are light with a bit more fat. */
const SOFT_LIGHT_FAT = 0.3
const SOFT = /суп|каша|овсянка|паров|суфле|(?<![а-яё])(щи|уха)(?![а-яё])/i
const FRIED = /жарен|фритюр/i
/** Grams in a portion from which legumes count: the first are boiled or canned, the second dry. */
const COARSE: Record<string, number> = { beans: 80, chickpea: 80, lentg: 60 }

export function weightOf(recipe: Recipe): Weight | null {
  if (!(recipe.kcal > 0)) return null
  const fat = (recipe.fat * 9) / recipe.kcal
  const soft = SOFT.test(recipe.name)
  if (recipe.spicy || FRIED.test(recipe.name) || recipe.ingredients.some((i) => i.grams >= (COARSE[i.id] ?? Infinity))) return 'heavy'
  if (fat >= HEAVY_FAT) return soft ? null : 'heavy'
  return fat <= (soft ? SOFT_LIGHT_FAT : LIGHT_FAT) ? 'light' : null
}

/** How strongly light dishes are preferred, on the scale of the wishes bonus. 0 for a young and active person. */
export function gentleFor({ age, activity }: Pick<Profile, 'age' | 'activity'>): number {
  return (age >= 75 ? 3 : age >= 60 ? 1.5 : 0) + (activity === 'low' ? 0.75 : 0)
}

/** A score the search subtracts: above zero for light dishes, below zero for heavy ones. */
export function gentleness(gentle = 0): (recipe: Recipe) => number {
  if (gentle === 0) return () => 0
  const cache = new Map<string, number>()
  return (r) => {
    let value = cache.get(r.id)
    if (value === undefined) {
      const weight = weightOf(r)
      value = weight === 'light' ? gentle : weight === 'heavy' ? -gentle : 0
      cache.set(r.id, value)
    }
    return value
  }
}
