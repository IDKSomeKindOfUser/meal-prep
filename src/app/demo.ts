import { describeMenu, type Menu } from '../planner'
import type { PortionedDish } from '../planner/portions'
import type { ShoppingItem } from '../planner/shopping'
import { ALL_SLOTS, SHOWN_SLOTS, type Catalog, type Settings, type Slot } from '../planner/types'
import { EMPTY_FORM, readForm } from './form'
import { stepsOf } from './i18n'
import { ORDER } from './ShoppingScreen'

const read = readForm({ ...EMPTY_FORM, normBy: 'manual', kcal: '2000', protein: '100' })
if (!read.ok) throw new Error('bad demo form')

export const DEMO_SETTINGS: Settings = read.settings

export interface DemoView {
  dishes: { slot: Slot; dish: PortionedDish }[]
  steps: string[]
  stepsOf: string
  shopping: ShoppingItem[]
  kcal: number[]
  goal: number
}

export function demoView(menu: Menu, catalog: Catalog): DemoView {
  const report = describeMenu(menu, DEMO_SETTINGS, catalog)
  const day = report.days[0]!
  const dishes = SHOWN_SLOTS.map((slot) => {
    const dish = day.dishes[ALL_SLOTS.indexOf(slot)]
    return dish ? { slot, dish } : null
  }).filter((item): item is { slot: Slot; dish: PortionedDish } => item !== null)

  const lunch = dishes.find((d) => d.slot === 'lunch')?.dish.recipe
  const fallback = dishes.find((d) => d.dish.recipe.steps.length >= 3)?.dish.recipe
  const source = lunch && (lunch.steps.length >= 3 || !fallback) ? lunch : fallback ?? lunch ?? dishes[0]!.dish.recipe

  const week = report.shopping.weeks[0]!
  const groups = new Map<string, ShoppingItem[]>()
  for (const item of [...week.market, ...week.store]) {
    const cat = catalog.ingredient(item.id).category
    const list = groups.get(cat)
    if (list) list.push(item)
    else groups.set(cat, [item])
  }
  const rank = (cat: string) => {
    const i = ORDER.indexOf(cat)
    return i < 0 ? ORDER.length : i
  }
  const lists = [...groups.entries()].sort(([a], [b]) => rank(a) - rank(b)).map(([, items]) => items)
  const shopping: ShoppingItem[] = []
  for (let round = 0; shopping.length < 6; round++) {
    let added = false
    for (const list of lists) {
      const item = list[round]
      if (!item) continue
      shopping.push(item)
      added = true
      if (shopping.length === 6) break
    }
    if (!added) break
  }

  return {
    dishes,
    steps: stepsOf(source),
    stepsOf: source.name,
    shopping,
    kcal: report.days.slice(0, 7).map((d) => d.kcal),
    goal: DEMO_SETTINGS.kcal,
  }
}
