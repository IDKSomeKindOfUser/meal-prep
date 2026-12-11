import { describe, expect, it } from 'vitest'
import { ingredients } from '../data'
import { defaultCatalog as catalog, planMenu } from '../planner'
import { describeMenu } from '../planner/report'
import { NO_LIMITS, type Limits, type Settings } from '../planner/types'
import { answer, hear, heardByModel, type Context } from './assistant'
import { wishSettings } from './wishes'

const products = [...ingredients.values()]
/** The menu itself is built without limits: only what the settings forbid matters here. */
const free: Settings = { ...NO_LIMITS, kcal: 2000, protein: 120, weeks: 1, cookTimes: 2, budget: null, maxMinutes: null }
const result = planMenu(free, catalog, 1)
if (!result.ok) throw new Error('no menu')
const report = describeMenu(result.menu, free, catalog)
const contextFor = (limits: Partial<Limits>): Context => ({
  plan: { start: '2026-12-07', settings: { ...free, ...limits }, menu: result.menu } as Context['plan'], report, catalog, products, today: '2026-12-08',
})
const listen = (text: string) => hear(text, products, catalog.recipes)
const reply = (text: string, limits: Partial<Limits> = {}) => answer(listen(text), contextFor(limits))

const MILD = { spicy: false }, NO_LACTOSE = { lactose: 'none' as const }, NO_OVEN = { tools: ['плита', 'аэрогриль'] }
const FISH: Partial<Limits> = { allergens: ['fish'] }, EGGS: Partial<Limits> = { allergens: ['eggs'] }, NUTS: Partial<Limits> = { allergens: ['nuts'] }, GLUTEN: Partial<Limits> = { allergens: ['gluten'] }
const NO_CHICKEN = { excluded: ['chicken', 'thigh'] }, NO_PORK = { excluded: ['pork'] }, NO_SPINACH = { excluded: ['spinach'] }

describe('what the settings forbid', () => {
  it.each<[string, Partial<Limits>, string]>([
    ['хочу острое', MILD, 'Острое'], ['хочу острого', MILD, 'Острое'], ['побольше острых блюд', MILD, 'Острое'], ['хочу поострее', MILD, 'Острое'],
    ['что-нибудь остренькое', MILD, 'Острое'], ['хочу острую лапшу', MILD, 'Острое'], ['замени ужин в среду на что-нибудь острое', MILD, 'Острое'],
    ['посоветуй что-нибудь острое на ужин', MILD, 'Острое'], ['дай острых блюд', MILD, 'Острое'], ['хочу пикантного', MILD, 'Острое'],
    ['замени обед в среду на курицу', { diet: 'vegetarian' as const }, 'Питание'], ['побольше творога', { diet: 'vegan' as const }, 'Питание'], ['побольше творога', NO_LACTOSE, 'Лактоза'], ['хочу лактозу', NO_LACTOSE, 'Лактоза'], ['можно с лактозой', NO_LACTOSE, 'Лактоза'], ['замени завтрак в среду на сырники', NO_LACTOSE, 'Лактоза'],
    ['побольше рыбы', FISH, 'Аллергены'], ['хочу лосось', FISH, 'Аллергены'], ['замени ужин в среду на рыбу', FISH, 'Аллергены'],
    ['побольше яиц', EGGS, 'Аллергены'], ['хочу омлет', EGGS, 'Аллергены'], ['хочу орехи', NUTS, 'Аллергены'], ['хочу макароны', GLUTEN, 'Аллергены'],
    ['хочу молочного', { allergens: ['milk'] }, 'Аллергены'],
    ['побольше курицы', NO_CHICKEN, 'Не хочу эти продукты'], ['давай свинину', NO_PORK, 'Не хочу эти продукты'], ['добавь шпинат', NO_SPINACH, 'Не хочу эти продукты'],
    ['замени обед в среду на курицу', NO_CHICKEN, 'Не хочу эти продукты'], ['хочу плов', { excluded: ['rice'] }, 'Не хочу эти продукты'],
    ['хочу приготовить в духовке', NO_OVEN, 'Техника'], ['побольше блюд из духовки', NO_OVEN, 'Техника'], ['хочу блюда из аэрогриля', { tools: ['плита'] }, 'Техника'],
  ])('«%s» is told what stands in the way', (text, limits, where) => {
    const { text: said, wish } = reply(text, limits)
    expect(said).toContain('не предложу')
    expect(said).toContain(`«${where}»`)
    expect(said).not.toMatch(/undefined|null|мешают ваши ограничения/)
    // No limit is lifted by the phrase.
    const before = contextFor(limits).plan.settings
    expect(contextFor(limits).plan.settings).toEqual({ ...free, ...limits })
    if (wish) {
      const { allergens, excluded, spicy, tools, lactose } = wishSettings(before, wish)
      expect({ allergens, excluded, spicy, tools, lactose }).toEqual({ allergens: before.allergens, excluded: before.excluded, spicy: before.spicy, tools: before.tools, lactose: before.lactose })
    }
    // With nothing forbidden there is nothing to tell.
    expect(reply(text).text).not.toContain('не предложу')
  })
  it('names the limit and the place to lift it', () =>
    expect(reply('хочу острое', MILD)).toEqual({ text: 'Острое не предложу: мешает запрет в настройках (острое). Снять его можно в разделе «Что нельзя», пункт «Острое».', wish: null, swap: null }))
  it('still does the rest of the wish', () => {
    const { text, wish } = reply('побольше рыбы и хочу острое, уложиться в 4000', MILD)
    expect(text).toMatch(/^Острое не предложу: .* Понял так\. Чаще: рыба и креветки; бюджет 4.000.₽\./)
    expect(wish!.like).toEqual({ meats: ['fish'], kinds: [] })
  })
  it('names every limit that has to be lifted', () => {
    const { text } = reply('побольше творога', { ...NO_LACTOSE, allergens: ['milk'] })
    expect(text).toContain('«Лактоза»')
    expect(text).toContain('«Аллергены»')
    expect(text).toContain('Если аллергия есть, запрет не снимайте.')
  })
  it('does not stand in the way of what can be had', () => {
    expect(reply('побольше рыбы', MILD).text).not.toContain('не предложу')
    expect(reply('без острого', MILD).text).not.toContain('не предложу')
    expect(reply('духовка сломалась', NO_OVEN).text).not.toContain('не предложу')
    expect(reply('не хочу рыбу', FISH).text).not.toContain('не предложу')
  })
  it('is told after the model has read the phrase too', () => {
    const heard = heardByModel(listen('фыва, острое'), { like: ['острое'], without: [], budget: 0, minutes: 0, day: '', meal: '' }, products)
    expect(answer(heard, contextFor(MILD)).text).toContain('«Острое»')
  })
})

describe('kinds of dishes asked for in words', () => {
  it.each([
    ['хочу острое', 'spicy', 'острое'], ['побольше овощей', 'vegetables', 'много овощей'], ['побольше овощных блюд', 'vegetables', 'много овощей'],
    ['хочу сладкого', 'sweet', 'фрукты и сладкое'], ['побольше фруктов и ягод', 'sweet', 'фрукты и сладкое'], ['побольше молочного', 'dairy', 'молочное'],
  ])('«%s» is understood', (text, kind, label) => {
    expect(listen(text).askModel).toBe(false)
    const { text: said, wish } = reply(text)
    expect(wish!.like.kinds).toEqual([kind])
    expect(said).toContain(`Чаще: ${label}`)
  })
  it('offers dishes of that kind', () => {
    const spicy = reply('замени ужин в среду на что-нибудь острое').swap!
    expect(spicy.matched).toBe(true)
    expect(spicy.options.every((o) => o.recipe.spicy)).toBe(true)
    expect(reply('замени ужин в среду на что-нибудь с овощами').swap!.matched).toBe(true)
  })
  it.each(['побольше сладкого перца', 'хочу сладкий перец'])('«%s» is a vegetable, not something sweet', (text) =>
    expect(listen(text).wish?.like.kinds ?? []).toEqual([]))
  it.each(['без сладкого перца', 'не хочу сладкий перец'])('«%s» excludes the pepper only', (text) =>
    expect(listen(text).wish).toMatchObject({ excluded: ['pepper'], mild: false, like: { kinds: [] } }))
  it('«без острого перца» stays a ban on spicy', () => expect(listen('без острого перца').wish).toMatchObject({ mild: true }))
  it('keeps a ban a ban', () => {
    expect(reply('не хочу острого').wish).toMatchObject({ mild: true, like: { kinds: [] } })
  })
})
