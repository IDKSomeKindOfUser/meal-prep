import type { Allergen, Ingredient, Lactose, Recipe } from '../data/types'
import type { Prefer } from './prefer'

/** What the planner needs to know about products; the app adds the user's own recipes and prices here. */
export interface Catalog {
  recipes: readonly Recipe[]
  ingredient: (id: string) => Ingredient
  /**
   * `null` for water. `usable` is what a can holds without the liquid, the part recipes count.
   * `minGrams` is the smallest piece a product sold by weight comes in, such as a head of cabbage.
   */
  price: (id: string) => { perKg: number; pack: { grams: number; price: number; usable?: number } | null; minGrams?: number } | null
}

/** Limits that a menu never breaks. Storage time is the remaining one and depends on the cooking schedule. */
export interface Limits {
  allergens: Allergen[]
  excluded: string[]
  spicy: boolean
  tools: string[]
  /** The highest lactose level allowed. */
  lactose: Lactose
}

export const TOOLS = ['плита', 'аэрогриль', 'духовка'] as const
export const NO_COOK = 'без готовки'
export const NO_LIMITS: Limits = { allergens: [], excluded: [], spicy: true, tools: [...TOOLS], lactose: 'yes' }

export type CookTimes = 1 | 2 | 3 | 7

export interface Settings extends Limits {
  kcal: number
  /** Grams per day. */
  protein: number
  weeks: 1 | 4
  cookTimes: CookTimes
  /** How many people eat the menu; each gets the same portions. Absent in plans saved before it existed: one. */
  people?: number
  /** Rubles for the whole period, for everyone. */
  budget: number | null
  /** Preferred longest cooking time of one dish. */
  maxMinutes: number | null
  /** Soft wishes asked before a rebuild. Absent in plans saved before they existed. */
  prefer?: Prefer
  /** Wishes of a single cooking (by its day) asked when only that cooking was rebuilt; they win over `prefer` there. */
  preferAt?: Record<number, Prefer>
  /** Grams of products left at home when the menu was built, by product; they are used before buying. */
  home?: Record<string, number>
}

export const SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const
export type Slot = (typeof SLOTS)[number]
/** Order on screen: from the lightest meal to the heaviest. Dishes are still stored in SLOTS order. */
export const SHOWN_SLOTS: readonly Slot[] = ['snack', 'breakfast', 'lunch', 'dinner']
