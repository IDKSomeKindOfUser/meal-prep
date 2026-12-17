import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Num, splitShares, tNodes } from './Num'

describe('Num: число меняется мягко (Б1)', () => {
  it('показывает итоговое число в живом слое, старый слой пуст и скрыт от чтения', () => {
    const html = renderToStaticMarkup(<Num text="1 850" />)
    expect(html).toContain('class="subtle"')
    expect(html).toContain('<span class="subtle-new">1 850</span>')
    expect(html).toMatch(/<span class="subtle-old" aria-hidden="true"><\/span>/)
  })

  it('вариант pop для счётчиков (Б2) добавляет класс', () => {
    expect(renderToStaticMarkup(<Num text="3" pop />)).toContain('class="subtle pop"')
  })
})

describe('tNodes: числа внутри переведённой фразы', () => {
  it('режет фразу на текст и узлы по местам {имя}', () => {
    expect(tNodes('{kcal} ккал, белка {protein} г', { kcal: 'A', protein: 'B' })).toEqual(['A', ' ккал, белка ', 'B', ' г'])
  })

  it('неизвестное место остаётся как есть, пустых кусков нет', () => {
    expect(tNodes('Не хватает {sum}', {})).toEqual(['Не хватает {sum}'])
    expect(tNodes('{n}', { n: 'X' })).toEqual(['X'])
  })
})

describe('splitShares: доли рынка и магазина для кольца (Б12)', () => {
  it('доли в процентах дают ровно 100', () => {
    expect(splitShares(1000, 3000)).toEqual({ market: 25, store: 75 })
    const s = splitShares(1, 2)
    expect(s.market + s.store).toBe(100)
  })

  it('пустой чек: обе доли нулевые', () => {
    expect(splitShares(0, 0)).toEqual({ market: 0, store: 0 })
  })
})
