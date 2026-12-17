import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Thinking, phraseKey } from './Thinking'
import { NavBadge, leftToBuy } from './NavBadge'
import { MorphText } from './MorphText'
import { timerLeftShare } from './Steps'
import { navDirection } from './route'

describe('Thinking: фраза нейросети переливается и сменяется (Б6)', () => {
  it('показывает текст и кладёт его в data-text для перелива', () => {
    const html = renderToStaticMarkup(<Thinking text="Читает рецепт…" />)
    expect(html).toContain('class="think"')
    expect(html).toContain('data-text="Читает рецепт…"')
    expect(html).toContain('>Читает рецепт…<')
  })

  it('проценты загрузки не считаются новой фразой', () => {
    expect(phraseKey('Загружаем нейросеть в память: 12 %')).toBe(phraseKey('Загружаем нейросеть в память: 87 %'))
    expect(phraseKey('Запускаем нейросеть…')).not.toBe(phraseKey('Читает рецепт…'))
  })
})

describe('NavBadge: сколько осталось купить на вкладке «Покупки» (Б8)', () => {
  it('число видно, а для чтения есть полная фраза', () => {
    const html = renderToStaticMarkup(<NavBadge n={3} />)
    expect(html).toContain('class="nav-badge"')
    expect(html).toMatch(/aria-hidden="true"[^>]*>.*>3</)
    expect(html).toContain('class="sr-only"')
  })

  it('когда всё куплено, значок прячется', () => {
    expect(renderToStaticMarkup(<NavBadge n={0} />)).toContain('class="nav-badge is-gone"')
  })

  it('считает неотмеченные продукты своей недели', () => {
    const list = { market: [{ id: 'chicken' }, { id: 'fish' }], store: [{ id: 'rice' }] }
    expect(leftToBuy(list, ['0:chicken', '1:fish', '0:rice'], 0)).toBe(1)
    expect(leftToBuy(list, undefined, 1)).toBe(3)
  })
})

describe('MorphText: подпись дня перетекает буквами (Б11)', () => {
  it('целый текст для чтения, буквы отдельно и скрыты от чтения', () => {
    const html = renderToStaticMarkup(<MorphText text="Среда" />)
    expect(html).toContain('class="morph"')
    expect(html).toContain('<span class="sr-only">Среда</span>')
    expect(html.match(/class="morph-char"/g)).toHaveLength(5)
    expect(html).toMatch(/class="morph-layer" aria-hidden="true"/)
  })
})

describe('timerLeftShare: кольцо убывающего времени таймера (А4)', () => {
  it('доля оставшегося времени от 0 до 1', () => {
    expect(timerLeftShare(60, 60)).toBe(1)
    expect(timerLeftShare(30, 60)).toBe(0.5)
    expect(timerLeftShare(0, 60)).toBe(0)
    expect(timerLeftShare(90, 60)).toBe(1)
    expect(timerLeftShare(5, 0)).toBe(0)
  })
})

describe('navDirection: переход вперёд и назад (А5)', () => {
  it('вглубь — вперёд, обратно — назад', () => {
    expect(navDirection({ screen: 'today' }, { screen: 'dish', block: 0, slot: 'lunch' })).toBe('forward')
    expect(navDirection({ screen: 'dish', block: 0, slot: 'lunch' }, { screen: 'today' })).toBe('back')
    expect(navDirection({ screen: 'dishes' }, { screen: 'card', id: 'x' })).toBe('forward')
    expect(navDirection({ screen: 'card', id: 'x' }, { screen: 'dishes' })).toBe('back')
    expect(navDirection({ screen: 'dish', block: 0, slot: 'lunch' }, { screen: 'swap', block: 0, slot: 'lunch' })).toBe('forward')
    expect(navDirection({ screen: 'swap', block: 0, slot: 'lunch' }, { screen: 'dish', block: 0, slot: 'lunch' })).toBe('back')
    expect(navDirection({ screen: 'shopping' }, { screen: 'prices' })).toBe('forward')
    expect(navDirection({ screen: 'recipes' }, { screen: 'recipe', id: 'new' })).toBe('forward')
    expect(navDirection({ screen: 'recipe', id: 'new' }, { screen: 'recipes' })).toBe('back')
  })

  it('шаги готовки: следующий день вперёд, прошлый назад', () => {
    expect(navDirection({ screen: 'cook', day: 0 }, { screen: 'cook', day: 3 })).toBe('forward')
    expect(navDirection({ screen: 'cook', day: 3 }, { screen: 'cook', day: 0 })).toBe('back')
  })

  it('между разделами меню направления нет', () => {
    expect(navDirection({ screen: 'today' }, { screen: 'shopping' })).toBeNull()
    expect(navDirection({ screen: 'today' }, { screen: 'cook', day: 0 })).toBeNull()
    expect(navDirection({ screen: 'today' }, { screen: 'today' })).toBeNull()
  })
})
