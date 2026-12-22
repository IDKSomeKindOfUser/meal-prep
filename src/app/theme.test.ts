import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyTheme, currentTheme } from './theme'

const page = (dataset: Record<string, string>) => {
  vi.stubGlobal('document', { documentElement: { dataset } })
  return dataset
}

afterEach(() => vi.unstubAllGlobals())

describe('Тема оформления', () => {
  it('без выбора пользователя тема системная', () => {
    page({})
    expect(currentTheme()).toBe('system')
  })
  it('выбранная тема читается со страницы, незнакомая считается системной', () => {
    page({ theme: 'dark' })
    expect(currentTheme()).toBe('dark')
    page({ theme: 'light' })
    expect(currentTheme()).toBe('light')
    page({ theme: 'sepia' })
    expect(currentTheme()).toBe('system')
  })

  it.each(['light', 'dark'] as const)('ставит тему %s на страницу и сохраняет её', (theme) => {
    const dataset = page({})
    const setItem = vi.fn()
    vi.stubGlobal('localStorage', { setItem })

    applyTheme(theme)

    expect(dataset.theme).toBe(theme)
    expect(setItem).toHaveBeenCalledWith('theme', theme)
  })

  it('для системной темы убирает отметку со страницы и сохранённый выбор', () => {
    const dataset = page({ theme: 'dark' })
    const removeItem = vi.fn()
    vi.stubGlobal('localStorage', { removeItem })

    applyTheme('system')

    expect(dataset).not.toHaveProperty('theme')
    expect(removeItem).toHaveBeenCalledWith('theme')
  })

  it('меняет тему на странице, когда браузер запрещает доступ к хранилищу', () => {
    const dataset = page({})
    const denyAccess = () => {
      throw new Error('Хранилище недоступно')
    }
    vi.stubGlobal('localStorage', { setItem: denyAccess, removeItem: denyAccess })

    applyTheme('dark')
    expect(dataset.theme).toBe('dark')

    applyTheme('system')
    expect(dataset).not.toHaveProperty('theme')
  })
})
