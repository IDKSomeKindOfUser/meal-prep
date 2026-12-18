import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { defaultCatalog, planMenu } from '../planner'
import { DEMO_SETTINGS, demoView } from './demo'
import { Welcome } from './Welcome'

describe('Демо на первом экране: данные из настоящего меню (46.6)', () => {
  const made = planMenu(DEMO_SETTINGS, defaultCatalog, 1, undefined, 1000)
  const view = made.ok ? demoView(made.menu, defaultCatalog) : null

  it('меню для демо собирается из обычных настроек', () => {
    expect(made.ok).toBe(true)
  })

  it('день: завтрак, обед и ужин первого дня', () => {
    expect(view!.dishes.map((d) => d.slot)).toEqual(expect.arrayContaining(['breakfast', 'lunch', 'dinner']))
  })

  it('готовка: не меньше трёх шагов одного из блюд этого дня', () => {
    expect(view!.steps.length).toBeGreaterThanOrEqual(3)
    expect(view!.steps.every((s) => s.trim().length > 0)).toBe(true)
    expect(view!.dishes.some((d) => d.dish.recipe.name === view!.stepsOf)).toBe(true)
  })

  it('покупки: от 5 до 7 пунктов первой недели', () => {
    expect(view!.shopping.length).toBeGreaterThanOrEqual(5)
    expect(view!.shopping.length).toBeLessThanOrEqual(7)
  })

  it('неделя: калории за 7 дней недалеко от нормы', () => {
    expect(view!.kcal).toHaveLength(7)
    for (const k of view!.kcal) expect(Math.abs(k - view!.goal) / view!.goal).toBeLessThan(0.25)
  })
})

describe('Welcome: четыре раскрывающиеся карточки (46.6)', () => {
  const html = renderToStaticMarkup(<Welcome />)

  it('четыре карточки, все свёрнуты', () => {
    expect(html.match(/<details/g)).toHaveLength(4)
    expect(html).not.toMatch(/<details[^>]*\sopen/)
  })

  it('кнопка настроек на месте', () => {
    expect(html).toContain('href="#settings"')
  })
})
