import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => vi.unstubAllGlobals())

/** 43д-3: answers of the assistant to an English phrase have no Russian in them. */
it('answers in English without a Russian word', async () => {
  vi.resetModules()
  vi.stubGlobal('localStorage', { getItem: () => 'en', setItem: () => undefined })
  await (await import('./i18n')).loadWords()
  const { ingredients } = await import('../data')
  const { defaultCatalog: catalog, planMenu } = await import('../planner')
  const { describeMenu } = await import('../planner/report')
  const { NO_LIMITS } = await import('../planner/types')
  const { answer, hear } = await import('./assistant')
  const products = [...ingredients.values()]
  const settings = { ...NO_LIMITS, kcal: 2000, protein: 120, weeks: 1 as const, cookTimes: 2 as const, budget: null, maxMinutes: null }
  const result = planMenu(settings, catalog, 1)
  if (!result.ok) throw new Error('no menu')
  const plan = { start: '2026-12-07', settings, menu: result.menu } as Parameters<typeof answer>[1]['plan']
  const context = { plan, report: describeMenu(result.menu, settings, catalog), catalog, products, today: '2026-12-08' }
  const phrases = [
    'hello', 'what is the weather', 'asdf qwerty', 'what is for dinner on Friday?', 'what is for dinner tomorrow?', 'how much does it cost?',
    'when should I cook?', 'how many calories on Wednesday?', 'how much protein on Friday lunch?', 'is there fish this week?', 'is there pizza this week?',
    'when do I cook next', 'what is on Sunday', 'recipe for soup',
    'swap Friday dinner for chicken', 'swap dinner on Monday', 'swap lunch tomorrow for fish', 'swap breakfast', 'I want pizza for dinner on Friday',
    'suggest a quick dinner', 'what should I cook for lunch', 'more fish', 'more fish and less pasta', 'I am allergic to fish', 'nothing spicy',
    'swap dinner on Friday and lunch on Monday', 'swap dinner', 'cheap', 'more fish, cheap',
  ]
  const bad = phrases.flatMap((phrase) => {
    let text: string
    try { text = answer(hear(phrase, products, catalog.recipes), context).text } catch (e) { text = (e as Error).message }
    return /[А-Яа-яЁё]/.test(text) ? [`${phrase} -> ${text}`] : []
  })
  expect(bad).toEqual([])
})

/** 43д-4: notes about limits that are in the way have no Russian either. */
it('explains limits in English without a Russian word', async () => {
  vi.resetModules()
  vi.stubGlobal('localStorage', { getItem: () => 'en', setItem: () => undefined })
  await (await import('./i18n')).loadWords()
  const { ingredients } = await import('../data')
  const { defaultCatalog: catalog, planMenu } = await import('../planner')
  const { describeMenu } = await import('../planner/report')
  const { NO_LIMITS } = await import('../planner/types')
  const { answer, hear } = await import('./assistant')
  const products = [...ingredients.values()]
  const settings = {
    ...NO_LIMITS, kcal: 2000, protein: 120, weeks: 1 as const, cookTimes: 2 as const, budget: null, maxMinutes: null,
    allergens: ['fish' as const], spicy: false, lactose: 'none' as const, diet: 'vegetarian' as const, tools: NO_LIMITS.tools.filter((x) => x !== 'аэрогриль'),
  }
  const result = planMenu(settings, catalog, 1)
  if (!result.ok) throw new Error('no menu')
  const plan = { start: '2026-12-07', settings, menu: result.menu } as Parameters<typeof answer>[1]['plan']
  const context = { plan, report: describeMenu(result.menu, settings, catalog), catalog, products, today: '2026-12-08' }
  const phrases = [
    'more fish', 'I want salmon for dinner on Friday', 'swap dinner on Friday for chicken', 'more chicken', 'I want something spicy',
    'more milk dishes', 'something in the air fryer', 'swap lunch for beef', 'I want pizza for dinner', 'more fish and more chicken',
  ]
  const bad = phrases.flatMap((phrase) => {
    let text: string
    try { text = answer(hear(phrase, products, catalog.recipes), context).text } catch (e) { text = (e as Error).message }
    return /[А-Яа-яЁё]/.test(text) ? [`${phrase} -> ${text}`] : []
  })
  expect(bad).toEqual([])
})
