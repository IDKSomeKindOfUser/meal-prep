import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { dragOffset, OPEN_W, settleMs, settleOpen } from './swipe'
import { DishField } from './parts'
import type { PortionedDish } from '../planner/portions'

describe('Свайп карточки блюда (В6)', () => {
  // Изменено 23.12.2026: за крайними положениями карточка теперь тянется с сопротивлением, а не стоит на месте.
  it('карточка едет за пальцем один к одному, за краями — с сопротивлением', () => {
    const damped = (x: number) => (x * OPEN_W * 0.55) / (OPEN_W + 0.55 * x)
    expect(dragOffset(0, -50)).toBe(-50)
    expect(dragOffset(-OPEN_W, 60)).toBe(-OPEN_W + 60)
    expect(dragOffset(0, 40)).toBeCloseTo(damped(40))
    expect(dragOffset(0, -400)).toBeCloseTo(-OPEN_W - damped(400 - OPEN_W))
    expect(dragOffset(-OPEN_W, 300)).toBeCloseTo(damped(300 - OPEN_W))
    expect(dragOffset(0, -100000)).toBeGreaterThan(-2 * OPEN_W)
  })

  it('чем быстрее отпустили, тем короче доводка, но в границах 180–420 мс', () => {
    expect(settleMs(60, 0)).toBe(350)
    expect(settleMs(60, 1.5)).toBeLessThan(settleMs(60, 0.3))
    expect(settleMs(60, -0.8)).toBe(settleMs(60, 0.8))
    for (const d of [0, 1, 60, OPEN_W, 2 * OPEN_W]) for (const v of [0, 0.01, 0.3, 1, 5, 50]) {
      expect(settleMs(d, v)).toBeGreaterThanOrEqual(180)
      expect(settleMs(d, v)).toBeLessThanOrEqual(420)
    }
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
