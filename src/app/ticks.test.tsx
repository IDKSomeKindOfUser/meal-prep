import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Ingredients } from './DishScreen'
import { Steps } from './Steps'
import { loadTicks, saveTicks, tickScope } from './ticks'

const plan = { start: '2026-12-24', seed: 7 }
const soup = tickScope(plan, 0, 'lunch', 'm-soup')
let store: Map<string, string>
beforeEach(() => {
  store = new Map()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) } })
})
afterEach(() => vi.unstubAllGlobals())

const ticked = (html: string) => html.split('<li').slice(1).map((li) => li.includes('checked=""'))

describe('отметки на экране блюда переживают перезагрузку', () => {
  it('открытый заново экран показывает отмеченные шаги и продукты', () => {
    saveTicks(soup, 'steps', [1])
    saveTicks(soup, 'products', ['rice'])
    const steps = renderToStaticMarkup(<Steps steps={['Помыть', 'Сварить', 'Подать']} scope={soup} />)
    expect(ticked(steps)).toEqual([false, true, false])
    expect(steps).toContain('aria-valuenow="1"')
    const products = renderToStaticMarkup(<Ingredients scope={soup} items={[{ id: 'fish', name: 'Рыба', text: '1 г' }, { id: 'rice', name: 'Рис', text: '2 г' }]} />)
    expect(ticked(products)).toEqual([false, true])
  })
  it('у другого блюда и другого приёма свои отметки', () => {
    saveTicks(soup, 'steps', [0])
    expect(loadTicks(tickScope(plan, 1, 'lunch', 'm-soup'), 'steps')).toEqual([])
    expect(loadTicks(tickScope(plan, 0, 'lunch', 'm-fish'), 'steps')).toEqual([])
    expect(loadTicks(soup, 'products')).toEqual([])
  })
  it('новое меню начинается без отметок, старые не копятся', () => {
    saveTicks(soup, 'steps', [0])
    const next = tickScope({ start: '2026-12-31', seed: 8 }, 0, 'lunch', 'm-soup')
    expect(loadTicks(next, 'steps')).toEqual([])
    saveTicks(next, 'steps', [2])
    expect(loadTicks(next, 'steps')).toEqual([2])
    expect(loadTicks(soup, 'steps')).toEqual([])
  })
  it('снятые отметки не возвращаются', () => {
    saveTicks(soup, 'steps', [0, 1])
    saveTicks(soup, 'steps', [])
    expect(loadTicks(soup, 'steps')).toEqual([])
  })
  it('шаг, которого в рецепте больше нет, не считается сделанным', () => {
    saveTicks(soup, 'steps', [0, 9])
    expect(renderToStaticMarkup(<Steps steps={['Помыть', 'Сварить']} scope={soup} />)).toContain('aria-valuenow="1"')
  })
  it('испорченная запись и закрытое хранилище не ломают экран', () => {
    for (const bad of ['{', 'null', '5', '[]', JSON.stringify({ [soup]: { steps: 'x' } }), JSON.stringify({ [soup]: null })]) {
      store.set('ticks', bad)
      expect(loadTicks(soup, 'steps'), bad).toEqual([])
      saveTicks(soup, 'steps', [1])
      expect(loadTicks(soup, 'steps'), bad).toEqual([1])
    }
    const no = () => { throw new Error('denied') }
    vi.stubGlobal('localStorage', { getItem: no, setItem: no })
    expect(loadTicks(soup, 'steps')).toEqual([])
    expect(() => saveTicks(soup, 'steps', [1])).not.toThrow()
  })
  it('в «Рецептах», вне меню, отметки не сохраняются', () => {
    saveTicks(undefined, 'steps', [0])
    expect(store.size).toBe(0)
    expect(loadTicks(undefined, 'steps')).toEqual([])
  })
})
