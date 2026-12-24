import { describe, expect, it } from 'vitest'
import type { Recipe } from '../data/types'
import { defaultCatalog } from '../planner'
import { activeFilters, applyFilters, NO_FILTERS, type DishFilters } from './dishFilters'
import { recipeAllergens } from '../data'

const { recipes, ingredient } = defaultCatalog
const run = (part: Partial<DishFilters>, list: readonly Recipe[] = recipes) => applyFilters(list, { ...NO_FILTERS, ...part }, ingredient)
const has = (r: Recipe, id: string) => r.ingredients.some((i) => i.id === id)

/** Two products that meet in one dish. */
const [first, second] = recipes.find((r) => r.ingredients.length > 1)!.ingredients.map((i) => i.id) as [string, string]

describe('applyFilters', () => {
  it('без фильтров отдаёт всё в том же порядке', () => {
    expect(run({})).toEqual(recipes)
  })
  it('в блюде есть все отмеченные продукты, а не любой из них', () => {
    const found = run({ with: [first, second] })
    expect(found.length).toBeGreaterThan(0)
    expect(found).toEqual(recipes.filter((r) => has(r, first) && has(r, second)))
  })
  it('убирает блюда хотя бы с одним ненужным продуктом', () => {
    expect(run({ without: [first, second] })).toEqual(recipes.filter((r) => !has(r, first) && !has(r, second)))
  })
  it('аллерген убирает и блюда, где он только возможен', () => {
    const found = run({ allergens: ['milk'] })
    expect(found.length).toBeGreaterThan(0)
    for (const r of found) {
      const { contains, may } = recipeAllergens(r, ingredient)
      expect([...contains, ...may], r.name).not.toContain('milk')
    }
  })
  it('время, калории и белок берут границу включительно', () => {
    const one = { ...recipes[0]!, minutes: 30, kcal: 500, protein: 40 } as Recipe
    expect(run({ minutes: 30, kcal: 500, protein: 40 }, [one])).toHaveLength(1)
    expect(run({ minutes: 30 }, [{ ...one, minutes: 31 }])).toHaveLength(0)
    expect(run({ kcal: 500 }, [{ ...one, kcal: 501 }])).toHaveLength(0)
    expect(run({ protein: 40 }, [{ ...one, protein: 39 }])).toHaveLength(0)
  })
  it('внутри техники и кухонь подходит любое из отмеченного', () => {
    const found = run({ tools: ['духовка', 'аэрогриль'], cuisines: ['Русская', 'Итальянская'] })
    expect(found).toEqual(recipes.filter((r) => r.tools.some((x) => x === 'духовка' || x === 'аэрогриль') && ['Русская', 'Итальянская'].includes(r.cuisine)))
  })
  it('особенности складываются', () => {
    const found = run({ extra: ['freezable', 'keeps', 'mild'] })
    expect(found).toEqual(recipes.filter((r) => r.freezable && r.keepDays >= 4 && !r.spicy))
  })
})

describe('activeFilters', () => {
  it('без фильтров пусто', () => {
    expect(activeFilters(NO_FILTERS, ingredient)).toEqual([])
  })
  it('каждый чип снимает только своё', () => {
    const value: DishFilters = { ...NO_FILTERS, with: [first, second], minutes: 30, extra: ['mild'] }
    const chips = activeFilters(value, ingredient)
    expect(chips).toHaveLength(4)
    expect(chips[0]!.without).toEqual({ ...value, with: [second] })
    expect(chips[2]!.without).toEqual({ ...value, minutes: null })
    expect(chips[3]!.without).toEqual({ ...value, extra: [] })
  })
  it('продукт, которого больше нет в каталоге, не ломает список', () => {
    const gone = () => { throw new Error('нет такого продукта') }
    expect(activeFilters({ ...NO_FILTERS, with: ['x'] }, gone as never)).toHaveLength(1)
  })
})
