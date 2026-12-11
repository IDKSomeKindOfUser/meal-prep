import { describe, expect, it } from 'vitest'
import cases from '../ai/fixtures/recipes.json'
import { getIngredient, ingredients } from '../data'
import { draftFromText } from './fromText'
import { readRecipe } from './own'

const products = [...ingredients.values()]
const answer = (rows: unknown[], more = {}) => ({ name: 'Ужин', portions: 2, rows, spices: [], cooking: '', ...more })
const read = (rows: unknown[], more = {}, text = '') => draftFromText(answer(rows, more), text, products)
const row = (name: string, amount: number, unit: string) => {
  const { id, amount: typed, doubt } = read([{ name, amount, unit }]).rows[0]!
  return [id, typed, doubt !== undefined]
}

describe('a recipe out of a text', () => {
  it('tells wheat from millet', () => {
    expect(row('пшеничная мука', 100, 'г')[0]).toBe('flour')
    expect(row('пшеничная тортилья', 100, 'г')[0]).toBe('tortilla')
    expect(row('пшено', 100, 'г')[0]).toBe('millet')
  })
  it('finds products and turns units into what the form asks for', () => {
    expect(row('куриная грудка', 0.5, 'кг')).toEqual(['chicken', '500', false])
    expect(row('яйца', 2, 'шт')).toEqual(['egg', '2', false])
    expect(row('яйца', 110, 'г')).toEqual(['egg', '2', false])
    expect(row('чеснок', 3, 'зубчик')).toEqual(['garlic', '3', false])
    expect(row('лимон', 0.5, 'шт')).toEqual(['lemon', '4', false])
    expect(row('молоко', 150, 'мл')).toEqual(['cowmilk', '150', false])
  })

  it('marks an amount that is only a guess', () => {
    expect(row('лук', 1, 'шт')).toEqual(['onion', '100', true])
    expect(row('масло растительное', 2, 'ст.л.')).toEqual(['oil', '28', true])
    expect(row('рис', 1, 'стакан')).toEqual(['rice', '213', true])
    expect(row('сахар', 0, 'по вкусу')).toEqual(['sugar', '', true])
    expect(row('сыр', 1, 'упаковка')).toEqual(['cheese', '', true])
  })

  it('leaves the product empty when the catalog has none', () => {
    expect(row('свёкла', 200, 'г')).toEqual(['', '200', true])
    expect(row('свёкла', 2, 'шт')).toEqual(['', '', true])
    for (const name of ['куриный бульон', 'куриная печень', 'рисовая лапша', 'яичная лапша', 'миндальная мука', 'сливочное масло', 'цветная капуста', 'сливочный сыр', 'миндальное молоко', 'сушёные грибы', 'кукурузные хлопья', 'томатный сок'])
      expect([name, row(name, 100, 'г')[0]]).toEqual([name, ''])
  })

  it('tells near products apart', () => {
    const ids = { 'красная чечевица': 'lentr', 'молоко безлактозное': 'milk', 'кокосовое молоко': 'coconut', 'томатная паста': 'tpaste', 'томаты в собственном соку': 'ctomato', 'куриное филе кусок': 'chicken', 'консервированная кукуруза': 'corn',
      'кукурузный крахмал': 'starch', 'помидоры черри': 'tomato', 'стручковая фасоль': 'gbeans', 'слабосолёная сёмга': 'salmsalt', 'филе индейки': 'turkey', 'болгарский перец': 'pepper',
      'арахисовая паста': 'pbutter', 'соевый соус': 'soy', 'кунжутное масло': 'sesoil', 'куриные бёдра': 'thigh', 'пекинская капуста': 'peking', 'морковка': 'carrot', 'картошка': 'potato', 'спагетти': 'noodle' }
    expect(Object.fromEntries(Object.keys(ids).map((name) => [name, row(name, 100, 'г')[0]]))).toEqual(ids)
  })

  it('does not take a product for another that sounds like it', () => {
    for (const name of ['маслины', 'маслята', 'свиная грудинка', 'нутелла', 'сахарозаменитель', 'шоколадный батончик'])
      expect([name, row(name, 100, 'г')[0]]).toEqual([name, ''])
    expect(row('бедро индейки', 100, 'г')[0]).toBe('turkey')
  })

  it('marks allergens of spice mixes and hot food', () => {
    const spiced = (spice: string) => read([{ name: 'рис', amount: 100, unit: 'г' }], { spices: [spice] })
    for (const name of ['карри', 'гарам масала', 'хмели-сунели', 'уцхо-сунели', 'горчица']) expect([name, spiced(name).spiceAllergens]).toEqual([name, ['mustard']])
    expect(spiced('майонез').spiceAllergens).toEqual(['mustard', 'eggs'])
    expect(spiced('сметана').spiceAllergens).toEqual(['milk'])
    expect(spiced('перец чили').spicy).toBe(true)
    expect(spiced('паприка').spicy).toBe(false)
    expect(read([{ name: 'рис', amount: 100, unit: 'г' }], {}, 'Нарежьте рис острым ножом').spicy).toBe(false)
  })

  it('marks a product whose name says more than the catalog knows', () => {
    expect(row('сыр пармезан', 40, 'г')).toEqual(['cheese', '40', true])
    expect(row('крупное свежее яблоко', 1, 'шт')).toEqual(['apple', '1', false])
  })

  it('prefers a product of the user', () => {
    const own = { ...getIngredient('cheese'), id: 'own-feta', name: 'Сыр фета' }
    const { rows } = draftFromText(answer([{ name: 'сыр фета', amount: 100, unit: 'г' }]), '', [...products, own])
    expect(rows[0]).toMatchObject({ id: 'own-feta', amount: '100' })
  })

  it('does not let an invented id or nutrition through', () => {
    const draft = read([{ name: 'драконий фрукт', id: 'chicken', amount: 100, unit: 'г' }, { name: 'own-feta', id: 'own-feta', amount: 10, unit: 'г' }], { kcal: 5, allergens: [] })
    expect(draft.rows.map((r) => r.id)).toEqual(['', ''])
    expect(draft).not.toHaveProperty('kcal')
    expect(draft).not.toHaveProperty('allergens')
    expect(readRecipe(draft, 'own-x', getIngredient).ok).toBe(false)
  })

  it('marks a product the text does not mention', () => {
    const rows = [{ name: 'гречка', amount: 200, unit: 'г' }, { name: 'креветки', amount: 100, unit: 'г' }]
    expect(read(rows, {}, 'Гречку 200 г отварить').rows.map((r) => r.doubt !== undefined)).toEqual([false, true])
  })

  it('keeps allergens listed among the spices', () => {
    const draft = read([{ name: 'рис', amount: 100, unit: 'г' }], { spices: ['паприка', 'кунжут', 'соевый соус', 'соль'] })
    expect(draft.rows.map((r) => r.id)).toEqual(['rice', 'soy'])
    expect(draft.spices).toBe('паприка, кунжут')
    expect(draft.spiceAllergens).toEqual(['sesame'])
  })

  it('takes the steps from the text word for word', () => {
    const text = 'Рис 100 г\n\nРис отварите 20 минут.\nПодавайте горячим.'
    expect(read([{ name: 'рис', amount: 100, unit: 'г' }], { cooking: 'рис отварите 20' }, text).steps).toBe('Рис отварите 20 минут.\nПодавайте горячим.')
    expect(read([{ name: 'рис', amount: 100, unit: 'г' }], { cooking: 'такого нет' }, text).steps).toBe(text.replace('\n\n', '\n'))
  })

  it('leaves to the user what the text does not say', () => {
    expect(read([{ name: 'рис', amount: 100, unit: 'г' }], { portions: 0 }, 'Рис запечь в духовке')).toMatchObject({ portions: '', type: '', keepDays: '', minutes: '', tools: ['духовка'] })
  })

  it('refuses an answer of another shape', () => {
    for (const bad of [null, 'x', {}, { name: 'a', portions: 1, rows: 'x' }, answer([]), answer([{ name: 5, amount: 1, unit: 'г' }]), answer([{ name: 'рис', amount: 'много', unit: 'г' }])])
      expect(() => draftFromText(bad, '', products)).toThrow()
  })

  it('does not take a yogurt for a cucumber', () => {
    expect(row('греческий йогурт', 80, 'г')).toEqual(['yogurt', '80', false])
  })

  it('doubts litres of what is not a liquid', () => {
    expect(row('лаваш', 2, 'л')[2]).toBe(true)
  })

  it('leaves out what the model has made up or written twice', () => {
    const text = 'Суп. Картофель 3 шт, болгарский перец 1 шт, соль, перец, лавровый лист. Картофель отварить, перемешать.'
    const draft = read([
      { name: 'картофель', amount: 3, unit: 'шт' }, { name: 'болгарский перец', amount: 1, unit: 'шт' }, { name: 'картофель', amount: 0, unit: 'по вкусу' },
      { name: 'свежая зелень', amount: 0, unit: 'по вкусу' }, { name: 'перец', amount: 0, unit: 'по вкусу' },
    ], { spices: ['свежий имбирь', 'лавровый лист'] }, text)
    expect(draft.rows.map((r) => r.id)).toEqual(['potato', 'pepper'])
    expect(draft.spices).toBe('лавровый лист, перец')
  })

  it('keeps a spice out of the products', () => {
    const draft = read([{ name: 'рис', amount: 100, unit: 'г' }, { name: 'карри', amount: 1, unit: 'ч.л.' }, { name: 'лавровый лист', amount: 1, unit: 'шт' }], { spices: ['карри'] })
    expect(draft.rows.map((r) => r.id)).toEqual(['rice'])
    expect(draft.spices).toBe('карри, лавровый лист')
  })

  it('does not lose a product for being without an amount', () => {
    expect(read([{ name: 'зелень', amount: 0, unit: 'по вкусу' }], {}, 'Посыпать зеленью').rows.map((r) => r.id)).toEqual(['greens'])
    expect(read([{ name: 'перец', amount: 0, unit: 'по вкусу' }], {}, 'Болгарский перец, соль').rows.map((r) => r.id)).toEqual(['pepper'])
  })
})

/** `answer` is what Qwen3.5-2B on the device has made of the text. */
describe('real answers of the model', () => {
  const drafts = cases.map((c) => ({ ...c, draft: draftFromText(c.answer, c.text, products) }))

  it('gets at least 80 % of products and grams right', () => {
    const wrong: unknown[] = []
    let all = 0
    for (const { rows, draft } of drafts)
      for (const [id, amount] of rows as [string, number | null][]) {
        all++
        if (!draft.rows.some((r) => r.id === id && (amount === null ? r.amount === '' : Math.abs(Number(r.amount) - amount) <= amount * 0.06)))
          wrong.push([draft.name, id, amount])
      }
    expect(wrong.length / all, JSON.stringify(wrong)).toBeLessThanOrEqual(0.2)
  })

  it('never names a product outside the catalog', () => {
    for (const { draft } of drafts) for (const { id } of draft.rows) expect(id === '' || ingredients.has(id)).toBe(true)
  })
})
