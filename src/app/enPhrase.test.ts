import { describe, expect, it } from 'vitest'
import { ingredients } from '../data'
import { DATA } from './enData'
import { toEnglish, toRussian } from './enPhrase'
import { find } from './fromText'
import { readPhrase } from './phrase'
import { readWish } from './wishes'

const products = [...ingredients.values()]
const read = (text: string) => readPhrase(text, products)
const wish = (text: string) => readWish(read(text).answer, text, products)
const english = (text: string) => wish(toRussian(text))

describe('an English phrase', () => {
  it.each([
    ['Swap dinner for pasta with potatoes', 'замени ужин на макароны с картошкой'],
    ['replace Wednesday dinner with fish', 'замени ужин в среду на рыбу'],
    ['change tomorrow\'s lunch to soup', 'замени завтрашний обед на суп'],
    ['instead of porridge for breakfast eggs', 'вместо каши на завтрак яйца'],
    ['Swap fish at lunch for chicken', 'замени рыбу на обед на курицу'],
    ['I’d like fish for dinner tonight', 'хочу рыбу на ужин сегодня'],
    ['more fish, up to 4000', 'побольше рыбы, уложиться в 4000'],
    ['chicken more often, less soup', 'курицы почаще, супов поменьше'],
    ['I want more eggs, I don\'t want porridge', 'хочу побольше яиц, не хочу каши'],
    ['tired of porridge, want eggs', 'каши надоели, хочу яйца'],
    ['no pork and no oven', 'без свинины и без духовки'],
    ['My oven is broken', 'духовка сломалась'],
    ['the oven doesn\'t work, I want soup', 'духовка сломалась, хочу суп'],
    ['I don’t eat dairy', 'не ем молочное'],
    ['nothing spicy, please', 'никакого острого, пожалуйста'],
    ['not too spicy', 'не острое'],
    ['something spicy', 'хочу острое'],
    ['vegetarian dinners', 'вегетарианское на ужины'],
    ['rice, no more than 30 minutes', 'рис, не больше 30 минут'],
    ['rice in half an hour', 'рис за полчаса'],
    ['rice, 30-minute dishes, under 4,000 rubles', 'рис, 30 минут, до 4000 рублей'],
    ['rice, within 5k', 'рис, до 5000'],
    ['rice, five thousand for the week', 'рис, пять тысяч на неделю'],
    ['rice, quick and easy', 'рис, быстро'],
    ['I hate mushrooms and onions. Chicken more often!', 'не люблю грибы и лук. Курицу почаще!'],
    ['gluten-free', 'без глютена'],
    ['lactose-free, more rice', 'без лактозы, больше риса'],
    ['I\'m out of rice, want buckwheat', 'нет риса, хочу гречку'],
  ])('«%s» is read as «%s»', (en, ru) => {
    const said = toRussian(en)
    expect(wish(said), said).toEqual(wish(ru))
    expect(read(said).left, said).toEqual([])
  })

  it.each([
    ['I\'m allergic to nuts', 'аллергия на орехи'],
    ['I am allergic to fish and peanuts', 'аллергия на рыбу и арахис'],
    ['my son has a nut allergy', 'у сына аллергия на орехи'],
    ['nut, egg and fish allergies', 'аллергия на орехи, яйца и рыбу'],
    ['My son has a milk, egg allergy', 'аллергия на молоко, яйца'],
    ['severe shellfish allergy', 'аллергия на морепродукты'],
    ['alergic to sesame/soy', 'аллергия на кунжут и сою'],
    ['allergies: nuts, mustard', 'аллергия на орехи, горчицу'],
    ['I have an intolerance to lactose', 'непереносимость лактозы'],
    ['I am lactose intolerant', 'непереносимость лактозы'],
    ['I have celiac disease', 'целиакия'],
    ['allergic to wheat', 'аллергия на пшеницу'],
    ['allergic to almonds and walnuts', 'аллергия на орехи'],
    ['no fish because of allergy', 'без рыбы, аллергия'],
    ['I\'m allergic to nuts and fish and want chicken', 'аллергия на орехи и рыбу, хочу курицу'],
    ['nut allergy so more chicken', 'аллергия на орехи, но больше курицы'],
    ['Swap Wednesday dinner with pasta, nut allergy', 'замени ужин в среду на макароны, аллергия на орехи'],
    ['dairy-free and gluten-free please', 'без молочного и без глютена'],
    ['allergic to: milk; eggs', 'аллергия на молоко и яйца'],
    ['no pork, nut allergy', 'без свинины, аллергия на орехи'],
    ['I want chicken, milk and egg allergy', 'хочу курицу, аллергия на молоко и яйца'],
    ['I\'m allergic to fish, swap dinner on Wednesday for chicken', 'аллергия на рыбу, замени ужин в среду на курицу'],
  ])('«%s» keeps the allergy of «%s»', (en, ru) => {
    const said = toRussian(en)
    const bans = ({ allergens, excluded, noLactose, like, swap }: ReturnType<typeof wish>) => ({ allergens: [...allergens].sort(), excluded: [...excluded].sort(), noLactose, like, swap })
    expect(bans(wish(said)), said).toEqual(bans(wish(ru)))
  })
  it('tells of an allergy it does not know', () => {
    expect(english('I\'m allergic to kiwi, want rice').unknown).toEqual(['kiwi'])
    expect(english('kiwi allergy').unknown).toEqual(['kiwi'])
  })

  it.each([
    ['What\'s for dinner tomorrow?', /^что на ужин завтра\?$/], ['How much protein on Wednesday?', /^сколько белок в среда\?$/],
    ['How much does the menu cost for the week?', /^сколько .*стоит.*недел.*\?$/], ['When do I cook next?', /^когда .*готовить/],
    ['Is there fish this week?', /^есть ли рыба .*недел/], ['How many calories today', /^сколько ккал сегодня$/],
    ['Suggest something for dinner', /^посоветуй что-нибудь на ужин$/], ['What should I cook for breakfast?', /^посоветуй на завтрак\?$/],
    ['something quick?', /^что-нибудь быстро\?$/], ['any ideas?', /^посоветуй\?$/],
    ['What\'s the weather?', /погода\?$/], ['tell me a joke', /анекдот/], ['thank you!', /^спасибо!$/], ['Hello', /^привет$/],
    ['I want pizza', /^хочу пицца$/], ['a burger, but I\'m allergic to milk', /^бургер, но аллергия на молоко$/], ['something cheap', /недорого/],
  ])('«%s» is put as %s', (en, ru) => expect(toRussian(en)).toMatch(ru))

  it.each(products.map((p) => [DATA[p.name]!, p.name]))('the product «%s» is found like «%s»', (en, ru) => {
    expect(find(toRussian(en), products).id).toBe(find(ru, products).id)
  })
  it('leaves Russian and unknown words alone', () => {
    expect(toRussian('Хочу Рыбу, 4,000')).toBe('Хочу Рыбу, 4,000')
    expect(toRussian('fish with nutmeg')).toBe('рыба с nutmeg')
  })
  it('knows the names it is given, but not in an allergy', () => {
    const names: [string, string][] = [['Beef kharcho soup', 'харчо'], ['Tahini sauce', 'Tahini sauce'], ['Rice', 'плов']]
    expect(toRussian('beef kharcho soup for dinner', names)).toBe('харчо на ужин')
    expect(toRussian('no tahini sauce', names)).toBe('без tahini sauce')
    expect(toRussian('rice', names)).toBe('рис')
    expect(toRussian('allergic to beef kharcho soup', names)).toContain('говядина')
  })
  it('is shown in English again', () => {
    expect(toEnglish('орехи')).toBe('nuts')
    expect(toEnglish('kiwi')).toBe('kiwi')
    expect(toEnglish('духовка')).toBe('oven')
  })
})
