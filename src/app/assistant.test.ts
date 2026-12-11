import { describe, expect, it } from 'vitest'
import cases from '../ai/fixtures/phrases.json'
import { ingredients } from '../data'
import { defaultCatalog as catalog, planMenu } from '../planner'
import { violations } from '../planner/constraints'
import { describeMenu } from '../planner/report'
import { meatsOf } from '../planner/prefer'
import { NO_LIMITS, type Settings } from '../planner/types'
import { answer, hear, heardByModel, type Context } from './assistant'
import { addDays } from './dates'
import { num, money } from './labels'
import { wishSettings } from './wishes'

const products = [...ingredients.values()]
const settings: Settings = { ...NO_LIMITS, kcal: 2000, protein: 120, weeks: 1, cookTimes: 2, budget: null, maxMinutes: null }
/** Monday; cooked on Monday for four days and on Friday for three. */
const start = '2026-12-07'
const result = planMenu(settings, catalog, 1)
if (!result.ok) throw new Error('no menu')
const plan = { start, settings, menu: result.menu } as Context['plan']
const report = describeMenu(result.menu, settings, catalog)
const context: Context = { plan, report, catalog, products, today: '2026-12-08' }
const listen = (text: string) => hear(text, products, catalog.recipes)
const reply = (text: string, over: Partial<Context> = {}) => answer(listen(text), { ...context, ...over })
/** Breakfast, lunch, dinner and snack of a day. */
const dish = (day: number, slot: number) => report.days[day]!.dishes[slot]!

describe('what kind of phrase it is', () => {
  it('is right for at least 36 of 40', () => {
    const wrong = cases.filter((c) => listen(c.text).kind !== c.kind).map((c) => `${c.text}: ${listen(c.text).kind}, not ${c.kind}`)
    expect(wrong.length, wrong.join('\n')).toBeLessThanOrEqual(4)
  })
  it.each(cases.filter((c) => c.bans).map((c) => [c.text, c.bans!] as const))('«%s» is never missed', (text, bans) => {
    const heard = listen(text)
    expect(heard.wish).toMatchObject(bans)
  })
  it('goes to the model only when the rules leave something out', () => {
    for (const kind of ['absent', 'question', 'advice', 'offtopic']) for (const c of cases) if (c.kind === kind) expect(listen(c.text).askModel, c.text).toBe(false)
  })
  it.each([
    ['привет, хочу побольше рыбы', 'wish'], ['не хочу пиццу, хочу рыбу', 'wish'], ['побольше овощей', 'wish'],
    ['без лука можно?', 'ban'], ['замени ужин на что-нибудь с гречкой', 'swap'], ['хочу куриный суп', 'wish'], ['сколько стоит?', 'question'],
  ])('«%s» is %s', (text, kind) => expect(listen(text).kind).toBe(kind))
  it('keeps the allergy the model has missed', () => {
    const heard = listen('фыва, аллергия на молоко')
    expect(heardByModel(heard, { like: ['рыба'], without: [], budget: 0, minutes: 0, day: '', meal: '' }, products).wish!.allergens).toContain('milk')
  })
  it('stays as the rules read it when the model understands nothing', () =>
    expect(heardByModel(listen('асдф'), { like: [], without: [], budget: 0, minutes: 0, day: '', meal: '' }, products).kind).toBe('unclear'))
})

describe('the reply', () => {
  it.each(cases.map((c) => c.text))('«%s» has one to a few sentences, and dishes and numbers that exist', (text) => {
    const { text: said, swap } = reply(text)
    expect(said.length).toBeGreaterThan(20)
    for (const [, name] of said.matchAll(/«([^»]*«[^»]*»[^»]*|[^»]*)»/g)) {
      const known = text.includes(name!) || catalog.recipes.some((r) => r.name === name) || /^(Собрать меню|побольше|что завтра на ужин\?|побольше рыбы, уложиться в 4000|больше рыбы, уложиться в 4000|замени ужин в среду на рыбу|суп\S*|прошлый раз|.*среда.*)$/.test(name!)
      expect(known, `${said} — ${name}`).toBe(true)
    }
    expect(said).not.toMatch(/undefined|NaN|null/)
    expect(swap?.options.length ?? 0).toBeLessThanOrEqual(3)
  })
  it('tells that a dish is missing and offers similar ones for the meal', () => {
    const { text, swap } = reply('борщ на обед')
    expect(text).toMatch(/^Борща в рецептах нет\. Похожее: «/)
    expect(swap).toMatchObject({ slot: 'lunch', matched: true })
    for (const { recipe } of swap!.options) expect(text).toContain(recipe.name)
  })
  it('tells why a similar dish does not fit', () => expect(reply('суши на обед в среду').text).toMatch(/^Суши в рецептах нет\. Похожее, «.*столько не хранится\. Подойдут другие: «/))
  it('looks for the meal a similar dish fits when none was named', () => expect(reply('хочу суши').swap!.matched).toBe(true))
  it('puts the dish on the day that was named', () => expect(reply('поставь плов в пятницу').swap!.date).toBe('2026-12-11'))
  it('tells what it has left out', () => expect(reply('хочу на ужин плов с единорогом').text).toMatch(/Не учёл: .*единорог.* Выберите, чем:$/))
  it('loses no ban of the rules to the model', () =>
    expect(heardByModel(listen('фыва, без свинины и без духовки'), { like: ['рыба'], without: [], budget: 0, minutes: 0, day: '', meal: '' }, products).wish).toMatchObject({ excluded: ['pork'], tools: ['духовка'] }))
  it.each(['хочу пиццу', 'хочу бургер', 'борща бы', 'хочу стейк', 'суши', 'лазанью', 'пельмени', 'рамен', 'цезарь', 'хочу торт'])('«%s» keeps to the allergens', (dishText) => {
    const { wish, swap } = reply(`${dishText}, у меня аллергия на молоко`)
    expect(wish!.allergens).toContain('milk')
    for (const { recipe } of swap!.options) expect(violations(recipe, wishSettings(settings, wish!))).toEqual([])
    expect(reply(dishText).swap!.options.length).toBeGreaterThan(0)
  })
  it('tells what a swap changes and on which days', () => {
    const { text, swap } = reply('замени ужин в среду на рыбу')
    expect(text).toBe(`Заменю ужин с 7 декабря по 10 декабря, сейчас там «${dish(2, 2).recipe.name}». Выберите, чем:`)
    for (const { recipe } of swap!.options) expect(meatsOf(recipe)).toContain('fish')
  })
  it('offers a dish of the catalog by its name', () => {
    const { swap } = reply('хочу на ужин плов')
    expect(swap!.options.every((o) => /Плов/.test(o.recipe.name))).toBe(true)
    expect(swap!.matched).toBe(true)
  })
  it('answers about the menu', () => {
    const { recipe, kcal, protein } = dish(2, 2)
    expect(reply('что завтра на ужин?').text).toBe(`Завтра, 9 декабря, ужин: «${recipe.name}». Порция: ${num(kcal)} ккал и ${num(protein)} г белка, готовится около ${recipe.minutes} минут.`)
    expect(reply('сколько белка в среду?').text).toBe(`Завтра, 9 декабря: ${num(report.days[2]!.protein)} г белка.`)
    expect(reply('скока калорий сегодня').text).toBe(`Сегодня, 8 декабря: ${num(report.days[1]!.kcal)} ккал.`)
    expect(reply('сколько стоит меню на неделю?').text).toBe(`Продукты на всё меню стоят около ${money(report.shopping.total)}.`)
    expect(reply('когда готовить в следующий раз?').text).toContain('Готовить: пятница, 11 декабря')
    expect(reply('что в пятницу?').text).toContain(dish(4, 0).recipe.name)
    expect(reply('что в пятницу?', { today: '2027-01-10' }).text).toContain('закончилось')
    const eaten = report.days.some((d) => d.dishes.some((x) => meatsOf(x.recipe).includes('chicken')))
    expect(reply('есть ли курица на этой неделе?').text).toMatch(eaten ? /^Да\./ : /^Нет/)
  })
  it('advises fast dishes', () => {
    const { text, swap } = reply('что побыстрее?')
    expect(text).toContain('советую')
    for (const { recipe } of swap!.options) expect(recipe.minutes).toBeLessThanOrEqual(30)
    expect(reply('чем перекусить?').swap!.slot).toBe('snack')
  })
  it('tells what a ban takes out of the menu, and changes nothing itself', () => {
    const { text, wish, swap } = reply('без курицы')
    expect(text).toContain('Исключить: ')
    const gone = [...new Set(report.days.flatMap((d) => d.dishes).filter((d) => meatsOf(d.recipe).includes('chicken')).map((d) => d.recipe.name))]
    if (gone.length > 0) expect(text).toContain(gone[0]!)
    expect(wish!.excluded).toEqual(['chicken', 'thigh'])
    expect(swap).toBeNull()
  })
  it('names only dishes of the cooking that changes', () => {
    for (const { block, day } of report.blocks) {
      const { text } = reply('без курицы', { cookDay: addDays(plan.start, block.cookDay) })
      for (const { recipe } of report.days.flatMap((d) => d.dishes))
        expect(text.includes(`«${recipe.name}»`)).toBe(meatsOf(recipe).includes('chicken') && day.dishes.some((x) => x.recipe.id === recipe.id))
    }
  })
  it('repeats a wish', () =>
    expect(reply('побольше рыбы, уложиться в 4000').text).toMatch(/^Понял так\. Чаще: рыба и креветки; бюджет 4.000.₽\. .*нажмите «Собрать меню»\.$/))
})

describe('a cheap menu with no sum named', () => {
  const PRICE = 'Для цены назовите сумму, например: «уложиться в 4000».'
  const nothing = { like: [], without: [], budget: 0, minutes: 0, day: '', meal: '' }
  it.each(['Побольше рыбы и чтобы недорого было', 'побольше рыбы и не дорого', 'рыбу подешевле', 'побольше недорогой рыбы', 'больше рыбы, бюджетно', 'рыба, экономно'])('«%s» gets the wish and asks for the sum, without the model', (text) => {
    expect(listen(text).askModel).toBe(false)
    const { text: said } = reply(text)
    expect(said).toMatch(/^Понял так\. Чаще: рыба и креветки/)
    expect(said).toContain(`${PRICE} Если всё верно`)
    expect(said).not.toContain('Не учёл')
  })
  it.each(['подешевле', 'недорого', 'хочу дешевое меню'])('«%s» alone asks for the sum', (text) => {
    expect(listen(text)).toMatchObject({ kind: 'unclear', askModel: false })
    expect(reply(text).text).toBe(PRICE)
  })
  it.each(['недорого, до 4000', 'дешевле 4000', 'побольше рыбы, подешевле, уложиться в 4000'])('«%s» names the sum already', (text) => {
    expect(listen(text).wish!.budget).toBe(4000)
    expect(reply(text).text).not.toContain(PRICE)
  })
  it('is not lost when the model reads the phrase', () => {
    const heard = listen('фыва, побольше рыбы и недорого')
    expect(heard.askModel).toBe(true)
    expect(answer(heardByModel(heard, { ...nothing, like: ['рыба'] }, products), context).text).toContain(PRICE)
    expect(answer(heardByModel(heard, { ...nothing, like: ['рыба', 'недорого'] }, products), context).text).not.toContain('Не учёл: недорого')
  })
  it('is told apart from the words that were not understood', () => {
    const heard = listen('асдф недорого')
    expect(heard.askModel).toBe(true)
    const { text } = answer(heardByModel(heard, nothing, products), context)
    expect(text).toContain('«асдф»')
    expect(text).toContain(PRICE)
  })
  it('does not narrow the choice of one dish', () => expect(reply('замени ужин на рыбу, только недорого').text).toMatch(/Не учёл: бюджет\./))
})
