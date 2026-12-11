import { averagePrice, type AveragePrice, type PriceRecord } from './averagePrice'
import ingredientsJson from './ingredients.json'
import pricesJson from './prices.json'
import recipesJson from './recipes.json'
import yieldsJson from './yields.json'
import type { Allergen, AllergenInfo, Ingredient, Lactose, Origin, Recipe } from './types'

export const ingredients: ReadonlyMap<string, Ingredient> = new Map(
  (ingredientsJson as Ingredient[]).map((i) => [i.id, i]),
)
export const recipes = recipesJson as Recipe[]
/** Cooked weight divided by raw weight. */
export const yields: Record<string, number> = yieldsJson

export interface ProductPrice {
  /** Usual pack in grams; `null` for products sold by weight. */
  packGrams: number | null
  /** Grams of product in a can without the liquid; the rest of `packGrams` is poured off. */
  usableGrams?: number
  /** Smallest piece sold, for products sold by weight: a head of cabbage, a piece of meat. */
  minGrams?: number
  records: PriceRecord[]
}
/** Collected by hand, not produced by `npm run extract`. Water has no price. */
export const prices = pricesJson as Record<string, ProductPrice>

/** `null` for water, which is never bought. `pack` is `null` for products sold by weight. */
export function getPrice(id: string): (AveragePrice & { pack: { grams: number; price: number; usable?: number } | null; minGrams?: number }) | null {
  const { place } = getIngredient(id)
  if (place === null) return null
  const found = prices[id]
  if (!found) throw new Error(`No price for ingredient: ${id}`)
  const average = averagePrice(place, found.records)
  const grams = found.packGrams
  const pack = grams === null ? null : { grams, price: (average.perKg * grams) / 1000, ...(found.usableGrams && { usable: found.usableGrams }) }
  return { ...average, pack, ...(found.minGrams && { minGrams: found.minGrams }) }
}

export function getIngredient(id: string): Ingredient {
  const found = ingredients.get(id)
  if (!found) throw new Error(`Unknown ingredient: ${id}`)
  return found
}

export function recipeAllergens(recipe: Pick<Recipe, 'ingredients' | 'spiceAllergens'>, lookup = getIngredient): AllergenInfo {
  const all = [recipe.spiceAllergens, ...recipe.ingredients.map((i) => lookup(i.id).allergens)]
  const contains = new Set<Allergen>(all.flatMap((x) => x.contains))
  const may = new Set<Allergen>(all.flatMap((x) => x.may).filter((x) => !contains.has(x)))
  return { contains: [...contains].sort(), may: [...may].sort() }
}

const PLANTS = ['Крупы и хлеб', 'Овощи', 'Фрукты', 'Консервы', 'Бакалея и соусы', '']
/** An own product with no origin counts as meat: it may well be. Allergens win over what is stated. */
export function originOf({ id, category, allergens: { contains }, origin }: Ingredient): Origin {
  if (contains.includes('fish') || contains.includes('crustaceans')) return 'meat'
  const own = origin ?? (category === 'Яйца и молочное' || id === 'honey' ? 'animal' : PLANTS.includes(category) ? 'plant' : 'meat')
  return own === 'plant' && (contains.includes('milk') || contains.includes('eggs')) ? 'animal' : own
}

export function recipeOrigin(recipe: Pick<Recipe, 'ingredients' | 'spiceAllergens'>, lookup = getIngredient): Origin {
  const origins = recipe.ingredients.map((i) => originOf(lookup(i.id)))
  const { contains } = recipe.spiceAllergens
  if (origins.includes('meat') || contains.includes('fish') || contains.includes('crustaceans')) return 'meat'
  return origins.includes('animal') || contains.includes('milk') || contains.includes('eggs') ? 'animal' : 'plant'
}

export function recipeLactose(recipe: Recipe, lookup = getIngredient): Lactose {
  const levels = recipe.ingredients.map((i) => lookup(i.id).lactose)
  return levels.includes('yes') ? 'yes' : levels.includes('low') ? 'low' : 'none'
}
