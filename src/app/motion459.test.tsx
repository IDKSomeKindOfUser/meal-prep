import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import css from '../styles/app.css?raw'
import { AllBought, DrawnLine } from './Drawn'

const rule = (selector: string) => {
  const start = css.indexOf(selector)
  if (start < 0) throw new Error(`Нет правила ${selector}`)
  return css.slice(start, css.indexOf('}', start))
}

describe('Правки после проверки движения (45.9)', () => {
  it('подсказка кнопки поиска растёт влево и не расширяет страницу', () => {
    expect(rule(':is(.find-open, .remove).tip::after')).toContain('inset-inline: auto 0')
    expect(rule('.find-open.tip::after {')).toContain('inset-block: calc(100% + 6px) auto')
  })

  it('новые карточки колоды не видны до своей раздачи', () => {
    expect(rule('::view-transition-new(deal-1), ::view-transition-new(deal-2)')).toContain('deal-wait calc(580ms + var(--k) * 140ms)')
    expect(css).toContain('@keyframes deal-wait { from, to { opacity: 0; } }')
  })

  it('номер шага анкеты выскакивает (Б2)', () => {
    expect(rule('.step-n {')).toContain('animation: step-pop')
  })

  it('свойства линий в SVG записаны по-реактовски', () => {
    const errors: unknown[] = []
    const log = console.error
    console.error = (...args: unknown[]) => { errors.push(args) }
    try {
      renderToStaticMarkup(<><AllBought n={1} /><DrawnLine /></>)
    } finally {
      console.error = log
    }
    expect(errors).toEqual([])
  })
})
