import { describe, expect, it } from 'vitest'
import { defaultCatalog as catalog } from '../planner'
import { violations } from '../planner/constraints'
import { ABSENT, dishIn } from './similar'

describe('a dish named in a phrase', () => {
  it.each(['хочу пиццу', 'суши на обед', 'давай пельмени', 'сделай борща', 'хочу бургер', 'лазанью на ужин', 'хочу стейк', 'приготовь рамен', 'салат цезарь', 'хочу тортик', 'хачапури на завтрак', 'окрошку бы'])(
    '«%s» is not in the catalog, but there is something close', (text) => {
      const dish = dishIn(text, catalog.recipes)
      expect(dish?.absent).toBeTruthy()
      expect(dish!.ids.length).toBeGreaterThan(0)
    })
  it('only offers dishes of the catalog, some of them without milk and gluten', () => {
    for (const { of, ids } of ABSENT) {
      for (const id of ids) expect(catalog.recipes.some((r) => r.id === id), `${of}: ${id}`).toBe(true)
    }
    const limits = { allergens: ['milk' as const], excluded: [], spicy: true, tools: ['плита', 'аэрогриль', 'духовка'], lactose: 'yes' as const }
    for (const of of ['Суши', 'Борща', 'Бургера', 'Стейка']) {
      const { ids } = ABSENT.find((d) => d.of === of)!
      expect(ids.some((id) => violations(catalog.recipes.find((r) => r.id === id)!, limits).length === 0), of).toBe(true)
    }
  })
  it('is found when the catalog has it', () => {
    const plov = dishIn('хочу на ужин плов', catalog.recipes)!
    expect(plov).toMatchObject({ absent: null })
    expect(plov.ids).toEqual(expect.arrayContaining(['m-t-plov', 'm-p-plov']))
    expect(dishIn('давай шакшуку', catalog.recipes)!.ids).toContain('b-shak')
  })
  it('is found among the own recipes of the user', () => {
    const own = { ...catalog.recipes[0]!, id: 'own-1', name: 'Пицца на лаваше' }
    expect(dishIn('хочу пиццу', [...catalog.recipes, own])).toMatchObject({ absent: null, ids: ['own-1'] })
  })
  it.each(['не хочу пиццу', 'без плова', 'побольше рыбы', 'побольше овощей', 'каши надоели', 'асдф', 'привет', 'сделай как в прошлый раз'])('«%s» names none', (text) =>
    expect(dishIn(text, catalog.recipes)).toBeNull())
})
