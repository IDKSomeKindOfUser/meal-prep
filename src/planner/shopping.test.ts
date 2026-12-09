import { expect, test } from 'vitest'
import { getIngredient } from '../data'
import type { Catalog } from './types'
import { shoppingList } from './shopping'

const catalog: Catalog = {
  recipes: [],
  ingredient: getIngredient,
  price: (id) =>
    ({
      rice: { perKg: 100, pack: { grams: 800, price: 80 } },
      egg: { perKg: 200, pack: { grams: 550, price: 110 } },
      chicken: { perKg: 600, pack: null, minGrams: 1000 },
      corn: { perKg: 400, pack: { grams: 340, price: 136, usable: 275 } },
      cabbage: { perKg: 50, pack: null, minGrams: 1000 },
      garlic: { perKg: 400, pack: null },
      lemon: { perKg: 200, pack: null },
      apple: { perKg: 100, pack: null },
    })[id] ?? null,
}
const buy = (...weeks: Record<string, number>[]) => shoppingList(weeks.map((w) => new Map(Object.entries(w))), catalog)

test('packs are bought whole', () => {
  const list = buy({ rice: 900 })
  expect(list.weeks[0]!.store).toEqual([{ id: 'rice', need: 900, units: 2, unit: 'pack', grams: 1600, cost: 160 }])
  expect(list.total).toBe(160)
})
test('the rest of a pack is used the next week', () => {
  const list = buy({ rice: 500 }, { rice: 200 }, { rice: 200 })
  expect(list.weeks.map((w) => w.store[0]?.units ?? 0)).toEqual([1, 0, 1])
  expect(list.total).toBe(160)
})
test('meat goes to the market by weight, at least a kilo, rounded up to 10 g', () => {
  const list = buy({ chicken: 491 })
  expect(list.weeks[0]!.store).toEqual([])
  expect(list.weeks[0]!.market[0]).toMatchObject({ grams: 1000, unit: 'weight' })
  expect(list.weeks[0]!.marketCost).toBeCloseTo(600)
  expect(buy({ chicken: 1231 }).weeks[0]!.market[0]).toMatchObject({ grams: 1240 })
})
test('the rest of a minimum purchase is used the next week', () => {
  const list = buy({ cabbage: 400 }, { cabbage: 400 }, { cabbage: 400 })
  expect(list.weeks.map((w) => w.store[0]?.grams ?? 0)).toEqual([1000, 0, 1000])
})
test('a can counts only the product without the liquid', () => {
  const list = buy({ corn: 300 })
  expect(list.weeks[0]!.store[0]).toMatchObject({ units: 2, unit: 'pack', grams: 680, cost: 272 })
})
test('fruit is bought in whole pieces', () => {
  expect(buy({ apple: 190 }).weeks[0]!.store[0]).toMatchObject({ units: 2, unit: 'piece', grams: 360, cost: 36 })
})
test('garlic is bought in heads and lemons whole, the rest is used the next week', () => {
  const list = buy({ garlic: 30, lemon: 25 }, { garlic: 15, lemon: 75 })
  expect(list.weeks[0]!.store.map((i) => [i.id, i.units, i.grams])).toEqual([['garlic', 1, 50], ['lemon', 1, 100]])
  expect(list.weeks[1]!.store).toEqual([])
  expect(list.total).toBeCloseTo(40)
})
test('water is not bought, sections add up to the total', () => {
  const list = buy({ water: 500, rice: 10, chicken: 100 })
  expect(list.weeks[0]!.storeCost + list.weeks[0]!.marketCost).toBeCloseTo(680)
  expect(list.total).toBeCloseTo(680)
})

const buyWith = (home: Record<string, number>, ...weeks: Record<string, number>[]) =>
  shoppingList(weeks.map((w) => new Map(Object.entries(w))), catalog, home)
test('what is at home is not bought', () => {
  expect(buyWith({ apple: 500 }, { apple: 1040 }).weeks[0]!.store[0]).toMatchObject({ need: 1040, units: 3 })
  expect(buyWith({ lemon: 500 }, { lemon: 800 }).weeks[0]!.store[0]).toMatchObject({ need: 800, grams: 300 })
  expect(buyWith({ rice: 900 }, { rice: 800 }).total).toBe(0)
})
test('a pack is bought when home is short by a little', () => {
  expect(buyWith({ rice: 500 }, { rice: 501 }).weeks[0]!.store[0]).toMatchObject({ units: 1, grams: 800 })
})
test('what is at home lasts into the next weeks', () => {
  const list = buyWith({ rice: 700 }, { rice: 400 }, { rice: 400 })
  expect(list.weeks.map((w) => w.store[0]?.units ?? 0)).toEqual([0, 1])
})
