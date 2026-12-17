import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { dragOffset, OPEN_W, settleOpen } from './swipe'
import { DishField } from './parts'
import type { PortionedDish } from '../planner/portions'

describe('Свайп карточки блюда (В6)', () => {
  it('карточка едет только влево и не дальше кнопки', () => {
    expect(dragOffset(0, 40)).toBe(0)
    expect(dragOffset(0, -50)).toBe(-50)
    expect(dragOffset(0, -400)).toBe(-OPEN_W)
    expect(dragOffset(-OPEN_W, 60)).toBe(-OPEN_W + 60)
    expect(dragOffset(-OPEN_W, 300)).toBe(0)
  })

  it('быстрый рывок решает сам, медленный — по половине кнопки', () => {
    expect(settleOpen(-10, -0.5)).toBe(true)
    expect(settleOpen(-100, 0.5)).toBe(false)
    expect(settleOpen(-OPEN_W / 2 - 1, 0)).toBe(true)
    expect(settleOpen(-OPEN_W / 2 + 1, 0)).toBe(false)
  })

  const dish = {
    recipe: { id: 'r1', name: 'Омлет', minutes: 10, ingredients: [] },
    kcal: 550, protein: 32,
  } as unknown as PortionedDish

  it('с заменой карточка получает кнопку «Заменить», скрытую от клавиатуры и чтения', () => {
    const html = renderToStaticMarkup(<ul><DishField slot="breakfast" dish={dish} href="#dish/0/breakfast" swap={{ href: '#swap/0/breakfast', open: true, onOpen: () => {} }} /></ul>)
    expect(html).toMatch(/<li class="dish swipe open"/)
    expect(html).toContain('<a class="swipe-action" href="#swap/0/breakfast" tabindex="-1" aria-hidden="true">')
  })

  it('без замены карточка прежняя', () => {
    const html = renderToStaticMarkup(<ul><DishField slot="breakfast" dish={dish} href="#dish/0/breakfast" /></ul>)
    expect(html).toMatch(/<li class="dish"/)
    expect(html).not.toContain('swipe')
  })
})
