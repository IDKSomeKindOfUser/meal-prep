import { describe, expect, test } from 'vitest'
import { EMPTY_FORM, readForm, type Form } from '../app/form'
import { recipes } from '../data'
import type { Recipe } from '../data/types'
import { defaultCatalog as catalog, planMenu } from './index'
import { SLOTS, type Settings } from './types'
import { weightOf } from './weight'

const byId = new Map(recipes.map((r) => [r.id, r]))
const named = (name: string) => {
  const found = recipes.find((r) => r.name === name)
  if (!found) throw new Error(name)
  return found
}

describe('light and heavy dishes', () => {
  test('soup, steamed and lean dishes are light', () => {
    for (const name of ['Куриный суп с лапшой', 'Паровые котлеты из индейки с пюре', 'Уха из горбуши с рисом']) expect([name, weightOf(named(name))]).toEqual([name, 'light'])
  })
  test('fatty, spicy, fried dishes and coarse legumes are heavy', () => {
    for (const name of ['Кёфта из говядины с рисом и печёными овощами', 'Суп харчо с говядиной', 'Жареный рис с курицей и яйцом', 'Чили из фасоли с грибами']) expect([name, weightOf(named(name))]).toEqual([name, 'heavy'])
  })
  test('an ordinary dish is neither', () => expect(weightOf(named('Плов со свининой'))).toBeNull())
  test('a milk porridge with boiled eggs is not heavy', () => expect(weightOf(named('Манная каша на молоке с ягодами + варёные яйца'))).not.toBe('heavy'))
  test("works for the user's own recipe", () => {
    const own: Recipe = { ...named('Плов со свининой'), id: 'own-1', name: 'Моё блюдо', kcal: 500, fat: 30 }
    expect(weightOf(own)).toBe('heavy')
    expect(weightOf({ ...own, kcal: 0, fat: 0 })).toBeNull()
  })
  test('every meal has light dishes to choose from', () => {
    for (const type of ['breakfast', 'main', 'snack']) expect(recipes.filter((r) => r.type === type && weightOf(r) === 'light').length).toBeGreaterThanOrEqual(10)
  })
})

describe('age and lifestyle', () => {
  const settingsOf = (over: Partial<Form>): Settings => {
    const read = readForm({ ...EMPTY_FORM, sex: 'male', age: '30', height: '170', weight: '70', activity: 'medium', ...over })
    if (!read.ok) throw new Error(JSON.stringify(read.errors))
    return read.settings
  }
  const plans = (settings: Settings) => Array.from({ length: 8 }, (_, seed) => {
    const result = planMenu(settings, catalog, seed + 1)
    if (!result.ok) throw new Error(JSON.stringify(result.missing))
    return result
  })
  const count = (list: ReturnType<typeof plans>, weight: 'light' | 'heavy') =>
    list.flatMap((p) => p.menu.flatMap((b) => SLOTS.map((s) => byId.get(b[s])!))).filter((r) => weightOf(r) === weight).length

  test('at 90 there are more light dishes and fewer heavy ones than at 30, within the same norm', () => {
    const old = settingsOf({ age: '90' })
    // The norm of the older person for both, so that only the age differs.
    const young = { ...settingsOf({}), kcal: old.kcal, protein: old.protein }
    const at90 = plans(old), at30 = plans(young)
    expect(count(at90, 'light')).toBeGreaterThan(count(at30, 'light') * 1.3)
    expect(count(at90, 'heavy')).toBeLessThan(count(at30, 'heavy') * 0.5)
    expect(at90.flatMap((p) => p.report.warnings)).toEqual([])
  }, 60_000)

  test('the pull grows with age and with a sedentary life, and is absent otherwise', () => {
    expect(settingsOf({})).not.toHaveProperty('gentle')
    expect(settingsOf({ age: '59' })).not.toHaveProperty('gentle')
    const pull = (over: Partial<Form>) => settingsOf(over).gentle ?? 0
    expect(pull({ age: '60' })).toBeGreaterThan(0)
    expect(pull({ age: '75' })).toBeGreaterThan(pull({ age: '74' }))
    expect(pull({ activity: 'low' })).toBeGreaterThan(0)
    expect(pull({ activity: 'low' })).toBeLessThan(pull({ age: '60' }))
  })
  test('is unknown when the norm is typed by hand', () => {
    expect(settingsOf({ normBy: 'manual', kcal: '2000', protein: '100', age: '90', activity: 'low' })).not.toHaveProperty('gentle')
  })
})
