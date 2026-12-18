import { describe, expect, it } from 'vitest'
import css from '../styles/app.css?raw'

const rule = (selector: string) => {
  const start = css.indexOf(selector)
  if (start < 0) throw new Error(`Нет правила ${selector}`)
  return css.slice(start, css.indexOf('}', start))
}

describe('Свайп: «Заменить» не остаётся у закрытой карточки (В6)', () => {
  it('скрытая кнопка не держит visibility с задержкой .35s', () => {
    const action = rule('.meals .dish .swipe-action {')
    expect(action).toContain('visibility: hidden')
    expect(action).not.toMatch(/transition:\s*[^;]*visibility/)
    expect(action).not.toContain('.35s')
  })

  it('кнопка видна только у открытой или перетаскиваемой карточки', () => {
    const shown = rule('.meals .dish.open .swipe-action')
    expect(shown).toContain('visibility: visible')
  })

  it('правый край списка обрезан по тени карточки, кнопка не выглядывает в отступ', () => {
    const list = rule('.meals:has(> .swipe) {')
    expect(list).toContain('overflow-x: clip')
    expect(list).toMatch(/clip-path:\s*inset\(0\s+calc\(var\(--space-5\)\s*-\s*6px\)\s+0\s+0\)/)
  })

  it('карточка по-прежнему закрывается пружиной .35s', () => {
    const card = rule('.meals .dish.swipe {')
    expect(card).toContain('transition: transform .35s var(--spring)')
  })
})
