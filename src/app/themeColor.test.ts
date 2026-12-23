import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import themeScript from '../../public/theme.js?raw'
import { syncThemeColor } from './theme'

const LIGHT = '#f7f2ec'
const DARK = '#15110f'
let metas: { content: string; media: string }[]
let dataset: Record<string, string>
let saved: string | null
const colors = () => metas.map((meta) => meta.content)

beforeEach(() => {
  metas = [
    { content: LIGHT, media: '(prefers-color-scheme: light)' },
    { content: DARK, media: '(prefers-color-scheme: dark)' },
  ]
  dataset = {}
  saved = null
  vi.stubGlobal('document', {
    documentElement: { dataset },
    querySelectorAll: (selector: string) => (selector.includes('theme-color') ? metas : []),
  })
  vi.stubGlobal('localStorage', { getItem: () => saved })
})
afterEach(() => vi.unstubAllGlobals())

describe('Цвет строки состояния', () => {
  it('следует за темой, выбранной вручную, при любой теме телефона', () => {
    dataset.theme = 'dark'
    syncThemeColor()
    expect(colors()).toEqual([DARK, DARK])
    dataset.theme = 'light'
    syncThemeColor()
    expect(colors()).toEqual([LIGHT, LIGHT])
  })
  it('возвращается к системному, когда выбор снят', () => {
    dataset.theme = 'dark'
    syncThemeColor()
    delete dataset.theme
    syncThemeColor()
    expect(colors()).toEqual([LIGHT, DARK])
  })
  it('ставится до первой отрисовки по сохранённой теме', () => {
    saved = 'dark'
    new Function(themeScript)()
    expect(dataset.theme).toBe('dark')
    expect(colors()).toEqual([DARK, DARK])
  })
  it('без сохранённой темы скрипт страницы цвета не трогает', () => {
    new Function(themeScript)()
    expect(colors()).toEqual([LIGHT, DARK])
  })
})
