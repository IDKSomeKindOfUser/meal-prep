import { describe, expect, test } from 'vitest'
import { getIngredient, ingredients, originOf, recipeOrigin, recipes } from '../data'
import { defaultCatalog, planMenu } from '.'
import { candidates } from './candidates'
import { violations } from './constraints'
import { blocks } from './schedule'
import { ALL_SLOTS, NO_LIMITS, slotsOf, type Settings } from './types'

const MEAT = ['chicken', 'thigh', 'turkey', 'beef', 'bmince', 'bfat', 'pork', 'salmon', 'pink', 'salmsalt', 'shrimp']
const ANIMAL = ['egg', 'cottage', 'milk', 'cowmilk', 'kefir', 'cheese', 'yogurt', 'honey']
const BANNED = { vegetarian: MEAT, vegan: [...MEAT, ...ANIMAL] }
const DIETS = ['vegetarian', 'vegan'] as const

test('every product has the right origin', () => {
  for (const i of ingredients.values())
    expect(originOf(i), i.id).toBe(MEAT.includes(i.id) ? 'meat' : ANIMAL.includes(i.id) ? 'animal' : 'plant')
})

describe.each(DIETS)('%s', (diet) => {
  const has = (r: (typeof recipes)[number]) => r.ingredients.some((i) => BANNED[diet].includes(i.id))
  test('only dishes without banned products are allowed', () => {
    for (const r of recipes) expect(violations(r, { ...NO_LIMITS, diet }), r.id).toEqual(has(r) ? ['diet'] : [])
  })
  test('none of the candidates for any meal has them', () => {
    for (const cookTimes of [1, 2, 3, 7] as const)
      for (const block of blocks(cookTimes, 1))
        for (const slot of ALL_SLOTS)
          for (const r of candidates(slot, block, { ...NO_LIMITS, diet }, defaultCatalog)) expect(has(r), r.id).toBe(false)
  })
  test('a menu has none of them, or says that the diet is in the way', () => {
    for (const cookTimes of [1, 2, 3, 7] as const) {
      const settings: Settings = { ...NO_LIMITS, diet, kcal: 2000, protein: 70, weeks: 1, cookTimes, budget: null, maxMinutes: null }
      const result = planMenu(settings, defaultCatalog, 1)
      if (result.ok) for (const row of result.menu) for (const slot of slotsOf(row)) expect(has(recipes.find((r) => r.id === row[slot])!)).toBe(false)
      else expect(result.missing.flatMap((m) => m.helps.map((h) => h.limit))).toContain('diet')
    }
  })
})

test('hidden animal products in allergens of a product or of spices count', () => {
  const rice = getIngredient('rice')
  expect(originOf({ ...rice, origin: 'plant', allergens: { contains: ['milk'], may: [] } })).toBe('animal')
  expect(originOf({ ...rice, allergens: { contains: ['fish'], may: [] } })).toBe('meat')
  expect(recipeOrigin({ ingredients: [{ id: 'rice', grams: 80 }], spiceAllergens: { contains: ['fish'], may: [] } })).toBe('meat')
  expect(originOf({ ...rice, allergens: { contains: [], may: ['milk', 'eggs'] } })).toBe('plant')
})
test('an own product with no origin counts as meat', () => {
  const own = { ...getIngredient('rice'), id: 'own-x', category: 'Свои продукты' }
  expect(originOf(own)).toBe('meat')
  expect(originOf({ ...own, origin: 'plant' })).toBe('plant')
})
