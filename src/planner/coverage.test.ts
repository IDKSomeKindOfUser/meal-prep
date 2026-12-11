import { describe, expect, test } from 'vitest'
import { defaultCatalog, planMenu } from '.'
import { candidates } from './candidates'
import { blocks } from './schedule'
import { ALLERGENS } from '../data/types'
import { NO_LIMITS, type Limits, type Settings, type Slot } from './types'

const noEggsOrLactose: Limits = { ...NO_LIMITS, allergens: ['eggs'], lactose: 'none' }
const count = (slot: Slot, limits: Limits) =>
  Math.min(...blocks(2, 1).map((block) => candidates(slot, block, limits, defaultCatalog).length))
const breakfasts = (limits: Limits) => count('breakfast', limits)

describe('breakfasts without eggs and lactose', () => {
  test('enough for a month without repeats', () => {
    expect(breakfasts(noEggsOrLactose)).toBeGreaterThanOrEqual(8)
  })
  test('a week has two to choose from for a vegan with any one allergy', () => {
    for (const allergen of ['gluten', 'soy', 'peanuts', 'nuts', 'sesame', 'mustard'] as const)
      expect(breakfasts({ ...NO_LIMITS, diet: 'vegan', allergens: [allergen] }), allergen).toBeGreaterThanOrEqual(2)
    expect(breakfasts({ ...NO_LIMITS, diet: 'vegan', allergens: ['gluten', 'soy'] })).toBeGreaterThanOrEqual(2)
  })
  test('a menu for a week comes together', () => {
    const settings: Settings = { ...noEggsOrLactose, kcal: 2000, protein: 100, weeks: 1, cookTimes: 2, budget: null, maxMinutes: null }
    expect(planMenu(settings, defaultCatalog, 1).ok).toBe(true)
  })
})

describe('vegan mains', () => {
  const vegan: Limits = { ...NO_LIMITS, diet: 'vegan' }
  test('enough for a month without repeats', () => {
    expect(count('lunch', vegan)).toBeGreaterThanOrEqual(16)
  })
  test('enough for a week with any one allergy, and with the common pair', () => {
    for (const allergens of [['gluten'], ['soy'], ['peanuts'], ['nuts'], ['sesame'], ['mustard'], ['gluten', 'soy'], ['gluten', 'nuts']] as Limits['allergens'][])
      expect(count('lunch', { ...vegan, allergens }), allergens.join()).toBeGreaterThanOrEqual(4)
  })
  test('a menu for a week comes together', () => {
    const settings: Settings = { ...vegan, kcal: 2000, protein: 100, weeks: 1, cookTimes: 2, budget: null, maxMinutes: null }
    expect(planMenu(settings, defaultCatalog, 1).ok).toBe(true)
  })
})

describe('vegan snacks and vegetarian mains', () => {
  test('two snacks for a week with any one allergy, eight for a month', () => {
    const vegan: Limits = { ...NO_LIMITS, diet: 'vegan' }
    expect(count('snack', vegan)).toBeGreaterThanOrEqual(8)
    for (const allergens of [['gluten'], ['soy'], ['peanuts'], ['nuts'], ['sesame'], ['mustard'], ['gluten', 'soy'], ['gluten', 'nuts']] as Limits['allergens'][])
      expect(count('snack', { ...vegan, allergens }), allergens.join()).toBeGreaterThanOrEqual(2)
  })
  test('a vegetarian without soy and gluten has mains for a week to choose from', () => {
    expect(count('lunch', { ...NO_LIMITS, diet: 'vegetarian', allergens: ['gluten', 'soy'] })).toBeGreaterThanOrEqual(8)
  })
})

test('portions of the new dishes keep to the rules', () => {
  const fresh = /^([bms]-e-|b-v-|b-d-|m-vg-|m-vt-|s-v-)/
  const want = { breakfast: 550, main: 550, snack: 346 }
  const protein = { breakfast: 30, main: 35, snack: 0 }
  for (const r of defaultCatalog.recipes.filter((r) => fresh.test(r.id))) {
    expect(Math.abs(r.kcal - want[r.type]), r.id).toBeLessThanOrEqual(r.type === 'snack' ? 9 : 8)
    expect(r.protein, r.id).toBeGreaterThanOrEqual(protein[r.type])
  }
})

describe.each(['any', 'vegetarian', 'vegan'] as const)('enough dishes for the diet: %s', (diet) => {
  const enough = (allergens: Limits['allergens'], [breakfasts, mains, snacks]: [number, number, number]) => {
    const limits: Limits = { ...NO_LIMITS, diet, allergens }
    expect(count('breakfast', limits), 'breakfast').toBeGreaterThanOrEqual(breakfasts)
    expect(count('lunch', limits), 'main').toBeGreaterThanOrEqual(mains)
    expect(count('snack', limits), 'snack').toBeGreaterThanOrEqual(snacks)
  }
  const pairs = ALLERGENS.flatMap((a, i) => ALLERGENS.slice(i + 1).map((b) => [a, b] as const))

  test.each(ALLERGENS)('a month without repeats, allergic to %s', (allergen) => enough([allergen], [8, 16, 8]))
  test.each(pairs)('a week to choose from, allergic to %s and %s', (a, b) => enough([a, b], [2, 4, 2]))
  test.each([['gluten', 'soy'], ['gluten', 'nuts'], ['gluten', 'milk'], ['milk', 'eggs']] as const)(
    'a month with a common pair, %s and %s', (a, b) => enough([a, b], [8, 12, 8]))
})
