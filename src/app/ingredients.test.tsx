import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Ingredients } from './DishScreen'

const g = (name: string) => ({ name, color: '#fff' })

describe('Ingredients: виды продуктов', () => {
  it('ставит заголовок над каждым видом и не повторяет его для соседей', () => {
    const html = renderToStaticMarkup(<Ingredients items={[
      { id: 'a', name: 'Огурцы', text: '1 шт.', group: g('Овощи') },
      { id: 'b', name: 'Помидоры', text: '2 шт.', group: g('Овощи') },
      { id: 'c', name: 'Курица', text: '300 г', group: g('Мясо') },
    ]} />)
    expect(html.match(/<h3/g)).toHaveLength(2)
    expect(html.indexOf('Овощи')).toBeLessThan(html.indexOf('Огурцы'))
    expect(html.indexOf('Мясо')).toBeGreaterThan(html.indexOf('Помидоры'))
    expect(html.indexOf('Мясо')).toBeLessThan(html.indexOf('Курица'))
  })
  it('без видов (экран блюда) заголовков нет', () => {
    const html = renderToStaticMarkup(<Ingredients items={[{ id: 'a', name: 'Огурцы', text: '1 шт.' }]} />)
    expect(html).not.toContain('<h3')
  })
})
