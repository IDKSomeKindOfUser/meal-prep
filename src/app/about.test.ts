import { describe, expect, it } from 'vitest'
import { dishAbout } from './about'

const names: Record<string, string> = {
  egg: 'Яйца C1', chicken: 'Куриное филе (грудка)', pepper: 'Перец болгарский', bread: 'Хлеб белый (или любой)',
  water: 'Вода', curd: 'Творог 5%', oil: 'Масло растительное',
}
const name = (id: string) => names[id]!
const recipe = (ingredients: { id: string; grams: number }[]) => ({ ingredients })

describe('описание блюда по составу', () => {
  it('главные продукты по весу, без пометок в скобках и сортов', () => {
    expect(dishAbout(recipe([
      { id: 'pepper', grams: 50 }, { id: 'egg', grams: 165 }, { id: 'bread', grams: 40 }, { id: 'chicken', grams: 80 }, { id: 'oil', grams: 5 },
    ]), name)).toBe('Яйца, куриное филе, перец болгарский, хлеб белый')
  })

  it('вода не продукт, проценты жирности убраны', () => {
    expect(dishAbout(recipe([{ id: 'water', grams: 300 }, { id: 'curd', grams: 200 }]), name)).toBe('Творог')
  })

  it('пустой состав даёт пустую строку', () => {
    expect(dishAbout(recipe([]), name)).toBe('')
  })
})
