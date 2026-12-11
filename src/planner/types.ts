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
  /** Absent in plans saved before it existed: any. */
  diet?: Diet
}

export const DIETS = ['any', 'vegetarian', 'vegan'] as const
export type Diet = (typeof DIETS)[number]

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
  /** How strongly light dishes are preferred: for older and sedentary people. Absent: not at all. */
  gentle?: number
  /** Soft wishes asked before a rebuild. Absent in plans saved before they existed. */
  prefer?: Prefer
  /** Wishes of a single cooking (by its day) asked when only that cooking was rebuilt; they win over `prefer` there. */
  preferAt?: Record<number, Prefer>
  /** Grams of products left at home when the menu was built, by product; they are used before buying. */
  home?: Record<string, number>
}

export const SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const
/** The meals of a hearty day: a second snack is served when the norm is high. Dishes of a day are stored in this order. */
export const ALL_SLOTS = [...SLOTS, 'snack2'] as const
export type Slot = (typeof ALL_SLOTS)[number]
/** Recipe ids of one day; `snack2` only in menus for a high norm. */
export type MenuRow = Record<(typeof SLOTS)[number], string> & { snack2?: string }
/** From this norm on a day has a second snack: four dishes would have to be too big. */
export const SECOND_SNACK_KCAL = 3500
/** The meals a menu for this norm is built with. */
export const slotsFor = (kcal: number): readonly Slot[] => (kcal >= SECOND_SNACK_KCAL ? ALL_SLOTS : SLOTS)
/** The meals a saved day has: it may have been built for another norm. */
export const slotsOf = (row: MenuRow): readonly Slot[] => (row.snack2 ? ALL_SLOTS : SLOTS)
/** Order on screen: as the meals go in a day, each snack after the meal before it. Dishes are still stored in ALL_SLOTS order. */
export const SHOWN_SLOTS: readonly Slot[] = ['breakfast', 'snack', 'lunch', 'snack2', 'dinner']
