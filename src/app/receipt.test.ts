import { describe, expect, it } from 'vitest'
import type { ShoppingItem } from '../planner/shopping'
import { budgetLine, receipt } from './receipt'

const item = (id: string, cost: number): ShoppingItem => ({ id, cost, need: 100, units: 1, unit: 'pack', grams: 100 })
const CATEGORY: Record<string, string> = { beef: 'Мясо', turkey: 'Мясо', carrot: 'Овощи', rice: 'Крупы и хлеб', odd: 'Прочее' }
const category = (id: string) => CATEGORY[id]!
const items = [item('rice', 175), item('odd', 10), item('beef', 560), item('carrot', 49), item('turkey', 1656)]

describe('чек за неделю', () => {
  it('складывает цены по отделам в порядке списка покупок, незнакомый отдел в конце', () => {
    expect(receipt(items, new Set(), 0, category).rows).toEqual([
      { category: 'Овощи', cost: 49 },
      { category: 'Мясо', cost: 2216 },
      { category: 'Крупы и хлеб', cost: 175 },
      { category: 'Прочее', cost: 10 },
    ])
  })

  it('итог равен сумме отделов и сумме купленного и оставшегося', () => {
    const r = receipt(items, new Set(['0:beef', '0:rice']), 0, category)
    expect(r.total).toBe(2450)
    expect(r.rows.reduce((sum, row) => sum + row.cost, 0)).toBe(r.total)
    expect(r.bought).toBe(735)
    expect(r.left).toBe(1715)
  })

  it('отметки другой недели и чужих продуктов не считаются купленными', () => {
    expect(receipt(items, new Set(['1:beef', '0:milk']), 0, category).bought).toBe(0)
  })

  it('пустой список даёт нули', () => {
    expect(receipt([], new Set(['0:beef']), 0, category)).toEqual({ rows: [], total: 0, bought: 0, left: 0 })
  })
})

describe('строка бюджета в чеке', () => {
  it('без бюджета её нет', () => {
    expect(budgetLine(8496, null)).toBeNull()
  })

  it('показывает запас или нехватку, ровно в бюджет — запас ноль', () => {
    expect(budgetLine(8496, 9000)).toEqual({ short: false, amount: 504 })
    expect(budgetLine(9400, 9000)).toEqual({ short: true, amount: 400 })
    expect(budgetLine(9000, 9000)).toEqual({ short: false, amount: 0 })
  })
})
