import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { applyLook, LOOK_SETS, switchLook, type Look } from './look'

let dataset: Record<string, string>
let store: Record<string, string>
const mine: Look = { look: 'new', buttons: 'k4', chips: 'ch1', scheme: 'c5' }

beforeEach(() => {
  dataset = {}
  store = {}
  vi.stubGlobal('document', { documentElement: { dataset } })
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v } })
})
afterEach(() => vi.unstubAllGlobals())

it('настройки каждого дизайна возвращаются при переключении туда и обратно', () => {
  applyLook(mine)
  applyLook(switchLook('market'))
  expect(dataset).toEqual(LOOK_SETS.market)
  applyLook({ ...LOOK_SETS.market, buttons: 'k2' })
  applyLook(switchLook('new'))
  expect(dataset).toEqual(mine)
  expect(switchLook('market')).toEqual({ ...LOOK_SETS.market, buttons: 'k2' })
})
it('повторное нажатие на текущий дизайн ничего не сбрасывает', () => {
  applyLook(mine)
  expect(switchLook('new')).toEqual(mine)
})
it.each(['{', 'null', '{"look":"market","buttons":"k9"}'])('испорченная запись %s заменяется набором дизайна', (saved) => {
  store = { 'look:new': saved }
  applyLook(LOOK_SETS.market)
  expect(switchLook('new')).toEqual(LOOK_SETS.new)
})
it('без доступа к хранилищу переключение даёт набор дизайна', () => {
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } })
  applyLook(mine)
  expect(switchLook('market')).toEqual(LOOK_SETS.market)
})
