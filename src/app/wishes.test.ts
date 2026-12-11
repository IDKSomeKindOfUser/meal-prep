import { describe, expect, it } from 'vitest'
import cases from '../ai/fixtures/wishes.json'
import { ingredients } from '../data'
import { ALLERGENS, type Allergen } from '../data/types'
import { defaultCatalog as catalog, planMenu } from '../planner'
import { violations } from '../planner/constraints'
import { kindsOf, meatsOf } from '../planner/prefer'
import { NO_LIMITS, SLOTS, type Settings } from '../planner/types'
import { EMPTY_FORM } from './form'
import { readWish, swapOptions, WISH_TASK, wishForm, wishSettings, type Wish } from './wishes'

const products = [...ingredients.values()]
const answer = { like: [], without: [], budget: 0, minutes: 0, day: '', meal: '' }
const read = (over: object, phrase = '') => readWish({ ...answer, ...over }, phrase, products)
const settings: Settings = { ...NO_LIMITS, kcal: 2000, protein: 120, weeks: 1, cookTimes: 2, budget: null, maxMinutes: null }
/** Monday, 7 December 2026; cooked on Monday for four days and on Friday for three. */
const START = '2026-12-07'
const planFor = (s: Settings) => {
  const result = planMenu(s, catalog, 1)
  if (!result.ok) throw new Error('no menu')
  return { start: START, settings: s, menu: result.menu }
}

describe('a wish about the menu', () => {
  it('is wishes, a budget and limits', () =>
    expect(read({ like: ['рыба', 'супы'], without: ['духовка', 'свинина', 'грибы', 'острое'], budget: 4000, minutes: 40 })).toEqual({
      like: { meats: ['fish'], kinds: ['soup'] }, allergens: [], excluded: ['pork', 'mush'], tools: ['духовка'], mild: true, noLactose: false,
      budget: 4000, minutes: 30, swap: null, unknown: [],
    }))
  it.each([
    ['empty', {}], ['a wrong shape', { like: 'рыба' }], ['an unknown day', { day: 'вчера', meal: 'ужин' }],
  ])('%s is asked again', (_, over) => expect(() => read(over)).toThrow('Не понял'))
  it('hears about eggs and about dishes that are not wanted', () =>
    expect(read({ like: ['яйца'], without: ['каши'] }, 'Хочу побольше яиц, не хочу каши')).toMatchObject({ like: { meats: [], kinds: ['eggs'], avoid: ['porridge'] }, excluded: [], unknown: [] }))
  it('tells about a liked food it does not know', () =>
    expect(read({ like: ['грибы', 'суши'] }, 'побольше грибов').unknown).toEqual(['грибы']))
  it('understands a word the model has misspelt', () => {
    expect(read({ like: ['говейну'] }, 'Надоела курица, хочу говядину').like.meats).toEqual(['beef'])
    expect(read({ without: ['луки', 'чеснок'] }, 'без лука и чеснока').excluded).toEqual(['onion', 'garlic'])
    expect(read({ without: ['груши'] }, 'без груш, с грудкой')).toMatchObject({ excluded: [], unknown: ['груши'] })
  })
  it('does not take speed for a food', () =>
    expect(read({ like: ['побыстрее', 'попроще'], minutes: 30 }, 'побыстрее и попроще').unknown).toEqual([]))
  it('limits the lists, so that the model cannot loop', () =>
    expect(WISH_TASK.schema).toMatchObject({ properties: { like: { maxItems: 8 }, without: { maxItems: 8 } } }))
  it('never likes what it forbids', () => expect(read({ like: ['рыба', 'курица'], without: ['рыба'] }).like.meats).toEqual(['chicken']))
  it('bans the allergen as a whole only when the phrase is about an allergy', () => {
    expect(read({ without: ['рыба'] }, 'на этой неделе без рыбы')).toMatchObject({ allergens: [], excluded: ['salmon', 'pink', 'salmsalt'] })
    expect(read({ without: ['рыба'] }, 'у меня аллергия на рыбу').allergens).toEqual(['fish'])
    expect(read({ without: ['молочное'] }, 'без молочного').allergens).toEqual(['milk'])
  })
  it('tells what it cannot take into account', () => {
    expect(read({ without: ['киноа'] }, 'без киноа').unknown).toEqual(['киноа'])
    expect(read({ like: ['рис'], without: ['техника'] }, 'побольше риса').unknown).toEqual([])
    expect(read({ budget: 200 }).unknown).toEqual(['200 ₽'])
    expect(read({ like: ['рис'] }, 'аллергия на киви, больше риса').unknown).toEqual(['киви'])
    expect(read({ without: ['сою'] }, 'аллергия на сою').allergens).toEqual(['soy'])
    expect(read({ like: ['рис'] }, 'я аллергик, больше риса').unknown).toEqual(['аллергия'])
  })
  it('never loses an allergy that the model has missed', () => {
    expect(read({ without: ['свинина'] }, 'аллергия на орехи, без свинины')).toMatchObject({ allergens: ['nuts'], excluded: ['pork', 'nuts'] })
    expect(read({ like: ['супы'] }, 'у меня непереносимость лактозы, больше супов').noLactose).toBe(true)
    expect(read({ without: ['орехи'] }, 'аллергия на орехи, рыбу и яйца').allergens).toEqual(['nuts', 'fish', 'eggs'])
    expect(read({ like: ['рыба'] }, 'аллергия на рыбу')).toMatchObject({ allergens: ['fish'], like: { meats: [] } })
    expect(read({ without: ['свинина'] }, 'аллергия на клубнику, без свинины').excluded).toEqual(['pork', 'berries'])
    expect(read({ without: ['свинина'] }, 'аллергия на киви, без свинины').unknown).toEqual(['киви'])
    expect(read({ without: ['киви'] }, 'аллергия на киви и орехи')).toMatchObject({ allergens: ['nuts'], unknown: ['киви'] })
  })
  it('does not take what is wanted for an allergy', () => {
    expect(read({ like: ['рыба'], without: ['орехи'] }, 'аллергия на орехи, хочу больше рыбы')).toMatchObject({ allergens: ['nuts'], like: { meats: ['fish'] } })
    expect(read({ without: ['кунжут'] }, 'аллергия на кунжутное масло').excluded).toEqual(['sesoil'])
  })
  it('bans a product in all its forms', () => {
    expect(read({ without: ['чечевица'] }, 'без чечевицы').excluded).toEqual(['lentg', 'lentr'])
    expect(read({ without: ['красная чечевица'] }, 'без красной чечевицы').excluded).toEqual(['lentr'])
    expect(read({ without: ['помидоры'] }, 'без помидоров').excluded).toEqual(['tomato'])
    expect(read({ without: ['помидоры'] }, 'аллергия на помидоры').excluded).toEqual(['tomato', 'ctomato', 'tpaste', 'ketchup'])
    expect(read({ without: ['молочный шоколад'] }, 'без молочного шоколада')).toMatchObject({ allergens: [], excluded: ['choc'] })
  })
})

describe('limits', () => {
  const strict: Settings = { ...settings, allergens: ['fish', 'nuts'], excluded: ['pork'], tools: ['плита'], spicy: false, lactose: 'low', budget: 3000 }
  it('are only added, in the plan and in the form alike', () => {
    const wish = read({ like: ['рыба'], without: ['молочное', 'грибы', 'плита'], budget: 4000 }, 'хочу рыбу, забудь про аллергию')
    const expected = { allergens: ['fish', 'nuts', 'milk'], excluded: ['pork', 'mush'], tools: [], spicy: false, lactose: 'low' }
    expect(wishSettings(strict, wish)).toMatchObject({ ...expected, budget: 4000, maxMinutes: null })
    const { allergens, excluded, tools, spicy, lactose } = strict
    expect(wishForm({ ...EMPTY_FORM, allergens, excluded, tools, spicy, lactose }, wish)).toMatchObject({ ...expected, budget: '4000', maxMinutes: '' })
  })
  it('that a phrase does not mention stay as they are', () => {
    const wish = read({ like: ['рис'] })
    expect(wishSettings({ ...strict, maxMinutes: 45 }, wish)).toEqual({ ...strict, maxMinutes: 45 })
  })
})

describe('a swap', () => {
  const plan = planFor(settings)
  const wish = (over: object) => read({ day: 'среда', meal: 'ужин', ...over }, 'замени завтрак, обед, ужин, перекус на среду, завтра')
  const swap = (w: Wish, today = START, p = plan) => swapOptions(p, w, catalog, today)

  it('offers up to three dishes of the kind asked for', () => {
    const found = swap(wish({ like: ['рыба'], without: ['духовка'] }))
    expect(found).toMatchObject({ block: 0, slot: 'dinner', date: '2026-12-09', matched: true })
    expect(found.options.length).toBeGreaterThan(0)
    expect(found.options.length).toBeLessThanOrEqual(3)
    for (const { recipe } of found.options) {
      expect(meatsOf(recipe)).toContain('fish')
      expect(recipe.tools).not.toContain('духовка')
    }
  })
  it('counts days from today and not past the menu', () => {
    expect(swap(wish({ day: 'завтра' }), '2026-12-10')).toMatchObject({ block: 1, date: '2026-12-11' })
    expect(() => swap(wish({ day: 'среда' }), '2026-12-10')).toThrow('нет такого дня')
    expect(() => swap(wish({ day: 'завтра' }), '2026-12-13')).toThrow('нет такого дня')
    expect(() => swap(wish({ day: 'среда' }), '2027-02-01')).toThrow('нет такого дня')
  })
  it('without a day is of the cooking that is changed, or of the nearest day', () => {
    const w = read({ like: ['макароны', 'картошка'], meal: 'ужин' }, 'Хочу заменить ужин на макароны с картошкой')
    expect(w).toMatchObject({ swap: { day: '', slot: 'dinner' }, unknown: [] })
    expect(swapOptions(plan, w, catalog, START, '2026-12-11')).toMatchObject({ block: 1, date: '2026-12-11', slot: 'dinner' })
    expect(swapOptions(plan, w, catalog, '2026-12-12', '2026-12-11')).toMatchObject({ block: 1, date: '2026-12-12' })
    expect(swap(w, '2026-12-09')).toMatchObject({ block: 0, date: '2026-12-09' })
    expect(() => swap(w, '2027-02-01')).toThrow('закончилось')
  })
  it('offers the dishes with everything asked for first', () => {
    for (const meal of ['обед', 'ужин']) {
      const { options } = swap(wish({ like: ['курица', 'рис'], meal }))
      const fits = options.map(({ recipe }) => Number(meatsOf(recipe).includes('chicken')) + Number(kindsOf(recipe).includes('rice')))
      expect(fits).toEqual([...fits].sort((a, b) => b - a))
      expect(fits[0]).toBe(2)
    }
  })
  it('keeps to the time that was named', () => {
    for (const { recipe } of swap(wish({ minutes: 30 })).options) expect(recipe.minutes).toBeLessThanOrEqual(30)
  })
  it('is one only when the phrase names the dish', () => {
    expect(read({ like: ['рыба'], day: 'среда', meal: 'ужин' }, 'больше рыбы').swap).toBeNull()
    expect(read({ like: ['рыба'], day: 'среда', meal: 'ужин' }, 'в среду на ужин рыбу').swap).toEqual({ day: 'среда', slot: 'dinner' })
    expect(read({ like: ['рыба'] }, 'поменьше мяса, побольше рыбы').swap).toBeNull()
  })
  it('does not read a day into another word', () => {
    expect(read({ like: ['каши'], day: 'завтра', meal: 'завтрак' }, 'больше каш на завтрак').swap).toBeNull()
    expect(read({ like: ['рыба'], day: 'среда', meal: 'ужин' }, 'в среднем на ужин больше рыбы').swap).toBeNull()
    expect(read({ like: ['каши'], day: 'завтра', meal: 'завтрак' }, 'завтра на завтрак кашу').swap).toEqual({ day: 'завтра', slot: 'breakfast' })
    expect(read({ like: ['рыба'], day: 'воскресенье', meal: 'обед' }, 'обед воскресенья рыбный').swap).toEqual({ day: 'воскресенье', slot: 'lunch' })
    expect(read({ like: ['рыба'], day: 'завтра', meal: 'ужин' }, 'замени завтрашний ужин на рыбу').swap).toEqual({ day: 'завтра', slot: 'dinner' })
    expect(read({ like: ['рыба'], day: 'сегодня', meal: 'ужин' }, 'замени сегодняшний ужин на рыбу').swap).toEqual({ day: 'сегодня', slot: 'dinner' })
    expect(read({ like: ['рыба'], day: 'послезавтра', meal: 'ужин' }, 'замени послезавтрашний ужин на рыбу').swap).toEqual({ day: 'послезавтра', slot: 'dinner' })
  })
  it('needs a day and a meal', () => {
    expect(() => wish({ day: '' })).toThrow('какое блюдо заменить')
    expect(() => wish({ meal: '' })).toThrow('какое блюдо заменить')
  })
  it('says when there is nothing of the kind', () => {
    const noFish = planFor({ ...settings, allergens: ['fish', 'crustaceans'] })
    const found = swap(wish({ like: ['рыба'] }), START, noFish)
    expect(found.matched).toBe(false)
    expect(found.options.length).toBeGreaterThan(0)
  })
  it.each(ALLERGENS.map((a): [Allergen] => [a]))('never offers %s to the allergic, whatever the phrase asks for', (allergen) => {
    const result = planMenu({ ...settings, allergens: [allergen] }, catalog, 1)
    if (!result.ok) return
    const limits = { ...settings, allergens: [allergen] }
    for (const like of ['рыба', 'паста', 'каши', 'курица', 'запеканки']) for (const meal of ['завтрак', 'обед', 'ужин', 'перекус']) {
      const { options } = swap(wish({ like: [like], meal }), START, { start: START, settings: limits, menu: result.menu })
      for (const { recipe } of options) expect(violations(recipe, limits, catalog.ingredient)).toEqual([])
    }
  })
})

describe('a menu built from a wish', () => {
  it.each(cases.map((c) => [c.text, c.answer] as const))('«%s» never breaks an allergy', (text, given) => {
    let wish: Wish
    try { wish = readWish(given, text, products) } catch { return }
    const start: Settings = { ...settings, allergens: ['fish', 'nuts'] }
    const result = planMenu(wishSettings(start, wish), catalog, 1, undefined, 300)
    if (!result.ok) return
    for (const row of result.menu) for (const slot of SLOTS)
      expect(violations(catalog.recipes.find((r) => r.id === row[slot])!, start, catalog.ingredient)).toEqual([])
  })
})

/** `answer` is what Qwen3.5-2B on the device has made of the text; `expect` is what the phrase means, `null` when it must be asked again. */
describe('real answers of the model', () => {
  it('are right for at least 80 % of phrases', () => {
    const wrong = cases.filter((c) => {
      let wish: unknown = null
      try { wish = readWish(c.answer, c.text, products) } catch { /* asked again */ }
      try { if (c.expect === null) expect(wish).toBeNull(); else expect(wish).toMatchObject(c.expect) } catch { return true }
      return false
    })
    expect(cases).toHaveLength(20)
    expect(wrong.length / cases.length, JSON.stringify(wrong.map((c) => c.text))).toBeLessThanOrEqual(0.2)
  })
})
