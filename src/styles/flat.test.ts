import { describe, expect, it } from 'vitest'
import css from './app.css?raw'

// Плоский вид, выбранный 23.12.2026: макет mockups/apple-a.html.
describe('Плоский вид кнопок', () => {
  it('у кнопок и чипов нет нижнего края', () => {
    expect(css).not.toContain('--edge')
    expect(css).not.toMatch(/inset 0 -[1-9]\d*px/)
  })
  it('нажатие кнопок без перелёта', () => {
    const press = css.match(/:is\(nav a, \.days button[^{]*\{[^}]*\}/g) ?? []
    expect(press.length).toBeGreaterThan(0)
    for (const rule of press) expect(rule).not.toContain('--spring')
  })
  it('нижнее меню размывает страницу под собой, а без прозрачности становится сплошным', () => {
    expect(css).toMatch(/\nnav \{[^}]*backdrop-filter: blur\(/)
    expect(css).toMatch(/@media \(prefers-reduced-transparency: reduce\)/)
  })
  it('долгое нажатие не выделяет подпись кнопки', () => {
    expect(css).toMatch(/-webkit-user-select: none/)
  })
  it('«Собрать заново» без пунктира', () => {
    expect(css).not.toMatch(/\.reroll \{[^}]*dashed/)
  })
})
