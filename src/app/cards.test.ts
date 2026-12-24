import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import lookScript from '../../public/look.js?raw'
import { applyCards, CARDS, currentCards } from './cards'

let dataset: Record<string, string>
let store: Record<string, string>
const reload = () => { for (const key of Object.keys(dataset)) delete dataset[key]; new Function(lookScript)() }

beforeEach(() => {
  dataset = {}
  store = {}
  vi.stubGlobal('document', { documentElement: { dataset }, querySelectorAll: () => [] })
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v } })
})
afterEach(() => vi.unstubAllGlobals())

it('без выбора и с незнакомым значением карточка с тарелкой справа', () => {
  reload()
  expect(currentCards()).toBe('side')
  store = { cards: 'x' }
  reload()
  expect(dataset.cards).toBe('side')
})
it.each(CARDS)('%s: выбор переживает перезагрузку', (cards) => {
  applyCards(cards)
  reload()
  expect(currentCards()).toBe(cards)
})
it('без доступа к хранилищу выбор живёт до закрытия', () => {
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } })
  reload()
  applyCards('photo')
  expect(currentCards()).toBe('photo')
})
