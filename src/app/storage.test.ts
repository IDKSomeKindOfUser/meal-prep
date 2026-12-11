import { describe, expect, it } from 'vitest'
import { alternatives, defaultCatalog, planMenu, replaceDish } from '../planner'
import { EMPTY_FORM, readForm } from './form'
import type { MenuRow, Settings } from '../planner/types'
import { cookingKeys, parseState, EMPTY_STATE, type SavedState } from './storage'

const form = { ...EMPTY_FORM, normBy: 'manual' as const, kcal: '2000', protein: '100' }
const read = readForm(form)
if (!read.ok) throw new Error('bad form')
const made = planMenu(read.settings, defaultCatalog, 1)
if (!made.ok) throw new Error('no menu')
const state: SavedState = { version: 1, form, prices: {}, own: { products: [], recipes: [] }, plan: { settings: read.settings, menu: made.menu, seed: 1, start: '2026-11-25' } }

describe('parseState', () => {
  it('restores what was saved', () => expect(parseState(JSON.stringify(state))).toEqual(state))
  it('restores the diet and drops an unknown one', () => {
    const at = (diet: unknown) => parseState(JSON.stringify({ ...state, form: { ...form, diet }, plan: { ...state.plan!, settings: { ...state.plan!.settings, diet } } }))
    expect(at('vegan').form.diet).toBe('vegan')
    expect(at('vegan').plan?.settings.diet).toBe('vegan')
    expect(at('paleo').form.diet).toBe('any')
    expect(at('paleo').plan?.settings).not.toHaveProperty('diet')
  })
  it('restores the pull to light dishes and drops a wrong one', () => {
    const at = (gentle: unknown) => parseState(JSON.stringify({ ...state, plan: { ...state.plan!, settings: { ...state.plan!.settings, gentle } } })).plan?.settings
    expect(at(3)).toHaveProperty('gentle', 3)
    for (const wrong of ['3', -1, 1e9, {}]) expect(at(wrong)).not.toHaveProperty('gentle')
  })
  it('restores a menu with a replaced dish', () => {
    const { settings, menu } = state.plan!
    const other = alternatives(menu, 0, 'lunch', settings, defaultCatalog)[0]!.recipe.id
    const edited = { ...state, plan: { ...state.plan!, edited: true, menu: replaceDish(menu, 0, 'lunch', other, settings, defaultCatalog) } }
    expect(parseState(JSON.stringify(edited))).toEqual(edited)
  })
  it('restores cooked dishes, old plans open without the field, broken lists are dropped', () => {
    const cooked = { ...state, plan: { ...state.plan!, cooked: ['0:lunch'] } }
    expect(parseState(JSON.stringify(cooked))).toEqual(cooked)
    expect(parseState(JSON.stringify(state)).plan).not.toHaveProperty('cooked')
    expect(parseState(JSON.stringify({ ...state, plan: { ...state.plan!, cooked: [1] } })).plan).not.toHaveProperty('cooked')
  })
  it('restores own prices and drops broken ones', () => {
    const own = { ...state, prices: { rice: { price: 99, grams: 700 } } }
    expect(parseState(JSON.stringify(own))).toEqual(own)
    expect(parseState(JSON.stringify({ ...own, prices: { rice: { price: 'a' }, zzz: { price: 1, grams: 1 } } })).prices).toEqual({})
  })
  it('restores products at home and drops broken ones', () => {
    const withHome = (home: unknown) => ({ ...state, plan: { ...state.plan!, built: '2026-11-25', settings: { ...state.plan!.settings, home } } })
    expect(parseState(JSON.stringify(withHome({ rice: 400 })))).toEqual(withHome({ rice: 400 }))
    expect(parseState(JSON.stringify(withHome({ rice: 400, gone: 100, oats: 'a', buckwheat: -5 }))).plan!.settings.home).toEqual({ rice: 400 })
    for (const broken of [{}, { gone: 1 }, 'rice', null, [1]]) expect(parseState(JSON.stringify(withHome(broken))).plan!.settings).not.toHaveProperty('home')
    expect(parseState(JSON.stringify({ ...state, plan: { ...state.plan!, built: 5 } })).plan).not.toHaveProperty('built')
  })
  it('starts empty without data or with broken data', () => {
    for (const text of [null, '', '{', 'null', '[]', '5', '{"version":99}']) expect(parseState(text)).toEqual(EMPTY_STATE)
  })
  it('keeps the form when the plan does not fit the recipes any more', () => {
    const broken = structuredClone(state)
    broken.plan!.menu[0]!.lunch = 'gone'
    expect(parseState(JSON.stringify(broken))).toEqual({ ...state, plan: null })
    const short = structuredClone(state)
    short.plan!.menu.pop()
    expect(parseState(JSON.stringify(short)).plan).toBeNull()
    const date = structuredClone(state)
    date.plan!.start = 'завтра'
    expect(parseState(JSON.stringify(date)).plan).toBeNull()
  })
  it('replaces form fields of a wrong type with defaults', () => {
    const odd = { ...state, form: { ...form, age: 5, tools: 'плита', cookTimes: 9 } }
    expect(parseState(JSON.stringify(odd)).form).toEqual(form)
  })
})

describe('cookingKeys', () => {
  const row = { breakfast: 'a', lunch: 'b', dinner: 'c', snack: 'd' }
  const at = (cookTimes: 1 | 2 | 7, weeks: 1 | 4, menuRow: MenuRow = row) =>
    ({ settings: { cookTimes, weeks } as Settings, menu: Array.from({ length: 28 }, () => menuRow) })
  it('counts the second snack of a hearty menu', () => {
    expect(cookingKeys(at(2, 1, { ...row, snack2: 'e' }), 4)).toContain('1:snack2')
  })
  it('counts only the dishes of one cooking', () => {
    expect(cookingKeys(at(2, 1), 4)).toEqual(['1:breakfast', '1:lunch', '1:dinner', '1:snack'])
    expect(cookingKeys(at(7, 4), 8)).toHaveLength(4)
  })
  it('one cooking a week covers both blocks of the week', () => {
    expect(cookingKeys(at(1, 1), 0)).toHaveLength(8)
  })
})
