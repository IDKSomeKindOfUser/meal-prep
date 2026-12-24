import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CARDS, chipsMatter } from './cards'
import { Choice } from './fields'

describe('чипы в настройках доступны, только когда они видны на блюдах', () => {
  it('«Контейнер» и «Сок» рисуют показатели сами', () => {
    expect(CARDS.filter((cards) => !chipsMatter('new', cards))).toEqual(['box', 'juice'])
  })
  it('в прежнем дизайне вид карточек не действует, чипы доступны всегда', () => {
    for (const cards of CARDS) expect(chipsMatter('market', cards)).toBe(true)
  })
  it('недоступный выбор нельзя нажать, прежнее значение и причина видны', () => {
    const show = (disabled: boolean) => renderToStaticMarkup(<Choice name="c" legend="Чипы" options={[['a', 'А'], ['b', 'Б']]} value="b" onChange={() => {}} disabled={disabled} hint="Причина" />)
    expect(show(true)).toMatch(/^<fieldset disabled="" aria-describedby="c-hint">/)
    expect(show(true)).toContain('checked=""')
    expect(show(true)).toContain('id="c-hint">Причина')
    expect(show(false)).toMatch(/^<fieldset>/)
  })
})
