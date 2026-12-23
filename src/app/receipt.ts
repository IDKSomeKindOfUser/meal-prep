import type { ShoppingItem } from '../planner/shopping'

export const checkKey = (week: number, id: string) => `${week}:${id}`
export const ORDER = ['Овощи', 'Фрукты', 'Мясо', 'Рыба и креветки', 'Яйца и молочное', 'Крупы и хлеб', 'Консервы', 'Бакалея и соусы']

export interface ReceiptRow {
  category: string
  cost: number
}

export interface ReceiptData {
  rows: ReceiptRow[]
  total: number
  bought: number
  left: number
}

/** Totals of one week by aisle, in the order of the shopping list; unknown aisles go last. */
export function receipt(items: readonly ShoppingItem[], checked: ReadonlySet<string>, week: number, category: (id: string) => string): ReceiptData {
  const byCategory = new Map<string, number>()
  let total = 0
  let bought = 0
  for (const item of items) {
    const aisle = category(item.id)
    byCategory.set(aisle, (byCategory.get(aisle) ?? 0) + item.cost)
    total += item.cost
    if (checked.has(checkKey(week, item.id))) bought += item.cost
  }
  const rank = (aisle: string) => {
    const at = ORDER.indexOf(aisle)
    return at < 0 ? ORDER.length : at
  }
  const rows = [...byCategory].map(([aisle, cost]) => ({ category: aisle, cost }))
    .sort((a, b) => rank(a.category) - rank(b.category))
  return { rows, total, bought, left: total - bought }
}

/** What is left of the budget or how much is missing; `null` when no budget is set. */
export function budgetLine(total: number, budget: number | null): { short: boolean; amount: number } | null {
  if (budget === null) return null
  return { short: total > budget, amount: Math.abs(budget - total) }
}
