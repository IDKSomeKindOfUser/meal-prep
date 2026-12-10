import { describe, expect, it } from 'vitest'
import cases from '../ai/fixtures/wishes.json'
import { ingredients } from '../data'
import { readPhrase } from './phrase'
import { readWish } from './wishes'

const products = [...ingredients.values()]
const read = (text: string) => readPhrase(text, products)
const wish = (text: string) => readWish(read(text).answer, text, products)

describe('a phrase read without a model', () => {
  it.each(cases.map((c) => [c.text, c.expect] as const))('«%s»', (text, expected) => {
    if (expected === null) expect(() => wish(text)).toThrow('Не понял')
    else { expect(wish(text)).toMatchObject(expected); expect(read(text).left).toEqual([]) }
  })
  it('is a swap of the dinner for pasta with potatoes', () => {
    for (const text of ['Хочу заменить ужин на макароны с картошкой', 'замени ужин на макароны и картошку', 'Хочу на ужин макароны с картошкой', 'поменяй мне ужин, хочу макарошки с картошечкой', 'вместо ужина сделай пасту с картофелем']) {
      expect(read(text).left, text).toEqual([])
      expect(wish(text), text).toMatchObject({ like: { meats: [], kinds: ['pasta', 'potato'] }, swap: { day: '', slot: 'dinner' }, unknown: [] })
    }
  })
  it.each([
    ['Хочу побольше яиц, не хочу каши', [], ['eggs'], ['porridge'], []],
    ['каши надоели, хочу яйца', [], ['eggs'], ['porridge'], []],
    ['рыбу хочу, а супы не хочу', ['fish'], [], ['soup'], []],
    ['больше не хочу супов', [], [], ['soup'], []],
    ['не хочу больше супов, хочу рис', [], ['rice'], ['soup'], []],
    ['замени рыбу на обед на курицу', ['chicken'], [], undefined, []],
    ['вместо каши на завтрак яйца', [], ['eggs'], undefined, []],
    ['хочу куриный суп', ['chicken'], ['soup'], undefined, []],
    ['без молочного шоколада', [], [], undefined, ['choc']],
    ['без красной чечевицы', [], [], undefined, ['lentr']],
    ['без духовки, с рыбой', ['fish'], [], undefined, []],
    ['не люблю грибы и лук. Курицу почаще!', ['chicken'], [], undefined, ['mush', 'onion']],
    ['без индейки и курицы', [], [], undefined, ['turkey', 'chicken', 'thigh']],
    ['не против рыбы', ['fish'], [], undefined, []],
    ['каши поменьше, яиц побольше', [], ['eggs'], ['porridge'], []],
    ['каши поменьше и яиц побольше', [], ['eggs'], ['porridge'], []],
    ['без супов, яиц побольше', [], ['eggs'], ['soup'], []],
    ['побольше яиц, поменьше каши', [], ['eggs'], ['porridge'], []],
    ['не хочу супов больше, хочу рис', [], ['rice'], ['soup'], []],
    ['рыбу на обед замени на курицу', ['chicken'], [], undefined, []],
    ['рыбу замени курицей на обед', ['chicken'], [], undefined, []],
    ['курицей на обед замени рыбу', ['chicken'], [], undefined, []],
    ['макароны с картошкой поменяй на суп в обед', [], ['soup'], undefined, []],
  ])('«%s»: meats %j, kinds %j, not %j', (text, meats, kinds, avoid, excluded) => {
    const { like, ...rest } = wish(text)
    expect(like.meats).toEqual(meats)
    expect(like.kinds).toEqual(kinds)
    expect(like.avoid).toEqual(avoid)
    expect(rest.excluded).toEqual(excluded)
    expect(read(text).left).toEqual([])
  })
  it.each([
    ['рыбу, не дороже 5 тысяч', 5000, null], ['рис, бюджет 4 500 руб.', 4500, null], ['рис, пять тысяч на неделю', 5000, null], ['рис до 6к', 6000, null],
    ['рис, не больше 30 минут', null, 30], ['рис за полчаса', null, 30], ['рис, 40-45 минут', null, 45], ['рис, уложись в 3000 и 30 минут', 3000, 30], ['рис, 20 мин, 4000р', 4000, 30],
  ])('«%s» has limits', (text, budget, minutes) => {
    expect(wish(text)).toMatchObject({ budget, minutes })
    expect(read(text).left).toEqual([])
  })
  it('does not take other numbers for money', () => {
    for (const text of ['рис на 1800 ккал', 'рис 500 г', 'рис 2 раза']) expect(wish(text).budget, text).toBeNull()
  })
  it('never loses an allergy', () => {
    expect(wish('у сына аллергия на орехи и рыбу, хочу больше курицы')).toMatchObject({ allergens: ['nuts', 'fish'], like: { meats: ['chicken'] } })
    expect(wish('орехи нельзя, аллергия')).toMatchObject({ allergens: ['nuts'] })
    expect(wish('аллергия на киви, хочу рис').unknown).toEqual(['киви'])
  })
  it('tells what it has not understood', () => {
    expect(read('хочу рыбу под шубой').left).toEqual(['под шубой'])
    expect(read('привет').left).toEqual(['привет'])
    expect(wish('побольше грибов').unknown).toEqual(['грибов'])
  })
  it('knows the products of the user', () => {
    const own = { ...products[0]!, id: 'own-1', name: 'Соус тахини' }
    expect(readPhrase('без соус тахини', [...products, own])).toMatchObject({ answer: { without: ['соус тахини'] }, left: [] })
  })
})
