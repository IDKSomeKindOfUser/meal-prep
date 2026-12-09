import { describe, expect, it } from 'vitest'
import { getIngredient } from '../data'
import type { Report } from '../planner'
import type { Catalog } from '../planner/types'
import { leftovers } from './leftovers'
import type { SavedPlan } from './storage'

const catalog: Catalog = {
  recipes: [],
  ingredient: getIngredient,
  price: (id) => ({
    rice: { perKg: 100, pack: { grams: 800, price: 80 } },
    corn: { perKg: 400, pack: { grams: 340, price: 136, usable: 275 } },
  })[id] ?? null,
}
const item = (id: string, units: number) => ({ id, need: 0, units, unit: 'pack', grams: 0, cost: 0 })
const dish = (id: string, grams: number) => ({ batch: [{ id, grams }] })
const none = { batch: [] }
/** Two weeks, one pack of rice in each; lunches of 300, 200 and 700 g of rice cooked on days 0, 3 and 7. */
const report = {
  blocks: [[0, 300], [3, 200], [7, 700]].map(([cookDay, grams]) => ({ block: { cookDay }, day: { dishes: [none, dish('rice', grams!), none, none] } })),
  shopping: { weeks: [{ market: [], store: [item('rice', 1), item('corn', 1)] }, { market: [], store: [item('rice', 1)] }] },
} as unknown as Report
const plan = (more: Partial<SavedPlan> = {}, home?: Record<string, number>) =>
  ({ start: '2026-12-07', settings: { ...(home && { home }) }, ...more }) as SavedPlan
const left = (p: SavedPlan, today: string) => leftovers(p, report, catalog, today)

describe('leftovers', () => {
  it('are what was bought minus what was cooked before today; a can gives only its contents', () =>
    expect(left(plan({ checked: ['0:rice', '0:corn'] }), '2026-12-08')).toEqual({ rice: 500, corn: 275 }))
  it('today’s cooking counts only when its dish is marked as cooked', () => {
    expect(left(plan({ checked: ['0:rice'] }), '2026-12-07')).toEqual({ rice: 800 })
    expect(left(plan({ checked: ['0:rice'], cooked: ['0:lunch'] }), '2026-12-07')).toEqual({ rice: 500 })
  })
  it('without marks the weeks under way count as bought, but not on their first day', () => {
    expect(left(plan(), '2026-12-07')).toEqual({})
    expect(left(plan(), '2026-12-08')).toEqual({ rice: 500, corn: 275 })
    expect(left(plan(), '2026-12-14')).toEqual({ rice: 300, corn: 275 })
    expect(left(plan(), '2027-01-30')).toEqual({ rice: 400, corn: 275 })
  })
  it('on the day the menu was built only the marks count', () => {
    expect(left(plan({ built: '2026-12-14' }, { rice: 450 }), '2026-12-14')).toEqual({ rice: 450 })
    expect(left(plan({ built: '2026-12-14', checked: ['0:rice'], cooked: ['0:lunch'] }), '2026-12-14')).toEqual({ rice: 500 })
    expect(left(plan({ built: '2026-12-07' }), '2026-12-08')).toEqual({ rice: 500, corn: 275 })
  })
  it('after a rebuild in the middle, what the new menu has before that day is neither bought nor eaten', () => {
    expect(left(plan({ built: '2026-12-10' }), '2026-12-11')).toEqual({ rice: 600, corn: 275 })
    expect(left(plan({ built: '2026-12-14' }), '2026-12-15')).toEqual({ rice: 100 })
    expect(left(plan({ built: '2026-12-10', checked: ['0:rice'], cooked: ['0:lunch'] }), '2026-12-11')).toEqual({ rice: 300 })
  })
  it('before the menu starts nothing is bought', () => expect(left(plan(), '2026-12-01')).toEqual({}))
  it('what was at home before stays until eaten', () => {
    expect(left(plan({}, { rice: 450, oats: 120 }), '2026-12-07')).toEqual({ rice: 450, oats: 120 })
    expect(left(plan({ checked: ['0:corn'] }, { rice: 450 }), '2026-12-08')).toEqual({ rice: 150, corn: 275 })
  })
  it('never below zero, and less than 10 g is nothing', () => {
    expect(left(plan({ checked: ['0:corn'] }), '2026-12-08')).toEqual({ corn: 275 })
    expect(left(plan({ checked: ['0:corn'] }, { rice: 309 }), '2026-12-08')).toEqual({ corn: 275 })
  })
  it('a deleted product and marks of things no longer on the list are ignored', () =>
    expect(left(plan({ checked: ['1:corn', '0:gone'] }, { gone: 300 }), '2026-12-07')).toEqual({}))
})
