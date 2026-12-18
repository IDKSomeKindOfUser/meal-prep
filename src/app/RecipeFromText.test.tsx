import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ingredients } from '../data'
import { KILO_URL } from '../ai/kilo'
import RecipeFromText, { fillFromText } from './RecipeFromText'

const products = [...ingredients.values()]
const recipe = { name: 'Борщ', portions: 2, rows: [{ name: 'Картофель', amount: 500, unit: 'г' }], spices: ['соль'], cooking: 'Нарежьте и сварите' }
const reply = (content: unknown, status = 200) => new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }] }), { status })

afterEach(() => vi.unstubAllGlobals())

describe('рецепт из текста без нейросети на устройстве', () => {
  it('показывает поле и кнопку, когда модели на устройстве нет', () => {
    vi.stubGlobal('sessionStorage', { getItem: () => 'Борщ. Картофель 500 г.', setItem: () => {} })
    const html = renderToStaticMarkup(<RecipeFromText products={products} changed={false} onDraft={() => {}} />)
    expect(html).toContain('id="recipe-text"')
    expect(html).toContain('Борщ. Картофель 500 г.')
    expect(html).toContain('Разобрать')
    expect(html).not.toMatch(/<button[^>]*\bdisabled\b/)
    expect(html).not.toContain('inert')
    expect(html).toContain('Kilo')
  })

  it('заполняет форму по ответу Kilo, когда на устройстве модели нет', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null })
    const send = vi.fn<typeof fetch>(async () => reply(recipe))
    vi.stubGlobal('fetch', send)
    const text = 'Борщ. Картофель 500 г, соль. Нарежьте и сварите.'
    const { draft, source } = await fillFromText(text, products)
    expect(send).toHaveBeenCalledOnce()
    expect(send.mock.calls[0]![0]).toBe(KILO_URL)
    expect(source).toBe('server')
    expect(draft.name).toBe('Борщ')
    expect(draft.portions).toBe('2')
    expect(draft.rows[0]).toMatchObject({ id: 'potato', amount: '500' })
  })

  it('при ошибке Kilo показывает ошибку и не теряет текст', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null })
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () => { throw new TypeError('Failed to fetch') }))
    const text = 'Борщ. Картофель 500 г, соль.'
    await expect(fillFromText(text, products)).rejects.toThrow('Нейросеть не отвечает. Проверьте сеть и попробуйте ещё раз.')
    expect(text).toBe('Борщ. Картофель 500 г, соль.')
  })
})
