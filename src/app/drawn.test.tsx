import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Words, AllBought } from './Drawn'

describe('Words: заголовок проявляется по словам (В4)', () => {
  it('целая фраза доступна для чтения, слова получают номер', () => {
    const html = renderToStaticMarkup(<Words text="Всё куплено" />)
    expect(html).toContain('<span class="sr-only">Всё куплено</span>')
    expect(html).toContain('<span aria-hidden="true"><span class="word" style="--i:0">Всё</span></span>')
    expect(html).toContain('<span aria-hidden="true"> <span class="word" style="--i:1">куплено</span></span>')
  })
})

describe('AllBought: карточка «Всё куплено» рисуется линией (В4)', () => {
  it('показывает заголовок, счёт и рисунок из штрихов', () => {
    const html = renderToStaticMarkup(<AllBought n={6} />)
    expect(html).toContain('class="all-bought"')
    expect(html).toContain('<span class="sr-only">Всё куплено</span>')
    expect(html).toContain('Отмечено 6 из 6')
    expect(html.match(/class="draw d\d"/g)).toHaveLength(4)
    expect(html).toContain('pathLength="1"')
  })
})
