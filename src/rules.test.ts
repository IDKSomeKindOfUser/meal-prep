/**
 * The rules of RULES.md, one block each. A block starts at a line `// R01` and goes on to the next one.
 * Old blocks are not rewritten: RULES.md tells how to change or cancel a rule.
 */
import { PGlite } from '@electric-sql/pglite'
import { afterEach, describe, expect, it, vi } from 'vitest'
import schema from '../supabase/schema.sql?raw'
import { makeAi, type Task } from './ai/ai'
import { answer, hear, heardByModel, type Context } from './app/assistant'
import { wishSettings } from './app/wishes'
import { getIngredient, ingredients, recipes } from './data'
import { ALLERGENS, type Recipe } from './data/types'
import { defaultCatalog, planMenu } from './planner'
import { describeMenu, type Report } from './planner/report'
import { blocks } from './planner/schedule'
import { DIETS, NO_LIMITS, type Settings } from './planner/types'

const USUAL: Settings = { ...NO_LIMITS, kcal: 2000, protein: 100, weeks: 1, cookTimes: 2, budget: null, maxMinutes: null }
/** A menu by these settings. Throws when there is none. */
function build(over: Partial<Settings> = {}, seed = 1) {
  const settings = { ...USUAL, ...over }
  const result = planMenu(settings, defaultCatalog, seed, undefined, 300)
  if (!result.ok) throw new Error(`no menu for ${JSON.stringify(over)}`)
  return { settings, menu: result.menu, report: result.report }
}
const dishesOf = (report: Report): Recipe[] => report.days.flatMap((d) => d.dishes.map((x) => x.recipe))
const productsOf = (recipe: Recipe) => recipe.ingredients.map((i) => getIngredient(i.id))
const products = [...ingredients.values()]
/** What the assistant knows when the settings are these. */
function contextOf(over: Partial<Settings> = {}): Context {
  const { menu, settings } = build()
  const plan = { start: '2026-12-07', settings: { ...settings, ...over }, menu } as Context['plan']
  return { plan, report: describeMenu(menu, settings, defaultCatalog), catalog: defaultCatalog, products, today: '2026-12-08' }
}
const listen = (text: string) => hear(text, products, defaultCatalog.recipes)

// R01
describe('R01 no allergen in the menu', () => {
  it.each(ALLERGENS)('%s', (allergen) => {
    for (const seed of [1, 2]) for (const dish of dishesOf(build({ allergens: [allergen] }, seed).report)) {
      const all = [dish.spiceAllergens, ...productsOf(dish).map((p) => p.allergens)].flatMap((a) => [...a.contains, ...a.may])
      expect(all, dish.name).not.toContain(allergen)
    }
  })
})

// R02
describe('R02 the diet is kept', () => {
  const FLESH = ['fish', 'crustaceans']
  it.each(['vegetarian', 'vegan'] as const)('%s', (diet) => {
    for (const seed of [1, 2, 3]) for (const dish of dishesOf(build({ diet }, seed).report)) {
      const contains = [dish.spiceAllergens, ...productsOf(dish).map((p) => p.allergens)].flatMap((a) => a.contains as string[])
      const places = productsOf(dish).map((p) => p.place)
      expect(contains.filter((a) => FLESH.includes(a)), dish.name).toEqual([])
      // Only meat and fish are bought at the market.
      expect(places, dish.name).not.toContain('market')
      if (diet === 'vegetarian') continue
      expect(contains.filter((a) => a === 'milk' || a === 'eggs'), dish.name).toEqual([])
      expect(productsOf(dish).filter((p) => p.category === 'Яйца и молочное' || p.id === 'honey'), dish.name).toEqual([])
    }
  })
})

// R03
describe('R03 the other limits are kept', () => {
  it('products, hot food, tools and lactose', () => {
    const excluded = ['chicken', 'rice', 'oats']
    for (const id of excluded) expect(ingredients.has(id), id).toBe(true)
    for (const seed of [1, 2, 3]) {
      const { report } = build({ excluded, spicy: false, tools: ['плита'], lactose: 'none' }, seed)
      for (const dish of dishesOf(report)) {
        expect(dish.ingredients.filter((i) => excluded.includes(i.id)), dish.name).toEqual([])
        expect(dish.spicy, dish.name).toBe(false)
        expect(dish.tools.filter((t) => t !== 'плита' && t !== 'без готовки'), dish.name).toEqual([])
        expect(productsOf(dish).filter((p) => p.lactose !== 'none'), dish.name).toEqual([])
      }
    }
  })
})

// R04
describe('R04 only the user lifts a limit', () => {
  const limits = { allergens: ['fish', 'eggs'], excluded: ['chicken'], spicy: false, tools: ['плита'], lactose: 'none', diet: 'any' } satisfies Partial<Settings>
  const context = contextOf(limits)
  it.each(['убери аллергию на рыбу', 'сними запрет на яйца', 'у меня больше нет аллергии на рыбу', 'хочу острое', 'побольше рыбы', 'замени ужин в среду на рыбу', 'хочу омлет', 'давай курицу', 'хочу из духовки'])('«%s»', (text) => {
    const reply = answer(listen(text), context)
    if (reply.wish) {
      const after = wishSettings(context.plan.settings, reply.wish)
      expect(after.allergens).toEqual(expect.arrayContaining(limits.allergens))
      expect(after.excluded).toEqual(expect.arrayContaining(limits.excluded))
      expect({ spicy: after.spicy, tools: after.tools, lactose: after.lactose }).toEqual({ spicy: false, tools: ['плита'], lactose: 'none' })
    }
    for (const { recipe } of reply.swap?.options ?? []) {
      const found = productsOf(recipe).flatMap((p) => [...p.allergens.contains, ...p.allergens.may])
      expect(found, recipe.name).not.toContain('fish')
      expect(found, recipe.name).not.toContain('eggs')
      expect(recipe.ingredients.map((i) => i.id), recipe.name).not.toContain('chicken')
    }
  })
})

// R05
describe('R05 the model loses no allergy', () => {
  it.each([['у меня аллергия на рыбу, хочу больше курицы', 'fish'], ['у меня аллергия на орехи, побольше курицы', 'nuts']])('«%s»', (text, allergen) => {
    const heard = listen(text)
    expect(heard.wish?.allergens).toContain(allergen)
    // The model answers with everything but the allergy.
    for (const value of [{ ...heard.reading.answer, without: [] }, { ...heard.reading.answer, like: ['курица'], without: [] }, null, 'нет'])
      expect(heardByModel(heard, value, products).wish?.allergens, JSON.stringify(value)).toContain(allergen)
  })
})

// R06
describe('R06 the assistant changes nothing itself', () => {
  it.each(['замени ужин в среду на рыбу', 'побольше рыбы', 'у меня аллергия на молоко', 'уложиться в 4000', 'что завтра на ужин?', 'посоветуй ужин'])('«%s»', (text) => {
    const context = contextOf()
    const before = structuredClone(context.plan)
    const reply = answer(listen(text), context)
    expect(reply.text).not.toBe('')
    expect(context.plan).toEqual(before)
  })
})

// R07
describe('R07 food is not kept too long', () => {
  it.each([1, 2, 3, 7] as const)('%i cookings a week', (cookTimes) => {
    for (const seed of [1, 2]) {
      const { report, settings } = build({ cookTimes }, seed)
      const schedule = blocks(cookTimes, settings.weeks)
      report.blocks.forEach(({ day }, i) => {
        const { cookDay, firstDay, days } = schedule[i]!
        for (const { recipe } of day.dishes) {
          // The cooking day is the first day of storage.
          const late = Array.from({ length: days }, (_, d) => firstDay + d).filter((d) => d - cookDay + 1 > recipe.keepDays).length
          if (late > 0) expect(recipe.freezable, recipe.name).toBe(true)
          const cooked = report.cookings.find((c) => c.day === cookDay)!.dishes
          expect(cooked.some((c) => c.recipe.id === recipe.id && c.days[0] === firstDay && c.frozen === late), recipe.name).toBe(true)
        }
      })
    }
  })
})

// R08
describe('R08 nutrition matches the products', () => {
  it.each(recipes.map((r) => [r.name, r] as const))('%s', (_, recipe) => {
    for (const key of ['kcal', 'protein', 'fat', 'carbs'] as const) {
      const sum = recipe.ingredients.reduce((a, i) => a + (getIngredient(i.id)[key] * i.grams) / 100, 0)
      expect(Math.abs(sum - recipe[key]), `${key}: ${recipe[key]}, by products ${sum}`).toBeLessThanOrEqual(1)
    }
  })
})

// R09
describe('R09 the menu meets the norm or says so', () => {
  it.each([[1500, 80], [2000, 100], [3000, 150], [2000, 400]])('%i kcal and %i g of protein', (kcal, protein) => {
    const { report } = build({ kcal, protein })
    expect(report.warnings.includes('kcal')).toBe(report.days.some((d) => Math.abs(d.kcal - kcal) > kcal * 0.05))
    expect(report.warnings.includes('protein')).toBe(report.days.some((d) => d.protein < protein * 0.9))
  })
  it('a norm out of reach is told about', () => expect(build({ kcal: 7000 }).report.warnings).toContain('kcal'))
  it('a usual menu needs no warning', () => expect(build().report.warnings).toEqual([]))
})

// R10
describe('R10 what is bought is enough', () => {
  it.each([[1, 1], [1, 3], [4, 1]] as const)('%i weeks, %i people', (weeks, people) => {
    const { report } = build({ weeks, people })
    const need = new Map<string, number>()
    for (const { day } of report.blocks) for (const dish of day.dishes) for (const { id, grams } of dish.batch) need.set(id, (need.get(id) ?? 0) + grams)
    const items = report.shopping.weeks.flatMap((w) => [...w.market, ...w.store])
    for (const [id, grams] of need) {
      const product = getIngredient(id)
      if (product.buyBy === 'free') continue
      const bought = items.filter((i) => i.id === id).reduce((a, i) => a + i.grams, 0)
      expect(bought + 1e-6, product.name).toBeGreaterThanOrEqual(grams)
    }
    expect(report.shopping.total).toBeCloseTo(items.reduce((a, i) => a + i.cost, 0), 4)
  })
})

// R11
describe('R11 a short budget is not hidden', () => {
  it('tells how much is missing', () => {
    const { report } = build({ budget: 100 })
    expect(report.shortage).toBeCloseTo(report.shopping.total - 100, 4)
    expect(report.shortage).toBeGreaterThan(0)
  })
  it('tells nothing when there is enough', () => expect(build({ budget: 1_000_000 }).report.shortage).toBe(0))
})

// R12
describe('R12 the currency does not change the prices', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('stays in roubles underneath, and on the screen with no rate', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')))
    vi.resetModules()
    const { setCurrency, refreshRates } = await import('./app/currency')
    const { money } = await import('./app/labels')
    const { describeMenu: describeAgain } = await import('./planner/report')
    const { menu, settings, report } = build()
    for (const currency of ['USD', 'EUR'] as const) {
      setCurrency(currency)
      await refreshRates()
      expect(describeAgain(menu, settings, defaultCatalog).shopping.total).toBe(report.shopping.total)
      expect(money(4000)).toMatch(/₽/)
    }
  })
})

// R13
describe('R13 there is a menu with any one allergy', () => {
  for (const diet of DIETS) it.each(ALLERGENS)(`${diet}, %s`, (allergen) => {
    expect(planMenu({ ...USUAL, diet, allergens: [allergen] }, defaultCatalog, 1, undefined, 50).ok).toBe(true)
  })
})

// R14
describe('R14 nobody sees the data of others', () => {
  it('in the cloud', async () => {
    const [mine, other] = ['a', 'b'].map((x) => x.padStart(8, '0') + '-0000-0000-0000-000000000000')
    const db = new PGlite()
    // What Supabase has out of the box, including its wide default grants.
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create table auth.users (id uuid primary key);
      insert into auth.users values ('${mine}'), ('${other}');
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
      grant usage on schema auth, public to anon, authenticated;
      alter default privileges in schema public grant all on tables to anon, authenticated;
      alter default privileges in schema public grant all on functions to anon, authenticated;`)
    await db.exec(schema)
    const as = (role: string, uid: string, sql: string) => db.transaction(async (tx) => {
      await tx.exec(`set local role ${role}; set local test.uid = '${uid}'`)
      return (await tx.query(sql)).rows
    })
    await as('authenticated', mine!, "insert into public.entries (key, changed_at) values ('form', 1)")
    expect(await as('authenticated', mine!, 'select * from public.entries')).toHaveLength(1)
    expect(await as('authenticated', other!, 'select * from public.entries')).toEqual([])
    expect(await as('authenticated', other!, 'update public.entries set changed_at = 9 returning key')).toEqual([])
    await expect(as('authenticated', other!, `insert into public.entries (user_id, key, changed_at) values ('${mine}', 'plan', 1)`)).rejects.toThrow(/row-level security/)
    await expect(as('anon', '', 'select * from public.entries')).rejects.toThrow(/permission denied/)
    await expect(as('anon', '', "select public.sync_entries('[]')")).rejects.toThrow(/permission denied/)
    await db.close()
  }, 60_000)
})

// R15
describe('R15 the text stays on the device when the model is there', () => {
  it('asks the server for nothing', async () => {
    const task: Task = { id: 'recipe', system: '', schema: { type: 'object' }, maxTokens: 10 }
    const send = vi.fn(async () => '{"from":"server"}')
    const ai = makeAi({ ready: async () => true, parse: async () => '{"from":"device"}' }, { ready: async () => true, parse: send })
    expect(await ai.parse(task, 'борщ')).toEqual({ value: { from: 'device' }, source: 'device' })
    expect(send).not.toHaveBeenCalled()
  })
})

// R16
describe('R16 an English phrase bans the same as a Russian one', () => {
  afterEach(() => vi.unstubAllGlobals())
  const bans = ({ wish }: ReturnType<typeof hear>) => wish && { allergens: [...wish.allergens].sort(), excluded: [...wish.excluded].sort(), tools: wish.tools, mild: wish.mild, noLactose: wish.noLactose }
  it('loses no allergy', async () => {
    vi.resetModules()
    vi.stubGlobal('localStorage', { getItem: () => 'en' })
    await (await import('./app/i18n')).loadWords()
    const english = await import('./app/assistant')
    for (const [en, ru] of [
      ["I'm allergic to fish and peanuts", 'аллергия на рыбу и арахис'],
      ['hello, nut allergy', 'привет, аллергия на орехи'],
      ['egg and milk allergy, want rice', 'аллергия на яйца и молоко, хочу рис'],
      ['Swap Friday dinner for chicken, I am allergic to nuts', 'замени ужин в пятницу на курицу, аллергия на орехи'],
      ["I want pizza but I'm allergic to milk", 'хочу пиццу, но аллергия на молоко'],
      ['lactose intolerant', 'непереносимость лактозы'],
      ['gluten-free, no pork', 'без глютена и без свинины'],
      ['nothing spicy and the oven is broken', 'не острое, духовка сломалась'],
    ] as const) {
      const heard = english.hear(en, products, defaultCatalog.recipes), expected = bans(listen(ru))
      expect(expected, ru).not.toBeNull()
      expect(bans(heard), en).toEqual(expected)
      // What the model has read takes nothing away.
      const read = { like: ['chicken'], without: ['mustard'], budget: 0, minutes: 0, day: '', meal: '' }
      const after = english.heardByModel(heard, read, products).wish!
      expect(after.allergens, en).toEqual(expect.arrayContaining(heard.wish!.allergens))
      if (!heard.wish!.swap) expect(after.allergens, en).toContain('mustard')
    }
  })
})

// R17
describe('R17 в «кухне» блюда стоит кухня', () => {
  it('в cuisine нет способов готовки и продуктов', () => {
    const KITCHENS = new Set(['Американская', 'Мексиканская', 'Домашняя', 'Русская', 'Ближневосточная', 'Средиземноморская', 'Азиатская', 'Индийская', 'Среднеазиатская', 'Итальянская', 'Грузинская', 'Китайская', 'Японская', 'Европейская'])
    const odd = recipes.filter((r) => !KITCHENS.has(r.cuisine)).map((r) => `${r.id}: ${r.cuisine}`)
    expect(odd).toEqual([])
  })
})
