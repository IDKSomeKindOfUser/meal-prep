import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearText, loadText, saveText, WISH_TEXT } from './recipeText'

const memoryStorage = () => {
  const items = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    getItem: vi.fn((key: string) => items.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { items.set(key, value) }),
    removeItem: vi.fn((key: string) => { items.delete(key) }),
  })
  return items
}

afterEach(() => vi.unstubAllGlobals())

describe('Текст рецепта и пожеланий', () => {
  it('без сохранённого текста возвращает пустую строку', () => {
    memoryStorage()
    expect(loadText()).toBe('')
    expect(loadText(WISH_TEXT)).toBe('')
  })

  it('сохраняет текст под ключом рецепта, читает его и очищает', () => {
    const items = memoryStorage()
    saveText('Гречка с курицей')
    expect(items.get('recipe-text')).toBe('Гречка с курицей')
    expect(loadText()).toBe('Гречка с курицей')

    saveText('Овсянка с бананом')
    expect(loadText()).toBe('Овсянка с бананом')

    clearText()
    expect(items.has('recipe-text')).toBe(false)
    expect(loadText()).toBe('')
  })

  it('текст пожеланий хранится отдельно от текста рецепта', () => {
    const items = memoryStorage()
    expect(WISH_TEXT).toBe('wish-text')
    saveText('Текст рецепта')
    saveText('Хочу рыбный день', WISH_TEXT)
    expect(items.get('recipe-text')).toBe('Текст рецепта')
    expect(items.get('wish-text')).toBe('Хочу рыбный день')
    expect(loadText()).toBe('Текст рецепта')
    expect(loadText(WISH_TEXT)).toBe('Хочу рыбный день')

    clearText(WISH_TEXT)
    expect(loadText(WISH_TEXT)).toBe('')
    expect(loadText()).toBe('Текст рецепта')

    clearText()
    expect(loadText()).toBe('')
  })

  it.each([undefined, WISH_TEXT])('при запрещённом хранилище (%s) читает пустую строку и не падает', (key) => {
    const denyAccess = () => {
      throw new Error('Хранилище недоступно')
    }
    vi.stubGlobal('sessionStorage', { getItem: denyAccess, setItem: denyAccess, removeItem: denyAccess })

    expect(loadText(key)).toBe('')
    expect(() => saveText('Гречка с курицей', key)).not.toThrow()
    expect(() => clearText(key)).not.toThrow()
  })
})
