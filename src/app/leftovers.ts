import type { Report } from '../planner'
import { buyingUnit } from '../planner/shopping'
import { ALL_SLOTS, type Catalog } from '../planner/types'
import { daysBetween } from './dates'
import { cookedKey, type SavedPlan } from './storage'

/** Less than this is not worth asking about. */
const MIN_GRAMS = 10

/**
 * Grams of products that should be at home today: what was there before plus bought minus cooked.
 * Bought is what is marked in the list. Without marks, the weeks under way: on its first day a week may not be bought yet.
 * On the day the menu was built only the marks count: nothing could be bought for it before.
 * The same goes for the days before it when a menu under way was rebuilt.
 */
export function leftovers(plan: SavedPlan, report: Report, catalog: Catalog, today: string): Record<string, number> {
  const passed = daysBetween(plan.start, today)
  const builtDay = plan.built ? daysBetween(plan.start, plan.built) : -Infinity
  const checked = new Set(plan.checked)
  const cooked = new Set(plan.cooked)
  const left = new Map(Object.entries(plan.settings.home ?? {}))
  const add = (id: string, grams: number) => left.set(id, (left.get(id) ?? 0) + grams)

  report.shopping.weeks.forEach(({ market, store }, week) => {
    for (const { id, units } of [...market, ...store]) {
      const bought = checked.size > 0 ? checked.has(`${week}:${id}`) : passed > Math.max(week * 7, builtDay) && (week + 1) * 7 > builtDay
      // A can counts without its liquid, the way recipes do.
      if (bought) add(id, units * (buyingUnit(catalog.ingredient(id), catalog.price)?.usable ?? 0))
    }
  })
  report.blocks.forEach(({ block, day }, i) => day.dishes.forEach(({ batch }, s) => {
    const slot = ALL_SLOTS[s]!
    if ((block.cookDay >= builtDay && block.cookDay < passed) || cooked.has(cookedKey(i, slot)))
      for (const { id, grams } of batch) if (left.has(id)) add(id, -grams)
  }))
  return Object.fromEntries([...left].map(([id, grams]) => [id, Math.round(grams)] as const)
    .filter(([id, grams]) => grams >= MIN_GRAMS && isKnown(id, catalog)))
}

/** Own products can be deleted. */
export function isKnown(id: string, catalog: Catalog): boolean {
  try {
    catalog.ingredient(id)
    return true
  } catch {
    return false
  }
}
