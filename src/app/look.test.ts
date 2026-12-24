import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import lookScript from '../../public/look.js?raw'
import schemes from '../styles/schemes.css?raw'
import { applyLook, currentLook, LOOK_PARTS, LOOK_SETS, LOOKS, SCHEME_GROUND } from './look'
import { syncThemeColor } from './theme'

let dataset: Record<string, string>
let store: Record<string, string>
let metas: { content: string; media: string }[]
const run = () => new Function(lookScript)()

beforeEach(() => {
  dataset = {}
  store = {}
  metas = [{ content: 'a', media: '(prefers-color-scheme: light)' }, { content: 'b', media: '(prefers-color-scheme: dark)' }]
  vi.stubGlobal('document', { documentElement: { dataset }, querySelectorAll: () => metas })
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v } })
})
afterEach(() => vi.unstubAllGlobals())

describe('Оформление', () => {
  it('первый визит получает новый дизайн с его кнопками, чипами и схемой', () => {
    run()
    expect(currentLook()).toEqual(LOOK_SETS.new)
  })
  it('части выбираются независимо и переживают перезагрузку', () => {
    applyLook({ look: 'market', buttons: 'k4', chips: 'ch1', scheme: 'c10' })
    for (const key of Object.keys(dataset)) delete dataset[key]
    run()
    expect(currentLook()).toEqual({ look: 'market', buttons: 'k4', chips: 'ch1', scheme: 'c10' })
  })
  it('до первой отрисовки принимается каждое значение из списков', () => {
    for (const part of LOOK_PARTS) for (const value of LOOKS[part]) {
      store = { [part]: value }
      run()
      expect(dataset[part]).toBe(value)
    }
  })
  it('незнакомое сохранённое значение заменяется тем, что стоит по умолчанию', () => {
    store = { look: 'x', buttons: 'k9', chips: '', scheme: 'c11' }
    run()
    expect(currentLook()).toEqual(LOOK_SETS.new)
  })
  it('без доступа к хранилищу страница всё равно получает оформление, выбор живёт до закрытия', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } })
    run()
    expect(currentLook()).toEqual(LOOK_SETS.new)
    applyLook(LOOK_SETS.market)
    expect(currentLook()).toEqual(LOOK_SETS.market)
  })
})

describe('Цвет строки состояния у схемы', () => {
  it.each(LOOKS.scheme.filter((s) => s !== 'market'))('%s: скрипт страницы, настройки и стили дают один цвет', (scheme) => {
    const [light, dark] = SCHEME_GROUND[scheme]
    const blocks = [...schemes.matchAll(new RegExp(`\\[data-scheme='${scheme}'\\] \\{\\s+color-scheme: (\\w+);\\s+--ground: (#\\w+)`, 'g'))].map((m) => [m[1], m[2]])
    expect(blocks).toEqual([['light', light], ['dark', dark], ['dark', dark]])
    store = { scheme }
    run()
    expect(metas.map((m) => m.content)).toEqual([light, dark])
    dataset.theme = 'dark'
    run()
    expect(metas.map((m) => m.content)).toEqual([dark, dark])
    dataset.theme = 'light'
    syncThemeColor()
    expect(metas.map((m) => m.content)).toEqual([light, light])
    delete dataset.theme
    syncThemeColor()
    expect(metas.map((m) => m.content)).toEqual([light, dark])
  })
})
