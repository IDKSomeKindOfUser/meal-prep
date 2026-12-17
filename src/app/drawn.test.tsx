import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Words, AllBought, Struck, Burst } from './Drawn'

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

describe('Struck: купленное зачёркивается волной от руки (В5)', () => {
  it('у каждого слова свой кусок волны, текст названия цел', () => {
    const html = renderToStaticMarkup(<Struck text="Сыр твёрдый" />)
    expect(html).toMatch(/^<span class="struck" style="--n:2">/)
    expect(html).toContain('<span class="sw" style="--i:0">Сыр<svg class="strike"')
    expect(html).toContain('> <span class="sw" style="--i:1">твёрдый<svg class="strike"')
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(2)
    expect(html.replace(/<[^>]+>/g, '')).toBe('Сыр твёрдый')
  })

  it('волна идёт ровными полуволнами по 11 единиц до конца рисунка', () => {
    const d = /d="([^"]+)"/.exec(renderToStaticMarkup(<Struck text="Рис" />))![1]!
    const xs = [...d.matchAll(/(?:Q [\d.]+ [\d.]+, |T )(\d+) 10/g)].map((m) => Number(m[1]))
    expect(xs.length).toBeGreaterThan(50)
    expect(xs.every((x, k) => x === 11 * (k + 1))).toBe(true)
    expect(xs.at(-1)).toBeGreaterThanOrEqual(600)
  })

  it('лучики у галочки: четыре штриха, скрытых от чтения', () => {
    const html = renderToStaticMarkup(<Burst />)
    expect(html).toBe('<span class="burst" aria-hidden="true"><i></i><i></i><i></i><i></i></span>')
  })
})
